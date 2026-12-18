"use client";

import { useEffect, useState } from "react";
import { callByok, MODELS, readByok } from "./byok";
import { buildPrompt, type Task } from "./tasks";
import { TOUCHES_KEY, sanitizeTouches, type Touch, type Touches } from "./touches";
import { TODAY } from "./data";

/**
 * Browser side of every model call. BYOK first (browser -> provider, the key
 * never reaches this site). Otherwise the author's shared gateway via /api/llm,
 * polled through /api/llm/<handle>. Any failure returns a fallback so the
 * caller keeps its deterministic result: the demo never dead-ends.
 */
export type LiveOutcome =
  | { kind: "done"; text: string; via: string }
  | { kind: "fallback"; reason: "off" | "busy" | "error"; message: string };

const POLL_MS = 1500;
const POLL_LIMIT_MS = 60_000;

export function liveVia(): string {
  const k = readByok();
  return k ? `${MODELS[k.provider].label} ${k.model}, your key` : "author's shared model (keyless gateway)";
}

export async function runTask(task: Task, touches: Touches, alive: () => boolean = () => true): Promise<LiveOutcome> {
  const key = readByok();
  const via = liveVia();
  if (key) {
    try {
      const text = await callByok(key, buildPrompt(task, touches));
      return text.trim() ? { kind: "done", text: text.trim(), via } : { kind: "fallback", reason: "error", message: "The model returned an empty answer" };
    } catch (e) {
      return { kind: "fallback", reason: "error", message: (e as Error).message };
    }
  }
  try {
    const res = await fetch("/api/llm", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...task, touches }) });
    const body = (await res.json().catch(() => ({}))) as { id?: string; error?: string; reason?: string };
    if (!res.ok || !body.id) {
      if (body.reason === "off") return { kind: "fallback", reason: "off", message: "Live model is off on this deploy" };
      if (body.reason === "rate_limited") return { kind: "fallback", reason: "busy", message: "The shared model is busy right now (rate limit, about 6 calls a minute)" };
      return { kind: "fallback", reason: "error", message: body.error ?? "Live model unavailable" };
    }
    const started = Date.now();
    while (alive() && Date.now() - started < POLL_LIMIT_MS) {
      await new Promise((ok) => setTimeout(ok, POLL_MS));
      if (!alive()) break;
      const p = await fetch(`/api/llm/${body.id}`, { method: "POST", cache: "no-store" });
      const j = (await p.json().catch(() => ({ status: "error", message: "Bad response" }))) as { status: string; text?: string; message?: string };
      if (j.status === "running") continue;
      if (j.status === "done" && j.text) return { kind: "done", text: j.text, via };
      return { kind: "fallback", reason: "error", message: j.message ?? "Live model failed" };
    }
    return { kind: "fallback", reason: "busy", message: "The shared model took too long" };
  } catch {
    return { kind: "fallback", reason: "error", message: "The live model is unreachable" };
  }
}

/* ---- visitor's logged touches: localStorage only (ADR 0001) ---- */

const EVT = "proptech-touches-changed";

export function readTouches(): Touches {
  if (typeof window === "undefined") return {};
  try {
    return sanitizeTouches(JSON.parse(localStorage.getItem(TOUCHES_KEY) ?? "{}"));
  } catch {
    return {};
  }
}

export function logTouch(contactId: string, note: string) {
  const t = readTouches();
  t[contactId] = { date: TODAY, note: note.slice(0, 280) } satisfies Touch;
  localStorage.setItem(TOUCHES_KEY, JSON.stringify(t));
  window.dispatchEvent(new Event(EVT));
}

export function clearTouches() {
  localStorage.removeItem(TOUCHES_KEY);
  window.dispatchEvent(new Event(EVT));
}

export function useTouches(): Touches {
  const [t, setT] = useState<Touches>({});
  useEffect(() => {
    const sync = () => setT(readTouches());
    sync();
    window.addEventListener(EVT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return t;
}
