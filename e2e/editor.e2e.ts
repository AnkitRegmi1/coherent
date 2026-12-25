import { expect, test } from "@playwright/test";
import { block, button, LAUNCH, newDocument, openAs, ready, tally } from "./helpers.ts";

test("two people write in one flowing page", async ({ browser }) => {
  const ankit = await openAs(browser, "Ankit");
  const id = await newDocument(ankit, LAUNCH);
  const maya = await openAs(browser, "Maya", id);
  const blocks = maya.locator("[data-block]");
  await expect(blocks).toHaveText(LAUNCH);

  await block(maya, 0).click();
  await maya.keyboard.press("End");
  await expect(ankit.locator(".remote-cursor")).toHaveAttribute("data-name", "Maya");

  // Enter splits a paragraph, and Backspace joins it again.
  await block(ankit, 1).click();
  await ankit.keyboard.press("Home");
  await ankit.keyboard.press("Enter");
  await expect(blocks).toHaveCount(4);
  await ankit.keyboard.press("Backspace");
  await expect(blocks).toHaveText(LAUNCH);

  // Both type at the same time.
  await Promise.all([ankit.keyboard.type("Yes! "), maya.keyboard.type("5")]);
  for (const page of [ankit, maya]) {
    await expect(page.locator("[data-block]")).toHaveText(["Launch date: March 15", "Yes! We launch in spring.", LAUNCH[2]!]);
  }

  // Undo takes back only your own typing.
  await ankit.keyboard.press("Control+z");
  await expect(block(maya, 1)).not.toContainText("Yes!");
  await expect(block(maya, 0)).toHaveText("Launch date: March 15");
});

test("headings and bold reach the other person and survive a refresh", async ({ browser }) => {
  const ankit = await openAs(browser, "Ankit");
  const id = await newDocument(ankit, LAUNCH);
  const maya = await openAs(browser, "Maya", id);

  await block(ankit, 0).click();
  await button(ankit, "Heading").click();
  await block(ankit, 1).click({ clickCount: 3 });
  await button(ankit, "Bold").click();
  await expect(maya.locator("h2[data-block]")).toHaveText(LAUNCH[0]!);
  await expect(maya.locator("[data-block] strong")).toHaveText(LAUNCH[1]!);

  await maya.reload();
  await ready(maya);
  await expect(maya.locator("h2[data-block]")).toHaveText(LAUNCH[0]!);
  await expect(maya.locator("[data-block] strong")).toHaveText(LAUNCH[1]!);
});

test("a new file offers starting points", async ({ browser }) => {
  const page = await openAs(browser, "Ankit");
  await button(page, "New file").click();
  await page.getByRole("button", { name: /^Trip plan/ }).click();
  await expect(page.locator("[data-block]")).toHaveCount(6);
  await expect(page.getByLabel("File name")).toHaveValue("Trip plan");
  await expect(tally(page)).toContainText("All clear");
});

test("the page fits on a phone", async ({ browser }) => {
  const page = await openAs(browser, "Ankit");
  await newDocument(page, LAUNCH);
  await page.setViewportSize({ width: 390, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
