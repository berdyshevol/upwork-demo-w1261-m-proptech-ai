"use client";

import { useState } from "react";
import { RecLink } from "./ui";

/** An email draft with copy + a simulated send. Nothing is ever sent. */
export function DraftCard({ to, subject, body, contactId }: { to: string; subject: string; body: string; contactId?: string }) {
  const [sent, setSent] = useState(false);
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm" data-testid="draft">
      <p className="text-xs text-slate-500">
        To: {contactId ? <RecLink href={`/contacts/${contactId}`}>{to}</RecLink> : to}
      </p>
      {subject && <p className="mt-0.5 font-medium text-slate-900">Subject: {subject}</p>}
      <pre className="mt-2 whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800">{body}</pre>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="rounded-md border border-slate-300 px-2.5 py-1 text-xs hover:bg-slate-50"
          onClick={() => {
            void navigator.clipboard?.writeText(`Subject: ${subject}\n\n${body}`).then(
              () => setCopied(true),
              () => setCopied(false),
            );
          }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
        <button type="button" className="rounded-md bg-slate-900 px-2.5 py-1 text-xs text-white hover:bg-slate-700" onClick={() => setSent(true)}>
          Send
        </button>
        {sent && (
          <span className="text-xs text-amber-800" data-testid="send-simulated">
            Simulated: would send via your connected Gmail / Outlook account and log the touch to the CRM. Nothing was sent.
          </span>
        )}
      </div>
    </div>
  );
}
