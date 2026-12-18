"use client";

import { useState } from "react";
import { CONNECTORS, type Health } from "@/lib/connectors";
import { useTouches } from "@/lib/liveClient";

const HEALTH: Record<Health, string> = {
  healthy: "bg-emerald-100 text-emerald-800",
  warning: "bg-amber-100 text-amber-800",
  "not connected": "bg-slate-200 text-slate-700",
};

export function IntegrationsView() {
  const touches = useTouches();
  const [logs, setLogs] = useState<Record<string, string[]>>({});
  const [running, setRunning] = useState<string | null>(null);

  async function run(id: string) {
    const c = CONNECTORS.find((x) => x.id === id)!;
    setRunning(id);
    setLogs((l) => ({ ...l, [id]: [] }));
    for (const line of c.run(Object.keys(touches).length)) {
      await new Promise((ok) => setTimeout(ok, 250));
      setLogs((l) => ({ ...l, [id]: [...(l[id] ?? []), line] }));
    }
    setRunning(null);
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        {CONNECTORS.map((c) => (
          <section key={c.id} className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-sm" data-testid="connector">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">{c.name}</h2>
                <p className="text-xs text-slate-500">{c.provider}</p>
              </div>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${HEALTH[c.health]}`}>{c.health}</span>
            </div>
            <div className="flex-1 space-y-3 p-4">
              <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                {[
                  ["Direction", c.direction],
                  ["Last sync", c.lastSync],
                  ["Records", c.records],
                  ["Schedule", c.schedule],
                ].map(([k, v]) => (
                  <div key={k} className={k === "Schedule" ? "col-span-2 sm:col-span-1" : ""}>
                    <dt className="text-[10px] uppercase tracking-wide text-slate-500">{k}</dt>
                    <dd className="text-slate-800">{v}</dd>
                  </div>
                ))}
              </dl>
              <details className="text-xs">
                <summary className="cursor-pointer text-slate-600">Field mapping ({c.mapping.length})</summary>
                <table className="mt-2 w-full">
                  <tbody>
                    {c.mapping.map(([a, b]) => (
                      <tr key={a} className="border-t border-slate-100">
                        <td className="py-1 pr-2 font-mono text-[11px] text-slate-700">{a}</td>
                        <td className="py-1 text-slate-400">→</td>
                        <td className="py-1 pl-2 font-mono text-[11px] text-teal-800">{b}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
              {logs[c.id] && (
                <pre className="overflow-x-auto rounded-md bg-slate-900 p-2.5 font-mono text-[11px] leading-relaxed text-slate-100" data-testid="sync-log">
                  {logs[c.id].map((l) => `› ${l}`).join("\n")}
                </pre>
              )}
            </div>
            <div className="flex items-center gap-2 border-t border-slate-100 px-4 py-2.5">
              <button
                type="button"
                disabled={running !== null}
                onClick={() => void run(c.id)}
                className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 disabled:opacity-50"
              >
                {running === c.id ? "Syncing..." : "Run sync now"}
              </button>
              <span className="text-[11px] text-slate-400">simulated, sample output</span>
            </div>
          </section>
        ))}
      </div>
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-800">One interface for every source</h2>
        <p className="mt-1 text-xs text-slate-600">
          Each connector is a small TypeScript module behind the same contract, run by Vercel Cron or a queue worker. Credentials live in server
          environment variables, never in the browser; every run writes a sync log like the ones above.
        </p>
        <pre className="mt-3 overflow-x-auto rounded-md bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-800">{`interface Connector<Raw> {
  id: "mls" | "county" | "crm" | "email";
  pull(since: Date): AsyncIterable<Raw>;          // paginated, rate-limit aware
  map(raw: Raw): Upsert[];                        // source fields -> our schema
  push?(changes: Change[]): Promise<PushResult>;  // two-way sources only
}`}</pre>
      </section>
    </div>
  );
}
