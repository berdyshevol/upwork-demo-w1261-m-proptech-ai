import type { Company, Contact, Property } from "./data";
import { money } from "./format";

/**
 * Deterministic fallbacks for the two writing features. Used when no model is
 * reachable (no key, shared gateway busy or off), so the button never dead-ends.
 * The UI labels these as templates, not AI output.
 */

const firstName = (n: string) => n.split(" ")[0];

const typeWord: Record<Property["type"], string> = {
  "single-family": "single-family home",
  multifamily: "multifamily community",
  retail: "retail center",
  office: "office building",
};

export function outreachTemplate(c: Contact & { daysSinceContact?: number | null }, company: Company, props: Property[]) {
  const p = props[0];
  const gap =
    c.daysSinceContact === null || c.daysSinceContact === undefined
      ? "We have not spoken yet"
      : c.daysSinceContact > 60
        ? `It has been a few months since we last spoke`
        : `Following up on our recent conversation`;
  const subject = p ? `${p.address}: quick market update` : `Checking in: ${company.name}`;
  const body = [
    `Hi ${firstName(c.name)},`,
    "",
    `${gap}${p ? ` about ${p.address}` : ""}. ${
      p
        ? `We are seeing steady buyer interest in ${p.city} ${p.type} assets around ${money(p.price)}, and I put together a short comparable-sales snapshot for ${company.name}.`
        : `I put together a short market snapshot for ${company.name}.`
    }`,
    "",
    `Would a 15-minute call next week work to walk through it?`,
    "",
    "Best,",
    "[Your name]",
  ].join("\n");
  return { subject, body };
}

export function describeTemplate(p: Property): string {
  const unitLine = p.units > 1 ? `${p.units} units across ${p.sqft.toLocaleString("en-US")} sq ft` : `${p.sqft.toLocaleString("en-US")} sq ft`;
  return [
    `${p.address} is a ${p.yearBuilt} ${typeWord[p.type]} in ${p.city} (${p.zip}) offering ${unitLine}.`,
    p.features.length ? `Highlights include ${p.features.slice(0, -1).join(", ")}${p.features.length > 1 ? " and " : ""}${p.features[p.features.length - 1].toLowerCase()}.` : "",
    `Offered at ${money(p.price)}. Contact the listing broker for financials and showing times.`,
  ]
    .filter(Boolean)
    .join(" ");
}
