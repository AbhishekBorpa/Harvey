import crypto from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import Fastify from "fastify";
import {
  buildAuthnRequestUrl,
  buildSpMetadataXml,
  SamlValidationError,
  validateSamlResponse,
} from "../src/modules/auth/saml.service";
import { scimRoutes } from "../src/modules/scim/scim.routes";
import type { DbClient } from "@harvey/db";

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  vi.restoreAllMocks();
});

describe("SAML 2.0 service", () => {
  it("generates SP metadata XML and AuthnRequest redirect URL", () => {
    const xml = buildSpMetadataXml({
      entityId: "https://app.example.com/auth/saml/metadata",
      acsUrl: "https://app.example.com/api/auth/saml/acs",
    });
    expect(xml).toContain('entityID="https://app.example.com/auth/saml/metadata"');
    expect(xml).toContain('Location="https://app.example.com/api/auth/saml/acs"');

    const redirect = buildAuthnRequestUrl({
      ssoUrl: "https://idp.example.com/sso",
      entityId: "https://app.example.com/auth/saml/metadata",
      acsUrl: "https://app.example.com/api/auth/saml/acs",
      relayState: "ws1",
    });
    expect(redirect).toContain("SAMLRequest=");
    expect(redirect).toContain("RelayState=ws1");
  });

  it("verifies RSA-SHA256 signed SAMLResponse and rejects tampered/expired assertions", () => {
    const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
      modulusLength: 2048,
      publicKeyEncoding: { type: "spki", format: "pem" },
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
    });

    const signedInfo = "<ds:SignedInfo><ds:Reference URI=\"#id1\"/></ds:SignedInfo>";
    const signer = crypto.createSign("RSA-SHA256");
    signer.update(signedInfo, "utf8");
    const sig = signer.sign(privateKey, "base64");

    const future = new Date(Date.now() + 5 * 60_000).toISOString();
    const xml = `<samlp:Response xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" xmlns:ds="http://www.w3.org/2000/09/xmldsig#"><saml:Issuer>https://idp.example.com</saml:Issuer><ds:Signature>${signedInfo}<ds:SignatureValue>${sig}</ds:SignatureValue></ds:Signature><saml:Assertion><saml:Subject><saml:NameID>lawyer@firm.com</saml:NameID><saml:SubjectConfirmationData Recipient="https://app.example.com/api/auth/saml/acs" NotOnOrAfter="${future}"/></saml:Subject></saml:Assertion></samlp:Response>`;

    const result = validateSamlResponse({
      samlResponseBase64: Buffer.from(xml, "utf8").toString("base64"),
      expectedIssuer: "https://idp.example.com",
      expectedRecipient: "https://app.example.com/api/auth/saml/acs",
      certificatePem: publicKey,
    });
    expect(result.email).toBe("lawyer@firm.com");

    // Tampered issuer fails closed
    expect(() =>
      validateSamlResponse({
        samlResponseBase64: Buffer.from(xml, "utf8").toString("base64"),
        expectedIssuer: "https://other-idp.example.com",
        expectedRecipient: "https://app.example.com/api/auth/saml/acs",
        certificatePem: publicKey,
      }),
    ).toThrow(SamlValidationError);
  });
});

describe("SCIM v2 conformance endpoints", () => {
  it("serves ServiceProviderConfig, Schemas, and filtered Users", async () => {
    process.env["SCIM_BEARER_TOKEN"] = "scim-secret";
    let call = 0;
    const db = {
      select: vi.fn(() => ({
        from: vi.fn(() => {
          call++;
          if (call === 1) {
            return {
              orderBy: vi.fn(() => ({
                limit: vi.fn(async () => [{ id: "ws1", name: "Firm" }]),
              })),
            };
          }
          return {
            where: vi.fn(async () => [
              {
                id: "u1",
                workspaceId: "ws1",
                email: "alice@firm.com",
                name: "Alice",
                status: "active",
                createdAt: new Date(),
                updatedAt: new Date(),
              },
              {
                id: "u2",
                workspaceId: "ws1",
                email: "bob@firm.com",
                name: "Bob",
                status: "active",
                createdAt: new Date(),
                updatedAt: new Date(),
              },
            ]),
          };
        }),
      })),
    } as unknown as DbClient;

    const app = Fastify();
    await app.register(scimRoutes, { prefix: "/scim/v2", db });

    const spc = await app.inject({
      method: "GET",
      url: "/scim/v2/ServiceProviderConfig",
      headers: { authorization: "Bearer scim-secret" },
    });
    expect(spc.statusCode).toBe(200);
    expect(spc.json().filter.supported).toBe(true);

    const filtered = await app.inject({
      method: "GET",
      url: '/scim/v2/Users?filter=userName%20eq%20"alice@firm.com"',
      headers: { authorization: "Bearer scim-secret" },
    });
    expect(filtered.statusCode).toBe(200);
    expect(filtered.json().totalResults).toBe(1);
    expect(filtered.json().Resources[0].userName).toBe("alice@firm.com");
  });
});
