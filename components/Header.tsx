"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { clearByok, MODELS, readByok, saveByok, type Provider } from "@/lib/byok";

const NAV = [
  { href: "/", label: "Ask the data" },
  { href: "/listings", label: "Listings" },
  { href: "/crm", label: "Owners & contacts" },
  { href: "/integrations", label: "Integrations" },
];

export function Header() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) =>
    href === "/" ? path === "/" : path.startsWith(href) || (href === "/crm" && /^\/(companies|contacts)/.test(path));
  return (
    <header className="border-b border-slate-800 bg-slate-900 text-white">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-teal-500 text-sm font-bold text-slate-900">P</span>
          <span>PropTech Workspace</span>
          <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-300">demo</span>
        </Link>
        <nav className="order-3 -mx-1 flex w-full flex-wrap gap-1 text-sm sm:order-none sm:w-auto" aria-label="Main">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`whitespace-nowrap rounded-md px-2.5 py-1.5 sm:px-3 ${active(n.href) ? "bg-slate-700 text-white" : "text-slate-300 hover:bg-slate-800 hover:text-white"}`}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="ml-auto rounded-md border border-slate-600 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
        >
          AI settings
        </button>
      </div>
      {open && <ByokDialog onClose={() => setOpen(false)} />}
    </header>
  );
}

function ByokDialog({ onClose }: { onClose: () => void }) {
  const [provider, setProvider] = useState<Provider>("anthropic");
  const [model, setModel] = useState(MODELS.anthropic.models[0]);
  const [key, setKey] = useState("");
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const b = readByok();
    if (b) {
      setProvider(b.provider);
      setModel(b.model);
      setKey(b.apiKey);
      setSaved(true);
    }
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AI settings"
      data-testid="dialog-backdrop"
      className="fixed inset-0 z-50 grid place-items-center bg-slate-900/60 p-4 text-slate-900"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
        <h2 className="text-base font-semibold">AI settings</h2>
        <p className="mt-1 text-sm text-slate-600">
          With no key, AI features run on the author&apos;s shared model through a keyless gateway: free for you, a few seconds slower, and rate
          limited. Add your own key for instant replies. The key stays in this browser (localStorage) and calls go straight to the provider; it
          never reaches this site&apos;s server.
        </p>
        <label className="mt-4 block text-xs font-medium text-slate-600">
          Provider
          <select
            className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
            value={provider}
            onChange={(e) => {
              const p = e.target.value as Provider;
              setProvider(p);
              setModel(MODELS[p].models[0]);
            }}
          >
            {Object.entries(MODELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-3 block text-xs font-medium text-slate-600">
          Model
          <select className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm" value={model} onChange={(e) => setModel(e.target.value)}>
            {MODELS[provider].models.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label className="mt-3 block text-xs font-medium text-slate-600">
          API key
          <input
            type="password"
            className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 font-mono text-sm"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder={provider === "anthropic" ? "sk-ant-..." : "sk-..."}
          />
        </label>
        <div className="mt-5 flex justify-end gap-2">
          {saved && (
            <button
              type="button"
              className="mr-auto text-sm text-rose-700 hover:underline"
              onClick={() => {
                clearByok();
                onClose();
              }}
            >
              Remove key
            </button>
          )}
          <button type="button" className="rounded-md px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            disabled={!key.trim()}
            className="rounded-md bg-teal-700 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40"
            onClick={() => {
              saveByok({ provider, model, apiKey: key.trim() });
              onClose();
            }}
          >
            Save key
          </button>
        </div>
      </div>
    </div>
  );
}
