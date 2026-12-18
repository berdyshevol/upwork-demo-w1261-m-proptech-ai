import { describe, expect, it } from "vitest";
import { execute, HELP_ANSWER, normalizePlan, rulesPlan, searchListings } from "@/lib/agent";

const tools = (q: string) => rulesPlan(q).steps.map((s) => s.tool);

describe("rules planner", () => {
  it("plans the headline sales question as search -> owner -> contacts", () => {
    const plan = rulesPlan("Which multifamily owners in Austin haven't been contacted in 60 days?");
    expect(plan.steps).toEqual([
      { tool: "searchListings", args: { city: "Austin", type: "multifamily" } },
      { tool: "getOwner", args: {} },
      { tool: "getContacts", args: { notContactedDays: 60 } },
    ]);
  });
  it("adds draftOutreach when asked to draft", () => {
    expect(tools("Draft outreach to Dallas owners not contacted in 60 days")).toEqual(["searchListings", "getOwner", "getContacts", "draftOutreach"]);
  });
  it("routes broker questions to listing brokers", () => {
    const p = rulesPlan("Which brokers have active listings in San Antonio?");
    expect(p.steps[0]).toEqual({ tool: "searchListings", args: { city: "San Antonio", status: "active" } });
    expect(p.steps[1]).toEqual({ tool: "getContacts", args: { side: "broker" } });
  });
  it("parses units and price", () => {
    expect(rulesPlan("Active multifamily with 30+ units under $12M").steps[0].args).toEqual({
      type: "multifamily",
      status: "active",
      minUnits: 30,
      maxPrice: 12_000_000,
    });
  });
  it("months become days and 'over 60 days' is not read as a price", () => {
    const p = rulesPlan("Austin owners not called in over 3 months");
    expect(p.steps.find((s) => s.tool === "getContacts")?.args).toEqual({ notContactedDays: 90 });
    expect(p.steps[0].args).toEqual({ city: "Austin" });
  });
  it("returns an empty plan for off-topic questions", () => {
    expect(rulesPlan("what's the weather tomorrow?").steps).toEqual([]);
  });
});

describe("normalizePlan (untrusted model output)", () => {
  it("drops unknown tools and args, orders steps and inserts prerequisites", () => {
    const p = normalizePlan({
      steps: [
        { tool: "draftOutreach", args: { limit: 99 } },
        { tool: "deleteEverything", args: {} },
        { tool: "searchListings", args: { city: "houston", type: "Multi family", hack: 1, maxPrice: "5000000" } },
      ],
    });
    expect(p?.steps).toEqual([
      { tool: "searchListings", args: { city: "Houston", type: "multifamily", maxPrice: 5_000_000 } },
      { tool: "getOwner", args: {} },
      { tool: "getContacts", args: {} },
      { tool: "draftOutreach", args: { limit: 5 } },
    ]);
  });
  it("rejects non-plans and keeps an explicit empty plan", () => {
    expect(normalizePlan("nope")).toBeNull();
    expect(normalizePlan({ foo: 1 })).toBeNull();
    expect(normalizePlan({ steps: [] })).toEqual({ steps: [] });
  });
});

describe("tools + answer", () => {
  it("searchListings filters and sorts by price", () => {
    const r = searchListings({ city: "Austin", type: "multifamily" });
    expect(r.map((p) => p.id)).toEqual(["P-101", "P-107", "P-103", "P-102"]);
  });
  it("finds the stale Austin multifamily owner contacts and the colleague to coordinate with", () => {
    const r = execute(rulesPlan("Which multifamily owners in Austin haven't been contacted in 60 days?"));
    expect(r.contacts.map((c) => c.name)).toEqual(["Elena Ruiz", "Dana Whitfield", "Hannah Cho"]);
    expect(r.coordinate.map((c) => c.name).sort()).toEqual(["Marcus Lee", "Tom Becker"]);
    expect(r.trace.map((t) => t.tool)).toEqual(["searchListings", "getOwner", "getContacts"]);
    expect(r.trace[2].summary).toBe("3 of 5 owner-side contacts not reached in 60+ days");
    expect(r.answer).toContain("Elena Ruiz, Principal at Lone Mesa Partners LLC (132 days)");
    expect(r.answer).toContain("Marcus Lee at Cedar Bend Holdings LLC was reached 21 days ago");
  });
  it("a touch logged today removes the contact from the stale list", () => {
    const r = execute(rulesPlan("Which multifamily owners in Austin haven't been contacted in 60 days?"), {
      "K-03": { date: "2026-12-15", note: "Called" },
    });
    expect(r.contacts.map((c) => c.name)).toEqual(["Dana Whitfield", "Hannah Cho"]);
  });
  it("drafts outreach, never-contacted first", () => {
    const r = execute(rulesPlan("Draft outreach to Dallas owners not contacted in 60 days"));
    expect(r.contacts.map((c) => c.name)).toEqual(["Walter Ashford", "Nadia Hassan", "Monica Alvarez"]);
    expect(r.drafts).toHaveLength(3);
    expect(r.drafts[0].body).toContain("Hi Walter");
    expect(r.answer).toContain("nothing was sent");
  });
  it("empty plan answers with help text", () => {
    expect(execute({ steps: [] }).answer).toBe(HELP_ANSWER);
  });
  it("reports zero matches plainly", () => {
    expect(execute(rulesPlan("sold office listings in Austin")).answer).toBe("No sold office listings in Austin in the sample data.");
  });
});

describe("address search", () => {
  it("rules planner finds a listing by street address, in any spelling", () => {
    for (const q of ["Who owns 300 W 6th St?", "who owns 300 west 6th street", "Owner of 300 W. 6th"]) {
      const r = execute(rulesPlan(q));
      expect(r.properties.map((p) => p.address), q).toEqual(["300 W 6th St"]);
      expect(r.companies.map((c) => c.name), q).toEqual(["Congress Ridge Capital LLC"]);
    }
    expect(execute(rulesPlan("Who owns 300 W 6th St?")).answer).toBe("1 listing at 300 W 6th St, owned by 1 company: Congress Ridge Capital LLC (1).");
  });
  it("a model plan with an address is kept and narrows the search", () => {
    const plan = normalizePlan({ steps: [{ tool: "searchListings", args: { address: "300 W 6th St" } }, { tool: "getOwner", args: {} }] })!;
    expect(plan.steps[0]).toEqual({ tool: "searchListings", args: { address: "300 W 6th St" } });
    expect(execute(plan).properties).toHaveLength(1);
  });
  it("an unknown address returns nothing instead of every listing", () => {
    const r = execute(rulesPlan("Who owns 77 Nowhere Rd?"));
    expect(r.properties).toHaveLength(0);
    expect(r.answer).toBe("No listings at 77 Nowhere Rd in the sample data.");
  });
  it("does not mistake '300' for '3000' or a number for an address", () => {
    expect(normalizePlan({ steps: [{ tool: "searchListings", args: { address: "300" } }] })!.steps[0].args).toEqual({});
    expect(searchListings({ address: "3000 W 6th St" })).toHaveLength(0);
    expect(rulesPlan("Active multifamily with 30+ units under $12M").steps[0].args).not.toHaveProperty("address");
  });
});

describe("pluralization in trace and answers", () => {
  it("says 1 unit and 1 listing broker", () => {
    const sf = execute(rulesPlan("single-family listings in Austin"));
    expect(sf.trace[0].items[0].sub).toContain("· 1 unit ·");
    const b = execute({ steps: [{ tool: "searchListings", args: { address: "1101 Broadway" } }, { tool: "getContacts", args: { side: "broker" } }] });
    expect(b.trace[1].summary).toBe("1 listing broker");
    expect(b.answer).toContain("1 listing at 1101 Broadway is listed by 1 broker: Luis Ortega (Bluebonnet Realty Group, 1 listing)");
  });
});
