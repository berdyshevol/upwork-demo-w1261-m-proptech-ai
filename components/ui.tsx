import Link from "next/link";
import type { PropertyType, Status } from "@/lib/data";
import { since } from "@/lib/format";

const STATUS_STYLE: Record<Status, string> = {
  active: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  pending: "bg-amber-50 text-amber-800 ring-amber-200",
  "off-market": "bg-slate-100 text-slate-700 ring-slate-300",
  sold: "bg-indigo-50 text-indigo-800 ring-indigo-200",
};

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${STATUS_STYLE[status]}`}>{status}</span>;
}

const TYPE_STYLE: Record<PropertyType, string> = {
  "single-family": "text-sky-700",
  multifamily: "text-teal-700",
  retail: "text-orange-700",
  office: "text-violet-700",
};

export function TypeLabel({ type }: { type: PropertyType }) {
  return <span className={`text-xs font-medium ${TYPE_STYLE[type]}`}>{type}</span>;
}

/** Last-contact recency with a stale flag at 60+ days (or never). */
export function Recency({ days, testId }: { days: number | null; testId?: string }) {
  const stale = days === null || days >= 60;
  return (
    <span data-testid={testId} className={`inline-flex items-center gap-1 text-xs ${stale ? "font-medium text-rose-700" : "text-slate-600"}`}>
      {stale && <span className="h-1.5 w-1.5 rounded-full bg-rose-500" aria-hidden />}
      {since(days)}
    </span>
  );
}

export function Card({ title, children, right, className = "" }: { title?: React.ReactNode; children: React.ReactNode; right?: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white shadow-sm ${className}`}>
      {title && (
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-2.5">
          <h2 className="text-sm font-semibold text-slate-800">{title}</h2>
          {right}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function RecLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="font-medium text-teal-800 hover:underline">
      {children}
    </Link>
  );
}

export function PageTitle({ title, sub }: { title: string; sub?: React.ReactNode }) {
  return (
    <div className="mb-4">
      <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
      {sub && <p className="mt-0.5 text-sm text-slate-600">{sub}</p>}
    </div>
  );
}
