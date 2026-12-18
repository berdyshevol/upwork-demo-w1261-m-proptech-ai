import { contactById, contacts, TODAY, type Contact } from "./data";

/**
 * A "touch" is a call/email a visitor logs on a contact. Touches live in the
 * visitor's browser (localStorage) and are sent along with agent requests, so
 * the server applies them to a copy of the seed per request and keeps nothing
 * (ADR 0001).
 */
export interface Touch {
  date: string;
  note: string;
}
export type Touches = Record<string, Touch>;

export const TOUCHES_KEY = "proptech-demo-touches-v1";

/** Validates untrusted input: known contact ids, ISO dates not after TODAY, short notes. */
export function sanitizeTouches(input: unknown): Touches {
  const out: Touches = {};
  if (!input || typeof input !== "object" || Array.isArray(input)) return out;
  let n = 0;
  for (const [id, raw] of Object.entries(input as Record<string, unknown>)) {
    if (n >= 50) break;
    if (!contactById(id) || !raw || typeof raw !== "object") continue;
    const t = raw as { date?: unknown; note?: unknown };
    if (typeof t.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(t.date) || t.date > TODAY) continue;
    out[id] = { date: t.date, note: typeof t.note === "string" ? t.note.slice(0, 280) : "" };
    n++;
  }
  return out;
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(toIso + "T00:00:00Z") - Date.parse(fromIso + "T00:00:00Z")) / 86_400_000);
}

export function isoDaysAgo(days: number): string {
  return new Date(Date.parse(TODAY + "T00:00:00Z") - days * 86_400_000).toISOString().slice(0, 10);
}

export interface LiveContact extends Contact {
  /** null = never contacted. */
  daysSinceContact: number | null;
  lastContacted: string | null;
  loggedNote?: string;
}

export function withTouches(touches: Touches = {}): LiveContact[] {
  return contacts.map((c) => {
    const t = touches[c.id];
    if (t) return { ...c, daysSinceContact: daysBetween(t.date, TODAY), lastContacted: t.date, loggedNote: t.note };
    const d = c.lastContactedDaysAgo;
    return { ...c, daysSinceContact: d, lastContacted: d === null ? null : isoDaysAgo(d) };
  });
}
