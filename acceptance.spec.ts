import { test, expect, type Page, type Locator } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import { parse } from "./src/csv";
test.use({ channel: "chrome" });
const offline = pathToFileURL("Studio.html").href;
const text = readFileSync("sample.csv", "utf8");
const [head, first] = text.split("\n");
const file = (data: string | Buffer, name = "input.csv") => ({
  name,
  mimeType: "text/csv",
  buffer: Buffer.from(data),
});
const btn = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function tab(p: Page, target: Locator) {
  await target.waitFor();
  for (let i = 0; i < 50; i++) {
    if (await target.evaluate((el) => document.activeElement === el)) return;
    await p.keyboard.press("Tab");
  }
  throw Error("Cannot tab to " + target.toString());
}
test("keyboard import, explicitly map, inspect, edit, revalidate, download, privacy", async ({
  page: p,
}) => {
  await p.goto(offline);
  const requests: string[] = [];
  p.on("request", (r) => requests.push(r.url()));
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const enter = async (name: string) => {
    await tab(p, btn(p, name));
    await p.keyboard.press("Enter");
  };
  const chooser = p.waitForEvent("filechooser");
  await enter("Upload CSV");
  const source =
    head.replace("employee_id", "Staff code") +
    "\n" +
    first
      .replace("mira@example.com", "invalid")
      .replace("Remote, east", "QA_TOKEN <img src=x>, =1");
  await (await chooser).setFiles(file(source));
  await expect(btn(p, "Run validation")).toBeDisabled();
  await expect(p.getByRole("alert")).toContainText("V01");
  await tab(p, p.locator("select").first());
  await p.keyboard.type("Staff");
  await expect(p.locator("select").first()).toHaveValue("0");
  await enter("Run validation");
  await expect(p.getByRole("status")).toContainText("Not ready");
  await expect(p.locator("tbody")).toContainText("Error V04");
  await tab(p, p.getByLabel("Record 1 email"));
  await p.keyboard.press("ControlOrMeta+a");
  await p.keyboard.type("qa@example.org");
  await expect(btn(p, "Draft report CSV")).toBeDisabled();
  await enter("Revalidate");
  await expect(p.getByRole("status").locator("strong")).toHaveText("Ready");
  const pending = p.waitForEvent("download");
  await enter("Corrected CSV");
  const result = parse(readFileSync(await (await pending).path(), "utf8"));
  expect(result.headers[0]).toBe("Staff code");
  expect(result.rows[0]).toEqual([
    "0001",
    "Mira",
    "Vale",
    "qa@example.org",
    "2024-02-29",
    "Design",
    "Active",
    "",
    "QA_TOKEN <img src=x>, =1",
  ]);
  expect(
    await p.evaluate(async () => [
      localStorage.length,
      sessionStorage.length,
      (await indexedDB.databases()).length,
    ]),
  ).toEqual([0, 0, 0]);
  expect(errors).toEqual([]);
  expect(requests).toEqual([]);
  p.once("dialog", (d) => d.accept());
  await enter("Reset");
  await expect(btn(p, "Upload CSV")).toBeVisible();
  await expect(p.locator("body")).not.toContainText("QA_TOKEN");
});
test("size boundary, encoding, extension, recovery and pagination", async ({
  page: p,
}) => {
  await p.goto(offline);
  const upload = async (data: Buffer | string, name?: string) =>
    p.locator("input[type=file]").setInputFiles(file(data, name));
  for (const [data, name, reason] of [
    [Buffer.alloc(5000001), "big.csv", "5 MB"],
    [Buffer.from([255]), "bad.csv", "UTF-8"],
    [text, "sample.txt", "5 MB"],
    ['a,b\nx,"oops', "bad.csv", "Malformed"],
  ] as const) {
    await upload(data, name);
    await expect(p.getByRole("alert")).toContainText(reason);
  }
  const base =
    head +
    "\n" +
    Array.from({ length: 26 }, (_, i) => first.replace("0001", String(i))).join(
      "\n",
    ) +
    "\n" +
    first.replace("0001", "26").replace('"Remote, east"', "");
  await upload(base.padEnd(5000000, "x"), "limit.CSV");
  await btn(p, "Run validation").click();
  await expect(p.locator(".stats b")).toHaveText(["27", "27", "0", "27"]);
  await btn(p, "Next").click();
  await expect(p.locator("tbody tr")).toHaveCount(2);
  await btn(p, "Previous").click();
  await expect(p.locator("tbody tr")).toHaveCount(25);
});
test("trim cancellation, filter intersection, draft cancellation and report contents", async ({
  page: p,
}) => {
  await p.goto(offline);
  await btn(p, "Load sample").click();
  await btn(p, "Run validation").click();
  await btn(p, "Preview trims (1)").click();
  await expect(p.getByRole("dialog")).toContainText('" Ari "');
  await p.keyboard.press("Escape");
  await expect(p.getByLabel("Record 9 first_name")).toHaveValue(" Ari ");
  await p.getByLabel("Severity").selectOption("Warning");
  await p.getByLabel("Field", { exact: true }).selectOption("email");
  await p.getByRole("searchbox").fill("team@example.com");
  await expect(p.locator("tbody tr")).toHaveCount(2);
  await p.getByRole("searchbox").fill("not found");
  await expect(p.getByText("No matching findings.")).toBeVisible();
  const names: string[] = [];
  p.on("download", (d) => names.push(d.suggestedFilename()));
  p.once("dialog", (d) => d.dismiss());
  await btn(p, "Draft CSV").click();
  const pending = p.waitForEvent("download");
  p.once("dialog", (d) => d.accept());
  await btn(p, "Draft report CSV").click();
  const report = parse(readFileSync(await (await pending).path(), "utf8"));
  expect(names).toEqual(["DRAFT-findings.csv"]);
  expect(report.rows).toHaveLength(11);
  expect(
    report.rows.every((row) => row.length === 7 && row[6].length > 0),
  ).toBeTruthy();
  await btn(p, "All records").click();
  await expect(p.getByText("⚑ Flagged")).toHaveCount(11);
  await p.getByLabel("Record 3 employee_id").fill("0003");
  await btn(p, "Revalidate").click();
  await expect(p.locator(".stats small")).toHaveText([
    "Initial 10",
    "Initial 8",
    "Initial 3",
  ]);
  await expect(p.locator(".stats b")).toHaveText(["12", "8", "6", "3"]);
});
test("Guide, drag and drop, literal preview, reload and production CSP", async ({
  page: p,
}) => {
  await p.goto(offline);
  await expect(
    p.locator('meta[http-equiv="Content-Security-Policy"]'),
  ).toHaveAttribute("content", /connect-src 'none'/);
  await btn(p, "Guide").click();
  await expect(p.getByRole("dialog")).toContainText("YYYY-MM-DD");
  await btn(p, "Close").click();
  const dataTransfer = await p.evaluateHandle(
    (data) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([data], "drop.csv", { type: "text/csv" }));
      return transfer;
    },
    head + "\n" + first.replace("Remote, east", "<img src=x>"),
  );
  await p.locator(".drop").dispatchEvent("drop", { dataTransfer });
  await expect(p.getByText("<img src=x>")).toBeVisible();
  await expect(p.locator("img")).toHaveCount(0);
  await expect(p.locator("section .line")).toContainText("drop.csv · 1 record");
  await btn(p, "Run validation").click();
  await expect(p.getByRole("status").locator("strong")).toHaveText("Ready");
  await p.reload();
  await expect(btn(p, "Upload CSV")).toBeVisible();
  await expect(p.locator("table")).toHaveCount(0);
});
