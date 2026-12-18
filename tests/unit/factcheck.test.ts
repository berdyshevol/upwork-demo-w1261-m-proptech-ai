import { describe, expect, it } from "vitest";
import { rulesPlan } from "@/lib/agent";
import { checkPhrased, phrasePrompt, type PhraseFacts } from "@/lib/tasks";
import type { Touches } from "@/lib/touches";
import { EXAMPLES } from "@/components/examples";

/**
 * A stand-in for the phrasing model: it reads ONLY the prompt (exactly what a
 * real model gets) and writes an answer from the facts in it. If a fact is
 * missing from the prompt, this fake cannot say it, just like the model.
 */
function fakeModel(prompt: string): string {
  const facts = JSON.parse(prompt.slice(prompt.indexOf("Tool results (JSON): ") + 21)) as PhraseFacts;
  const out: string[] = [];
  if (!facts.properties.length) return "No listings match that in the sample data.";
  if (facts.contactFilter?.startsWith("listing brokers")) {
    const brokers = [...new Set(facts.properties.map((p) => p.listingBroker))];
    out.push(`The ${facts.properties.length} listings are brokered by ${brokers.join(" and ")}.`);
  } else if (facts.contactFilter) {
    out.push(
      facts.matchingContacts.length
        ? `Reach out to ${facts.matchingContacts.map((c) => `${c.name} at ${c.company} (last contact ${c.lastContact})`).join(", ")}.`
        : "Everyone was reached recently.",
    );
    const others = facts.ownerCompanies.filter((c) => !facts.matchingContacts.some((m) => m.company === c.name));
    for (const c of others) out.push(`${c.name} is warm: ${c.peopleOnFile.map((p) => `${p.name} was reached ${p.lastContact}`).join(", ")}.`);
  } else if (facts.ownerCompanies.length) {
    out.push(`Owners: ${facts.ownerCompanies.map((c) => c.name).join(", ")}.`);
  } else {
    out.push(`Top match: ${facts.properties[0].address} at ${facts.properties[0].price}.`);
  }
  return out.join(" ");
}

const ask = (q: string, touches: Touches = {}) => {
  const plan = rulesPlan(q);
  const prompt = phrasePrompt(q, plan, touches);
  return { plan, prompt, check: (answer: string) => checkPhrased(answer, q, plan, touches) };
};

const [AUSTIN, DALLAS, OFFICE, MULTI, SA] = EXAMPLES;

describe("phrase prompt carries every fact the answer needs", () => {
  it("broker question: each listing names its listing broker", () => {
    const { prompt } = ask(SA);
    expect(prompt).toContain('"listingBroker":"Luis Ortega (Bluebonnet Realty Group)"');
  });
  it("stale-owner question: owner companies list ALL their people with recency", () => {
    const { prompt } = ask(DALLAS);
    expect(prompt).toMatch(/"name":"Elm & Akard Partners LP".*?"name":"Ben Foster".*?"lastContact":"30 days ago"/);
    expect(prompt).toMatch(/"name":"Brazos Lane Retail LLC".*?"name":"Grant Ellison".*?"lastContact":"12 days ago"/);
  });
  it("after a logged call the person is still on file, reached today", () => {
    const { prompt } = ask(DALLAS, { "K-10": { date: "2026-12-15", note: "" } });
    expect(prompt).toMatch(/"name":"Ben Foster","title":"General Partner","lastContact":"today"/);
  });
});

describe("fact check with a mocked model on all five showcase examples", () => {
  it.each(EXAMPLES)("faithful answer passes: %s", (q) => {
    const { prompt, check } = ask(q);
    const answer = fakeModel(prompt);
    expect(answer.length).toBeGreaterThan(20);
    expect(check(answer)).toEqual({ ok: true, problems: [] });
  });

  it("faithful answers still pass after a call is logged", () => {
    const touches: Touches = { "K-10": { date: "2026-12-15", note: "" }, "K-03": { date: "2026-12-15", note: "" } };
    for (const q of EXAMPLES) {
      const { prompt, check } = ask(q, touches);
      expect(check(fakeModel(prompt)).ok, q).toBe(true);
    }
  });

  it("catches the reviewed contradiction: 'no broker' while the trace shows Luis Ortega", () => {
    const r = ask(SA).check("There are 3 active listings in San Antonio, but no broker is listed for any of them.");
    expect(r.ok).toBe(false);
    expect(r.problems[0]).toContain("Luis Ortega");
  });

  it("catches the reviewed contradiction: 'no contacts on file' for companies that have them", () => {
    const r = ask(DALLAS).check(
      "Walter Ashford at Ashford Family Trust is the stalest at 200 days. Elm & Akard Partners LP and Brazos Lane Retail LLC have no contacts on file.",
    );
    expect(r.ok).toBe(false);
    expect(r.problems.join(" ")).toContain("Ben Foster");
    expect(r.problems.join(" ")).toContain("Grant Ellison");
  });

  it("catches names, day counts and prices that are not in the results", () => {
    expect(ask(AUSTIN).check("Call Rachel Kim first.").problems[0]).toContain("Rachel Kim");
    expect(ask(AUSTIN).check("Elena Ruiz was last reached 90 days ago.").problems[0]).toContain("90 days");
    expect(ask(OFFICE).check("2121 Main St is listed at $2M.").problems[0]).toContain("$2M");
    expect(ask(OFFICE).check("2121 Main St is listed at $22M.").ok).toBe(true);
    expect(ask(MULTI).check("The total is $28.4M; 2400 E Cesar Chavez St is $11.2 million.").ok).toBe(true);
  });
});

describe("address questions", () => {
  it("'Who owns 300 W 6th St?' finds that property and its owner", () => {
    const { prompt, check } = ask("Who owns 300 W 6th St?");
    expect(prompt).toContain('"address":"300 W 6th St"');
    expect(prompt).toContain("Congress Ridge Capital LLC");
    expect(prompt).not.toContain("2121 Main St");
    expect(check("300 W 6th St is owned by Congress Ridge Capital LLC.").ok).toBe(true);
  });
});
