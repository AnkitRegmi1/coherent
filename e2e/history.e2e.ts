import { expect, test } from "@playwright/test";
import { askAboutSummary, block, button, LAUNCH, newDocument, openAs, status } from "./helpers.ts";

test("history shows who wrote, who approved and what the AI read", async ({ browser }) => {
  const ankit = await openAs(browser, "Ankit");
  const id = await newDocument(ankit, LAUNCH);
  const maya = await openAs(browser, "Maya", id);
  await block(maya, 0).click();
  await maya.keyboard.press("End");
  await maya.keyboard.type("5");
  await expect(status(maya, "All changes saved")).toBeVisible();
  await expect(block(ankit, 0)).toContainText("March 15");
  await askAboutSummary(ankit);
  await button(ankit, "Accept").click();

  await button(ankit, "See history").click();
  const entries = ankit.getByLabel("History").locator("ol > li");
  await expect(entries).toHaveCount(3);
  await expect(entries.nth(0)).toContainText("Approved by Ankit");
  await expect(entries.nth(0)).toContainText("Based on: “Launch date: March 15”");
  await expect(entries.nth(1)).toContainText("Maya edited");
  await expect(entries.nth(1)).toContainText("Launch date: March 115");
  await expect(entries.nth(2)).toContainText("Ankit edited");
});
