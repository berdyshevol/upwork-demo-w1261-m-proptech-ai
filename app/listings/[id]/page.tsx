import Link from "next/link";
import { notFound } from "next/navigation";
import { AiWriter } from "@/components/AiWriter";
import { PeopleList } from "@/components/PeopleList";
import { Card, RecLink, StatusBadge, TypeLabel } from "@/components/ui";
import { companyById, contactById, contactsOf, properties, propertyById } from "@/lib/data";
import { moneyFull, shortDate } from "@/lib/format";

export function generateStaticParams() {
  return properties.map((p) => ({ id: p.id }));
}

export default async function ListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = propertyById(id);
  if (!p) notFound();
  const owner = companyById(p.ownerId)!;
  const broker = contactById(p.brokerId)!;
  const facts: [string, React.ReactNode][] = [
    ["Type", <TypeLabel key="t" type={p.type} />],
    ["Units", p.units],
    ["Building size", `${p.sqft.toLocaleString("en-US")} sq ft`],
    ["Year built", p.yearBuilt],
    ["Asking price", moneyFull(p.price)],
    ["Price per unit", p.units > 1 ? moneyFull(Math.round(p.price / p.units)) : "n/a"],
    ["Listed", shortDate(p.listedOn)],
    ["Source", p.source],
  ];
  return (
    <div className="space-y-4">
      <div>
        <Link href="/listings" className="text-xs text-slate-500 hover:underline">
          ← Listings
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold tracking-tight">{p.address}</h1>
          <StatusBadge status={p.status} />
          <span className="text-xs text-slate-400">{p.id}</span>
        </div>
        <p className="text-sm text-slate-600">
          {p.city}, TX {p.zip}
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card title="Property facts">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
              {facts.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[11px] uppercase tracking-wide text-slate-500">{k}</dt>
                  <dd className="text-sm font-medium text-slate-900">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {p.features.map((f) => (
                <span key={f} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                  {f}
                </span>
              ))}
            </div>
          </Card>
          <Card title="AI listing description">
            <p className="mb-3 text-xs text-slate-600">
              Written from the record fields only, MLS-length, fair-housing safe. Uses your key if set in AI settings, otherwise the author&apos;s
              shared model.
            </p>
            <AiWriter kind="describe" id={p.id} />
          </Card>
        </div>
        <div className="space-y-4">
          <Card title="Owner of record">
            <p className="text-sm">
              <RecLink href={`/companies/${owner.id}`}>{owner.name}</RecLink>
            </p>
            <p className="text-xs text-slate-500">
              {owner.kind} · from {owner.recordSource}
            </p>
            <div className="mt-3">
              <PeopleList ids={contactsOf(owner.id).map((c) => c.id)} />
            </div>
          </Card>
          <Card title="Listing broker">
            <p className="text-sm">
              <RecLink href={`/contacts/${broker.id}`}>{broker.name}</RecLink>
            </p>
            <p className="text-xs text-slate-500">
              {broker.title}, {companyById(broker.companyId)?.name}
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
