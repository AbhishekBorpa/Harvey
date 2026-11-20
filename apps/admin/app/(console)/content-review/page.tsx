import { ReviewQueue } from "@/components/review-queue";

export default function ContentReviewPage() {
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
      <ReviewQueue />
    </main>
  );
}
