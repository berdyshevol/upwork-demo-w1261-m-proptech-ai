import { expect, test, type Page } from "@playwright/test";

/**
 * Regression tests for the review fixes (fact check, address search, money,
 * modal, URL filters, favicon, plurals, 390px). The model is mocked at the
 * browser's /api/llm boundary, so these run the same locally and live.
 */

const SA = "Which brokers have active listings in San Antonio?";
const DALLAS = "Draft outreach to Dallas owners not contacted in 60 days";

/** Fakes the shared gateway: the plan task gets `plan`, the phrase task gets `phrase`. */
async function mockModel(page: Page, answers: { plan?: string; phrase: string }) {
  const texts: Record<string, string> = {};
  let n = 0;
  await page.route("**/api/llm", async (route) => {
    const body = route.request().postDataJSON() as { task: string };
    const id = `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
    texts[id] = body.task === "plan" ? (answers.plan ?? "not json") : body.task === "phrase" ? answers.phrase : "";
    await route.fulfill({ json: { id } });
  });
  await page.route("**/api/llm/*", async (route) => {
    const id = route.request().url().split("/").pop()!;
    await route.fulfill({ json: { status: "done", text: texts[id] } });
  });
}

async function runExample(page: Page, q: string) {
  await page.goto("/");
  await page.getByRole("button", { name: q }).click();
  await expect(page.getByTestId("answer")).toBeVisible({ timeout: 100_000 });
}

test.describe("AI answer is checked against its own tool trace", () => {
  test("model says 'no broker' while the trace shows Luis Ortega -> template answer, labelled", async ({ page }) => {
    await mockModel(page, { phrase: "There are 3 active listings in San Antonio, but no broker is listed for any of them." });
    await runExample(page, SA);
    await expect(page.getByTestId("trace-step").nth(1)).toContainText("Luis Ortega");
    await expect(page.getByTestId("answer-text")).toContainText("listed by 1 broker: Luis Ortega (Bluebonnet Realty Group, 3 listings)");
    await expect(page.getByTestId("answer-text")).not.toContainText("no broker");
    await expect(page.getByTestId("answer-writer")).toContainText("failed the fact check");
    await expect(page.getByTestId("answer-writer")).toContainText("Luis Ortega");
  });

  test("model says companies have 'no contacts on file' -> rejected; a faithful answer is shown as AI", async ({ page }) => {
    await mockModel(page, {
      phrase: "Walter Ashford at Ashford Family Trust has gone 200 days. Elm & Akard Partners LP and Brazos Lane Retail LLC have no contacts on file.",
    });
    await runExample(page, DALLAS);
    await expect(page.getByTestId("answer-writer")).toContainText("failed the fact check");
    await expect(page.getByTestId("answer-text")).not.toContainText("no contacts on file");

    await page.unrouteAll();
    await mockModel(page, {
      phrase:
        "Walter Ashford (Ashford Family Trust, 200 days ago), Nadia Hassan (140 days ago) and Monica Alvarez (88 days ago) are overdue. Ben Foster at Elm & Akard Partners LP was reached 30 days ago and Grant Ellison at Brazos Lane Retail LLC 12 days ago.",
    });
    await runExample(page, DALLAS);
    await expect(page.getByTestId("answer-writer")).toHaveText(/^AI: Written by .*fact check passed$/);
    await expect(page.getByTestId("answer-text")).toContainText("Ben Foster at Elm & Akard Partners LP was reached 30 days ago");
  });

  test("after logging a call, the model still sees that person on file (reached today)", async ({ page }) => {
    await page.goto("/contacts/K-10");
    await page.getByRole("button", { name: "Log a call today" }).click();
    await mockModel(page, { phrase: "Walter Ashford is overdue at 200 days; Ben Foster at Elm & Akard Partners LP was reached today." });
    const sent = page.waitForRequest((r) => r.url().endsWith("/api/llm") && (r.postDataJSON() as { task: string }).task === "phrase");
    await runExample(page, DALLAS);
    const body = (await sent).postDataJSON() as { touches: Record<string, unknown> };
    expect(Object.keys(body.touches)).toContain("K-10");
    await expect(page.getByTestId("answer-writer")).toContainText("fact check passed");
  });
});

test.describe("Address search", () => {
  test("'Who owns 300 W 6th St?' finds that one property and its owner", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Question").fill("Who owns 300 W 6th St?");
    await page.getByRole("button", { name: "Ask the agent" }).click();
    await expect(page.getByTestId("answer")).toBeVisible({ timeout: 100_000 });
    const steps = page.getByTestId("trace-step");
    await expect(steps.nth(0)).toContainText('"address":"300 W 6th St"');
    await expect(steps.nth(0)).toContainText("1 listing at 300 W 6th St");
    await expect(steps.nth(1)).toContainText("Congress Ridge Capital LLC");
    await expect(page.getByTestId("answer-text")).toContainText("Congress Ridge Capital");
  });
});

test.describe("Formatting and chrome", () => {
  test("prices keep their zeros; plurals read right", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Question").fill("Active multifamily under $10M");
    await page.getByRole("button", { name: "Ask the agent" }).click();
    await expect(page.getByTestId("answer")).toBeVisible({ timeout: 100_000 });
    await expect(page.getByTestId("trace-step").first()).toContainText("active multifamily listings under $10M");
    await page.goto("/companies/C-09");
    await expect(page.getByText("1 unit", { exact: false }).first()).toBeVisible();
    await expect(page.locator("body")).not.toContainText("1 units");
  });

  test("listing filters live in the URL and survive a reload", async ({ page }) => {
    await page.goto("/listings");
    await page.getByLabel("City").selectOption("Austin");
    await page.getByLabel("Type").selectOption("multifamily");
    await expect(page).toHaveURL(/city=Austin/);
    await expect(page).toHaveURL(/type=multifamily/);
    await expect(page.getByTestId("listing-row")).toHaveCount(4);
    await page.reload();
    await expect(page.getByLabel("City")).toHaveValue("Austin");
    await expect(page.getByLabel("Type")).toHaveValue("multifamily");
    await expect(page.getByTestId("listing-row")).toHaveCount(4);
    await page.getByRole("button", { name: "Reset" }).click();
    await expect(page).toHaveURL(/\/listings$/);
    await expect(page.getByTestId("listing-row")).toHaveCount(22);
  });

  test("AI settings closes on Escape and on a backdrop click", async ({ page }) => {
    await page.goto("/");
    const dlg = page.getByRole("dialog", { name: "AI settings" });
    await page.getByRole("button", { name: "AI settings" }).click();
    await expect(dlg).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dlg).toBeHidden();
    await page.getByRole("button", { name: "AI settings" }).click();
    await expect(dlg).toBeVisible();
    await page.mouse.click(10, 10);
    await expect(dlg).toBeHidden();
    await page.getByRole("button", { name: "AI settings" }).click();
    await dlg.getByLabel("API key").click();
    await expect(dlg).toBeVisible();
  });

  test("favicon is served", async ({ request }) => {
    const r = await request.get("/favicon.ico");
    expect(r.status()).toBe(200);
  });

  test("390px: nav and scope map have no horizontal scroll @mobile-only @mobile", async ({ page }) => {
    await page.goto("/");
    const bad = await page.evaluate(() => {
      const els = [...document.querySelectorAll<HTMLElement>("header, header *, #scope, #scope *")];
      return els
        .filter((e) => e.offsetParent !== null || e.tagName === "HEADER")
        .filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > window.innerWidth + 1)
        .map((e) => `${e.tagName}.${e.className}`.slice(0, 80));
    });
    expect(bad).toEqual([]);
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Integrations" })).toBeInViewport();
    await expect(page.getByTestId("scope-cards")).toBeVisible();
  });
});
