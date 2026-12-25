import { expect, test } from "@playwright/test";
import { askAboutSummary, block, button, LAUNCH, newDocument, openAs, ready, tally } from "./helpers.ts";

test("a changed fact blocks the suggestion, and trying again uses the new one", async ({ browser }) => {
  const ankit = await openAs(browser, "Ankit");
  const id = await newDocument(ankit, LAUNCH);
  const maya = await openAs(browser, "Maya", id);

  await askAboutSummary(ankit);
  await block(maya, 0).click();
  await maya.keyboard.press("End");
  await maya.keyboard.type("5");
  await expect(block(ankit, 0)).toContainText("March 15");

  await button(ankit, "Accept").click();
  await expect(tally(ankit)).toContainText("“Launch date: March 1” now says “Launch date: March 15”");
  await expect(block(maya, 1)).toHaveText(LAUNCH[1]!);

  await button(ankit, "Try again with the new facts").click();
  await button(ankit, "Accept").click();
  await expect(tally(ankit)).toContainText("It’s in your document");
  await expect(block(maya, 1)).toHaveText("[Fake AI] Launch date: March 15");
  await expect(ankit.getByLabel("Suggestion")).toHaveCount(0);
});

test("an unrelated edit does not block the suggestion", async ({ browser }) => {
  const page = await openAs(browser, "Ankit");
  await newDocument(page, LAUNCH);
  await askAboutSummary(page);
  await block(page, 2).click();
  await page.keyboard.press("End");
  await page.keyboard.type(" Almost done.");
  await button(page, "Accept").click();
  await expect(block(page, 1)).toHaveText("[Fake AI] Launch date: March 1");
  await expect(block(page, 2)).toContainText("Almost done.");
});

test("facts are chosen on the page, and a waiting suggestion survives a refresh", async ({ browser }) => {
  const page = await openAs(browser, "Ankit");
  await newDocument(page, LAUNCH);
  await block(page, 1).click();
  await button(page, "Rewrite this paragraph").click();
  await page.getByRole("button", { name: /Let the AI read: Release/ }).click();
  await expect(page.getByText("2 paragraphs chosen on the page.")).toBeVisible();
  await page.getByRole("button", { name: /Let the AI read: Launch/ }).click();
  await button(page, "Ask AI").click();
  await expect(button(page, "Accept")).toBeVisible();

  await page.reload();
  await ready(page);
  await expect(page.getByLabel("Suggestion")).toContainText("[Fake AI] Release notes");
  await button(page, "Reject").click();
  await expect(page.getByLabel("Suggestion")).toHaveCount(0);
  await expect(block(page, 1)).toHaveText(LAUNCH[1]!);
});
