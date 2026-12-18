import { execute, normalizePlan, type Plan } from "./agent";
import { companyById, contactById, propertiesOf, propertyById, properties, CITIES, PROPERTY_TYPES, STATUSES } from "./data";
import { money } from "./format";
import { sanitizeTouches, withTouches, type Touches } from "./touches";

/**
 * The four things a model is asked to do in this demo. The prompt is always
 * built from a task + record ids (never from free text the browser supplies,
 * except a length-capped question), so the gateway route cannot be used as a
 * generic relay. The BYOK path in the browser builds the very same prompt.
 */
export type Task =
  | { task: "plan"; question: string }
  | { task: "phrase"; question: string; plan: Plan }
  | { task: "describe"; propertyId: string }
  | { task: "outreach"; contactId: string };

export const MAX_QUESTION = 300;

export type TaskInput = { ok: true; task: Task; touches: Touches } | { ok: false; status: 400; error: string };

export function readTask(body: unknown): TaskInput {
  const bad = (error: string): TaskInput => ({ ok: false, status: 400, error });
  if (!body || typeof body !== "object") return bad("Bad request.");
  const b = body as Record<string, unknown>;
  const touches = sanitizeTouches(b.touches);
  const question = typeof b.question === "string" ? b.question.trim().slice(0, MAX_QUESTION) : "";
  switch (b.task) {
    case "plan":
      return question ? { ok: true, task: { task: "plan", question }, touches } : bad("Missing question.");
    case "phrase": {
      const plan = normalizePlan(b.plan);
      return question && plan ? { ok: true, task: { task: "phrase", question, plan }, touches } : bad("Missing question or plan.");
    }
    case "describe":
      return typeof b.propertyId === "string" && propertyById(b.propertyId)
        ? { ok: true, task: { task: "describe", propertyId: b.propertyId }, touches }
        : bad("Unknown property.");
    case "outreach":
      return typeof b.contactId === "string" && contactById(b.contactId)
        ? { ok: true, task: { task: "outreach", contactId: b.contactId }, touches }
        : bad("Unknown contact.");
    default:
      return bad("Unknown task.");
  }
}

export function buildPrompt(t: Task, touches: Touches = {}): string {
  if (t.task === "plan") return planPrompt(t.question);
  if (t.task === "phrase") return phrasePrompt(t.question, t.plan, touches);
  if (t.task === "describe") return describePrompt(t.propertyId);
  return outreachPrompt(t.contactId, touches);
}

export function planPrompt(question: string): string {
  return `You are the planner of a real-estate sales assistant. You do NOT answer the question. You choose which tools to run.
Tools run as a pipeline in this order (each works on the previous step's output):
1. searchListings {city?, type?, status?, minUnits?, minPrice?, maxPrice?}  -> properties
   city: ${CITIES.join(" | ")}; type: ${PROPERTY_TYPES.join(" | ")}; status: ${STATUSES.join(" | ")}; prices in US dollars.
2. getOwner {} -> the owner companies (LLCs, LPs, trusts) of those properties
3. getContacts {notContactedDays?, side?, role?} -> people. side "owner" (default, people at the owner companies) or "broker" (listing brokers). notContactedDays N keeps only people not reached in N+ days. role: owner | asset manager | broker.
4. draftOutreach {limit} -> email drafts for the first N contacts (max 5). Only if the user asks for drafts/outreach.
Include only the steps needed. If the question is not about these listings, owners or contacts, return {"steps":[]}.
Return ONLY JSON, no prose, shaped like:
{"steps":[{"tool":"searchListings","args":{"city":"Dallas","type":"retail"}},{"tool":"getOwner","args":{}}]}

Question: ${JSON.stringify(question)}`;
}

export function phrasePrompt(question: string, plan: Plan, touches: Touches): string {
  const r = execute(plan, touches);
  const facts = {
    properties: r.properties.map((p) => ({ id: p.id, address: p.address, city: p.city, type: p.type, units: p.units, price: money(p.price), status: p.status, ownerId: p.ownerId })),
    ownerCompanies: r.companies.map((c) => ({ id: c.id, name: c.name, kind: c.kind })),
    contacts: r.contacts.map((c) => ({ id: c.id, name: c.name, title: c.title, companyId: c.companyId, lastContact: c.daysSinceContact === null ? "never" : `${c.daysSinceContact} days ago`, notes: c.loggedNote || c.notes })),
    recentlyReachedColleagues: r.coordinate.map((c) => ({ name: c.name, companyId: c.companyId, lastContact: `${c.daysSinceContact} days ago` })),
    draftsPrepared: r.drafts.length,
  };
  return `You are a concise assistant for a commercial real-estate sales rep. Answer the rep's question in at most 4 plain sentences (under 100 words) using ONLY the tool results below. Name people and companies, include day counts and prices exactly as given, and add one practical next step grounded in the contact notes. If a colleague at the same company was reached recently, say to coordinate with them. If the results are empty, say so plainly. No markdown, no lists, no headings, do not invent data, do not mention record ids.

Question: ${JSON.stringify(question)}
Tool results (JSON): ${JSON.stringify(facts)}`;
}

export function describePrompt(propertyId: string): string {
  const p = propertyById(propertyId)!;
  return `Write an MLS-ready listing description (90-130 words, one paragraph, plain text, no headline, no emoji) for this property. Use only the facts given; do not invent amenities, rents or numbers. Follow US fair-housing advertising rules: describe the property, never the kind of buyer or tenant. End with one sentence inviting qualified buyers to request financials or a showing.

Facts: ${JSON.stringify({ address: p.address, city: p.city, zip: p.zip, type: p.type, units: p.units, sqft: p.sqft, yearBuilt: p.yearBuilt, askingPrice: money(p.price), status: p.status, features: p.features })}`;
}

export function outreachPrompt(contactId: string, touches: Touches): string {
  const c = withTouches(touches).find((x) => x.id === contactId)!;
  const company = companyById(c.companyId)!;
  const owned = propertiesOf(company.id);
  const brokered = properties.filter((p) => p.brokerId === c.id);
  const props = (c.role === "broker" ? brokered : owned).map((p) => ({ address: p.address, city: p.city, type: p.type, units: p.units, price: money(p.price), status: p.status }));
  return `Write a short, personal outreach email from a commercial real-estate sales rep to this contact. 90-140 words. First line: "Subject: ..." then a blank line, then the body. Reference one specific property and the CRM note naturally; acknowledge the time since the last contact without guilt-tripping; one clear ask (a 15-minute call). Plain text, no emoji, no placeholders except signing off as "[Your name]". Use only the facts given.

Contact: ${JSON.stringify({ name: c.name, title: c.title, company: company.name, role: c.role, lastContact: c.daysSinceContact === null ? "never contacted" : `${c.daysSinceContact} days ago`, crmNote: c.loggedNote ? `${c.loggedNote} (earlier: ${c.notes})` : c.notes })}
Their properties: ${JSON.stringify(props)}`;
}

/**
 * The prompt for the shared gateway (no-key path). Visitor-typed note text is
 * dropped: only the touch DATE (validated ISO, not after TODAY) is kept, so the
 * prompt is built from server-side seed records, enums, numbers and the
 * length-capped question. Returns the exact string sent as the gateway body.
 */
export function gatewayPrompt(body: unknown): { ok: true; prompt: string } | { ok: false; status: 400; error: string } {
  const input = readTask(body);
  if (!input.ok) return input;
  const datesOnly: Touches = {};
  for (const [id, t] of Object.entries(input.touches)) datesOnly[id] = { date: t.date, note: "" };
  return { ok: true, prompt: buildPrompt(input.task, datesOnly) };
}

/** Pulls a plan out of model text (tolerates code fences and surrounding prose). */
export function parsePlanText(text: string): Plan | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return normalizePlan(JSON.parse(text.slice(start, end + 1)));
  } catch {
    return null;
  }
}

/** Splits "Subject: ...\n\nbody" model output. */
export function splitEmail(text: string): { subject: string; body: string } {
  const t = text.trim().replace(/^```[a-z]*\n?|```$/g, "").trim();
  const m = t.match(/^\**subject:?\**\s*(.+)\n+([\s\S]*)$/i);
  return m ? { subject: m[1].trim(), body: m[2].trim() } : { subject: "", body: t };
}
