"use client";

import * as React from "react";

export interface Me {
  userId: string;
  email: string;
  name: string;
  role: string;
  workspaceId: string;
  workspaceName: string;
  region: string;
}

/** Loads the current user + workspace name from the BFF. */
export function useMe() {
  const [me, setMe] = React.useState<Me | null>(null);
  React.useEffect(() => {
    fetch("/api/me", { credentials: "include", cache: "no-store" })
      .then(async (r) => (r.ok ? r.json() : null))
      .then((data) => { if (data?.workspaceId) setMe(data as Me); })
      .catch(() => {});
  }, []);
  return me;
}
