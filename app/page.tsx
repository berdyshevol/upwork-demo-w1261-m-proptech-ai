import { AgentPanel } from "@/components/AgentPanel";
import { Kpis } from "@/components/Kpis";
import { ScopeMap } from "@/components/ScopeMap";

export default function Home() {
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Listings, owner CRM and an AI sales agent in one workspace</h1>
        <p className="max-w-3xl text-sm text-slate-600">
          A working slice of a PropTech SaaS: property listings linked to the LLCs that own them and the people behind those LLCs, an agent that
          answers sales questions over that data with a visible tool trace, AI-written listing copy and outreach, and the connectors that feed it.
        </p>
      </div>
      <Kpis />
      <AgentPanel />
      <ScopeMap />
    </div>
  );
}
