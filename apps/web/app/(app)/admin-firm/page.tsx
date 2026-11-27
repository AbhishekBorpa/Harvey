"use client";

import * as React from "react";
import Link from "next/link";

type AnalyticsSnapshot = {
  workspaceName: string;
  seatsTotal: number;
  seatsActive: number;
  adoptionRatePct: number;
  features: {
    assistantMessages: number;
    threads: number;
    documents: number;
    reviewTables: number;
    agentAndWorkflowRuns: number;
    citeChecks: number;
    factGraphNodes: number;
    memories: number;
  };
  powerUsers: Array<{
    id: string;
    name: string;
    email: string;
    eventCount: number;
  }>;
  underusedUsers: Array<{
    id: string;
    name: string;
    email: string;
  }>;
  groupAdoption: Array<{
    id: string;
    name: string;
    source: string;
    memberCount: number;
    eventCount: number;
  }>;
  roi: {
    totalAutomatedTasks: number;
    hourlyRateUsd: number;
    minutesPerTask: number;
    estimatedHoursSaved: number;
    estimatedValueSavedUsd: number;
  };
};

const QUICK_QUESTIONS = [
  "Who are our top power users?",
  "Which groups have the lowest adoption?",
  "What is our estimated ROI?",
];

export default function AdminFirmDashboardPage() {
  const [analytics, setAnalytics] = React.useState<AnalyticsSnapshot | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [hourlyRate, setHourlyRate] = React.useState(450);
  const [minutesPerTask, setMinutesPerTask] = React.useState(18);
  const [question, setQuestion] = React.useState("");
  const [queryAnswer, setQueryAnswer] = React.useState<string | null>(null);
  const [querying, setQuerying] = React.useState(false);

  const loadAnalytics = React.useCallback(async (rate = hourlyRate, mins = minutesPerTask) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/analytics?hourlyRateUsd=${rate}&minutesPerTask=${mins}`,
        { credentials: "include", cache: "no-store" },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Failed to load Command Center analytics.");
      setAnalytics(data.analytics as AnalyticsSnapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load analytics.");
    } finally {
      setLoading(false);
    }
  }, [hourlyRate, minutesPerTask]);

  React.useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const askQuestion = async (qText?: string) => {
    const prompt = (qText ?? question).trim();
    if (!prompt) return;
    setQuestion(prompt);
    setQuerying(true);
    try {
      const res = await fetch("/api/admin/analytics/query", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: prompt,
          hourlyRateUsd: hourlyRate,
          minutesPerTask,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Query failed.");
      setQueryAnswer(data.answer as string);
    } catch (err) {
      setQueryAnswer(err instanceof Error ? err.message : "Query failed.");
    } finally {
      setQuerying(false);
    }
  };

  const featureBars = analytics
    ? [
        { label: "Assistant queries", count: analytics.features.assistantMessages },
        { label: "Vault documents", count: analytics.features.documents },
        { label: "Fact Graph nodes", count: analytics.features.factGraphNodes },
        { label: "Agent & Workflow runs", count: analytics.features.agentAndWorkflowRuns },
        { label: "Review Tables", count: analytics.features.reviewTables },
        { label: "Cite Checks", count: analytics.features.citeChecks },
        { label: "Harvey Memories", count: analytics.features.memories },
      ]
    : [];
  const maxFeatureCount = Math.max(1, ...featureBars.map((f) => f.count));

  return (
    <main className="min-h-screen p-32 max-w-[1220px]">
      <div className="flex flex-wrap items-end justify-between gap-16 mb-24">
        <div>
          <h1 className="text-[26.5px] font-semibold text-ink m-0">Command Center</h1>
          <p className="text-[13.5px] text-meta m-0 mt-4">
            Firm adoption analytics, ROI tracking, power-user insights, and governance controls.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-10">
          <label className="flex items-center gap-6 text-[12px] text-meta">
            Hourly rate ($)
            <input
              type="number"
              min={50}
              max={2500}
              value={hourlyRate}
              onChange={(e) => setHourlyRate(Number(e.target.value) || 450)}
              className="w-[76px] h-[30px] px-8 rounded-8 border border-line bg-white text-ink text-[12.5px]"
            />
          </label>
          <label className="flex items-center gap-6 text-[12px] text-meta">
            Min/task
            <input
              type="number"
              min={1}
              max={240}
              value={minutesPerTask}
              onChange={(e) => setMinutesPerTask(Number(e.target.value) || 18)}
              className="w-[64px] h-[30px] px-8 rounded-8 border border-line bg-white text-ink text-[12.5px]"
            />
          </label>
          <button
            type="button"
            onClick={() => void loadAnalytics(hourlyRate, minutesPerTask)}
            className="h-[30px] px-12 rounded-6 border border-line bg-white text-[12px] font-medium text-ink hover:bg-card cursor-pointer"
          >
            Recalculate ROI
          </button>
        </div>
      </div>

      {/* Admin quick navigation */}
      <div className="grid grid-cols-5 gap-12 mb-24">
        {[
          { label: "Users", href: "/admin-firm/users" },
          { label: "Groups", href: "/admin-firm/groups" },
          { label: "Matters", href: "/admin-firm/matters" },
          { label: "Connectors", href: "/admin-firm/connectors" },
          { label: "Audit log", href: "/admin-firm/audit" },
        ].map((c) => (
          <Link
            key={c.label}
            href={c.href}
            className="block border border-line rounded-10 p-14 bg-white hover:bg-card no-underline"
          >
            <span className="text-[13px] font-medium text-ink">{c.label}</span>
          </Link>
        ))}
      </div>

      {loading && <p className="text-[13px] text-meta">Loading Command Center analytics…</p>}
      {error && (
        <p className="text-[13px] text-red border border-line bg-cell-badge-error-bg rounded-8 p-12" role="alert">
          {error}
        </p>
      )}

      {analytics && (
        <div className="flex flex-col gap-20">
          {/* KPI Summary Row */}
          <div className="grid grid-cols-4 gap-12">
            <div className="border border-line rounded-10 bg-white p-16">
              <div className="text-[11.5px] text-meta">Active seats</div>
              <div className="text-[22px] font-semibold text-ink mt-4">
                {analytics.seatsActive} <span className="text-[13px] font-normal text-meta">/ {analytics.seatsTotal}</span>
              </div>
              <div className="text-[11.5px] text-green mt-4">{analytics.adoptionRatePct}% active usage</div>
            </div>
            <div className="border border-line rounded-10 bg-white p-16">
              <div className="text-[11.5px] text-meta">Automated tasks</div>
              <div className="text-[22px] font-semibold text-ink mt-4">
                {analytics.roi.totalAutomatedTasks.toLocaleString()}
              </div>
              <div className="text-[11.5px] text-meta mt-4">Across Assistant, Vault &amp; Agents</div>
            </div>
            <div className="border border-line rounded-10 bg-white p-16">
              <div className="text-[11.5px] text-meta">Estimated hours saved</div>
              <div className="text-[22px] font-semibold text-ink mt-4">
                {analytics.roi.estimatedHoursSaved.toLocaleString()} hrs
              </div>
              <div className="text-[11.5px] text-meta mt-4">{analytics.roi.minutesPerTask} min saved / task</div>
            </div>
            <div className="border border-line rounded-10 bg-white p-16">
              <div className="text-[11.5px] text-meta">Estimated value saved</div>
              <div className="text-[22px] font-semibold text-green mt-4">
                ${analytics.roi.estimatedValueSavedUsd.toLocaleString()}
              </div>
              <div className="text-[11.5px] text-meta mt-4">At ${analytics.roi.hourlyRateUsd}/hr blended rate</div>
            </div>
          </div>

          {/* Natural-Language Usage Q&A */}
          <div className="border border-line rounded-10 bg-white p-16 flex flex-col gap-10">
            <div className="flex items-center justify-between flex-wrap gap-8">
              <h2 className="text-[13.5px] font-semibold text-ink m-0">Ask Command Center about usage &amp; ROI</h2>
              <div className="flex flex-wrap gap-6">
                {QUICK_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void askQuestion(q)}
                    className="h-[26px] px-10 rounded-6 border border-line bg-card text-[11.5px] text-ink2 hover:text-ink cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-8">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void askQuestion();
                }}
                placeholder="Ask a question about power users, group adoption, or ROI…"
                className="flex-1 h-[34px] px-12 rounded-8 border border-line bg-card text-[13px] text-ink outline-none focus:border-ink"
              />
              <button
                type="button"
                onClick={() => void askQuestion()}
                disabled={querying || !question.trim()}
                className="h-[34px] px-14 rounded-6 bg-ink text-white text-[12.5px] font-medium hover:bg-hover-dark disabled:opacity-60 cursor-pointer"
              >
                {querying ? "Querying…" : "Ask"}
              </button>
            </div>
            {queryAnswer && (
              <pre className="m-0 rounded-8 border border-line bg-card p-12 font-sans text-[12.5px] text-ink whitespace-pre-wrap leading-[1.5]">
                {queryAnswer}
              </pre>
            )}
          </div>

          {/* Feature Adoption + Power Users + Group Adoption */}
          <div className="grid grid-cols-3 gap-12">
            <div className="border border-line rounded-10 bg-white p-16">
              <h2 className="text-[13.5px] font-semibold text-ink m-0 mb-12">Feature adoption</h2>
              <div className="flex flex-col gap-10">
                {featureBars.map((f) => (
                  <div key={f.label} className="flex flex-col gap-4">
                    <div className="flex justify-between text-[12px]">
                      <span className="text-ink2">{f.label}</span>
                      <span className="font-semibold text-ink">{f.count}</span>
                    </div>
                    <div className="h-[6px] rounded-full bg-fill overflow-hidden">
                      <div
                        className="h-full rounded-full bg-ink"
                        style={{ width: `${Math.max(4, Math.round((f.count / maxFeatureCount) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="border border-line rounded-10 bg-white p-16">
              <h2 className="text-[13.5px] font-semibold text-ink m-0 mb-12">Power users</h2>
              {analytics.powerUsers.length === 0 ? (
                <p className="text-[12px] text-meta m-0">No activity recorded yet.</p>
              ) : (
                <div className="divide-y divide-line">
                  {analytics.powerUsers.slice(0, 6).map((u) => (
                    <div key={u.id} className="py-8 flex items-center justify-between gap-8">
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-medium text-ink truncate">{u.name}</div>
                        <div className="text-[11px] text-meta truncate">{u.email}</div>
                      </div>
                      <span className="text-[12px] font-semibold text-ink shrink-0">{u.eventCount} events</span>
                    </div>
                  ))}
                </div>
              )}
              {analytics.underusedUsers.length > 0 && (
                <p className="text-[11.5px] text-amber m-0 mt-12">
                  {analytics.underusedUsers.length} active seat(s) with 0 recorded events.
                </p>
              )}
            </div>

            <div className="border border-line rounded-10 bg-white p-16">
              <h2 className="text-[13.5px] font-semibold text-ink m-0 mb-12">Practice &amp; team groups</h2>
              {analytics.groupAdoption.length === 0 ? (
                <p className="text-[12px] text-meta m-0">No groups configured yet.</p>
              ) : (
                <div className="divide-y divide-line">
                  {analytics.groupAdoption.slice(0, 6).map((g) => (
                    <div key={g.id} className="py-8 flex items-center justify-between gap-8">
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-medium text-ink truncate">{g.name}</div>
                        <div className="text-[11px] text-meta">
                          {g.memberCount} members · {g.source}
                        </div>
                      </div>
                      <span className="text-[12px] font-semibold text-ink shrink-0">{g.eventCount} events</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
