"use client";

import Link from "next/link";
import { companies, properties } from "@/lib/data";
import { money } from "@/lib/format";
import { useTouches } from "@/lib/liveClient";
import { withTouches } from "@/lib/touches";

export function Kpis() {
  const touches = useTouches();
  const people = withTouches(touches).filter((c) => c.role !== "broker");
  const stale = people.filter((c) => c.daysSinceContact === null || c.daysSinceContact >= 60).length;
  const active = properties.filter((p) => p.status === "active");
  const tiles = [
    { label: "Listings tracked", value: String(properties.length), sub: `${active.length} active`, href: "/listings" },
    { label: "Active pipeline", value: money(active.reduce((a, p) => a + p.price, 0)), sub: "total asking", href: "/listings" },
    { label: "Owner companies", value: String(companies.filter((c) => c.kind !== "Brokerage").length), sub: "LLCs, LPs, trusts", href: "/crm" },
    { label: "Owner contacts gone cold", value: String(stale), sub: `of ${people.length}, no touch in 60+ days`, href: "/crm?tab=contacts", warn: true },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((t) => (
        <Link key={t.label} href={t.href} className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm hover:border-teal-300">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{t.label}</p>
          <p className={`mt-1 text-2xl font-semibold tabular-nums ${t.warn ? "text-rose-700" : "text-slate-900"}`} data-testid={t.warn ? "kpi-stale" : undefined}>
            {t.value}
          </p>
          <p className="text-xs text-slate-500">{t.sub}</p>
        </Link>
      ))}
    </div>
  );
}
