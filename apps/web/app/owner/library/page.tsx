import { LibraryTable } from "@/components/owner/library-table";
import { createDbClient, libraryItem } from "@harvey/db";
import { asc } from "drizzle-orm";
import type { LibraryItem as LibraryItemType } from "@/lib/owner/types";

export default async function LibraryPage() {
  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const rows = await db.select().from(libraryItem).orderBy(asc(libraryItem.createdAt));
  const items: LibraryItemType[] = rows.map((row) => ({
    id: row.id,
    name: row.title,
    kind: row.kind as LibraryItemType["kind"],
    status: "draft",
    version: "1.0",
    publishedScope: "all",
    publishedRef: "All tenants",
    updatedBy: "Published by workspace",
    updatedAt: row.updatedAt.toISOString(),
    description: row.body.slice(0, 160),
    versions: [{
      version: "1.0",
      at: row.updatedAt.toISOString(),
      note: "Created from workspace library",
    }],
  }));
  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <h1 className="ad-title">Workflow &amp; prompt library</h1>
          <p className="ad-subtitle">
            Publish workflows, prompts, playbooks and templates to all tenants,
            a plan or a single tenant. Every publish and rollback is versioned
            and audited.
          </p>
        </div>
      </div>
      <LibraryTable initialRows={items} />
    </main>
  );
}
