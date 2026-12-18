"use client";

import { useEffect, useRef, useState } from "react";
import { companyById, contactById, propertiesOf, propertyById, properties } from "@/lib/data";
import { liveVia, readTouches, runTask } from "@/lib/liveClient";
import { splitEmail, type Task } from "@/lib/tasks";
import { describeTemplate, outreachTemplate } from "@/lib/templates";
import { withTouches } from "@/lib/touches";
import { DraftCard } from "./DraftCard";

type Out = { text: string; subject?: string; by: "model" | "template"; note: string };

/**
 * One AI writing feature (listing description or outreach email). Model first
 * (your key, else the shared gateway); any failure shows the deterministic
 * template, labelled as such.
 */
export function AiWriter({ kind, id }: { kind: "describe" | "outreach"; id: string }) {
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<Out | null>(null);
  const live = useRef(true);
  useEffect(() => () => void (live.current = false), []);

  function fallback(message: string): Out {
    if (kind === "describe") return { text: describeTemplate(propertyById(id)!), by: "template", note: `Template, not AI (${message.toLowerCase()})` };
    const c = withTouches(readTouches()).find((x) => x.id === id)!;
    const props = c.role === "broker" ? properties.filter((p) => p.brokerId === c.id) : propertiesOf(c.companyId);
    const t = outreachTemplate(c, companyById(c.companyId)!, props);
    return { text: t.body, subject: t.subject, by: "template", note: `Template, not AI (${message.toLowerCase()})` };
  }

  async function go() {
    setBusy(true);
    setOut(null);
    const task: Task = kind === "describe" ? { task: "describe", propertyId: id } : { task: "outreach", contactId: id };
    const r = await runTask(task, readTouches(), () => live.current);
    if (!live.current) return;
    if (r.kind === "done") {
      if (kind === "outreach") {
        const e = splitEmail(r.text);
        setOut({ text: e.body, subject: e.subject, by: "model", note: `AI: written by ${r.via}` });
      } else setOut({ text: r.text, by: "model", note: `AI: written by ${r.via}` });
    } else setOut(fallback(r.message));
    setBusy(false);
  }

  const contact = kind === "outreach" ? contactById(id) : undefined;
  return (
    <div data-testid={`ai-${kind}`}>
      <button
        type="button"
        onClick={() => void go()}
        disabled={busy}
        className="rounded-lg bg-teal-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50"
      >
        {busy ? "Writing..." : out ? "Regenerate" : kind === "describe" ? "Generate listing description" : "Draft outreach email"}
      </button>
      {busy && <p className="mt-2 animate-pulse text-xs text-slate-500">Writing with {liveVia()}...</p>}
      {out && (
        <div className="step-in mt-3">
          {kind === "describe" ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-sm leading-relaxed text-slate-800" data-testid="ai-output">
                {out.text}
              </p>
            </div>
          ) : (
            <DraftCard to={`${contact?.name} <${contact?.email}>`} subject={out.subject ?? ""} body={out.text} />
          )}
          <p className="mt-1.5 text-[11px] text-slate-500" data-testid="ai-source">
            {out.note}
          </p>
        </div>
      )}
    </div>
  );
}
