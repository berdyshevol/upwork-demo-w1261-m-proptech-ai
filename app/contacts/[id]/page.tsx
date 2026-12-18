import Link from "next/link";
import { notFound } from "next/navigation";
import { AiWriter } from "@/components/AiWriter";
import { ContactActivity } from "@/components/ContactActivity";
import { Card, RecLink, StatusBadge } from "@/components/ui";
import { companyById, contactById, contacts, properties, propertiesOf } from "@/lib/data";
import { money } from "@/lib/format";

export function generateStaticParams() {
  return contacts.map((c) => ({ id: c.id }));
}

export default async function ContactPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = contactById(id);
  if (!c) notFound();
  const co = companyById(c.companyId)!;
  const props = c.role === "broker" ? properties.filter((p) => p.brokerId === c.id) : propertiesOf(co.id);
  return (
    <div className="space-y-4">
      <div>
        <Link href="/crm?tab=contacts" className="text-xs text-slate-500 hover:underline">
          ← Contacts
        </Link>
        <h1 className="mt-1 text-xl font-semibold tracking-tight">{c.name}</h1>
        <p className="text-sm text-slate-600">
          {c.title}, <RecLink href={`/companies/${co.id}`}>{co.name}</RecLink> · {c.role}
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <ContactActivity id={c.id} />
          <Card title="AI outreach email">
            <p className="mb-3 text-xs text-slate-600">
              Personalised from this record: their property, the CRM note and how long since the last touch. Sending is simulated.
            </p>
            <AiWriter kind="outreach" id={c.id} />
          </Card>
        </div>
        <div className="space-y-4">
          <Card title="Contact details">
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-[11px] uppercase tracking-wide text-slate-500">Email</dt>
                <dd>{c.email}</dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wide text-slate-500">Phone</dt>
                <dd>{c.phone}</dd>
              </div>
            </dl>
          </Card>
          <Card title={c.role === "broker" ? "Listings brokered" : `Properties (${co.name})`}>
            <ul className="divide-y divide-slate-100">
              {props.map((p) => (
                <li key={p.id} className="py-2">
                  <RecLink href={`/listings/${p.id}`}>{p.address}</RecLink>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                    {p.city} · {p.type} · {money(p.price)} <StatusBadge status={p.status} />
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
