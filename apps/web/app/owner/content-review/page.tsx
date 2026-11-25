import { ReviewQueue } from "@/components/owner/review-queue";
import { createDbClient, contentReview, tenant } from "@harvey/db";
import { asc, eq } from "drizzle-orm";
import type { ReviewItem } from "@/lib/owner/types";

export default async function ContentReviewPage() {
  const db = createDbClient(process.env["DATABASE_URL"] ?? "postgresql://harvey:harvey@localhost:5433/harvey");
  const rows = await db.select().from(contentReview).leftJoin(tenant, eq(contentReview.tenantId, tenant.id)).orderBy(asc(contentReview.submittedAt));
  const initialRows: ReviewItem[] = rows.map(({ content_review: row, tenant: tenantRow }) => ({
    id: row.id,
    name: row.name,
    kind: row.kind as ReviewItem["kind"],
    submittedBy: row.submittedBy,
    tenant: tenantRow?.name ?? "Unknown tenant",
    flagReason: row.flagReason,
    status: row.status as ReviewItem["status"],
    submittedAt: row.submittedAt.toISOString(),
  }));
  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <h1 className="ad-title">Content review</h1>
          <p className="ad-subtitle">
            Workflows, prompts and agents submitted by tenants are reviewed
            before they can be shared firm-wide.
          </p>
        </div>
      </div>
      <ReviewQueue initialRows={initialRows} />
    </main>
  );
}
