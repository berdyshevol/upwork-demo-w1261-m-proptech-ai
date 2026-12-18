"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { companies, companyById, propertiesOf } from "@/lib/data";
import { money, shortDate } from "@/lib/format";
import { clearTouches, useTouches } from "@/lib/liveClient";
import { withTouches } from "@/lib/touches";
import { Recency, RecLink } from "./ui";

const sel = "rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";

export function CrmView() {
  const params = useSearchParams();
  const router = useRouter();
  const tab = params.get("tab") === "contacts" ? "contacts" : "companies";
  const touches = useTouches();
  const people = useMemo(() => withTouches(touches), [touches]);
  const [cold, setCold] = useState(false);
  const [role, setRole] = useState("");
  const [text, setText] = useState("");
  const logged = Object.keys(touches).length;

  const tabBtn = (t: string, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === t}
      onClick={() => router.replace(t === "contacts" ? "/crm?tab=contacts" : "/crm")}
      className={`rounded-md px-3 py-1.5 text-sm ${tab === t ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}
    >
      {label}
    </button>
  );

  const isCold = (d: number | null) => d === null || d >= 60;

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
        <div role="tablist" className="flex gap-1">
          {tabBtn("companies", `Companies (${companies.length})`)}
          {tabBtn("contacts", `Contacts (${people.length})`)}
        </div>
        {tab === "contacts" && (
          <>
            <input aria-label="Search contacts" placeholder="Search name, company, note..." value={text} onChange={(e) => setText(e.target.value)} className={`${sel} w-full sm:w-56`} />
            <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)} className={sel}>
              <option value="">All roles</option>
              <option value="owner">owner</option>
              <option value="asset manager">asset manager</option>
              <option value="broker">broker</option>
            </select>
          </>
        )}
        <label className="flex items-center gap-1.5 text-sm text-slate-700">
          <input type="checkbox" checked={cold} onChange={(e) => setCold(e.target.checked)} /> Gone cold (60+ days)
        </label>
        {logged > 0 && (
          <button type="button" onClick={clearTouches} className="ml-auto text-xs text-slate-500 underline">
            Reset {logged} logged {logged === 1 ? "touch" : "touches"}
          </button>
        )}
      </div>
      <div className="overflow-x-auto">
        {tab === "companies" ? (
          <table className="w-full text-left text-sm" data-testid="companies-table">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2 font-medium">Company</th>
                <th className="px-3 py-2 font-medium">Kind</th>
                <th className="hidden px-3 py-2 font-medium md:table-cell">Properties</th>
                <th className="hidden px-3 py-2 font-medium sm:table-cell">People</th>
                <th className="px-3 py-2 font-medium">Last touch</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {companies
                .map((co) => {
                  const ps = people.filter((c) => c.companyId === co.id);
                  const ds = ps.filter((c) => c.daysSinceContact !== null).map((c) => c.daysSinceContact as number);
                  return { co, ps, last: ds.length ? Math.min(...ds) : null, props: propertiesOf(co.id) };
                })
                .filter((r) => !cold || isCold(r.last))
                .map(({ co, ps, last, props }) => (
                  <tr key={co.id} className="hover:bg-slate-50" data-testid="company-row">
                    <td className="px-3 py-2">
                      <RecLink href={`/companies/${co.id}`}>{co.name}</RecLink>
                      <div className="text-xs text-slate-500">{co.city}</div>
                    </td>
                    <td className="px-3 py-2 text-xs text-slate-600">{co.kind}</td>
                    <td className="hidden px-3 py-2 text-xs text-slate-600 md:table-cell">
                      {props.length ? `${props.length} · ${money(props.reduce((a, p) => a + p.price, 0))}` : "brokerage"}
                    </td>
                    <td className="hidden px-3 py-2 text-xs text-slate-600 sm:table-cell">{ps.map((p) => p.name).join(", ")}</td>
                    <td className="px-3 py-2">
                      <Recency days={last} />
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-left text-sm" data-testid="contacts-table">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2 font-medium">Contact</th>
                <th className="hidden px-3 py-2 font-medium md:table-cell">Company</th>
                <th className="hidden px-3 py-2 font-medium sm:table-cell">Role</th>
                <th className="px-3 py-2 font-medium">Last contacted</th>
                <th className="hidden px-3 py-2 font-medium lg:table-cell">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {people
                .filter((c) => !cold || isCold(c.daysSinceContact))
                .filter((c) => !role || c.role === role)
                .filter((c) => {
                  const t = text.trim().toLowerCase();
                  return !t || `${c.name} ${companyById(c.companyId)?.name} ${c.notes} ${c.loggedNote ?? ""}`.toLowerCase().includes(t);
                })
                .map((c) => (
                  <tr key={c.id} className="align-top hover:bg-slate-50" data-testid="contact-row">
                    <td className="px-3 py-2">
                      <RecLink href={`/contacts/${c.id}`}>{c.name}</RecLink>
                      <div className="text-xs text-slate-500">{c.title}</div>
                    </td>
                    <td className="hidden px-3 py-2 md:table-cell">
                      <RecLink href={`/companies/${c.companyId}`}>{companyById(c.companyId)?.name}</RecLink>
                    </td>
                    <td className="hidden px-3 py-2 text-xs text-slate-600 sm:table-cell">{c.role}</td>
                    <td className="whitespace-nowrap px-3 py-2">
                      <Recency days={c.daysSinceContact} />
                      <div className="text-[11px] text-slate-400">{shortDate(c.lastContacted)}</div>
                    </td>
                    <td className="hidden max-w-md px-3 py-2 text-xs text-slate-600 lg:table-cell">{c.loggedNote ? `${c.loggedNote} (logged today)` : c.notes}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
