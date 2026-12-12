import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
  browser, createReleasePageSession, deferred, monitorBrowserErrors, origin,
  setupReleaseHarness, teardownReleaseHarness,
} from "./browser-release-harness.mjs";

before(setupReleaseHarness);
after(teardownReleaseHarness);

async function mobile(testContext, options = {}) {
  const { context, page } = await createReleasePageSession(browser, {
    viewport: { width: 390, height: 844 }, hasTouch: true, ...options,
  });
  page.setDefaultTimeout(5000);
  testContext.after(() => context.close());
  return page;
}

test("static navigation and public content are accessible without JavaScript", async (testContext) => {
  const page = await mobile(testContext, { javaScriptEnabled: false });
  await page.goto(origin);
  assert.equal(await page.locator(".loading").isVisible(), false);
  assert.equal(await page.locator(".language").isVisible(), false);
  await page.locator(".menu summary").tap();
  await page.locator(".overlay a[href='#about']").tap();
  await page.waitForURL(`${origin}/#about`);
  if (await page.locator(".menu").getAttribute("open") !== null) await page.locator(".menu summary").tap();
  assert.ok(await page.locator(".bio").isVisible());
  await page.locator("#publications summary").tap();
  assert.equal(await page.locator("#publications a:visible").count(), 2);
  assert.equal(await page.locator(".email a").getAttribute("href"), "mailto:jaxonhu01@gmail.com");
});

test("delayed hero shows feedback with stable layout and working navigation", async (testContext) => {
  const page = await mobile(testContext);
  const pending = deferred();
  await page.route("**/studio-mobile.webp", async route => {
    await pending.promise;
    await route.continue();
  });
  try {
    await page.goto(origin, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("html[data-ready]");
    await page.waitForFunction(() => Number(getComputedStyle(document.querySelector(".loading")).opacity) === 1);
    const before = await page.locator(".identity").boundingBox();
    await page.locator(".menu summary").tap();
    await page.waitForSelector(".menu nav");
    await page.keyboard.press("Escape");
    pending.resolve();
    await page.waitForSelector('html[data-image="ready"]');
    assert.equal(await page.locator(".loading").isVisible(), false);
    const after = await page.locator(".identity").boundingBox();
    assert.ok(Math.abs(before.y - after.y) < 1 && Math.abs(before.height - after.height) < 1);
  } finally {
    pending.resolve();
  }
});

test("missing hero image leaves a readable and navigable fallback", async (testContext) => {
  const page = await mobile(testContext);
  await page.route("**/studio-mobile.webp", route => route.abort());
  await page.goto(origin);
  await page.waitForSelector('html[data-image="error"] .fallback');
  assert.equal(await page.locator("h1").innerText(), "Jaxon Hu");
  await page.getByRole("link", { name: "Work", exact: true }).tap();
  await page.waitForURL(`${origin}/#work`);
});

test("blocked storage and missing canvas preserve bilingual content and links", async (testContext) => {
  const page = await mobile(testContext);
  const errors = monitorBrowserErrors(page);
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw Error("disabled"); } });
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto(origin);
  await page.waitForSelector('html[data-motion="static"]');
  await page.locator(".language").tap();
  assert.equal(await page.locator("html").getAttribute("lang"), "zh-CN");
  assert.ok((await page.locator(".identity").innerText()).includes("多模态系统"));
  assert.deepEqual(errors, []);
});

test("the keyboard skip link and menu work before the hydration bundle arrives", async (testContext) => {
  const page = await mobile(testContext);
  const pending = deferred();
  await page.route("**/assets/*.js", async route => {
    await pending.promise;
    await route.continue();
  });
  try {
    await page.goto(origin, { waitUntil: "commit" });
    await page.waitForSelector(".menu summary");
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement.className), "skip");
    await page.locator(".menu summary").tap();
    await page.waitForSelector(".menu[open] nav");
    pending.resolve();
    await page.waitForSelector("html[data-ready]");
    assert.ok(await page.locator(".menu[open]").isVisible());
    assert.ok(await page.locator("main").evaluate(element => element.inert));
    await page.keyboard.press("Escape");
    await page.waitForSelector(".menu:not([open])");
  } finally {
    pending.resolve();
  }
});
