const ROWS = [
  {
    scope: "Property listings",
    demo: "Listings grid with city / type / status / units filters; each listing links to its owner of record and broker.",
    production: "Postgres (Neon or Supabase) with the RESO-style schema, full-text and geo search, MLS feed upserts on a schedule.",
  },
  {
    scope: "Contact and company data",
    demo: "Property → owner LLC → people, last-contacted dates, notes, stale flags; log a call and every view updates.",
    production: "Two-way CRM sync, dedupe and entity resolution (same LLC across counties), activity timeline from email and calendar.",
  },
  {
    scope: "Third-party integrations",
    demo: "Mocked MLS, county records, CRM and email connectors with last-sync status, field mapping and a simulated sync log.",
    production: "One TypeScript connector interface (pull, map, upsert), Vercel Cron or queue workers, secrets in env, retries and alerts.",
  },
  {
    scope: "AI-powered features",
    demo: "Agent with tool calling and a visible trace; AI listing descriptions and outreach drafts with a deterministic fallback.",
    production: "Same pattern on real data: typed tools with permission checks, evals on real sales questions, cost and latency budgets.",
  },
  {
    scope: "Working with sales",
    demo: "Questions phrased the way reps ask them; answers name people, day counts and the next step, with links to records.",
    production: "Ship small: one workflow a week, reviewed with the sales team, measured by touches and replies, not by demo polish.",
  },
];

export function ScopeMap() {
  return (
    <section id="scope" className="rounded-xl border border-slate-200 bg-white shadow-sm" aria-label="How this maps to your scope">
      <div className="border-b border-slate-100 px-4 py-2.5">
        <h2 className="text-sm font-semibold text-slate-800">How this maps to your scope</h2>
        <p className="text-xs text-slate-500">
          Built all-TypeScript: Next.js pages plus route handlers as the backend on Vercel, so one repo, one deploy, no separate server to run.
          Python fits where it pays off (data pipelines, enrichment jobs) behind the same API.
        </p>
      </div>
      <ul className="divide-y divide-slate-100 md:hidden" data-testid="scope-cards">
        {ROWS.map((r) => (
          <li key={r.scope} className="px-4 py-3 text-sm">
            <p className="font-medium text-slate-900">{r.scope}</p>
            <p className="mt-1 text-slate-700">
              <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500">In this demo: </span>
              {r.demo}
            </p>
            <p className="mt-1 text-slate-600">
              <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500">In production: </span>
              {r.production}
            </p>
          </li>
        ))}
      </ul>
      <div className="hidden md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2 font-medium">Your scope</th>
              <th className="px-4 py-2 font-medium">In this demo</th>
              <th className="px-4 py-2 font-medium">In production</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {ROWS.map((r) => (
              <tr key={r.scope} className="align-top">
                <td className="px-4 py-2.5 font-medium text-slate-900">{r.scope}</td>
                <td className="px-4 py-2.5 text-slate-700">{r.demo}</td>
                <td className="px-4 py-2.5 text-slate-600">{r.production}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
