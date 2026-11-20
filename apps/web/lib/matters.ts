import { createClient } from "@/lib/api-client";

const api = createClient();

export async function createMatter(data: {
  name: string;
  client: string;
  number: string;
  status?: string;
  leadUserId?: string;
}) {
  const response = await api.post("/matters", data);
  return response.json();
}
