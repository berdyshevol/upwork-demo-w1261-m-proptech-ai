"use client";

import { useState } from "react";
import { contactById } from "@/lib/data";
import { shortDate } from "@/lib/format";
import { logTouch, useTouches } from "@/lib/liveClient";
import { withTouches } from "@/lib/touches";
import { Card, Recency } from "./ui";

/** Last contact, notes, and "log a call" (stored in this browser only). */
export function ContactActivity({ id }: { id: string }) {
  const touches = useTouches();
  const c = withTouches(touches).find((x) => x.id === id)!;
  const seed = contactById(id)!;
  const [note, setNote] = useState("");
  return (
    <Card title="Activity" right={<Recency days={c.daysSinceContact} testId="contact-recency" />}>
      <p className="text-xs text-slate-500">
        Last contacted: <span className="font-medium text-slate-800" data-testid="last-contacted">{shortDate(c.lastContacted)}</span>
      </p>
      {c.loggedNote !== undefined && (
        <p className="mt-2 rounded-md bg-emerald-50 px-2.5 py-1.5 text-sm text-emerald-900" data-testid="logged-note">
          Logged today: {c.loggedNote || "call logged"}
        </p>
      )}
      <p className="mt-2 text-sm text-slate-800">
        <span className="text-[11px] uppercase tracking-wide text-slate-500">CRM note </span>
        <br />
        {seed.notes}
      </p>
      <form
        className="mt-3 flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          logTouch(id, note.trim());
          setNote("");
        }}
      >
        <input
          aria-label="Call note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={280}
          placeholder="What was discussed? (optional)"
          className="flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
        />
        <button type="submit" className="rounded-md bg-slate-900 px-3 py-1.5 text-sm text-white hover:bg-slate-700">
          Log a call today
        </button>
      </form>
      <p className="mt-1.5 text-[11px] text-slate-400">Saved in this browser only. The agent and every list pick it up.</p>
    </Card>
  );
}
