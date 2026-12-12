import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
  browser, createReleasePageSession, monitorBrowserErrors, origin,
  setupReleaseHarness, teardownReleaseHarness,
} from "./browser-release-harness.mjs";

before(setupReleaseHarness);
after(teardownReleaseHarness);

async function openPage(testContext, options = {}, hash = "") {
  const { page, context } = await createReleasePageSession(browser, {
    viewport: { width: 1280, height: 800 },
    ...options,
  });
  const errors = monitorBrowserErrors(page);
  testContext.after(async () => {
    await context.close();
    assert.deepEqual(errors, []);
  });
  page.setDefaultTimeout(5000);
  await page.goto(origin + "/" + hash);
  await page.waitForSelector("html[data-ready]");
  return page;
}

test("keyboard navigation, Back and Forward stay within the static document", async (testContext) => {
  const page = await openPage(testContext, { reducedMotion: "reduce" });
  await page.keyboard.press("Tab");
  assert.ok(await page.locator(".skip").evaluate(link => document.activeElement === link));
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.activeElement.id === "content");
  await page.getByRole("link", { name: "Work", exact: true }).press("Enter");
  await page.waitForFunction(() => document.activeElement.id === "work");
  await page.locator(".menu summary").press("Enter");
  await page.locator(".overlay a[href='#about']").press("Enter");
  await page.waitForFunction(() => document.activeElement.id === "about");
  await page.goBack();
  await page.waitForFunction(() => document.activeElement.id === "work");
  await page.goForward();
  await page.waitForFunction(() => document.activeElement.id === "about");
  assert.ok((await page.locator("#about").boundingBox()).y >= (await page.locator("header").boundingBox()).height - 1);
});

test("direct links reserve the masthead, persist language and keep menu state", async (testContext) => {
  const page = await openPage(testContext, { viewport: { width: 390, height: 844 } }, "#about");
  await page.waitForFunction(() => Math.abs(document.querySelector("#about").getBoundingClientRect().top
    - document.querySelector("header").clientHeight) <= 2);
  await page.locator(".menu summary").click();
  await page.locator(".language").click();
  assert.equal(await page.title(), "Jaxon Hu — AI 工程师");
  assert.match(await page.locator(".menu[open] nav").innerText(), /关于我/);
  await page.keyboard.press("Escape");
  await page.reload();
  await page.waitForSelector('html[data-ready][lang="zh-CN"]');
  assert.ok(await page.locator(".bio").isVisible());
  assert.equal(await page.locator("#publications").getAttribute("open"), null);
});

test("the full-screen menu keeps tab order inside its active controls", async (testContext) => {
  const page = await openPage(testContext);
  await page.locator(".menu summary").press("Enter");
  await page.waitForSelector("main[inert]", { state: "attached" });
  await page.locator(".motion").focus();
  await page.keyboard.press("Tab");
  assert.ok(await page.locator(".brand").evaluate(element => element === document.activeElement));
  await page.keyboard.press("Shift+Tab");
  assert.ok(await page.locator(".motion").evaluate(element => element === document.activeElement));
  await page.keyboard.press("Escape");
  await page.waitForSelector("main:not([inert])");
});

test("a blocked clipboard leaves the address selected and successful copy reports feedback", async (testContext) => {
  const page = await openPage(testContext, { reducedMotion: "reduce" }, "#contact");
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async () => { throw Error("denied"); } }, configurable: true,
  }));
  await page.locator(".copy").click();
  await page.waitForSelector(".manual");
  assert.equal(await page.evaluate(() => getSelection()?.toString()), "jaxonhu01@gmail.com");
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async (value) => { window.copiedAddress = value; } },
  }));
  await page.locator(".copy").click();
  await page.waitForSelector(".copied");
  assert.equal(await page.evaluate(() => window.copiedAddress), "jaxonhu01@gmail.com");
  await page.locator(".language").click();
  assert.equal(await page.locator(".copied").innerText(), "已复制");
});

test("rain, parallax and menu suspension respect user motion preferences", async (testContext) => {
  const page = await openPage(testContext);
  await page.waitForSelector('html[data-motion="running"]');
  await page.mouse.move(1050, 345);
  await page.waitForFunction(() => document.querySelector(".scene").style.transform.includes("translate3d"));
  await page.locator(".menu summary").click();
  await page.waitForSelector('html[data-motion="idle"]');
  await page.locator(".motion").click();
  await page.keyboard.press("Escape");
  await page.waitForSelector('html[data-motion="paused"]');
  assert.equal(await page.locator(".scene").evaluate(element => element.style.transform), "");
  await page.locator(".menu summary").click();
  await page.locator(".motion").click();
  await page.keyboard.press("Escape");
  await page.waitForSelector('html[data-motion="running"]');
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForSelector('html[data-motion="paused"]');
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.waitForSelector('html[data-motion="running"]');
});

test("crossing the portrait breakpoint swaps only the composition and keeps the language", async (testContext) => {
  const page = await openPage(testContext, { viewport: { width: 390, height: 844 } });
  await page.locator(".language").click();
  for (const viewport of [{ width: 820, height: 1180 }, { width: 1280, height: 800 }, { width: 360, height: 800 }]) {
    await page.setViewportSize(viewport);
    await page.waitForFunction((mobile) => {
      const image = document.querySelector("#portrait");
      return image.complete && image.naturalWidth > 0 && image.currentSrc.endsWith(mobile ? "studio-mobile.webp" : "/studio.webp");
    }, viewport.width < viewport.height);
    assert.equal(await page.locator("html").getAttribute("lang"), "zh-CN");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
});
