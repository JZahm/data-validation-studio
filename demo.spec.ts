import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { parse } from "./src/csv";

test("demo from import to clean downloads", async ({ page }) => {
  const requests: string[] = [];
  const live = process.env.STUDIO_URL;
  if (!live)
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      const path = url.pathname;
      if (
        url.origin !== "https://studio.test" ||
        !(path === "/" || path.startsWith("/assets/"))
      ) {
        requests.push(url.href);
        return route.abort();
      }
      return route.fulfill({
        path: "dist" + (path === "/" ? "/index.html" : path),
      });
    });
  await page.goto(live || "https://studio.test/");
  const check = async () => {
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect
      .soft(results.violations.map((v) => [v.id, v.nodes[0].target]))
      .toEqual([]);
  };
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const press = (name: string) => button(name).press("Enter");
  await check();
  await press("Guide");
  await check();
  await press("Close");
  await page.setViewportSize({ width: 390, height: 844 });
  const fit = async () =>
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(390);
  await fit();
  await press("Load sample");
  await fit();
  await check();
  await page.locator("select").first().selectOption("-1");
  await expect(button("Run validation")).toBeDisabled();
  await page.locator("select").first().selectOption("0");
  await press("Run validation");
  await fit();
  await check();
  await expect(page.locator(".stats b")).toHaveText(["12", "10", "8", "3"]);
  await page.getByLabel("Severity").selectOption("Warning");
  await expect(page.locator("tbody tr")).toHaveCount(3);
  await press("Clear");
  page.once("dialog", (d) => d.accept());
  const get = async (name: string) => {
    const pending = page.waitForEvent("download");
    await press(name);
    return await pending;
  };
  expect((await get("Draft CSV")).suggestedFilename()).toContain("DRAFT");
  await press("Preview trims (1)");
  await check();
  await press("Approve 1 trim(s)");
  await expect(button("Draft CSV")).toBeDisabled();
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const [key, value] of Object.entries({
    "3 employee_id": "0003",
    "4 first_name": "Jo",
    "5 email": "noor@example.com",
    "6 hire_date": "2025-02-28",
    "7 termination_date": "2025-12-20",
    "8 termination_date": "2025-12-31",
  }))
    await page.getByLabel("Record " + key).fill(value);
  await page.getByLabel("Record 11 employment_status").selectOption("Active");
  await press("Revalidate");
  await expect(page.getByRole("status")).toContainText(
    "Ready · Review warnings",
  );
  await page.getByLabel("Record 10 email").fill("kit@example.com");
  await press("Revalidate");
  await expect(page.locator(".stats b")).toHaveText(["12", "0", "0", "0"]);
  const data = readFileSync(await (await get("Corrected CSV")).path(), "utf8");
  expect(parse(data).rows[2][0]).toBe("0003");
  expect(parse(data).rows[8][1]).toBe("Ari");
  await get("Validation report CSV");
  await page.reload();
  await page.waitForSelector("input[type=file]", { state: "attached" });
  page.on("request", (r) => requests.push(r.url()));
  const upload = (s: string) =>
    page.locator("input[type=file]").setInputFiles({
      name: "test.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(s),
    });
  await upload("a,b\nx");
  await expect(page.getByRole("alert")).toContainText("column count");
  await upload(data);
  await press("Run validation");
  await expect(page.locator(".stats b")).toHaveText(["12", "0", "0", "0"]);
  expect(requests).toEqual([]);
});
import { pathToFileURL } from "node:url";
test("offline HTML and conditional column", async ({ page }) => {
  await page.goto(pathToFileURL("Studio.html").href);
  const data =
    readFileSync("sample.csv", "utf8")
      .split("\n")
      .slice(0, 1)
      .map((s) => s.split(",").slice(0, 7).join(","))
      .join("") + "\n0001,A,B,a@example.com,2024-01-01,Sales,Inactive";
  await page.locator("input[type=file]").setInputFiles({
    name: "inactive.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(data),
  });
  await page.getByText("Run validation").click();
  await page.getByText("Add date column").click();
  await page.getByLabel("Record 1 termination_date").fill("2024-02-01");
  await page.getByRole("button", { name: "Revalidate" }).click();
  await expect(page.locator(".stats b")).toHaveText(["1", "0", "0", "0"]);
});
