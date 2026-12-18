"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { CITIES, companyById, PROPERTY_TYPES, properties, STATUSES } from "@/lib/data";
import { money, plural } from "@/lib/format";
import { useTouches } from "@/lib/liveClient";
import { withTouches } from "@/lib/touches";
import { Recency, RecLink, StatusBadge, TypeLabel } from "./ui";

const sel = "rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";

const FILTERS = ["q", "city", "type", "status", "units"] as const;
type Filter = (typeof FILTERS)[number];

const ALLOWED: Partial<Record<Filter, readonly string[]>> = { city: CITIES, type: PROPERTY_TYPES, status: STATUSES, units: ["10", "20", "30", "50"] };

function readFilters(params: URLSearchParams): Record<Filter, string> {
  const out = {} as Record<Filter, string>;
  for (const k of FILTERS) {
    const v = params.get(k) ?? "";
    out[k] = ALLOWED[k] && !ALLOWED[k]!.includes(v) ? "" : v.slice(0, 80);
  }
  return out;
}

/**
 * Filters live in the URL (?city=Austin&type=multifamily...) so a reload or a
 * shared link keeps them. React state is the source of truth while the page is
 * open; each change is mirrored to the URL synchronously with replaceState.
 */
export function ListingsTable() {
  const params = useSearchParams();
  const [f, setF] = useState(() => readFilters(new URLSearchParams(params.toString())));
  const setFilters = (patch: Partial<Record<Filter, string>>) => {
    setF((prev) => {
      const next = { ...prev, ...patch };
      const qs = new URLSearchParams(Object.entries(next).filter(([, v]) => v)).toString();
      window.history.replaceState(window.history.state, "", qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
      return next;
    });
  };
  const { q: text, city, type, status, units: minUnits } = f;
  const setText = (v: string) => setFilters({ q: v });
  const setCity = (v: string) => setFilters({ city: v });
  const setType = (v: string) => setFilters({ type: v });
  const setStatus = (v: string) => setFilters({ status: v });
  const setMinUnits = (v: string) => setFilters({ units: v });
  const touches = useTouches();
  const people = useMemo(() => withTouches(touches), [touches]);

  const lastOwnerTouch = (companyId: string): number | null => {
    const ds = people.filter((c) => c.companyId === companyId && c.daysSinceContact !== null).map((c) => c.daysSinceContact as number);
    return ds.length ? Math.min(...ds) : null;
  };

  const rows = properties.filter((p) => {
    const owner = companyById(p.ownerId)?.name ?? "";
    const t = text.trim().toLowerCase();
    return (
      (!t || `${p.address} ${p.zip} ${owner} ${p.id}`.toLowerCase().includes(t)) &&
      (!city || p.city === city) &&
      (!type || p.type === type) &&
      (!status || p.status === status) &&
      (!minUnits || p.units >= Number(minUnits))
    );
  });

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-end gap-2 border-b border-slate-100 p-3" role="search">
        <input aria-label="Search listings" placeholder="Search address, ZIP, owner..." value={text} onChange={(e) => setText(e.target.value)} className={`${sel} w-full sm:w-64`} />
        <select aria-label="City" value={city} onChange={(e) => setCity(e.target.value)} className={sel}>
          <option value="">All cities</option>
          {CITIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)} className={sel}>
          <option value="">All types</option>
          {PROPERTY_TYPES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className={sel}>
          <option value="">All statuses</option>
          {STATUSES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select aria-label="Minimum units" value={minUnits} onChange={(e) => setMinUnits(e.target.value)} className={sel}>
          <option value="">Any units</option>
          {[10, 20, 30, 50].map((n) => (
            <option key={n} value={n}>
              {n}+ units
            </option>
          ))}
        </select>
        <button
          type="button"
          className="rounded-md px-2 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
          onClick={() => setFilters({ q: "", city: "", type: "", status: "", units: "" })}
        >
          Reset
        </button>
        <span className="ml-auto text-xs text-slate-500" data-testid="listing-count">
          {rows.length} of {properties.length} listings
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm" data-testid="listings-table">
          <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2 font-medium">Address</th>
              <th className="hidden px-3 py-2 font-medium sm:table-cell">Type</th>
              <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">Units</th>
              <th className="px-3 py-2 text-right font-medium">Price</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="hidden px-3 py-2 font-medium md:table-cell">Owner of record</th>
              <th className="hidden px-3 py-2 font-medium lg:table-cell">Owner last touched</th>
              <th className="hidden px-3 py-2 font-medium xl:table-cell">Source</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((p) => {
              const owner = companyById(p.ownerId)!;
              return (
                <tr key={p.id} className="hover:bg-slate-50" data-testid="listing-row">
                  <td className="px-3 py-2">
                    <Link href={`/listings/${p.id}`} className="font-medium text-slate-900 hover:text-teal-800 hover:underline">
                      {p.address}
                    </Link>
                    <div className="text-xs text-slate-500">
                      {p.city}, TX {p.zip}
                      <span className="sm:hidden"> · {p.type} · {plural(p.units, "unit")}</span>
                    </div>
                  </td>
                  <td className="hidden px-3 py-2 sm:table-cell">
                    <TypeLabel type={p.type} />
                  </td>
                  <td className="hidden px-3 py-2 text-right tabular-nums sm:table-cell">{p.units}</td>
                  <td className="px-3 py-2 text-right font-medium tabular-nums">{money(p.price)}</td>
                  <td className="px-3 py-2">
                    <StatusBadge status={p.status} />
                  </td>
                  <td className="hidden px-3 py-2 md:table-cell">
                    <RecLink href={`/companies/${owner.id}`}>{owner.name}</RecLink>
                  </td>
                  <td className="hidden px-3 py-2 lg:table-cell">
                    <Recency days={lastOwnerTouch(owner.id)} />
                  </td>
                  <td className="hidden px-3 py-2 text-xs text-slate-500 xl:table-cell">{p.source}</td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-3 py-8 text-center text-sm text-slate-500">
                  No listings match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
