import Link from "next/link";
import { notFound } from "next/navigation";
import { PeopleList } from "@/components/PeopleList";
import { Card, RecLink, StatusBadge, TypeLabel } from "@/components/ui";
import { companies, companyById, contactsOf, properties, propertiesOf } from "@/lib/data";
import { money, plural } from "@/lib/format";

export function generateStaticParams() {
  return companies.map((c) => ({ id: c.id }));
}

export default async function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const co = companyById(id);
  if (!co) notFound();
  const isBrokerage = co.kind === "Brokerage";
  const people = contactsOf(co.id);
  const props = isBrokerage ? properties.filter((p) => people.some((c) => c.id === p.brokerId)) : propertiesOf(co.id);
  return (
    <div className="space-y-4">
      <div>
        <Link href="/crm" className="text-xs text-slate-500 hover:underline">
          ← Owners & contacts
        </Link>
        <h1 className="mt-1 text-xl font-semibold tracking-tight">{co.name}</h1>
        <p className="text-sm text-slate-600">
          {co.kind} · {co.city} · record from {co.recordSource}
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title={isBrokerage ? `Listings brokered (${props.length})` : `Properties owned (${props.length})`} className="lg:col-span-2">
          <ul className="divide-y divide-slate-100">
            {props.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <RecLink href={`/listings/${p.id}`}>{p.address}</RecLink>
                  <div className="text-xs text-slate-500">
                    {p.city} · <TypeLabel type={p.type} /> · {plural(p.units, "unit")}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium tabular-nums">{money(p.price)}</span>
                  <StatusBadge status={p.status} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
        <Card title={`People (${people.length})`}>
          <PeopleList ids={people.map((c) => c.id)} />
        </Card>
      </div>
    </div>
  );
}
