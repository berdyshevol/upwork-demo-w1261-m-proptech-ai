"use client";

import { useEffect, useRef, useState } from "react";
import type { ExecResult } from "@/lib/agent";
import { companyById, contactById, propertyById } from "@/lib/data";
import { liveVia, readTouches, runTask } from "@/lib/liveClient";
import { checkPhrased, parsePlanText } from "@/lib/tasks";
import { RecLink } from "./ui";
import { DraftCard } from "./DraftCard";

import { EXAMPLES } from "./examples";

type Phase = "idle" | "planning" | "executing" | "phrasing" | "done";
type Run = ExecResult & { planner: "model" | "rules" };
interface Writer {
  by: "model" | "template";
  note: string;
}

export function AgentPanel() {
  const [q, setQ] = useState(EXAMPLES[0]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [plannerNote, setPlannerNote] = useState("");
  const [run, setRun] = useState<Run | null>(null);
  const [shown, setShown] = useState(0);
  const [answer, setAnswer] = useState<string>("");
  const [writer, setWriter] = useState<Writer | null>(null);
  const [error, setError] = useState("");
  const runId = useRef(0);

  useEffect(() => () => void (runId.current = -1), []);

  async function ask(question: string) {
    const id = ++runId.current;
    const alive = () => runId.current === id;
    const touches = readTouches();
    setError("");
    setRun(null);
    setShown(0);
    setAnswer("");
    setWriter(null);
    setPhase("planning");
    setPlannerNote(`Planning with ${liveVia()}...`);

    const planned = await runTask({ task: "plan", question }, touches, alive);
    if (!alive()) return;
    const modelPlan = planned.kind === "done" ? parsePlanText(planned.text) : null;
    let note: string;
    if (modelPlan) note = `Plan by ${planned.kind === "done" ? planned.via : ""}`;
    else if (planned.kind === "done") note = "Model plan was unreadable, so the built-in rules planner took over";
    else note = `${planned.message}, so the built-in rules planner took over`;

    setPhase("executing");
    const res = await fetch("/api/agent", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question, plan: modelPlan, touches }),
    }).catch(() => null);
    if (!alive()) return;
    if (!res || !res.ok) {
      setError("The agent could not run the tools. Try again.");
      setPhase("idle");
      return;
    }
    const r = (await res.json()) as Run;
    setPlannerNote(note);
    setRun(r);
    for (let i = 1; i <= r.trace.length; i++) {
      await new Promise((ok) => setTimeout(ok, 380));
      if (!alive()) return;
      setShown(i);
    }

    const offline = planned.kind === "fallback" && planned.reason === "off";
    if (r.plan.steps.length === 0 || offline) {
      setAnswer(r.answer);
      setWriter({ by: "template", note: offline ? "Assembled from the tool results (live model is off on this deploy)" : "Built-in help text" });
      setPhase("done");
      return;
    }
    setPhase("phrasing");
    const phrased = await runTask({ task: "phrase", question, plan: r.plan }, touches, alive);
    if (!alive()) return;
    const check = phrased.kind === "done" ? checkPhrased(phrased.text, question, r.plan, touches) : null;
    if (phrased.kind === "done" && check?.ok) {
      setAnswer(phrased.text);
      setWriter({ by: "model", note: `Written by ${phrased.via} from the tool results above; fact check passed` });
    } else if (phrased.kind === "done") {
      setAnswer(r.answer);
      setWriter({
        by: "template",
        note: `Assembled from the tool results because the model's answer failed the fact check (${check?.problems[0]})`,
      });
    } else {
      setAnswer(r.answer);
      setWriter({ by: "template", note: `Assembled from the tool results: ${phrased.message.toLowerCase()}` });
    }
    setPhase("done");
  }

  const busy = phase !== "idle" && phase !== "done";

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-5">
        <h2 className="text-sm font-semibold text-slate-800">Ask the data</h2>
        <p className="mt-1 text-xs text-slate-600">
          Plain-English questions a sales rep would ask. The agent picks tools, the tools run on the server over the CRM data, and you see every
          step.
        </p>
        <form
          className="mt-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (q.trim() && !busy) void ask(q.trim());
          }}
        >
          <textarea
            aria-label="Question"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            maxLength={300}
            rows={3}
            className="w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
          <button
            type="submit"
            disabled={busy || !q.trim()}
            className="mt-2 w-full rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50"
          >
            {busy ? "Working..." : "Ask the agent"}
          </button>
        </form>
        <div className="mt-4">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Try</p>
          <ul className="mt-1.5 space-y-1.5">
            {EXAMPLES.map((ex) => (
              <li key={ex}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setQ(ex);
                    void ask(ex);
                  }}
                  className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-xs text-slate-700 hover:border-teal-300 hover:bg-teal-50 disabled:opacity-50"
                >
                  {ex}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-4 rounded-lg bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-600">
          <strong className="text-slate-800">Tools:</strong> <code>searchListings</code> → <code>getOwner</code> → <code>getContacts</code> →{" "}
          <code>draftOutreach</code>. The model only plans and phrases; the tools are plain TypeScript, so every number in the answer traces back to a
          record. A fact check compares the model&apos;s answer with the tool results; if it names anyone or anything the tools did not return, or
          contradicts them, the templated answer is shown instead. If the model is busy, a rules planner and a templated answer take over.
        </div>
      </section>

      <section className="min-w-0 rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-7" aria-label="Agent run">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
          <h2 className="text-sm font-semibold text-slate-800">Agent run</h2>
          <PhasePill phase={phase} />
        </div>
        <div className="p-4">
          {phase === "idle" && !error && (
            <p className="text-sm text-slate-500">Pick an example or type a question. The tool trace appears here step by step.</p>
          )}
          {error && <p className="text-sm text-rose-700">{error}</p>}
          {phase !== "idle" && (
            <p data-testid="planner-note" className="mb-3 text-xs text-slate-600">
              <span className="font-medium text-slate-800">Planner: </span>
              {run ? (run.planner === "model" ? plannerNote : `built-in rules. ${plannerNote}.`) : plannerNote}
            </p>
          )}
          {run && (
            <ol className="space-y-2" data-testid="trace">
              {run.trace.slice(0, shown).map((s, i) => (
                <li key={i} className="step-in rounded-lg border border-slate-200 p-3" data-testid="trace-step">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-slate-900 text-[10px] font-semibold text-white">{i + 1}</span>
                    <code className="text-sm font-semibold text-teal-800">{s.tool}</code>
                    <code className="break-all rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">{JSON.stringify(s.args)}</code>
                    <span className="ml-auto text-[10px] text-slate-400">{s.ms} ms · server</span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-800" data-testid="step-summary">
                    {s.summary}
                  </p>
                  {s.items.length > 0 && (
                    <ul className="mt-1.5 space-y-0.5">
                      {s.items.slice(0, 5).map((it) => (
                        <li key={it.id + it.label} className="truncate text-xs text-slate-600">
                          <RecLink href={it.href}>{it.label}</RecLink> <span className="text-slate-400">·</span> {it.sub}
                        </li>
                      ))}
                      {s.items.length > 5 && <li className="text-xs text-slate-400">+{s.items.length - 5} more</li>}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          )}
          {phase === "phrasing" && (
            <p className="mt-3 animate-pulse text-sm text-slate-500" data-testid="phrasing">
              Writing the answer with {liveVia()}...
            </p>
          )}
          {phase === "done" && run && (
            <div className="step-in mt-3 rounded-lg border border-teal-200 bg-teal-50/60 p-3" data-testid="answer">
              <p className="text-[11px] font-medium uppercase tracking-wide text-teal-800">Answer</p>
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-900" data-testid="answer-text">
                {answer}
              </p>
              {writer && (
                <p className="mt-2 text-[11px] text-slate-500" data-testid="answer-writer">
                  {writer.by === "model" ? "AI: " : "No model: "}
                  {writer.note}
                </p>
              )}
              <Records run={run} />
            </div>
          )}
          {phase === "done" && run && run.drafts.length > 0 && (
            <div className="mt-3 space-y-2" data-testid="drafts">
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Outreach drafts (template; open a contact for an AI-written one)</p>
              {run.drafts.map((d) => (
                <DraftCard key={d.contactId} to={d.to} subject={d.subject} body={d.body} contactId={d.contactId} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function Records({ run }: { run: Run }) {
  const people = run.contacts.slice(0, 8);
  const cos = run.companies.slice(0, 6);
  const props = run.properties.slice(0, 6);
  if (!people.length && !cos.length && !props.length) return null;
  const chip = "inline-flex items-center rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs";
  return (
    <div className="mt-3 flex flex-wrap gap-1.5" data-testid="records">
      {people.map((c) => (
        <span key={c.id} className={chip}>
          <RecLink href={`/contacts/${c.id}`}>{contactById(c.id)?.name}</RecLink>
        </span>
      ))}
      {cos.map((c) => (
        <span key={c.id} className={chip}>
          <RecLink href={`/companies/${c.id}`}>{companyById(c.id)?.name}</RecLink>
        </span>
      ))}
      {props.map((p) => (
        <span key={p.id} className={chip}>
          <RecLink href={`/listings/${p.id}`}>{propertyById(p.id)?.address}</RecLink>
        </span>
      ))}
    </div>
  );
}

function PhasePill({ phase }: { phase: Phase }) {
  const label: Record<Phase, string> = {
    idle: "ready",
    planning: "1/3 planning",
    executing: "2/3 running tools",
    phrasing: "3/3 writing answer",
    done: "done",
  };
  const busy = phase !== "idle" && phase !== "done";
  return (
    <span data-testid="phase" className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${busy ? "bg-amber-100 text-amber-800" : phase === "done" ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>
      {label[phase]}
    </span>
  );
}
