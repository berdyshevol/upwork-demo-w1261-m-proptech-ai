import { execute, normalizePlan, type Plan } from "./agent";
import { companies, companyById, contactById, contacts, propertiesOf, propertyById, properties, CITIES, PROPERTY_TYPES, STATUSES } from "./data";
import { money, since } from "./format";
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
1. searchListings {address?, city?, type?, status?, minUnits?, minPrice?, maxPrice?}  -> properties
   address: a street address the user names, e.g. "300 W 6th St" (use it for "who owns <address>" questions); city: ${CITIES.join(" | ")}; type: ${PROPERTY_TYPES.join(" | ")}; status: ${STATUSES.join(" | ")}; prices in US dollars.
2. getOwner {} -> the owner companies (LLCs, LPs, trusts) of those properties
3. getContacts {notContactedDays?, side?, role?} -> people. side "owner" (default, people at the owner companies) or "broker" (listing brokers). notContactedDays N keeps only people not reached in N+ days. role: owner | asset manager | broker.
4. draftOutreach {limit} -> email drafts for the first N contacts (max 5). Only if the user asks for drafts/outreach.
Include only the steps needed. If the question is not about these listings, owners or contacts, return {"steps":[]}.
Return ONLY JSON, no prose, shaped like:
{"steps":[{"tool":"searchListings","args":{"city":"Dallas","type":"retail"}},{"tool":"getOwner","args":{}}]}

Question: ${JSON.stringify(question)}`;
}

/**
 * Everything the phrasing model may say, by name. Each property carries its
 * owner and listing broker; each owner company carries ALL its people on file
 * with last-contact recency (not only the ones the filter matched), so the
 * model cannot conclude "no broker" or "no contacts on file" from a gap.
 */
export interface PhraseFacts {
  properties: { address: string; city: string; type: string; units: number; price: string; status: string; ownerCompany: string; listingBroker: string }[];
  ownerCompanies: { name: string; kind: string; peopleOnFile: { name: string; title: string; lastContact: string }[] }[];
  contactFilter: string | null;
  matchingContacts: { name: string; title: string; company: string; role: string; lastContact: string; notes: string }[];
  recentlyReachedColleagues: { name: string; company: string; lastContact: string }[];
  draftsPrepared: number;
}

export function phraseFacts(plan: Plan, touches: Touches = {}): PhraseFacts {
  const r = execute(plan, touches);
  const people = withTouches(touches);
  const contactStep = plan.steps.find((s) => s.tool === "getContacts");
  const cArgs = contactStep?.tool === "getContacts" ? contactStep.args : undefined;
  const side = cArgs?.side === "broker" ? "listing brokers of these properties" : "owner-side contacts at these owner companies";
  return {
    properties: r.properties.map((p) => ({
      address: p.address,
      city: p.city,
      type: p.type,
      units: p.units,
      price: money(p.price),
      status: p.status,
      ownerCompany: companyById(p.ownerId)?.name ?? "unknown",
      listingBroker: `${contactById(p.brokerId)?.name} (${companyById(contactById(p.brokerId)?.companyId ?? "")?.name})`,
    })),
    ownerCompanies: r.companies.map((c) => ({
      name: c.name,
      kind: c.kind,
      peopleOnFile: people.filter((k) => k.companyId === c.id).map((k) => ({ name: k.name, title: k.title, lastContact: since(k.daysSinceContact) })),
    })),
    contactFilter: cArgs
      ? `${side}${cArgs.role ? `, role ${cArgs.role}` : ""}${cArgs.notContactedDays !== undefined ? `, NOT reached in ${cArgs.notContactedDays}+ days (people reached more recently are left out of matchingContacts but are still on file)` : ""}`
      : null,
    matchingContacts: r.contacts.map((c) => ({
      name: c.name,
      title: c.title,
      company: companyById(c.companyId)?.name ?? "",
      role: c.role,
      lastContact: since(c.daysSinceContact),
      notes: c.loggedNote || c.notes,
    })),
    recentlyReachedColleagues: r.coordinate.map((c) => ({ name: c.name, company: companyById(c.companyId)?.name ?? "", lastContact: since(c.daysSinceContact) })),
    draftsPrepared: r.drafts.length,
  };
}

export function phrasePrompt(question: string, plan: Plan, touches: Touches): string {
  const facts = phraseFacts(plan, touches);
  return `You are a concise assistant for a commercial real-estate sales rep. Answer the rep's question in at most 4 plain sentences (under 100 words) using ONLY the tool results below. Name people and companies, include day counts and prices exactly as given, and add one practical next step grounded in the contact notes. If a colleague at the same company was reached recently, say to coordinate with them.
Rules: every property lists its owner company and listing broker, so never say a property has no broker or no owner. peopleOnFile lists EVERY person at an owner company; if a company is missing from matchingContacts it is because its people were reached recently, never because it has no contacts on file. CRM notes are included only for matchingContacts; when there are none, base the next step on the listing facts and do not comment on notes. Only say results are empty when properties is empty. Mention no person, company, address, price or day count that is not in the results. No markdown, no lists, no headings.

Question: ${JSON.stringify(question)}
Tool results (JSON): ${JSON.stringify(facts)}`;
}

/* ---- fact check on the phrased answer (deterministic, runs in the browser) ---- */

const NEG_CONTACT = /\b(?:no (?:known |listed |owner[- ]side )?contacts? (?:on file|listed|recorded|information|details)|no (?:known|listed) contacts?|(?:has|have|had) no contacts?|without (?:any )?contacts?|no one on file|nobody on file)\b/i;
const NEG_BROKER = /\b(?:no (?:listing )?brokers?\b|without (?:a |any )?(?:listing )?brokers?\b|not (?:listed|represented) by any broker|unrepresented)/i;

function amount(num: string, unit: string | undefined): number {
  const n = Number(num.replace(/,/g, ""));
  const u = (unit ?? "").toLowerCase();
  if (u === "m" || u === "mm" || u === "million") return n * 1_000_000;
  if (u === "k" || u === "thousand") return n * 1_000;
  return n;
}

/**
 * Checks a model-written answer against the tool results it was given:
 * no record names that are not in the results, no "no broker" / "no contacts
 * on file" claims the results contradict, and no day counts or prices that do
 * not appear in the results or the question. Any problem means the UI shows the
 * deterministic answer instead.
 */
export function checkPhrased(answer: string, question: string, plan: Plan, touches: Touches = {}): { ok: boolean; problems: string[] } {
  const facts = phraseFacts(plan, touches);
  const problems: string[] = [];
  const text = answer.replace(/[’]/g, "'");
  const lower = text.toLowerCase();
  const inFacts = JSON.stringify(facts).toLowerCase();

  const universe = [...contacts.map((c) => c.name), ...companies.map((c) => c.name), ...properties.map((p) => p.address)];
  for (const name of universe) {
    if (lower.includes(name.toLowerCase()) && !inFacts.includes(name.toLowerCase())) problems.push(`mentions ${name}, which is not in the tool results`);
  }

  const sentences = text.split(/(?<=[.!?])\s+/);
  for (const s of sentences) {
    if (NEG_CONTACT.test(s)) {
      const named = facts.ownerCompanies.filter((c) => s.toLowerCase().includes(c.name.toLowerCase()) || s.toLowerCase().includes(c.name.toLowerCase().replace(/ (llc|lp)$/, "")));
      const contradicted = named.length ? named.filter((c) => c.peopleOnFile.length > 0) : facts.ownerCompanies.length && facts.ownerCompanies.every((c) => c.peopleOnFile.length > 0) ? facts.ownerCompanies : [];
      for (const c of contradicted.slice(0, 3)) problems.push(`says no contacts on file, but ${c.name} has ${c.peopleOnFile.map((k) => k.name).join(", ")}`);
    }
    if (NEG_BROKER.test(s) && facts.properties.length) problems.push(`says there is no broker, but the listings are brokered by ${[...new Set(facts.properties.map((p) => p.listingBroker))].join(", ")}`);
  }

  const days = new Set<number>();
  for (const k of [...facts.matchingContacts, ...facts.recentlyReachedColleagues, ...facts.ownerCompanies.flatMap((c) => c.peopleOnFile)]) {
    const m = k.lastContact.match(/^(\d+) days?/);
    if (m) days.add(Number(m[1]));
    if (k.lastContact === "today") days.add(0);
  }
  for (const s of plan.steps) if (s.tool === "getContacts" && s.args.notContactedDays !== undefined) days.add(s.args.notContactedDays);
  for (const m of question.matchAll(/\d+/g)) days.add(Number(m[0]));
  for (const m of text.matchAll(/\b(\d+)[ -](?:\+ )?days?\b/gi)) {
    if (!days.has(Number(m[1]))) problems.push(`says ${m[0]}, which no record shows`);
  }

  const prices = properties.filter((p) => facts.properties.some((f) => f.address === p.address)).map((p) => p.price);
  const allowed = [...prices, prices.reduce((a, b) => a + b, 0)];
  for (const s of plan.steps) if (s.tool === "searchListings") allowed.push(...[s.args.minPrice, s.args.maxPrice].filter((x): x is number => !!x));
  for (const m of question.matchAll(/\$?\s?([\d.,]+)\s*(m|mm|million|k|thousand)?\b/gi)) allowed.push(amount(m[1], m[2] || (Number(m[1]) < 1000 ? "m" : undefined)));
  for (const m of text.matchAll(/\$\s?([\d][\d,]*(?:\.\d+)?)\s*(mm|m|million|k|thousand)?\b/gi)) {
    const v = amount(m[1], m[2]);
    if (!allowed.some((a) => Math.abs(a - v) <= Math.max(1, a * 0.006))) problems.push(`quotes ${m[0].trim()}, which matches no listing price`);
  }
  return { ok: problems.length === 0, problems };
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
