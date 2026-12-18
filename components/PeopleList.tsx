"use client";

import { useTouches } from "@/lib/liveClient";
import { withTouches } from "@/lib/touches";
import { Recency, RecLink } from "./ui";

/** Contacts with live last-contact recency (seed + this browser's logged touches). */
export function PeopleList({ ids }: { ids: string[] }) {
  const touches = useTouches();
  const people = withTouches(touches).filter((c) => ids.includes(c.id));
  return (
    <ul className="divide-y divide-slate-100">
      {people.map((c) => (
        <li key={c.id} className="flex items-start justify-between gap-3 py-2" data-testid="person">
          <div className="min-w-0">
            <RecLink href={`/contacts/${c.id}`}>{c.name}</RecLink>
            <p className="truncate text-xs text-slate-500">{c.title}</p>
          </div>
          <div className="shrink-0 text-right">
            <Recency days={c.daysSinceContact} testId={`recency-${c.id}`} />
          </div>
        </li>
      ))}
    </ul>
  );
}
