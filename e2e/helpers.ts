import { expect, type Browser, type Page } from "@playwright/test";

/** Opens Coherent as a different person, in their own browser. */
export async function openAs(browser: Browser, name: string, documentId = ""): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1360, height: 820 } });
  await context.addInitScript((own) => localStorage.setItem("coherent-name", own), name);
  const page = await context.newPage();
  await page.goto(`/#${documentId}`);
  await ready(page);
  return page;
}

export async function ready(page: Page): Promise<void> {
  await expect(status(page, "All changes saved")).toBeVisible();
  await expect(block(page, 0)).toBeVisible();
}

export const status = (page: Page, text: string) => page.getByRole("main").getByText(text, { exact: true });
export const block = (page: Page, index: number) => page.locator("[data-block]").nth(index);
export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
export const tally = (page: Page) => page.getByLabel("Tally says");

/** Makes a new document, so tests can run side by side. */
export async function newDocument(page: Page, lines: string[]): Promise<string> {
  const response = await page.request.post("/api/documents", { data: { title: "Test page" } });
  const { id } = (await response.json()) as { id: string };
  await page.goto(`/#${id}`);
  await page.reload();
  await ready(page);
  await block(page, 0).click();
  for (const [index, line] of lines.entries()) {
    if (index > 0) await page.keyboard.press("Enter");
    await page.keyboard.type(line);
  }
  await expect(page.locator("[data-block]")).toHaveText(lines);
  await expect(status(page, "All changes saved")).toBeVisible();
  return id;
}

export const LAUNCH = ["Launch date: March 1", "We launch in spring.", "Release notes are in progress."];

/** Asks for a rewrite of the second paragraph, using the first as a fact. */
export async function askAboutSummary(page: Page): Promise<void> {
  await block(page, 1).click();
  await button(page, "Rewrite this paragraph").click();
  await button(page, "Ask AI").click();
  await expect(button(page, "Accept")).toBeVisible();
}
