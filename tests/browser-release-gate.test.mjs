import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { webkit } from "playwright";
import {
  browser, createReleasePageSession, installPerformanceObservers, monitorBrowserErrors,
  origin, releaseLimits, runPerformanceSample, runReleaseViewportMatrix,
  setupReleaseHarness, teardownReleaseHarness,
} from "./browser-release-harness.mjs";

before(setupReleaseHarness);
after(teardownReleaseHarness);

async function checkLayout(page, menu = false) {
  const issues = await page.evaluate((open) => {
    const problems = [];
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth) problems.push("horizontal overflow");
    const scope = open ? document.querySelector("header") : document.body;
    const controls = [];
    for (const element of scope.querySelectorAll("a:not(.skip),button,summary,h1,h2,h3,h4,p,img,.loading")) {
      if (!element.checkVisibility({ visibilityProperty: true })) continue;
      const box = element.getBoundingClientRect();
      const name = element.className || element.innerText?.slice(0, 22) || element.tagName;
      if (box.left < -.5 || box.right > innerWidth + .5) problems.push(`${name} outside viewport`);
      if (element.matches("img") && !(box.width && box.height)) problems.push(`${name} unreserved`);
      if (!element.matches("a,button,summary")) continue;
      if (box.height < 44 || box.width < 44) problems.push(`${name} below 44px`);
      if ((open || element.closest("#home,.recovery")) && (box.top < -.5 || box.bottom > innerHeight + .5)) {
        problems.push(`${name} clipped`);
      }
      for (const other of controls) {
        const horizontal = Math.min(other.box.right, box.right) - Math.max(other.box.left, box.left);
        const vertical = Math.min(other.box.bottom, box.bottom) - Math.max(other.box.top, box.top);
        if (horizontal > .5 && vertical > .5) problems.push(`${name} overlaps ${other.name}`);
      }
      controls.push({ name, box });
    }
    const heading = document.querySelector(".identity")?.getBoundingClientRect();
    if (heading && (heading.top < document.querySelector("header").clientHeight || heading.bottom > innerHeight * .51)) {
      problems.push("intro intersects the header or the subject");
    }
    return problems;
  }, menu);
  assert.deepEqual(issues, []);
}

async function checkPage(viewport, recovery, engine = browser) {
  const { width, height } = viewport;
  const { context, page } = await createReleasePageSession(engine, { viewport, hasTouch: width <= 820 });
  const problems = monitorBrowserErrors(page);
  const path = recovery ? "/404.html" : "/";
  const label = `${recovery ? "404" : "studio"}-${width}x${height}`;
  const press = (selector) => width <= 820 ? page.locator(selector).tap() : page.locator(selector).click();
  const chromium = engine === browser;
  page.setDefaultTimeout(8000);
  try {
    if (chromium) {
      await installPerformanceObservers(page);
      const session = await context.newCDPSession(page);
      await session.send("Network.enable");
      await session.send("Network.emulateNetworkConditions", {
        offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 93750,
        connectionType: "cellular4g",
      });
    }
    await page.goto(`${origin}${path}`, { waitUntil: "commit" });
    if (!recovery && chromium) {
      await page.waitForFunction(() => {
        const status = document.querySelector(".loading");
        return status && getComputedStyle(status).position === "absolute" && Number(getComputedStyle(status).opacity) > .2;
      });
      const box = await page.locator(".loading").boundingBox();
      assert.ok(box && box.y >= 44 && box.y + box.height <= height * .19 && box.x >= 0 && box.x + box.width <= width);
    }
    await page.waitForSelector("html[data-ready]");
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator("html").getAttribute("lang"), "en");
    assert.equal(await page.locator('meta[name="viewport"]').last().getAttribute("content"),
      "width=device-width, initial-scale=1, viewport-fit=cover");
    if (!recovery) {
      await page.waitForSelector('html[data-motion="running"][data-image="ready"]');
      const poster = await page.locator("#portrait").evaluate(image => image.currentSrc);
      assert.ok(poster.endsWith(width / height <= .8 ? "/studio-mobile.webp" : "/studio.webp"));
      const requests = await page.evaluate(() => performance.getEntriesByType("resource")
        .filter(resource => /\/studio(-mobile)?\.webp$/.test(resource.name)).length);
      assert.equal(requests, 1);
      assert.equal(await page.locator("#publications").getAttribute("open"), null);
    }
    await checkLayout(page);
    const capture = async (name) => {
      if (chromium && process.env.STUDIO_SCREENSHOTS) {
        await page.screenshot({ path: `${process.env.STUDIO_SCREENSHOTS}/${label}-${name}.png` });
      }
    };
    await capture("en");
    await press(".language");
    await page.waitForSelector('html[lang="zh-CN"]');
    await checkLayout(page);
    await capture("zh");
    await press(".menu summary");
    await page.waitForSelector(".menu[open] nav");
    await page.evaluate(() => Promise.all(document.querySelector(".overlay").getAnimations({ subtree: true })
      .map(animation => animation.finished)));
    await checkLayout(page, true);
    await capture("menu");
    assert.equal(await page.locator(".menu nav a:visible").count(), 4);
    await page.keyboard.press("Escape");
    await page.waitForSelector(".menu:not([open])");
    await page.waitForSelector(".overlay", { state: "hidden" });
    assert.ok(await page.locator(".menu summary").evaluate(element => element === document.activeElement));
    if (recovery) {
      await press(".recovery a");
      await page.waitForURL(`${origin}/#home`);
      await page.waitForSelector('html[lang="zh-CN"][data-ready] #home');
    } else {
      await press(".menu summary");
      await press(".motion");
      await page.waitForSelector('html[data-motion="paused"]');
      await press(".motion");
      await press(".menu summary");
      await page.waitForSelector('html[data-motion="running"]');
      await press(".hero-foot .down");
      await page.waitForFunction(() => Math.abs(document.querySelector("#work").getBoundingClientRect().top
        - document.querySelector("header").clientHeight) < 2);
      await page.waitForSelector('html[data-motion="idle"]');
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.waitForSelector('html[data-motion="paused"]');
      await press(".menu summary");
      await press('.overlay a[href="#about"]');
      await page.waitForFunction(() => document.activeElement.id === "about");
      await press("#publications summary");
      const beforeSwitch = await page.locator("#publications summary").boundingBox();
      await press(".language");
      const afterSwitch = await page.locator("#publications summary").boundingBox();
      assert.ok(Math.abs(beforeSwitch.y - afterSwitch.y) < 2);
      assert.equal(await page.locator("#publications a:visible").count(), 2);
      await press("#publications summary");
      await press(".menu summary");
      await press('.overlay a[href="#contact"]');
      await page.waitForFunction(() => document.activeElement.id === "contact");
      assert.equal(await page.locator("#contact nav a:visible").count(), 3);
      await press("footer a");
      await page.waitForFunction(() => scrollY === 0);
      await checkLayout(page);
      await page.evaluate(async () => Promise.all([...document.images].map(image => {
        image.loading = "eager";
        return image.decode();
      })));
      if (chromium) assert.ok(await page.evaluate(() => window.__releaseVitals.cls <= .1));
    }
    assert.deepEqual(problems, []);
    console.log(`[release-viewport] ${label} PASS`);
  } finally {
    await context.close();
  }
}

test("fresh bilingual portfolio and recovery page pass the full viewport matrix", { timeout: 240000 }, async () => {
  await runReleaseViewportMatrix([
    { name: "homepage", run: (viewport) => checkPage(viewport, false) },
    { name: "404", run: (viewport) => checkPage(viewport, true) },
  ]);
});

test("WebKit touch and desktop navigation work on the static export", { timeout: 60000 }, async () => {
  const safari = await webkit.launch();
  try {
    await checkPage({ width: 390, height: 844 }, false, safari);
    await checkPage({ width: 1440, height: 900 }, false, safari);
    await checkPage({ width: 430, height: 932 }, true, safari);
  } finally {
    await safari.close();
  }
});

test("three cold mobile loads meet LCP, INP and CLS budgets", { timeout: 90000 }, async () => {
  for (let sample = 1; sample <= 3; sample++) {
    const metrics = await runPerformanceSample(sample);
    assert.ok(Object.values(metrics.supported).every(Boolean));
    assert.ok(metrics.lcp > 0 && metrics.lcp <= releaseLimits.lcp, `LCP ${metrics.lcp}`);
    assert.ok(metrics.interactionCount && metrics.inp > 0 && metrics.inp <= releaseLimits.inp, `INP ${metrics.inp}`);
    assert.ok(metrics.cls <= releaseLimits.cls, `CLS ${metrics.cls}`);
  }
});
