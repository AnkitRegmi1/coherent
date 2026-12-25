import { expect, test, type Page } from "@playwright/test";
import { block, button, LAUNCH, newDocument, openAs, status, tally } from "./helpers.ts";

/** Cuts the live connection. The page itself can still be refreshed. */
async function control(page: Page) {
  let offline = false;
  const open = new Set<() => Promise<void>>();
  await page.routeWebSocket(/\/sync$/, (socket) => {
    if (offline) {
      void socket.close();
      return;
    }
    socket.connectToServer();
    open.add(() => socket.close());
  });
  await page.route("**/api/**", (route) => (offline ? route.abort() : route.continue()));
  return {
    disconnect: async () => {
      offline = true;
      for (const close of open) await close();
      open.clear();
      await expect(status(page, "Offline")).toBeVisible();
    },
    reconnect: async () => {
      offline = false;
      await expect(status(page, "All changes saved")).toBeVisible({ timeout: 12_000 });
    },
  };
}

test("two people write offline, refresh, reconnect, and keep both edits", async ({ browser }) => {
  const ankit = await openAs(browser, "Ankit");
  const id = await newDocument(ankit, LAUNCH);
  const maya = await openAs(browser, "Maya", id);
  const lines = [await control(ankit), await control(maya)];
  // The controls apply to connections made from now on.
  await Promise.all([ankit.reload(), maya.reload()]);
  for (const page of [ankit, maya]) await expect(status(page, "All changes saved")).toBeVisible();

  for (const line of lines) await line.disconnect();
  await block(ankit, 0).click();
  await ankit.keyboard.press("End");
  await ankit.keyboard.type("5");
  await block(maya, 2).click();
  await maya.keyboard.press("End");
  await maya.keyboard.type(" Almost done.");
  await expect(button(ankit, "Rewrite this paragraph")).toBeDisabled();
  await expect(tally(ankit)).toContainText("You’re offline");

  await ankit.reload();
  await expect(block(ankit, 0)).toHaveText("Launch date: March 15");
  await expect(status(ankit, "Offline")).toBeVisible();

  for (const line of lines) await line.reconnect();
  const both = ["Launch date: March 15", LAUNCH[1]!, "Release notes are in progress. Almost done."];
  for (const page of [ankit, maya]) await expect(page.locator("[data-block]")).toHaveText(both);
});
