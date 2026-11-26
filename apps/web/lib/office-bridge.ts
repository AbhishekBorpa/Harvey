"use client";

export type OfficeHostInfo = {
  inOffice: boolean;
  host: "Word" | "Outlook" | "Web";
  platform: string;
};

type OfficeGlobal = {
  Office?: {
    context?: {
      host?: string;
      platform?: string;
      mailbox?: {
        item?: {
          subject?: string;
          from?: { emailAddress?: string; displayName?: string };
          body?: { getAsync: (type: string, cb: (res: { status: string; value?: string }) => void) => void };
        };
      };
    };
  };
};

export function detectOfficeHost(): OfficeHostInfo {
  if (typeof window === "undefined") {
    return { inOffice: false, host: "Web", platform: "Browser" };
  }
  const office = (window as unknown as OfficeGlobal).Office;
  const ctx = office?.context;
  if (!ctx) {
    return { inOffice: false, host: "Web", platform: "Browser" };
  }
  const hostRaw = String(ctx.host ?? "").toLowerCase();
  const host = hostRaw.includes("word") ? "Word" : hostRaw.includes("outlook") ? "Outlook" : "Web";
  return {
    inOffice: host !== "Web",
    host,
    platform: String(ctx.platform ?? "Office"),
  };
}
