import {
  CITIES,
  companyById,
  PROPERTY_TYPES,
  properties,
  STATUSES,
  type City,
  type Company,
  type Property,
  type PropertyType,
  type Role,
  type Status,
} from "./data";
import { money, plural } from "./format";
import { outreachTemplate } from "./templates";
import { withTouches, type LiveContact, type Touches } from "./touches";

/**
 * The "Ask the data" agent.
 *
 * A plan is a short pipeline of tool calls. The model (or, as fallback, the
 * rules planner below) only decides WHICH tools run with WHICH arguments. The
 * tools themselves are plain deterministic TypeScript over the data, run on the
 * server, so every number in an answer can be traced to a record.
 */

export const TOOL_ORDER = ["searchListings", "getOwner", "getContacts", "draftOutreach"] as const;
export type ToolName = (typeof TOOL_ORDER)[number];

export interface SearchArgs {
  /** Street address, matched loosely ("300 W 6th St", "300 west 6th street"). */
  address?: string;
  city?: City;
  type?: PropertyType;
  status?: Status;
  minUnits?: number;
  minPrice?: number;
  maxPrice?: number;
}
export interface ContactArgs {
  /** Only contacts NOT reached in at least this many days (never-contacted always qualify). */
  notContactedDays?: number;
  /** owner = people at the owner companies; broker = listing brokers of the properties. */
  side?: "owner" | "broker";
  role?: Role;
}
export interface DraftArgs {
  limit: number;
}

export type Step =
  | { tool: "searchListings"; args: SearchArgs }
  | { tool: "getOwner"; args: Record<string, never> }
  | { tool: "getContacts"; args: ContactArgs }
  | { tool: "draftOutreach"; args: DraftArgs };

export interface Plan {
  steps: Step[];
}

const ROLES: Role[] = ["owner", "asset manager", "broker"];

function pickEnum<T extends string>(v: unknown, allowed: readonly T[]): T | undefined {
  if (typeof v !== "string") return undefined;
  const key = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, "");
  const s = key(v);
  return allowed.find((a) => key(a) === s);
}

function pickNum(v: unknown, min: number, max: number): number | undefined {
  const n = typeof v === "string" ? Number(v.replace(/[$,]/g, "")) : v;
  if (typeof n !== "number" || !Number.isFinite(n)) return undefined;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/** Lowercase, no punctuation, common street words abbreviated: "300 West 6th Street" -> "300 w 6th st". */
export function normAddress(s: string): string {
  const abbr: Record<string, string> = {
    street: "st", avenue: "ave", road: "rd", boulevard: "blvd", lane: "ln", drive: "dr",
    north: "n", south: "s", east: "e", west: "w", sixth: "6th",
  };
  return s
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => abbr[w] ?? w)
    .join(" ");
}

/** Finds a street address in free text: a known listing address first, else anything shaped like "123 Main St". */
export function findAddress(text: string): string | undefined {
  const q = ` ${normAddress(text)} `;
  const known = properties.find((p) => q.includes(` ${normAddress(p.address)} `) || q.includes(` ${normAddress(p.address).replace(/ (st|ave|rd|blvd|ln|dr)$/, "")} `));
  if (known) return known.address;
  const m = q.match(/ (\d{1,6}(?: [nsew])? [a-z0-9]+(?: [a-z]+)? (?:st|ave|rd|blvd|ln|dr|broadway|way|pkwy|hwy))(?= )/);
  if (!m) return undefined;
  return m[1]
    .split(" ")
    .map((w) => (/^[nsew]$/.test(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
    .join(" ");
}

/** True when the query names this address, with or without the street suffix ("300 W 6th" matches "300 W 6th St"). */
export function addressMatches(propertyAddress: string, query: string): boolean {
  const a = normAddress(propertyAddress);
  const q = normAddress(query);
  if (!/^\d+ \S/.test(q)) return false;
  return a === q || a.startsWith(`${q} `) || q.startsWith(`${a} `);
}

/**
 * Turns untrusted plan JSON (from a model or a browser) into a valid pipeline:
 * unknown tools and arguments are dropped, steps are put in pipeline order,
 * and missing prerequisites are inserted. Returns null if it is not a plan at all.
 */
export function normalizePlan(raw: unknown): Plan | null {
  if (!raw || typeof raw !== "object") return null;
  const stepsIn = (raw as { steps?: unknown }).steps;
  if (!Array.isArray(stepsIn)) return null;
  const byTool = new Map<ToolName, Step>();
  for (const s of stepsIn.slice(0, 8)) {
    if (!s || typeof s !== "object") continue;
    const tool = (s as { tool?: unknown }).tool;
    const a = ((s as { args?: unknown }).args ?? {}) as Record<string, unknown>;
    const args = a && typeof a === "object" ? a : {};
    if (tool === "searchListings") {
      const sa: SearchArgs = {};
      const address = typeof args.address === "string" ? args.address.replace(/[^A-Za-z0-9 .#-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) : "";
      if (/^\d+ \S/.test(normAddress(address))) sa.address = address;
      const city = pickEnum(args.city, CITIES);
      const type = pickEnum(args.type, PROPERTY_TYPES);
      const status = pickEnum(args.status, STATUSES);
      const minUnits = pickNum(args.minUnits, 1, 10_000);
      const minPrice = pickNum(args.minPrice, 0, 1e10);
      const maxPrice = pickNum(args.maxPrice, 0, 1e10);
      if (city) sa.city = city;
      if (type) sa.type = type;
      if (status) sa.status = status;
      if (minUnits) sa.minUnits = minUnits;
      if (minPrice) sa.minPrice = minPrice;
      if (maxPrice) sa.maxPrice = maxPrice;
      byTool.set("searchListings", { tool: "searchListings", args: sa });
    } else if (tool === "getOwner") {
      byTool.set("getOwner", { tool: "getOwner", args: {} });
    } else if (tool === "getContacts") {
      const ca: ContactArgs = {};
      const days = pickNum(args.notContactedDays, 0, 3650);
      if (days !== undefined) ca.notContactedDays = days;
      if (args.side === "broker") ca.side = "broker";
      const role = pickEnum(args.role, ROLES);
      if (role) ca.role = role;
      byTool.set("getContacts", { tool: "getContacts", args: ca });
    } else if (tool === "draftOutreach") {
      byTool.set("draftOutreach", { tool: "draftOutreach", args: { limit: pickNum(args.limit, 1, 5) ?? 3 } });
    }
  }
  if (byTool.size === 0) return { steps: [] };
  if (!byTool.has("searchListings")) byTool.set("searchListings", { tool: "searchListings", args: {} });
  if (byTool.has("draftOutreach") && !byTool.has("getContacts")) byTool.set("getContacts", { tool: "getContacts", args: {} });
  const contactsStep = byTool.get("getContacts") as Extract<Step, { tool: "getContacts" }> | undefined;
  if (contactsStep && contactsStep.args.side !== "broker" && !byTool.has("getOwner")) byTool.set("getOwner", { tool: "getOwner", args: {} });
  return { steps: TOOL_ORDER.filter((t) => byTool.has(t)).map((t) => byTool.get(t)!) };
}

/** Deterministic fallback planner: keyword rules over the question. */
export function rulesPlan(question: string): Plan {
  const q = ` ${question.toLowerCase().replace(/[’']/g, "'")} `;
  const search: SearchArgs = {};
  let understood = false;
  const address = findAddress(question);
  if (address) search.address = address;

  for (const c of CITIES) if (q.includes(c.toLowerCase())) search.city = c;
  if (/multi-?family|apartment|multi family/.test(q)) search.type = "multifamily";
  else if (/single-?family|single family|\bhouses?\b|\bhomes?\b|bungalow/.test(q)) search.type = "single-family";
  else if (/retail|shopping|strip cent/.test(q)) search.type = "retail";
  else if (/office/.test(q)) search.type = "office";
  if (/\bactive\b|for sale|on the market/.test(q)) search.status = "active";
  else if (/pending|under contract/.test(q)) search.status = "pending";
  else if (/off-?market|off market/.test(q)) search.status = "off-market";
  else if (/\bsold\b/.test(q)) search.status = "sold";

  const units = q.match(/(?:at least|over|more than|min(?:imum)?)?\s*(\d{1,4})\s*\+?\s*(?:units|doors)/);
  if (units) search.minUnits = Number(units[1]);
  const price = q.match(/(under|below|less than|over|above|more than)\s*(\$)?\s*([\d.]+)\s*(m|mm|million|k)?\b/);
  if (price && (price[2] || price[4])) {
    const mult = price[4] === "k" ? 1_000 : price[4] ? 1_000_000 : Number(price[3]) < 1000 ? 1_000_000 : 1;
    const v = Math.round(Number(price[3]) * mult);
    if (/under|below|less/.test(price[1])) search.maxPrice = v;
    else search.minPrice = v;
  }
  if (Object.keys(search).length > 0 || /listing|propert|deal|asset|portfolio|building/.test(q)) understood = true;

  const wantsDraft = /draft|outreach|write (an |a )?e-?mail|email them|reach out/.test(q);
  const wantsBroker = /broker/.test(q);
  const wantsContacts =
    wantsDraft || /contact|reach|call|haven't|have not|not been|touched|follow.?up|stale|go(ne)? cold|who should/.test(q);
  const wantsOwner = /owner|owns|landlord|llc|who holds/.test(q);
  if (wantsDraft || wantsBroker || wantsContacts || wantsOwner) understood = true;
  if (!understood) return { steps: [] };

  const steps: Step[] = [{ tool: "searchListings", args: search }];
  if (wantsBroker && !wantsOwner) {
    steps.push({ tool: "getContacts", args: { side: "broker" } });
  } else if (wantsContacts) {
    const ca: ContactArgs = {};
    const days = q.match(/(\d{1,4})\s*\+?\s*days?/) ?? q.match(/(\d{1,2})\s*months?/);
    if (days) ca.notContactedDays = /month/.test(days[0]) ? Number(days[1]) * 30 : Number(days[1]);
    else if (/stale|cold|haven't|have not|not been|never/.test(q)) ca.notContactedDays = 60;
    steps.push({ tool: "getOwner", args: {} }, { tool: "getContacts", args: ca });
  } else if (wantsOwner) {
    steps.push({ tool: "getOwner", args: {} });
  }
  if (wantsDraft) steps.push({ tool: "draftOutreach", args: { limit: 3 } });
  return normalizePlan({ steps }) ?? { steps: [] };
}

export interface TraceItem {
  id: string;
  label: string;
  sub: string;
  href: string;
}
export interface TraceStep {
  tool: ToolName;
  args: Record<string, unknown>;
  summary: string;
  items: TraceItem[];
  ms: number;
}
export interface Draft {
  contactId: string;
  to: string;
  subject: string;
  body: string;
}
export interface ExecResult {
  plan: Plan;
  trace: TraceStep[];
  properties: Property[];
  companies: Company[];
  contacts: LiveContact[];
  drafts: Draft[];
  answer: string;
  /** Owner contacts reached recently at a company that also has stale contacts. */
  coordinate: LiveContact[];
}

export function searchListings(args: SearchArgs): Property[] {
  return properties
    .filter(
      (p) =>
        (!args.address || addressMatches(p.address, args.address)) &&
        (!args.city || p.city === args.city) &&
        (!args.type || p.type === args.type) &&
        (!args.status || p.status === args.status) &&
        (!args.minUnits || p.units >= args.minUnits) &&
        (!args.minPrice || p.price >= args.minPrice) &&
        (!args.maxPrice || p.price <= args.maxPrice),
    )
    .sort((a, b) => b.price - a.price);
}

export function getOwner(props: Property[]): Company[] {
  const ids = [...new Set(props.map((p) => p.ownerId))];
  return ids.map((id) => companyById(id)!).filter(Boolean);
}

export function isStale(c: LiveContact, days: number): boolean {
  return c.daysSinceContact === null || c.daysSinceContact >= days;
}

const staleness = (c: LiveContact) => (c.daysSinceContact === null ? Infinity : c.daysSinceContact);

export function getContacts(
  props: Property[],
  owners: Company[],
  args: ContactArgs,
  people: LiveContact[],
): { contacts: LiveContact[]; considered: LiveContact[] } {
  const pool =
    args.side === "broker"
      ? people.filter((c) => props.some((p) => p.brokerId === c.id))
      : people.filter((c) => owners.some((o) => o.id === c.companyId));
  const considered = args.role ? pool.filter((c) => c.role === args.role) : pool;
  const days = args.notContactedDays;
  const chosen = days === undefined ? considered : considered.filter((c) => isStale(c, days));
  return { contacts: [...chosen].sort((a, b) => staleness(b) - staleness(a)), considered };
}

function describeSearch(a: SearchArgs, n: number): string {
  const parts: string[] = [];
  if (a.status) parts.push(a.status);
  if (a.type) parts.push(a.type);
  parts.push(n === 1 ? "listing" : "listings");
  let s = parts.join(" ");
  if (a.address) s += ` at ${a.address}`;
  if (a.city) s += ` in ${a.city}`;
  if (a.minUnits) s += ` with ${a.minUnits}+ units`;
  if (a.minPrice) s += ` over ${money(a.minPrice)}`;
  if (a.maxPrice) s += ` under ${money(a.maxPrice)}`;
  return s;
}

function ago(c: LiveContact): string {
  return c.daysSinceContact === null ? "never contacted" : `${c.daysSinceContact} days`;
}

const listify = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join("; ")}; and ${xs[xs.length - 1]}`);

export const HELP_ANSWER =
  "I answer questions about the sample listings, owner companies and contacts. Try: \"Which multifamily owners in Austin haven't been contacted in 60 days?\" or \"Who owns the active office listings in Houston?\"";

export function execute(plan: Plan, touches: Touches = {}): ExecResult {
  const people = withTouches(touches);
  const res: ExecResult = { plan, trace: [], properties: [], companies: [], contacts: [], drafts: [], answer: "", coordinate: [] };
  if (plan.steps.length === 0) {
    res.answer = HELP_ANSWER;
    return res;
  }
  let searchArgs: SearchArgs = {};
  let contactArgs: ContactArgs = {};
  let considered: LiveContact[] = [];
  for (const step of plan.steps) {
    const t0 = performance.now();
    let summary = "";
    let items: TraceItem[] = [];
    if (step.tool === "searchListings") {
      searchArgs = step.args;
      res.properties = searchListings(step.args);
      summary = `${res.properties.length} ${describeSearch(step.args, res.properties.length)}`;
      items = res.properties.map((p) => ({ id: p.id, label: p.address, sub: `${p.city} · ${p.type} · ${plural(p.units, "unit")} · ${money(p.price)} · ${p.status}`, href: `/listings/${p.id}` }));
    } else if (step.tool === "getOwner") {
      res.companies = getOwner(res.properties);
      summary = `${res.companies.length} owner ${res.companies.length === 1 ? "company" : "companies"} of record`;
      items = res.companies.map((c) => {
        const n = res.properties.filter((p) => p.ownerId === c.id).length;
        return { id: c.id, label: c.name, sub: `${c.kind} · ${n} matching ${n === 1 ? "property" : "properties"} · ${c.recordSource}`, href: `/companies/${c.id}` };
      });
    } else if (step.tool === "getContacts") {
      contactArgs = step.args;
      const r = getContacts(res.properties, res.companies, step.args, people);
      res.contacts = r.contacts;
      considered = r.considered;
      const who = step.args.side === "broker" ? "listing broker" : "owner-side contact";
      summary =
        step.args.notContactedDays !== undefined
          ? `${res.contacts.length} of ${plural(considered.length, who)} not reached in ${step.args.notContactedDays}+ days`
          : plural(res.contacts.length, who);
      items = res.contacts.map((c) => ({ id: c.id, label: c.name, sub: `${c.title}, ${companyById(c.companyId)?.name} · last contact: ${ago(c)}`, href: `/contacts/${c.id}` }));
    } else {
      const targets = res.contacts.slice(0, step.args.limit);
      res.drafts = targets.map((c) => {
        const company = companyById(c.companyId)!;
        const props = step.tool === "draftOutreach" && contactArgs.side === "broker"
          ? res.properties.filter((p) => p.brokerId === c.id)
          : res.properties.filter((p) => p.ownerId === c.companyId);
        const t = outreachTemplate(c, company, props);
        return { contactId: c.id, to: `${c.name} <${c.email}>`, subject: t.subject, body: t.body };
      });
      summary = `${res.drafts.length} outreach ${res.drafts.length === 1 ? "draft" : "drafts"} prepared (not sent)`;
      items = res.drafts.map((d) => ({ id: d.contactId, label: d.to, sub: d.subject, href: `/contacts/${d.contactId}` }));
    }
    res.trace.push({ tool: step.tool, args: step.args as Record<string, unknown>, summary, items, ms: Math.max(1, Math.round(performance.now() - t0)) });
  }

  if (contactArgs.notContactedDays !== undefined && contactArgs.side !== "broker") {
    const staleCompanies = new Set(res.contacts.map((c) => c.companyId));
    res.coordinate = considered.filter((c) => staleCompanies.has(c.companyId) && !res.contacts.includes(c));
  }
  res.answer = composeAnswer(res, searchArgs, contactArgs);
  return res;
}

function composeAnswer(r: ExecResult, s: SearchArgs, c: ContactArgs): string {
  const tools = r.plan.steps.map((x) => x.tool);
  const desc = describeSearch(s, r.properties.length);
  if (r.properties.length === 0) return `No ${describeSearch(s, 2)} in the sample data.`;
  const are = r.properties.length === 1 ? "is" : "are";
  const out: string[] = [];
  if (tools.includes("getContacts")) {
    const days = c.notContactedDays;
    if (c.side === "broker") {
      out.push(
        `${r.properties.length} ${desc} ${are} listed by ${plural(r.contacts.length, "broker")}: ` +
          listify(r.contacts.map((k) => `${k.name} (${companyById(k.companyId)?.name}, ${plural(r.properties.filter((p) => p.brokerId === k.id).length, "listing")})`)) +
          ".",
      );
    } else if (r.contacts.length === 0) {
      out.push(
        days !== undefined
          ? `Good news: every owner contact behind the ${r.properties.length} ${desc} was reached within the last ${days} days.`
          : `No owner contacts on file for the ${r.properties.length} ${desc}.`,
      );
    } else {
      const lead =
        days !== undefined
          ? `${r.contacts.length} owner ${r.contacts.length === 1 ? "contact has" : "contacts have"} not been reached in ${days}+ days across ${new Set(r.contacts.map((k) => k.companyId)).size} of the ${r.companies.length} companies that own the ${r.properties.length} ${desc}: `
          : `The ${r.properties.length} ${desc} ${are} owned by ${plural(r.companies.length, "company", "companies")} with ${plural(r.contacts.length, "contact")} on file: `;
      out.push(lead + listify(r.contacts.map((k) => `${k.name}, ${k.title} at ${companyById(k.companyId)?.name} (${ago(k)})`)) + ".");
      if (r.coordinate.length) {
        out.push(
          `Coordinate first: ${listify(r.coordinate.map((k) => `${k.name} at ${companyById(k.companyId)?.name} was reached ${ago(k)} ago`))}.`,
        );
      }
    }
  } else if (tools.includes("getOwner")) {
    out.push(
      `${r.properties.length} ${desc}, owned by ${r.companies.length} ${r.companies.length === 1 ? "company" : "companies"}: ` +
        listify(r.companies.map((co) => `${co.name} (${r.properties.filter((p) => p.ownerId === co.id).length})`)) +
        ".",
    );
  } else {
    const total = r.properties.reduce((a, p) => a + p.price, 0);
    out.push(
      `${r.properties.length} ${desc}, ${money(total)} total asking. Largest: ` +
        listify(r.properties.slice(0, 3).map((p) => `${p.address}, ${p.city} (${money(p.price)}, ${p.status})`)) +
        ".",
    );
  }
  if (r.drafts.length) out.push(`I drafted ${r.drafts.length} outreach ${r.drafts.length === 1 ? "email" : "emails"} below; nothing was sent.`);
  return out.join(" ");
}
