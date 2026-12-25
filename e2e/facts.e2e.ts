import { expect, test } from "@playwright/test";
import { block, button, newDocument, openAs, tally } from "./helpers.ts";

test("finds dates that disagree and fixes the one you choose", async ({ browser }) => {
  const page = await openAs(browser, "Ankit");
  await newDocument(page, ["Launch date: March 15", "Price: $20", "Posters say March 1."]);
  await button(page, "Check my facts").click();
  await expect(tally(page)).toContainText("1 place that disagrees");
  await page.getByRole("button", { name: "Fix this one: Posters say March 1." }).click();
  await button(page, "Accept").click();
  await expect(block(page, 2)).toHaveText("[Fake AI] Launch date: March 15");

  await button(page, "Check my facts").click();
  await expect(tally(page)).toContainText("Everything agrees");
});
