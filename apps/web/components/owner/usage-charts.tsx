"use client";

import { useMemo, useState } from "react";
import { BarChart, LineChart, type ChartPoint } from "@/components/owner/charts";
import { formatMoney, formatNumber } from "@/lib/owner/format";
import type { SpendRow } from "@/lib/owner/types";

/** Deterministic pseudo-random daily shape so fixtures render reproducibly. */
function dailySpend(base: number, seed: string): ChartPoint[] {
  const points: ChartPoint[] = [];
  let total = 0;
  for (let day = 1; day <= 30; day += 1) {
    const wave = ((day * 7 + seed.length * 3) % 13) / 13;
    const value = Math.round(base * (0.6 + wave * 0.8));
    total += value;
    points.push({ label: day % 5 === 0 ? String(day) : "", value });
  }
  // Normalise so the sum matches the reported 30-day spend.
  if (total > 0) {
    const scale = base * 30 / total;
    let running = 0;
    return points.map((point, index) => {
      const value = index === points.length - 1
        ? Math.round(base * 30 - running)
        : Math.round(point.value * scale);
      running += value;
      return { ...point, value };
    });
  }
  return points;
}

export function UsageCharts({ rows }: { rows: SpendRow[] }) {
  const first = rows.find((row) => row.cap > 0) ?? rows[0];
  const [tenantId, setTenantId] = useState(first?.tenantId ?? "");
  const row = rows.find((item) => item.tenantId === tenantId) ?? first;

  const daily = useMemo(() => dailySpend((row?.spent ?? 0) / 30, row?.tenantName ?? ""), [row]);
  const cumulative = useMemo(() => {
    let running = 0;
    return daily.map((point) => {
      running += point.value;
      return { label: point.label, value: running };
    }).filter((_, index) => index % 5 === 4 || index === daily.length - 1);
  }, [daily]);

  if (!row) return null;

  const cap = row.cap;
  const percent = cap ? Math.round((row.spent / cap) * 100) : 0;

  return (
    <section className="mt-32">
      <div className="ad-section-head mt-0 flex items-center justify-between">
        <span>Burn-down · last 30 days</span>
        <label className="flex items-center gap-8 text-[11.5px] text-meta">
          Tenant
          <select className="ad-filter-select h-28" value={tenantId} onChange={(event) => setTenantId(event.target.value)}>
            {rows.filter((item) => item.cap > 0).map((item) => (
              <option key={item.tenantId} value={item.tenantId}>{item.tenantName}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-12">
        <div className="ad-kv-card">
          <h3 className="ad-kv-title">Daily model spend</h3>
          <BarChart data={daily} height={140} tone="fill-green" />
        </div>
        <div className="ad-kv-card">
          <h3 className="ad-kv-title">Cumulative vs cap</h3>
          <LineChart data={cumulative} height={140} tone="stroke-blue" valueFormat={(value) => formatMoney(value)} />
          <div className="mt-8 flex items-center justify-between text-[11.5px] text-meta">
            <span>Cap {formatMoney(cap)}</span>
            <span>{percent}% used · forecast {formatMoney(row.forecast)}</span>
          </div>
        </div>
      </div>

      <p className="mt-12 text-[11.5px] text-meta">
        Forecast is a 30-day projection at the current run rate. Warning at 80%
        of cap, hard stop at 100%. {formatNumber(daily.reduce((sum, point) => sum + point.value, 0))} USD
        observed in the period shown.
      </p>
    </section>
  );
}