import { properties } from "./data";

/**
 * MOCKED third-party connectors. No external call is ever made; the sync logs
 * are deterministic sample output that shows what a real run would report.
 */
export type Health = "healthy" | "warning" | "not connected";

export interface Connector {
  id: string;
  name: string;
  provider: string;
  direction: "inbound" | "two-way" | "outbound";
  health: Health;
  lastSync: string;
  schedule: string;
  records: string;
  mapping: [string, string][];
  /** Log lines for one simulated run; `touches` = calls logged in this browser. */
  run: (touches: number) => string[];
}

const mls = properties.filter((p) => p.source === "MLS feed").length;
const county = properties.filter((p) => p.source === "County records").length;

export const CONNECTORS: Connector[] = [
  {
    id: "mls",
    name: "MLS listing feed",
    provider: "RESO Web API (OData)",
    direction: "inbound",
    health: "healthy",
    lastSync: "Dec 15, 2026 06:00 CT",
    schedule: "every 15 min, incremental by ModificationTimestamp",
    records: `${mls} listings`,
    mapping: [
      ["ListingKey", "property.id"],
      ["UnparsedAddress, PostalCode", "property.address, zip"],
      ["PropertySubType", "property.type"],
      ["NumberOfUnitsTotal", "property.units"],
      ["ListPrice", "property.price"],
      ["StandardStatus", "property.status"],
      ["ListAgentKey", "property.brokerId → contact"],
    ],
    run: () => [
      "GET /Property?$filter=ModificationTimestamp gt 2026-12-15T05:45Z  → 3 changed",
      "P-305 618 Yale St: new listing, inserted",
      "P-204 7134 Lakewood Blvd: StandardStatus Active → Pending, updated",
      "P-102 1907 Rosewood Ave: photos changed, no field updates",
      "Upserted 2, unchanged 1, errors 0",
    ],
  },
  {
    id: "county",
    name: "County deed and appraisal records",
    provider: "Travis, Dallas, Harris, Bexar appraisal districts + TX SOS",
    direction: "inbound",
    health: "healthy",
    lastSync: "Dec 15, 2026 02:10 CT",
    schedule: "nightly bulk file + on-demand parcel lookup",
    records: `${properties.length} parcels, ${county} off-market only here`,
    mapping: [
      ["Owner name (deed)", "company.name"],
      ["Situs address", "property.address (match key)"],
      ["Deed date, instrument #", "company.recordSource"],
      ["SOS filing: managing member", "contact (role: owner)"],
    ],
    run: () => [
      `Matched ${properties.length} of ${properties.length} parcels by normalized situs address`,
      "P-206 1414 N Bishop Ave: new deed recorded, owner of record changed, flagged for review",
      "Bayou Crest Retail LLC: SOS managing member unchanged (Nadia Hassan)",
      "Off-market owners refreshed: 3 parcels with no active listing",
    ],
  },
  {
    id: "crm",
    name: "CRM sync",
    provider: "HubSpot or Salesforce (whichever the sales team uses)",
    direction: "two-way",
    health: "warning",
    lastSync: "Dec 15, 2026 06:05 CT",
    schedule: "webhooks + 10 min reconciliation",
    records: "22 contacts, 16 companies",
    mapping: [
      ["Contact.lastActivityDate", "contact.lastContacted"],
      ["Contact notes / engagements", "contact.notes"],
      ["Company.name + domain", "company (dedupe key)"],
      ["Deal ↔ property", "property.id"],
    ],
    run: (touches) => [
      touches > 0
        ? `Pushed ${touches} call ${touches === 1 ? "log" : "logs"} recorded in this browser as engagements`
        : "No new call logs to push (log a call on any contact to see it here)",
      "Pulled 1 updated contact: Carla Jensen title unchanged, phone updated",
      "Conflict: Heights Row Residential LLC exists twice in CRM (two domains), kept for manual merge",
      "Done: 1 warning needs review",
    ],
  },
  {
    id: "email",
    name: "Email and calendar",
    provider: "Gmail / Outlook via OAuth",
    direction: "outbound",
    health: "not connected",
    lastSync: "never (simulated)",
    schedule: "on send; replies polled every 5 min",
    records: "0 sent",
    mapping: [
      ["Outreach draft", "message (sent from the rep's own mailbox)"],
      ["Reply received", "contact.lastContacted + note"],
      ["Meeting booked", "activity on contact and property"],
    ],
    run: () => [
      "Simulated: no mailbox connected in this demo, nothing was sent",
      "A real run would send approved drafts from the rep's mailbox and log each as a touch",
    ],
  },
];
