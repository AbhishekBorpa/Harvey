import { ReleaseGating } from "@/components/release-gating";

export default function ReleaseGatingPage() {
  return (
    <main className="ad-page">
      <div className="ad-page-head">
        <div>
          <h1 className="ad-title">Release gating</h1>
          <p className="ad-subtitle">
            Hold a release back for specific tenants or regions. Gated releases
            stay out of those tenants regardless of rollout.
          </p>
        </div>
      </div>
      <ReleaseGating />
    </main>
  );
}
