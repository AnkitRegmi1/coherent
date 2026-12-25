import { expect, test } from "@playwright/test";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { askAboutSummary, block, button, LAUNCH, newDocument, openAs, tally } from "./helpers.ts";

// A stand-in for a real AI service. These tests change a setting that everyone
// shares, so they run after all the others.
let service: Server;
let address: string;

test.beforeAll(async () => {
  service = createServer((request, response) => {
    let body = "";
    request.on("data", (part) => (body += String(part)));
    request.on("end", () => {
      const allowed = request.headers.authorization === "Bearer right-key";
      const content = body.includes("Helo")
        ? '{"text": "Hello"}'
        : JSON.stringify({ text: "We launch on March 1.", reasons: [{ phrase: "March 1", blockId: /"facts\\":\[{\\"id\\":\\"([^\\]+)/.exec(body)?.[1] ?? "" }] });
      const answer = request.url?.endsWith("/models")
        ? { data: [{ id: "test-model" }] }
        : { choices: [{ message: { content } }] };
      response.writeHead(allowed ? 200 : 401, { "Content-Type": "application/json" });
      response.end(JSON.stringify(allowed ? answer : { error: {} }));
    });
  });
  await new Promise<void>((ready) => service.listen(0, "127.0.0.1", ready));
  address = `http://127.0.0.1:${(service.address() as AddressInfo).port}/v1`;
});
test.afterAll(() => new Promise((closed) => service.close(closed)));

test("connects an AI with a key, and says where each fact came from", async ({ browser }) => {
  const page = await openAs(browser, "Ankit");
  await newDocument(page, LAUNCH);
  await button(page, "AI: Practice AI").click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Service").selectOption("Another service");
  await form.getByLabel(/Address/).fill(address);
  await form.getByLabel("Key").fill("wrong-key");
  await form.getByLabel("Model").fill("test-model");
  await button(page, "Test and save").click();
  await expect(form.getByRole("alert")).toHaveText("The AI service didn’t accept the key.");

  await form.getByLabel("Key").fill("right-key");
  await button(page, "Load the list of models").click();
  await expect(form.getByText("Loaded 1.")).toBeVisible();
  await button(page, "Test and save").click();
  await expect(form).toBeHidden();
  expect(await (await page.request.get("/api/ai")).text()).not.toContain("right-key");

  await askAboutSummary(page);
  await expect(page.getByText("from “Launch date: March 1”")).toBeVisible();
  await button(page, "Accept").click();
  await expect(tally(page)).toContainText("It’s in your document");
  await expect(block(page, 1)).toHaveText("We launch on March 1.");

  await button(page, "AI: test-model").click();
  await button(page, "Remove key").click();
  await expect(button(page, "AI: Practice AI")).toBeVisible();
});
