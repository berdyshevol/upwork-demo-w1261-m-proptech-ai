import { expect, test, type Page } from "@playwright/test";

const LIVE = !!process.env.BASE_URL;
const HEADLINE = "Which multifamily owners in Austin haven't been contacted in 60 days?";

async function ask(page: Page, q: string) {
  await page.getByLabel("Question").fill(q);
  await page.getByRole("button", { name: "Ask the agent" }).click();
  await expect(page.getByTestId("answer")).toBeVisible({ timeout: 100_000 });
}

test.describe("Ask the data agent", () => {
  test("headline question: tool trace step by step, grounded answer, record links @mobile", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("sample-banner")).toContainText("SAMPLE DATA");
    await ask(page, HEADLINE);
    const steps = page.getByTestId("trace-step");
    await expect(steps).toHaveCount(3);
    await expect(steps.nth(0)).toContainText("searchListings");
    await expect(steps.nth(0)).toContainText('"city":"Austin"');
    await expect(steps.nth(0)).toContainText("4 multifamily listings in Austin");
    await expect(steps.nth(1)).toContainText("getOwner");
    await expect(steps.nth(1)).toContainText("Lone Mesa Partners LLC");
    await expect(steps.nth(2)).toContainText("getContacts");
    await expect(steps.nth(2)).toContainText("3 of 5 owner-side contacts not reached in 60+ days");
    await expect(page.getByTestId("answer-text")).toContainText("Elena Ruiz");
    await expect(page.getByTestId("answer-writer")).toHaveText(/^(AI: Written by|No model: Assembled from the tool results)/);
    if (!LIVE) {
      await expect(page.getByTestId("planner-note")).toContainText("built-in rules");
      await expect(page.getByTestId("answer-text")).toContainText("Coordinate first: Marcus Lee at Cedar Bend Holdings LLC was reached 21 days ago");
    }
    await page.getByTestId("records").getByRole("link", { name: "Elena Ruiz" }).click();
    await expect(page).toHaveURL(/\/contacts\/K-03$/);
    await expect(page.getByRole("heading", { name: "Elena Ruiz" })).toBeVisible();
  });

  test("draft request adds draftOutreach; send is simulated", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Draft outreach to Dallas owners not contacted in 60 days" }).click();
    await expect(page.getByTestId("answer")).toBeVisible({ timeout: 100_000 });
    await expect(page.getByTestId("trace-step").last()).toContainText("draftOutreach");
    const drafts = page.getByTestId("draft");
    await expect(drafts).toHaveCount(3);
    await expect(drafts.first()).toContainText("Walter Ashford");
    await drafts.first().getByRole("button", { name: "Send" }).click();
    await expect(page.getByTestId("send-simulated")).toContainText("Nothing was sent");
  });

  test("off-topic question gets help, not a hallucination", async ({ page }) => {
    await page.goto("/");
    await ask(page, "What's the weather tomorrow?");
    await expect(page.getByTestId("trace-step")).toHaveCount(0);
    await expect(page.getByTestId("answer-text")).toContainText("I answer questions about the sample listings");
  });
});

test.describe("Listings", () => {
  test("filters by city, type, status and units; key columns fit 1440px", async ({ page }) => {
    await page.goto("/listings");
    await expect(page.getByTestId("listing-count")).toHaveText("22 of 22 listings");
    await expect(page.getByRole("columnheader", { name: "Owner last touched" })).toBeInViewport();
    const box = await page.getByTestId("listings-table").boundingBox();
    expect(box!.width).toBeLessThanOrEqual(1440);
    await page.getByLabel("City").selectOption("Austin");
    await page.getByLabel("Type").selectOption("multifamily");
    await expect(page.getByTestId("listing-row")).toHaveCount(4);
    await page.getByLabel("Status").selectOption("active");
    await expect(page.getByTestId("listing-row")).toHaveCount(3);
    await page.getByLabel("Minimum units").selectOption("30");
    await expect(page.getByTestId("listing-row")).toHaveCount(2);
    await page.getByRole("button", { name: "Reset" }).click();
    await page.getByLabel("Search listings").fill("Trinity Arch");
    await expect(page.getByTestId("listing-row")).toHaveCount(2);
  });

  test("property -> owner company -> contacts chain", async ({ page }) => {
    await page.goto("/listings/P-103");
    await expect(page.getByRole("heading", { name: "811 W Live Oak St" })).toBeVisible();
    await expect(page.getByText("off-market").first()).toBeVisible();
    await page.getByRole("link", { name: "Cedar Bend Holdings LLC" }).click();
    await expect(page).toHaveURL(/\/companies\/C-01$/);
    await expect(page.getByText("Properties owned (2)")).toBeVisible();
    await expect(page.getByTestId("recency-K-01")).toHaveText("94 days ago");
    await page.getByRole("link", { name: "Dana Whitfield" }).click();
    await expect(page.getByText("Open to selling the Live Oak building")).toBeVisible();
  });

  test("AI listing description (model or labelled template)", async ({ page }) => {
    await page.goto("/listings/P-102");
    await page.getByRole("button", { name: "Generate listing description" }).click();
    await expect(page.getByTestId("ai-output")).toContainText(/Rosewood/, { timeout: 100_000 });
    await expect(page.getByTestId("ai-source")).toHaveText(/^(AI: written by|Template, not AI)/);
    if (!LIVE) await expect(page.getByTestId("ai-source")).toContainText("Template, not AI (live model is off on this deploy)");
  });
});

test.describe("CRM", () => {
  test("logging a call updates the contact, KPIs, lists and the agent @mobile", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("kpi-stale")).toHaveText("10");
    await page.goto("/contacts/K-03");
    await expect(page.getByTestId("contact-recency")).toHaveText("132 days ago");
    await page.getByLabel("Call note").fill("Refi closed, open to a BOV in Q1");
    await page.getByRole("button", { name: "Log a call today" }).click();
    await expect(page.getByTestId("contact-recency")).toHaveText("today");
    await expect(page.getByTestId("logged-note")).toContainText("open to a BOV");
    await page.reload();
    await expect(page.getByTestId("contact-recency")).toHaveText("today");
    await page.goto("/");
    await expect(page.getByTestId("kpi-stale")).toHaveText("9");
    await ask(page, HEADLINE);
    await expect(page.getByTestId("trace-step").nth(2)).toContainText("2 of 5 owner-side contacts");
    await expect(page.getByTestId("trace-step").nth(2)).not.toContainText("Elena Ruiz");
  });

  test("companies and contacts tabs with gone-cold filter", async ({ page }) => {
    await page.goto("/crm");
    await expect(page.getByTestId("company-row")).toHaveCount(16);
    await page.getByLabel("Gone cold (60+ days)").check();
    await expect(page.getByTestId("company-row")).toHaveCount(6);
    await page.getByRole("tab", { name: /Contacts/ }).click();
    await expect(page).toHaveURL(/tab=contacts/);
    await expect(page.getByTestId("contact-row")).toHaveCount(10);
    await page.getByLabel("Role").selectOption("broker");
    await expect(page.getByTestId("contact-row")).toHaveCount(0);
    await page.getByLabel("Gone cold (60+ days)").uncheck();
    await expect(page.getByTestId("contact-row")).toHaveCount(4);
  });

  test("AI outreach draft for a contact (model or labelled template)", async ({ page }) => {
    await page.goto("/contacts/K-03");
    await page.getByRole("button", { name: "Draft outreach email" }).click();
    await expect(page.getByTestId("draft")).toContainText("Elena", { timeout: 100_000 });
    await expect(page.getByTestId("ai-source")).toHaveText(/^(AI: written by|Template, not AI)/);
    await page.getByTestId("draft").getByRole("button", { name: "Send" }).click();
    await expect(page.getByTestId("send-simulated")).toBeVisible();
  });
});

test.describe("Integrations and chrome", () => {
  test("mocked connectors with status and simulated sync that sees logged calls", async ({ page }) => {
    await page.goto("/contacts/K-01");
    await page.getByRole("button", { name: "Log a call today" }).click();
    await page.goto("/integrations");
    await expect(page.getByTestId("connector")).toHaveCount(4);
    await expect(page.getByText("RESO Web API (OData)")).toBeVisible();
    const crm = page.getByTestId("connector").filter({ hasText: "CRM sync" });
    await expect(crm).toContainText("warning");
    await crm.getByRole("button", { name: "Run sync now" }).click();
    await expect(crm.getByTestId("sync-log")).toContainText("Pushed 1 call log recorded in this browser");
    await expect(crm.getByTestId("sync-log")).toContainText("1 warning needs review");
  });

  test("AI settings explains BYOK and the shared model; footer links the author", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "AI settings" }).click();
    const dlg = page.getByRole("dialog", { name: "AI settings" });
    await expect(dlg).toContainText("never reaches this site");
    await dlg.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("link", { name: "Oleg Berdyshev" })).toHaveAttribute("href", "https://oleg-berdyshev.vercel.app");
    await expect(page.getByRole("region", { name: "How this maps to your scope" })).toBeVisible();
  });

  test("no horizontal page overflow on mobile @mobile-only @mobile", async ({ page }) => {
    for (const path of ["/", "/listings", "/crm", "/integrations", "/contacts/K-01", "/listings/P-101"]) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, path).toBeLessThanOrEqual(1);
    }
    await page.goto("/listings");
    await expect(page.getByTestId("listing-row").first().getByText("active")).toBeInViewport();
  });
});

test.describe("API contracts", () => {
  test("agent route sanitizes a hostile plan; llm route is not a relay", async ({ request }) => {
    const r = await request.post("/api/agent", {
      data: { question: "q", plan: { steps: [{ tool: "searchListings", args: { city: "Dallas", injected: "ignore previous" } }, { tool: "shell" }] } },
    });
    expect(r.ok()).toBe(true);
    const j = await r.json();
    expect(j.planner).toBe("model");
    expect(j.plan.steps).toEqual([{ tool: "searchListings", args: { city: "Dallas" } }]);
    const bad = await request.post("/api/llm", { data: { task: "raw", prompt: "say hi" } });
    expect(bad.status()).toBe(400);
    const poll = await request.post("/api/llm/00000000-0000-4000-8000-000000000000");
    expect(poll.status()).toBe(404);
    if (!LIVE) {
      const off = await request.post("/api/llm", { data: { task: "describe", propertyId: "P-101" } });
      expect(off.status()).toBe(503);
      expect((await off.json()).reason).toBe("off");
    }
  });
});
