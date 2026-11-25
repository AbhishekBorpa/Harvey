"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { TenantActions } from "@/components/owner/tenant-actions";
import { TenantStatusPill } from "@/components/owner/status-pill";
import { formatDate, formatNumber } from "@/lib/owner/format";
import type { Tenant, TenantStatus } from "@/lib/owner/types";

type SortKey = "usage" | "created" | "plan" | "name";

const statuses: Array<{ value: TenantStatus | "all"; label: string }> = [
  { value: "all", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "trial", label: "Trial" },
  { value: "suspended", label: "Suspended" },
  { value: "archived", label: "Archived" },
];

export function TenantsTable({ tenants }: { tenants: Tenant[] }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<TenantStatus | "all">("all");
  const [sort, setSort] = useState<SortKey>("usage");

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = tenants.filter((tenant) => {
      const matchesQuery =
        !query ||
        tenant.name.toLowerCase().includes(query) ||
        tenant.slug.includes(query) ||
        tenant.region.includes(query);
      const matchesStatus = status === "all" || tenant.status === status;
      return matchesQuery && matchesStatus;
    });
    return [...filtered].sort((a, b) => {
      if (sort === "usage") return b.runs30d - a.runs30d;
      if (sort === "created") return b.createdAt.localeCompare(a.createdAt);
      if (sort === "plan") return a.plan.localeCompare(b.plan);
      return a.name.localeCompare(b.name);
    });
  }, [tenants, search, status, sort]);

  return (
    <>
      <div className="ad-filter-bar">
        <input
          className="ad-filter-input w-[260px]"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search tenants"
          aria-label="Search tenants"
        />
        <select
          className="ad-filter-select"
          value={status}
          onChange={(event) => setStatus(event.target.value as TenantStatus | "all")}
          aria-label="Filter by status"
        >
          {statuses.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>

      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead>
            <tr>
              <th className="ad-th">Tenant</th>
              <th className="ad-th">Plan</th>
              <th className="ad-th">Region</th>
              <th className="ad-th ad-th-num">Seats</th>
              <th className="ad-th ad-th-num">Documents</th>
              <th className="ad-th ad-th-num">Runs 30d</th>
              <th className="ad-th">Status</th>
              <th className="ad-th">Last admin action</th>
              <th className="ad-th"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td className="ad-td" colSpan={9}>
                  <div className="py-16 text-center text-[12.5px] text-ink2">
                    No tenants match these filters.
                  </div>
                </td>
              </tr>
            ) : (
              rows.map((tenant) => (
                <tr
                  key={tenant.id}
                  className={`ad-tr ${tenant.status === "suspended" ? "ad-row-alert" : ""}`}
                >
                  <td className="ad-td">
                    <Link href={`/tenants/${tenant.id}`} className="ad-identity hover:text-blue">
                      {tenant.name}
                    </Link>
                    <div className="ad-meta-line">{tenant.slug} · created {formatDate(tenant.createdAt)}</div>
                  </td>
                  <td className="ad-td">{tenant.plan}</td>
                  <td className="ad-td"><span className="ad-code">{tenant.region}</span></td>
                  <td className="ad-td ad-td-num">{formatNumber(tenant.seatsUsed)} / {formatNumber(tenant.seatsLimit)}</td>
                  <td className="ad-td ad-td-num">{formatNumber(tenant.documents)}</td>
                  <td className="ad-td ad-td-num">{formatNumber(tenant.runs30d)}</td>
                  <td className="ad-td"><TenantStatusPill status={tenant.status} /></td>
                  <td className="ad-td">{tenant.lastAdminAction}</td>
                  <td className="ad-td"><TenantActions tenant={tenant} /></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="ad-table-footer">
        <span>Showing {rows.length} of {tenants.length} tenants</span>
        <label className="flex items-center gap-8">
          <span>Sort by</span>
          <select
            className="ad-filter-select h-28"
            value={sort}
            onChange={(event) => setSort(event.target.value as SortKey)}
            aria-label="Sort tenants"
          >
            <option value="usage">Usage</option>
            <option value="created">Created</option>
            <option value="plan">Plan</option>
            <option value="name">Name</option>
          </select>
        </label>
      </div>
    </>
  );
}