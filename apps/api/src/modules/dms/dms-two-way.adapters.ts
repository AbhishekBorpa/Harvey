import crypto from "node:crypto";

export type DmsTwoWayProvider = "imanage" | "netdocuments";

export interface DmsRemoteDocument {
  externalId: string;
  name: string;
  mime: string;
  content: string;
  externalVersion: string;
  hash: string;
}

export interface DmsExternalAclEntry {
  externalPrincipal: string;
  principalType: "user" | "group";
  role: "read" | "write" | "admin";
}

export interface PushDocumentInput {
  externalId?: string;
  matterExternalId?: string;
  name: string;
  content: string;
  expectedExternalVersion?: string;
}

export interface PushDocumentResult {
  externalId: string;
  externalVersion: string;
  hash: string;
}

export class DmsAdapterNotConfiguredError extends Error {
  constructor(
    public readonly provider: DmsTwoWayProvider,
    public readonly missingConfig: string,
  ) {
    super(`DMS provider "${provider}" is not configured (missing ${missingConfig})`);
    this.name = "DmsAdapterNotConfiguredError";
  }
}

export interface DmsTwoWayAdapter {
  readonly provider: DmsTwoWayProvider;
  isConfigured(): boolean;
  pullChanges(since?: string): Promise<DmsRemoteDocument[]>;
  pushDocument(input: PushDocumentInput): Promise<PushDocumentResult>;
  fetchAcls(externalMatterOrDocId: string): Promise<DmsExternalAclEntry[]>;
}

export function mapDmsRoleToMatterLevel(role: "read" | "write" | "admin"): "view" | "edit" | "manage" {
  if (role === "admin") return "manage";
  if (role === "write") return "edit";
  return "view";
}

async function fetchJsonWithTimeout(url: string, init: RequestInit, timeoutMs = 6000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) {
      throw new Error(`DMS upstream returned HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function sha256(text: string): string {
  return crypto.createHash("sha256").update(text, "utf8").digest("hex");
}

/**
 * Fail-closed two-way adapter for iManage Work.
 * Requires IMANAGE_API_URL and IMANAGE_ACCESS_TOKEN.
 */
export class IManageAdapter implements DmsTwoWayAdapter {
  readonly provider: DmsTwoWayProvider = "imanage";

  private config() {
    const baseUrl = process.env["IMANAGE_API_URL"]?.trim();
    const token = process.env["IMANAGE_ACCESS_TOKEN"]?.trim();
    return { baseUrl, token };
  }

  isConfigured(): boolean {
    const { baseUrl, token } = this.config();
    return Boolean(baseUrl && token);
  }

  private requireConfig() {
    const { baseUrl, token } = this.config();
    if (!baseUrl || !token) {
      throw new DmsAdapterNotConfiguredError("imanage", "IMANAGE_API_URL and IMANAGE_ACCESS_TOKEN");
    }
    return { baseUrl: baseUrl.replace(/\/$/, ""), token };
  }

  async pullChanges(since?: string): Promise<DmsRemoteDocument[]> {
    const { baseUrl, token } = this.requireConfig();
    const qs = since ? `?since=${encodeURIComponent(since)}` : "";
    const json = (await fetchJsonWithTimeout(`${baseUrl}/api/v2/customers/1/documents${qs}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    })) as { data?: Array<{ id?: string; name?: string; version?: string | number; content?: string; summary?: string }> };

    return (json.data ?? []).map((d, i) => {
      const content = d.content ?? d.summary ?? "";
      return {
        externalId: d.id ?? `imanage-${i + 1}`,
        name: d.name ?? `iManage_Document_${i + 1}.txt`,
        mime: "text/plain",
        content,
        externalVersion: String(d.version ?? "1"),
        hash: sha256(content),
      };
    });
  }

  async pushDocument(input: PushDocumentInput): Promise<PushDocumentResult> {
    const { baseUrl, token } = this.requireConfig();
    const endpoint = input.externalId
      ? `${baseUrl}/api/v2/customers/1/documents/${encodeURIComponent(input.externalId)}/versions`
      : `${baseUrl}/api/v2/customers/1/documents`;
    const json = (await fetchJsonWithTimeout(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        name: input.name,
        content: input.content,
        matter_id: input.matterExternalId,
        expected_version: input.expectedExternalVersion,
      }),
    })) as { data?: { id?: string; version?: string | number } };

    return {
      externalId: json.data?.id ?? input.externalId ?? crypto.randomUUID(),
      externalVersion: String(json.data?.version ?? "1"),
      hash: sha256(input.content),
    };
  }

  async fetchAcls(externalMatterOrDocId: string): Promise<DmsExternalAclEntry[]> {
    const { baseUrl, token } = this.requireConfig();
    const json = (await fetchJsonWithTimeout(
      `${baseUrl}/api/v2/customers/1/matters/${encodeURIComponent(externalMatterOrDocId)}/security`,
      { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } },
    )) as { data?: Array<{ principal?: string; type?: string; access?: string }> };

    return (json.data ?? [])
      .filter((e) => e.principal)
      .map((e) => ({
        externalPrincipal: e.principal!,
        principalType: e.type === "group" ? "group" : "user",
        role: e.access === "admin" ? "admin" : e.access === "write" ? "write" : "read",
      }));
  }
}

/**
 * Fail-closed two-way adapter for NetDocuments.
 * Requires NETDOCUMENTS_API_URL and NETDOCUMENTS_ACCESS_TOKEN.
 */
export class NetDocumentsAdapter implements DmsTwoWayAdapter {
  readonly provider: DmsTwoWayProvider = "netdocuments";

  private config() {
    const baseUrl = process.env["NETDOCUMENTS_API_URL"]?.trim();
    const token = process.env["NETDOCUMENTS_ACCESS_TOKEN"]?.trim();
    return { baseUrl, token };
  }

  isConfigured(): boolean {
    const { baseUrl, token } = this.config();
    return Boolean(baseUrl && token);
  }

  private requireConfig() {
    const { baseUrl, token } = this.config();
    if (!baseUrl || !token) {
      throw new DmsAdapterNotConfiguredError("netdocuments", "NETDOCUMENTS_API_URL and NETDOCUMENTS_ACCESS_TOKEN");
    }
    return { baseUrl: baseUrl.replace(/\/$/, ""), token };
  }

  async pullChanges(since?: string): Promise<DmsRemoteDocument[]> {
    const { baseUrl, token } = this.requireConfig();
    const qs = since ? `?since=${encodeURIComponent(since)}` : "";
    const json = (await fetchJsonWithTimeout(`${baseUrl}/v1/Search${qs}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    })) as { results?: Array<{ id?: string; name?: string; version?: string | number; text?: string }> };

    return (json.results ?? []).map((d, i) => {
      const content = d.text ?? "";
      return {
        externalId: d.id ?? `netdoc-${i + 1}`,
        name: d.name ?? `NetDocument_${i + 1}.txt`,
        mime: "text/plain",
        content,
        externalVersion: String(d.version ?? "1"),
        hash: sha256(content),
      };
    });
  }

  async pushDocument(input: PushDocumentInput): Promise<PushDocumentResult> {
    const { baseUrl, token } = this.requireConfig();
    const endpoint = input.externalId
      ? `${baseUrl}/v1/Document/${encodeURIComponent(input.externalId)}`
      : `${baseUrl}/v1/Document`;
    const json = (await fetchJsonWithTimeout(endpoint, {
      method: input.externalId ? "PUT" : "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        name: input.name,
        content: input.content,
        folder: input.matterExternalId,
        expectedVersion: input.expectedExternalVersion,
      }),
    })) as { id?: string; version?: string | number };

    return {
      externalId: json.id ?? input.externalId ?? crypto.randomUUID(),
      externalVersion: String(json.version ?? "1"),
      hash: sha256(input.content),
    };
  }

  async fetchAcls(externalMatterOrDocId: string): Promise<DmsExternalAclEntry[]> {
    const { baseUrl, token } = this.requireConfig();
    const json = (await fetchJsonWithTimeout(
      `${baseUrl}/v1/Document/${encodeURIComponent(externalMatterOrDocId)}/acl`,
      { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } },
    )) as { entries?: Array<{ principal?: string; kind?: string; role?: string }> };

    return (json.entries ?? [])
      .filter((e) => e.principal)
      .map((e) => ({
        externalPrincipal: e.principal!,
        principalType: e.kind === "group" ? "group" : "user",
        role: e.role === "admin" ? "admin" : e.role === "write" ? "write" : "read",
      }));
  }
}

const ADAPTERS: Record<DmsTwoWayProvider, DmsTwoWayAdapter> = {
  imanage: new IManageAdapter(),
  netdocuments: new NetDocumentsAdapter(),
};

export function getDmsTwoWayAdapter(provider: DmsTwoWayProvider): DmsTwoWayAdapter {
  return ADAPTERS[provider];
}

export function verifyDmsWebhookSignature(
  provider: DmsTwoWayProvider,
  rawBody: string,
  signatureHeader: string | undefined,
): boolean {
  const secret =
    provider === "imanage"
      ? process.env["IMANAGE_WEBHOOK_SECRET"]?.trim()
      : process.env["NETDOCUMENTS_WEBHOOK_SECRET"]?.trim();
  if (!secret || !signatureHeader) return false;

  const expected = crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  const provided = signatureHeader.replace(/^sha256=/i, "").trim();
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
