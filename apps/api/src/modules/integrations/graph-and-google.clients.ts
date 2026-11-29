export interface ExternalSearchHit {
  id: string;
  title: string;
  snippet: string;
  url?: string;
}

async function fetchJson(url: string, init: RequestInit, timeoutMs = 5000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) {
      throw new Error(`External API returned HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function searchMicrosoftTeams(accessToken: string, query: string): Promise<ExternalSearchHit[]> {
  const data = (await fetchJson("https://graph.microsoft.com/v1.0/search/query", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      requests: [
        {
          entityTypes: ["chatMessage"],
          query: { queryString: query.slice(0, 200) },
          from: 0,
          size: 5,
        },
      ],
    }),
  })) as {
    value?: Array<{
      hitsContainers?: Array<{
        hits?: Array<{ hitId?: string; summary?: string; resource?: { subject?: string; webUrl?: string } }>;
      }>;
    }>;
  };

  const hits = data.value?.[0]?.hitsContainers?.[0]?.hits ?? [];
  return hits.map((h, i) => ({
    id: h.hitId ?? `teams-${i}`,
    title: h.resource?.subject ?? "Microsoft Teams Message",
    snippet: h.summary ?? "",
    url: h.resource?.webUrl,
  }));
}

export async function searchMicrosoftDrive(
  accessToken: string,
  query: string,
  source: "onedrive" | "sharepoint",
): Promise<ExternalSearchHit[]> {
  const queryString = source === "sharepoint" ? `${query.slice(0, 180)} path:"sharepoint"` : query.slice(0, 200);
  const data = (await fetchJson("https://graph.microsoft.com/v1.0/search/query", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      requests: [
        {
          entityTypes: ["driveItem"],
          query: { queryString },
          from: 0,
          size: 5,
        },
      ],
    }),
  })) as {
    value?: Array<{
      hitsContainers?: Array<{
        hits?: Array<{ hitId?: string; summary?: string; resource?: { name?: string; webUrl?: string } }>;
      }>;
    }>;
  };

  const hits = data.value?.[0]?.hitsContainers?.[0]?.hits ?? [];
  return hits.map((h, i) => ({
    id: h.hitId ?? `${source}-${i}`,
    title: h.resource?.name ?? `${source === "sharepoint" ? "SharePoint" : "OneDrive"} File`,
    snippet: h.summary ?? "",
    url: h.resource?.webUrl,
  }));
}

export async function searchMicrosoftMail(accessToken: string, query: string): Promise<ExternalSearchHit[]> {
  const escaped = query.slice(0, 120).replace(/"/g, "");
  const url = `https://graph.microsoft.com/v1.0/me/messages?$search="${encodeURIComponent(escaped)}"&$top=5&$select=id,subject,bodyPreview,webLink`;
  const data = (await fetchJson(url, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
  })) as { value?: Array<{ id?: string; subject?: string; bodyPreview?: string; webLink?: string }> };

  return (data.value ?? []).map((m, i) => ({
    id: m.id ?? `outlook-${i}`,
    title: m.subject ?? "Outlook Message",
    snippet: m.bodyPreview ?? "",
    url: m.webLink,
  }));
}

export async function searchGoogleGmail(accessToken: string, query: string): Promise<ExternalSearchHit[]> {
  const url = `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${encodeURIComponent(query.slice(0, 150))}&maxResults=5`;
  const data = (await fetchJson(url, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
  })) as { messages?: Array<{ id?: string; threadId?: string }> };

  const ids = (data.messages ?? []).slice(0, 5).map((m) => m.id).filter((id): id is string => Boolean(id));
  const results: ExternalSearchHit[] = [];
  for (const id of ids) {
    const msg = (await fetchJson(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=metadata&metadataHeaders=Subject`,
      { headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" } },
    )) as { id?: string; snippet?: string; payload?: { headers?: Array<{ name?: string; value?: string }> } };
    const subject = msg.payload?.headers?.find((h) => h.name?.toLowerCase() === "subject")?.value ?? "Gmail Message";
    results.push({
      id: msg.id ?? id,
      title: subject,
      snippet: msg.snippet ?? "",
    });
  }
  return results;
}

export async function searchGoogleDrive(accessToken: string, query: string): Promise<ExternalSearchHit[]> {
  const safe = query.slice(0, 120).replace(/'/g, "\\'");
  const q = encodeURIComponent(`fullText contains '${safe}' and trashed = false`);
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=5&fields=files(id,name,mimeType,description,webViewLink)`;
  const data = (await fetchJson(url, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
  })) as { files?: Array<{ id?: string; name?: string; description?: string; webViewLink?: string }> };

  return (data.files ?? []).map((f, i) => ({
    id: f.id ?? `gdrive-${i}`,
    title: f.name ?? "Google Drive File",
    snippet: f.description ?? f.name ?? "",
    url: f.webViewLink,
  }));
}

export function buildWordAddinManifest(appUrl: string): string {
  const base = appUrl.replace(/\/$/, "");
  return `<?xml version="1.0" encoding="UTF-8"?>
<OfficeApp xmlns="http://schemas.microsoft.com/office/appforoffice/1.1"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:type="TaskPaneApp">
  <Id>9d4e3f21-6c8b-4a91-b2f0-1234567890ab</Id>
  <Version>1.0.0.0</Version>
  <ProviderName>Harvey Legal AI</ProviderName>
  <DefaultLocale>en-US</DefaultLocale>
  <DisplayName DefaultValue="Harvey for Word" />
  <Description DefaultValue="Draft, review, and cite-check legal documents in Microsoft Word." />
  <Hosts>
    <Host Name="Document" />
  </Hosts>
  <DefaultSettings>
    <SourceLocation DefaultValue="${base}/word-addin" />
  </DefaultSettings>
  <Permissions>ReadWriteDocument</Permissions>
</OfficeApp>
`;
}
