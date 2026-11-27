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
      document?: {
        getSelectedDataAsync?: (
          coercionType: string,
          cb: (res: { status: string; value?: string }) => void,
        ) => void;
        setSelectedDataAsync?: (
          data: string,
          options: { coercionType: string },
          cb?: (res: { status: string }) => void,
        ) => void;
      };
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

export async function getSelectedWordText(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  const doc = (window as unknown as OfficeGlobal).Office?.context?.document;
  if (!doc?.getSelectedDataAsync) return null;
  return new Promise((resolve) => {
    doc.getSelectedDataAsync!("text", (res) => {
      resolve(res.status === "succeeded" ? (res.value ?? "") : null);
    });
  });
}

export async function insertWordText(text: string): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const doc = (window as unknown as OfficeGlobal).Office?.context?.document;
  if (!doc?.setSelectedDataAsync) return false;
  return new Promise((resolve) => {
    doc.setSelectedDataAsync!(text, { coercionType: "text" }, (res) => {
      resolve(res.status === "succeeded");
    });
  });
}

export async function getActiveOutlookEmail(): Promise<{
  subject: string;
  sender: string;
  body: string;
} | null> {
  if (typeof window === "undefined") return null;
  const item = (window as unknown as OfficeGlobal).Office?.context?.mailbox?.item;
  if (!item?.body?.getAsync) return null;
  return new Promise((resolve) => {
    item.body!.getAsync("text", (res) => {
      if (res.status !== "succeeded") {
        resolve(null);
        return;
      }
      resolve({
        subject: item.subject ?? "",
        sender: item.from?.emailAddress ?? item.from?.displayName ?? "",
        body: res.value ?? "",
      });
    });
  });
}
