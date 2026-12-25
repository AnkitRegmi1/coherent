import { expect, test, type Browser, type Page } from "@playwright/test";
import { block, button, LAUNCH, newDocument, openAs, status } from "./helpers.ts";

const ONLINE = "http://localhost:3098";

async function createLink(owner: Page, label: "Can view" | "Can edit"): Promise<string> {
  await button(owner, "Share").click();
  const row = owner.getByRole("listitem", { name: label });
  await row.getByRole("button", { name: "Create link" }).click();
  const link = await row.getByLabel(`${label} link`).inputValue();
  await button(owner, "Done").click();
  return link;
}

/** Opens a link in a browser that has never been here before. */
async function openLink(browser: Browser, link: string, name: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(link);
  await page.getByLabel("Your name").fill(name);
  await page.keyboard.press("Enter");
  return page;
}

test("a guest with an edit link writes on one page, until the link is turned off", async ({ browser }) => {
  const ankit = await openAs(browser, "Ankit");
  await newDocument(ankit, LAUNCH);
  const link = await createLink(ankit, "Can edit");

  const maya = await openLink(browser, link, "Maya");
  await expect(maya.locator("[data-block]")).toHaveText(LAUNCH);
  await expect(maya.getByRole("heading", { name: "Test page" })).toBeVisible();
  for (const hidden of ["Share", "New file", "See history", "Check my facts", "AI: Practice AI"]) {
    await expect(button(maya, hidden)).toHaveCount(0);
  }

  await block(maya, 0).click();
  await maya.keyboard.press("End");
  await maya.keyboard.type("5");
  await expect(block(ankit, 0)).toHaveText("Launch date: March 15");
  await expect(status(maya, "All changes saved")).toBeVisible();
  await button(ankit, "See history").click();
  await expect(ankit.getByLabel("History")).toContainText("Maya (guest) edited");

  await button(ankit, "Share").click();
  await ankit.getByRole("listitem", { name: "Can edit" }).getByRole("button", { name: "Turn off" }).click();
  await expect(maya.getByRole("alert")).toContainText("This link doesn’t work anymore");
  await maya.reload();
  await expect(maya.getByRole("alert")).toContainText("This link doesn’t work anymore");
});

test("a guest with a view link watches the page change but can't write", async ({ browser }) => {
  const ankit = await openAs(browser, "Ankit");
  await newDocument(ankit, LAUNCH);
  const maya = await openLink(browser, await createLink(ankit, "Can view"), "Maya");
  await expect(status(maya, "View only")).toBeVisible();
  await expect(button(maya, "Bold")).toHaveCount(0);

  await block(maya, 0).click();
  await maya.keyboard.type("Hello");
  await block(ankit, 0).click();
  await ankit.keyboard.press("End");
  await ankit.keyboard.type("5");
  await expect(maya.locator("[data-block]")).toHaveText(["Launch date: March 15", LAUNCH[1]!, LAUNCH[2]!]);

  await maya.setViewportSize({ width: 390, height: 800 });
  expect(await maya.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("the copy button copies the link", async ({ browser }) => {
  const ankit = await openAs(browser, "Ankit");
  await ankit.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await newDocument(ankit, LAUNCH);
  const link = await createLink(ankit, "Can view");
  await button(ankit, "Share").click();
  await button(ankit, "Copy").click();
  await expect(button(ankit, "Copied")).toBeVisible();
  expect(await ankit.evaluate(() => navigator.clipboard.readText())).toBe(link);
});

test("online, the owner signs in and guests don't have to", async ({ browser }) => {
  const owner = await (await browser.newContext()).newPage();
  await owner.goto(ONLINE);
  await owner.getByLabel("Password").fill("not the password");
  await button(owner, "Sign in").click();
  await expect(owner.getByRole("alert")).toHaveText("That password isn’t right.");
  await expect(owner.getByText("Product launch")).toHaveCount(0);

  await owner.getByLabel("Password").fill("correct horse battery");
  await button(owner, "Sign in").click();
  await expect(status(owner, "All changes saved")).toBeVisible();
  const link = await createLink(owner, "Can view");

  const guest = await openLink(browser, link, "Maya");
  await expect(status(guest, "View only")).toBeVisible();
  await guest.goto("about:blank");
  await guest.goto(ONLINE);
  await expect(guest.getByLabel("Password")).toBeVisible();

  await button(owner, "Sign out").click();
  await expect(owner.getByLabel("Password")).toBeVisible();
});
