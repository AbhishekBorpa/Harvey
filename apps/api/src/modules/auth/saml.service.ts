import crypto from "node:crypto";
import zlib from "node:zlib";

export class SamlValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SamlValidationError";
  }
}

export interface SamlAssertionResult {
  nameId: string;
  email: string;
  name: string;
  issuer: string;
}

export function buildSpMetadataXml(params: { entityId: string; acsUrl: string }): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<md:EntityDescriptor xmlns:md="urn:oasis:names:tc:SAML:2.0:metadata" entityID="${escapeXml(params.entityId)}">
  <md:SPSSODescriptor AuthnRequestsSigned="false" WantAssertionsSigned="true" protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">
    <md:NameIDFormat>urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress</md:NameIDFormat>
    <md:AssertionConsumerService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST" Location="${escapeXml(params.acsUrl)}" index="1" isDefault="true" />
  </md:SPSSODescriptor>
</md:EntityDescriptor>
`;
}

export function buildAuthnRequestUrl(params: {
  ssoUrl: string;
  entityId: string;
  acsUrl: string;
  relayState?: string;
}): string {
  const id = `_${crypto.randomBytes(16).toString("hex")}`;
  const issueInstant = new Date().toISOString();
  const xml = `<samlp:AuthnRequest xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" ID="${id}" Version="2.0" IssueInstant="${issueInstant}" AssertionConsumerServiceURL="${escapeXml(params.acsUrl)}" ProtocolBinding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST"><saml:Issuer>${escapeXml(params.entityId)}</saml:Issuer></samlp:AuthnRequest>`;
  const deflated = zlib.deflateRawSync(Buffer.from(xml, "utf8")).toString("base64");
  const url = new URL(params.ssoUrl);
  url.searchParams.set("SAMLRequest", deflated);
  if (params.relayState) url.searchParams.set("RelayState", params.relayState);
  return url.toString();
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function extractTagText(xml: string, localName: string): string | null {
  const re = new RegExp(`<(?:[a-z0-9_-]+:)?${localName}\\b[^>]*>([\\s\\S]*?)<\\/(?:[a-z0-9_-]+:)?${localName}>`, "i");
  const m = re.exec(xml);
  return m?.[1]?.trim() ?? null;
}

function extractTagBlock(xml: string, localName: string): string | null {
  const re = new RegExp(`<(?:[a-z0-9_-]+:)?${localName}\\b[^>]*>[\\s\\S]*?<\\/(?:[a-z0-9_-]+:)?${localName}>`, "i");
  const m = re.exec(xml);
  return m?.[0] ?? null;
}

export function validateSamlResponse(params: {
  samlResponseBase64: string;
  expectedIssuer: string;
  expectedRecipient: string;
  certificatePem: string;
  now?: Date;
}): SamlAssertionResult {
  let xml: string;
  try {
    xml = Buffer.from(params.samlResponseBase64, "base64").toString("utf8");
  } catch {
    throw new SamlValidationError("Invalid base64 SAMLResponse");
  }

  const issuer = extractTagText(xml, "Issuer");
  if (!issuer || issuer !== params.expectedIssuer) {
    throw new SamlValidationError("SAML Issuer mismatch or missing");
  }

  const recipientMatch = /\bRecipient="([^"]+)"/i.exec(xml);
  if (recipientMatch?.[1] && recipientMatch[1] !== params.expectedRecipient) {
    throw new SamlValidationError("SAML Recipient mismatch");
  }

  const notOnOrAfterMatch = /\bNotOnOrAfter="([^"]+)"/i.exec(xml);
  if (notOnOrAfterMatch?.[1]) {
    const exp = Date.parse(notOnOrAfterMatch[1]);
    const nowMs = (params.now ?? new Date()).getTime();
    if (!Number.isFinite(exp) || nowMs > exp) {
      throw new SamlValidationError("SAML assertion expired");
    }
  }

  const signedInfo = extractTagBlock(xml, "SignedInfo");
  const sigValue = extractTagText(xml, "SignatureValue")?.replace(/\s+/g, "");
  if (!signedInfo || !sigValue || !params.certificatePem.trim()) {
    throw new SamlValidationError("Missing SAML XML signature or IdP certificate");
  }

  const verifier = crypto.createVerify("RSA-SHA256");
  verifier.update(signedInfo, "utf8");
  let validSig = false;
  try {
    validSig = verifier.verify(params.certificatePem, Buffer.from(sigValue, "base64"));
  } catch {
    validSig = false;
  }
  if (!validSig) {
    throw new SamlValidationError("Invalid SAML XML signature");
  }

  const nameId = extractTagText(xml, "NameID");
  if (!nameId) {
    throw new SamlValidationError("SAML assertion missing NameID");
  }

  const emailAttr =
    /<(?:[a-z0-9_-]+:)?Attribute\b[^>]*Name="(?:email|http:\/\/schemas\.xmlsoap\.org\/ws\/2005\/05\/identity\/claims\/emailaddress)"[^>]*>[\s\S]*?<(?:[a-z0-9_-]+:)?AttributeValue[^>]*>([^<]+)<\//i.exec(
      xml,
    )?.[1]?.trim() ?? nameId;

  const nameAttr =
    /<(?:[a-z0-9_-]+:)?Attribute\b[^>]*Name="(?:name|displayName|http:\/\/schemas\.xmlsoap\.org\/ws\/2005\/05\/identity\/claims\/name)"[^>]*>[\s\S]*?<(?:[a-z0-9_-]+:)?AttributeValue[^>]*>([^<]+)<\//i.exec(
      xml,
    )?.[1]?.trim() ?? emailAttr.split("@")[0] ?? "SAML User";

  return {
    nameId,
    email: emailAttr,
    name: nameAttr,
    issuer,
  };
}
