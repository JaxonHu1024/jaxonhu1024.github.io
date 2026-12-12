import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import {
  assertFeedbackFitsViewport,
  browser,
  createReleasePageSession,
  deferred,
  origin,
  setupReleaseHarness,
  teardownReleaseHarness,
  within,
} from "./browser-release-harness.mjs";
import {
  generatedCountryCodes,
  generatedTravelData,
} from "./generated-travel-contract.mjs";

const generatedCountries = [...new Map(
  generatedTravelData.airports.map(({ country, countryCode }) => [countryCode, country]),
).entries()]
  .map(([code, name]) => ({ code, name }))
  .sort((a, b) => a.code.localeCompare(b.code));

before(setupReleaseHarness);
after(teardownReleaseHarness);

async function openStaticMenu(page) {
  const summary = page.locator(".nav-disclosure summary");
  assert.equal(await summary.isVisible(), true);
  assert.equal(await page.locator("#primary-navigation").isVisible(), false);
  assert.equal(await page.locator("#hero-title").evaluate(title => {
    const rect = title.getBoundingClientRect();
    return document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) === title;
  }), true, "the fallback menu must not cover the name");
  await summary.click();
  assert.equal(await page.locator("#primary-navigation").isVisible(), true);
}

test("slow narrow loads show delayed feedback until assets finish", { timeout: 45_000 }, async () => {
  for (const viewport of [
    { width: 360, height: 800 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
    { width: 768, height: 1024 },
    { width: 820, height: 1180 },
  ]) {
    const { context, page } = await createReleasePageSession(browser, { viewport });
    const feedbackScriptRequested = deferred();
    const releaseFeedbackScript = deferred();
    const fontRequested = deferred();
    const releaseFont = deferred();

    await context.route("**/assets/MobileLoadFeedback-*.js", async (route) => {
      feedbackScriptRequested.resolve();
      await releaseFeedbackScript.promise;
      await route.continue();
    });
    await context.route("**/assets/*.woff2", async (route) => {
      fontRequested.resolve();
      await releaseFont.promise;
      await route.continue();
    });
    try {
      await page.goto(origin, { timeout: 5_000, waitUntil: "domcontentloaded" });
      await within(
        feedbackScriptRequested.promise,
        `${viewport.width}x${viewport.height} loading-feedback script request`,
      );
      await within(
        fontRequested.promise,
        `${viewport.width}x${viewport.height} primary webfont request`,
      );

      const feedback = page.getByTestId("mobile-load-feedback");
      await page.evaluate(() => {
        const feedback = document.querySelector(
          '[data-testid="mobile-load-feedback"]',
        );
        window.__feedbackTransitions = [];
        window.__feedbackTransitionObserver = new MutationObserver(() => {
          window.__feedbackTransitions.push({
            at: performance.now(),
            state: feedback?.getAttribute("data-state"),
            visible: feedback?.getAttribute("data-visible"),
          });
        });
        window.__feedbackTransitionObserver.observe(feedback, {
          attributes: true,
          attributeFilter: ["data-state", "data-visible"],
        });
      });
      assert.equal(await feedback.getAttribute("data-state"), "loading");
      assert.equal(await feedback.getAttribute("data-visible"), "false");
      assert.equal(await feedback.getAttribute("aria-hidden"), "true");

      const revealStartedAt = await page.evaluate(() => performance.now());
      releaseFeedbackScript.resolve();
      await page.waitForTimeout(200);
      assert.equal(await feedback.getAttribute("data-visible"), "false");
      await page.waitForFunction(() => (
        document.querySelector('[data-testid="mobile-load-feedback"]')
          ?.getAttribute("data-visible") === "true"
      ), null, { timeout: 1_500 });

      const loadingRevealDelay = await page.evaluate((startedAt) => {
        const reveal = window.__feedbackTransitions.find(
          ({ state, visible }) => state === "loading" && visible === "true",
        );
        return reveal.at - startedAt;
      }, revealStartedAt);
      assert.ok(
        loadingRevealDelay >= 275,
        `loading feedback appeared after ${loadingRevealDelay.toFixed(1)}ms`,
      );
      assert.equal(await feedback.getAttribute("data-state"), "loading");
      assert.equal(await feedback.getAttribute("role"), "status");
      assert.equal(await feedback.getAttribute("aria-live"), "polite");
      assert.match(await feedback.textContent(), /Loading visual assets/i);
      await assertFeedbackFitsViewport(page, feedback);

      releaseFont.resolve();
      await page.waitForFunction(() => {
        const feedback = document.querySelector(
          '[data-testid="mobile-load-feedback"]',
        );
        return feedback?.getAttribute("data-state") === "complete"
          && feedback?.getAttribute("data-visible") === "true";
      }, null, { timeout: 3_000 });
      assert.match(await feedback.textContent(), /Interface ready/i);
      await assertFeedbackFitsViewport(page, feedback);
      await page.waitForFunction(() => (
        document.querySelector('[data-testid="mobile-load-feedback"]')
          ?.getAttribute("data-visible") === "false"
      ), null, { timeout: 2_000 });
      const completeVisibility = await page.evaluate(() => {
        const complete = window.__feedbackTransitions.find(
          ({ state, visible }) => state === "complete" && visible === "true",
        );
        const hidden = window.__feedbackTransitions.find(
          ({ at, visible }) => at > complete.at && visible === "false",
        );
        return hidden.at - complete.at;
      });
      assert.ok(
        completeVisibility >= 575,
        `completion feedback remained visible for ${completeVisibility.toFixed(1)}ms`,
      );
    } finally {
      releaseFeedbackScript.resolve();
      releaseFont.resolve();
      await context.close();
    }
  }
});
test("fast narrow loads never flash loading or completion feedback", async () => {
  const { context, page } = await createReleasePageSession(browser, {
    viewport: { width: 390, height: 844 },
  });

  try {
    await page.addInitScript(() => {
      window.__feedbackVisibilityHistory = [];
      document.addEventListener("DOMContentLoaded", () => {
        const feedback = document.querySelector(
          '[data-testid="mobile-load-feedback"]',
        );
        if (!feedback) return;

        const record = () => {
          window.__feedbackVisibilityHistory.push({
            state: feedback.getAttribute("data-state"),
            visible: feedback.getAttribute("data-visible"),
          });
        };
        record();
        new MutationObserver(record).observe(feedback, {
          attributeFilter: ["data-state", "data-visible"],
          attributes: true,
        });
      }, { once: true });
    });
    await page.goto(origin, { timeout: 5_000, waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => (
      document.documentElement.dataset.pageActive === "true"
    ));
    await page.waitForTimeout(750);

    const feedback = page.getByTestId("mobile-load-feedback");
    assert.equal(await feedback.getAttribute("data-visible"), "false");
    assert.equal(await feedback.getAttribute("aria-hidden"), "true");
    assert.equal(await feedback.getAttribute("data-state"), "loading");
    assert.deepEqual(
      await page.evaluate(() => window.__feedbackVisibilityHistory),
      [{ state: "loading", visible: "false" }],
    );
  } finally {
    await context.close();
  }
});

test("decorative image failures do not interrupt core content", { timeout: 15_000 }, async () => {
  const { context, page } = await createReleasePageSession(browser, {
    viewport: { width: 390, height: 844 },
  });

  try {
    await page.addInitScript(() => {
      window.__failedImageSources = [];
      window.addEventListener("error", (event) => {
        if (event.target instanceof HTMLImageElement) {
          window.__failedImageSources.push(event.target.currentSrc || event.target.src);
        }
      }, true);
    });
    await context.route(
      "**/assets/logo-ntu.svg*",
      (route) => route.abort("failed"),
    );
    await page.goto(origin, { timeout: 5_000, waitUntil: "load" });

    const feedback = page.getByTestId("mobile-load-feedback");
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => (
      document.documentElement.dataset.pageActive === "true"
      && document.querySelector('[data-testid="mobile-load-feedback"]')
        ?.getAttribute("data-visible") === "false"
    ));
    await page.evaluate(() => {
      const decorativeImage = document.createElement("img");
      decorativeImage.alt = "";
      decorativeImage.height = 1;
      decorativeImage.loading = "lazy";
      decorativeImage.src = "/assets/logo-ntu.svg?decorative-failure-test";
      decorativeImage.width = 1;
      document.body.prepend(decorativeImage);
    });
    await page.waitForFunction(() => (
      window.__failedImageSources.some((source) => source.includes("decorative-failure-test"))
    ), null, { timeout: 3_000 });
    await page.waitForTimeout(350);

    assert.notEqual(await feedback.getAttribute("data-state"), "error");
    assert.equal(await feedback.getAttribute("data-visible"), "false");
    assert.equal(await feedback.getAttribute("role"), "status");
    assert.equal(await feedback.getAttribute("aria-live"), "polite");
    assert.equal(await page.locator("#hero-title").isVisible(), true);
  } finally {
    await context.close();
  }
});

test("critical globe failures expose an accessible persistent error state", { timeout: 15_000 }, async () => {
  const { context, page } = await createReleasePageSession(browser, {
    viewport: { width: 390, height: 844 },
  });

  try {
    await context.route(
      "**/assets/atlas-poster.webp",
      (route) => route.abort("failed"),
    );
    await page.goto(origin, { timeout: 5_000, waitUntil: "load" });

    const feedback = page.getByTestId("mobile-load-feedback");
    await page.waitForFunction(() => (
      document.querySelector('[data-testid="mobile-load-feedback"]')
        ?.getAttribute("data-state") === "error"
    ), null, { timeout: 3_000 });
    assert.equal(await feedback.getAttribute("data-visible"), "true");
    assert.equal(await feedback.getAttribute("role"), "alert");
    assert.equal(await feedback.getAttribute("aria-live"), "assertive");
    assert.match(await feedback.textContent(), /Some visuals failed/i);
    assert.match(await feedback.textContent(), /Content remains available/i);
    await assertFeedbackFitsViewport(page, feedback);

    const retry = page.getByRole("button", { name: "Retry loading page" });
    const retryBox = await retry.boundingBox();
    assert.ok(retryBox);
    assert.ok(retryBox.width >= 44, `retry width was ${retryBox.width}px`);
    assert.ok(retryBox.height >= 44, `retry height was ${retryBox.height}px`);
  } finally {
    await context.close();
  }
});

test("an unavailable globe texture keeps the poster and route explorer usable", { timeout: 10_000 }, async () => {
  const { context, page } = await createReleasePageSession(browser, {
    viewport: { width: 390, height: 844 },
  });
  try {
    await page.route("**/assets/atlas-surface.webp", route => route.abort("failed"));
    await page.goto(origin);
    await page.locator('.atlas-globe[data-globe-ready="error"]').waitFor({ state: "attached" });
    assert.equal(await page.locator(".atlas-poster").evaluate(image => image.naturalWidth), 960);
    assert.equal(await page.locator(".atlas-drag").isVisible(), false);
    assert.equal(await page.locator(".atlas-static").isVisible(), true);
    assert.equal(await page.locator(".atlas-globe").getAttribute("tabindex"), "-1");
    await page.getByRole("button", { name: "Next route" }).click();
    const route = await page.locator(".atlas-map-link").getAttribute("data-route-link");
    await page.locator(".atlas-map-link").click();
    await page.waitForFunction(() => location.hash === "#travel");
    assert.equal(await page.getByLabel("Explore a route").inputValue(), route);
  } finally {
    await context.close();
  }
});

test("the relief view can be cancelled, retried and restored without losing the route", { timeout: 12_000 }, async () => {
  const { context, page } = await createReleasePageSession(browser, {
    viewport: { width: 390, height: 844 }, reducedMotion: "reduce", hasTouch: true, isMobile: true,
  });
  const requested = deferred();
  const release = deferred();
  try {
    const pattern = "**/assets/atlas-relief.webp";
    await page.route(pattern, async request => {
      requested.resolve();
      await release.promise;
      await request.abort("failed");
    });
    await page.goto(origin);
    const toggle = page.locator(".atlas-switch");
    const link = page.locator(".atlas-map-link");
    const route = await link.getAttribute("data-route-link");
    await toggle.tap();
    await within(requested.promise, "relief texture");
    assert.equal(await page.locator(".atlas-drag").innerText(), "Loading relief…");
    await toggle.tap();
    assert.equal(await toggle.innerText(), "Open map");
    release.resolve();
    await toggle.tap();
    await page.getByRole("button", { name: "Retry map" }).waitFor({ timeout: 3000 });
    await page.unroute(pattern);
    await toggle.tap();
    await page.getByRole("button", { name: "View globe" }).waitFor({ timeout: 3000 });
    assert.equal(await link.getAttribute("data-route-link"), route);
    assert.equal(await page.evaluate(() => scrollY), 0);
    await toggle.tap();
    assert.equal(await toggle.innerText(), "Open map");
    assert.equal(await link.getAttribute("data-route-link"), route);
  } finally {
    release.resolve();
    await context.close();
  }
});

test("core content and mobile navigation remain usable without JavaScript", { timeout: 30_000 }, async () => {
  for (const viewport of [
    { width: 360, height: 800 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
    { width: 768, height: 1024 },
    { width: 820, height: 1180 },
  ]) {
    const { context, page } = await createReleasePageSession(browser, {
      javaScriptEnabled: false,
      viewport,
    });

    try {
      await page.goto(origin, { timeout: 5_000, waitUntil: "load" });
      await openStaticMenu(page);
      const state = await page.evaluate(() => {
        const navigation = document.querySelector("#primary-navigation");
        const globe = document.querySelector(".atlas-frame");
        const feedback = document.querySelector('[data-testid="mobile-load-feedback"]');
        const coreSelectors = [
          "#hero-title",
          ".hero-positioning",
          "a.hero-cta",
          "#about-title",
          "#travel-map-title",
          "#about-loop-title",
          "#experience-title",
          "#foundations-title",
          "#research-title",
          "#contact-title",
          'a[href="mailto:jaxonhu01@gmail.com"]',
        ];

        return {
          about: {
            contextCount: document.querySelectorAll("#about .about-context").length,
            forbiddenCount: document.querySelectorAll(
              "#about canvas, #about [class*='about-particle'], #about [role='tab'], "
                + "#about [role='tablist'], #about [role='tabpanel']",
            ).length,
            introductionText: document.querySelector("#about .about-introduction")
              ?.textContent?.replace(/\s+/g, " ").trim() ?? "",
            loopSteps: Array.from(
              document.querySelectorAll("#experience .about-loop-step"),
            ).map((element) => ({
              label: element.querySelector(".about-loop-label")?.textContent?.trim() ?? "",
              text: element.textContent?.replace(/\s+/g, " ").trim() ?? "",
              visible: getComputedStyle(element).visibility !== "hidden"
                && element.getBoundingClientRect().width > 0
                && element.getBoundingClientRect().height > 0,
            })),
            travelMap: (() => {
              const element = document.querySelector("#about .about-travel");
              const controlItems = Array.from(
                element?.querySelectorAll(".travel-map-flags > li") ?? [],
              );
              const controlGrid = element?.querySelector(".travel-map-flags");
              const controlScroller = element?.querySelector(".travel-map-flags-scroll");
              const map = element?.querySelector(".travel-map-canvas");
              const loading = element?.querySelector(".travel-map-loading");
              const rail = element?.querySelector(".travel-map-dock");
              const routeKeys = Array.from(
                element?.querySelectorAll(".travel-map-route") ?? [],
              ).map((route) => route.getAttribute("data-route-key"));
              const rect = element?.getBoundingClientRect();

              return element && rect ? {
                airportCount: element.querySelectorAll(".travel-map-airport").length,
                airportEmphasis: Array.from(
                  element.querySelectorAll(".travel-map-airport"),
                ).map((airport) => airport.getAttribute("data-emphasis")),
                copy: element.textContent?.replace(/\s+/g, " ").trim() ?? "",
                controlCount: controlItems.length,
                controlGrid: controlGrid ? {
                  columnCount: new Set(controlItems.map((item) => (
                    item.getBoundingClientRect().left.toFixed(1)
                  ))).size,
                  display: getComputedStyle(controlGrid).display,
                  flexWrap: getComputedStyle(controlGrid).flexWrap,
                  rowCount: new Set(controlItems.map((item) => (
                    item.getBoundingClientRect().top.toFixed(1)
                  ))).size,
                  singleRow: controlItems.every((item) => (
                    Math.abs(
                      item.getBoundingClientRect().top
                        - controlItems[0].getBoundingClientRect().top,
                    ) <= 1
                  )),
                  tagName: controlGrid.tagName,
                } : null,
                controlScroller: controlScroller ? {
                  clientWidth: controlScroller.clientWidth,
                  count: element.querySelectorAll(".travel-map-flags-scroll").length,
                  overflowX: getComputedStyle(controlScroller).overflowX,
                  railMotion: controlScroller.getAttribute("data-rail-motion"),
                  scrollWidth: controlScroller.scrollWidth,
                } : null,
                controls: controlItems.map((item) => {
                  const button = item.querySelector(".travel-map-flag-button");

                  return {
                    accessibleName: button?.querySelector(".sr-only")?.textContent?.trim() ?? "",
                    ariaControls: button?.getAttribute("aria-controls") ?? null,
                    ariaDisabled: button?.getAttribute("aria-disabled") ?? null,
                    ariaPressed: button?.getAttribute("aria-pressed") ?? null,
                    countryCode: item.getAttribute("data-country-code"),
                    disabled: button?.disabled ?? null,
                    filterValue: item.getAttribute("data-filter-value"),
                    selected: item.getAttribute("data-selected") ?? null,
                    tagName: button?.tagName ?? null,
                    type: button?.getAttribute("type") ?? null,
                  };
                }),
                controlsHaveRailStructure: controlItems.every((item) => {
                  const button = item.querySelector("button.travel-map-flag-button");
                  const filterValue = item.getAttribute("data-filter-value");

                  return Boolean(
                    filterValue
                    && filterValue === item.getAttribute("data-country-code")
                    && button
                    && button.querySelector(".travel-map-flag-icon")
                    && button.querySelector(".travel-map-region-code")
                    && button.querySelector(".travel-map-country-name")
                  );
                }),
                filterActive: element.getAttribute("data-filter-active"),
                filterStatus: Array.from(
                  element.querySelector(".travel-map-filter-status")?.children ?? [],
                ).map((entry) => entry.textContent?.trim() ?? "").filter(Boolean).join(" "),
                legacySummaryCount: element.querySelectorAll(".travel-map-summary").length,
                loading: loading ? {
                  display: getComputedStyle(loading).display,
                  role: loading.getAttribute("role"),
                  text: loading.textContent?.trim() ?? "",
                } : null,
                mapCanvasOpacity: map
                  ? Number.parseFloat(getComputedStyle(map).opacity)
                  : null,
                mapId: map?.id ?? null,
                mapReady: element.getAttribute("data-map-ready"),
                mapView: map?.getAttribute("data-map-view") ?? null,
                preserveAspectRatio: map?.getAttribute("preserveAspectRatio") ?? null,
                rail: rail ? {
                  ariaLabel: rail.getAttribute("aria-label"),
                  display: getComputedStyle(rail).display,
                  role: rail.getAttribute("role"),
                } : null,
                regionCountryCodes: controlItems
                  .map((item) => item.getAttribute("data-country-code"))
                  .filter(Boolean)
                  .sort(),
                routeCount: routeKeys.length,
                routeEmphasis: Array.from(
                  element.querySelectorAll(".travel-map-route"),
                ).map((route) => route.getAttribute("data-emphasis")),
                routesUnique: routeKeys.every(Boolean) && new Set(routeKeys).size === routeKeys.length,
                stats: Array.from(element.querySelectorAll(".travel-map-stats dd"))
                  .map((entry) => entry.textContent?.trim() ?? ""),
                svgRole: map?.getAttribute("role"),
                visible: rect.width > 0
                  && rect.height > 0
                  && getComputedStyle(element).visibility !== "hidden",
                viewBox: map?.getAttribute("viewBox") ?? null,
              } : null;
            })(),
          },
          coreContent: coreSelectors.map((selector) => {
            const element = document.querySelector(selector);
            const box = element?.getBoundingClientRect();

            return {
              selector,
              text: element?.textContent?.trim() ?? "",
              visible: Boolean(
                element
                && box
                && box.width > 0
                && box.height > 0
                && getComputedStyle(element).visibility !== "hidden"
              ),
            };
          }),
          documentOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          feedbackDisplay: feedback ? getComputedStyle(feedback).display : "missing",
          hero: {
            ctaHref: document.querySelector("a.hero-cta")?.getAttribute("href") ?? null,
            ctaText: document.querySelector("a.hero-cta .atlas-label")?.textContent
              ?.replace(/\s+/g, " ").trim() ?? "",
            positioningText: document.querySelector(".hero-positioning")
              ?.textContent?.replace(/\s+/g, " ").trim() ?? "",
          },
          navigation: navigation
            ? {
                clipPath: getComputedStyle(navigation).clipPath,
                clientWidth: navigation.clientWidth,
                opacity: getComputedStyle(navigation).opacity,
                pointerEvents: getComputedStyle(navigation).pointerEvents,
                scrollWidth: navigation.scrollWidth,
                targets: Array.from(navigation.querySelectorAll("a")).map((link) => {
                  const rect = link.getBoundingClientRect();
                  return {
                    height: rect.height,
                    href: link.getAttribute("href"),
                    left: rect.left,
                    right: rect.right,
                    width: rect.width,
                  };
                }),
                visibility: getComputedStyle(navigation).visibility,
              }
            : null,
          globe: globe
            ? {
                canvasCount: globe.querySelectorAll(".atlas-globe").length,
                fallback: (() => {
                  const image = globe.querySelector(".atlas-poster");
                  return image ? {
                    complete: image.complete,
                    height: image.getAttribute("height"),
                    naturalWidth: image.naturalWidth,
                    src: image.getAttribute("src"),
                    width: image.getAttribute("width"),
                  } : null;
                })(),
                visible: getComputedStyle(globe).visibility !== "hidden",
              }
            : null,
          terminalCount: document.querySelectorAll(".hero-terminal").length,
        };
      });

      for (const item of state.coreContent) {
        assert.equal(
          item.visible,
          true,
          `${viewport.width}x${viewport.height} ${item.selector} was hidden without JavaScript`,
        );
        assert.ok(
          item.text.length > 0,
          `${viewport.width}x${viewport.height} ${item.selector} lost its text without JavaScript`,
        );
      }
      assert.equal(state.documentOverflow, 0);
      assert.equal(state.feedbackDisplay, "none");
      assert.deepEqual(state.hero, {
        ctaHref: "#about",
        ctaText: "My story",
        positioningText: "AI Engineer & Traveler",
      });
      assert.equal(state.about.forbiddenCount, 0);
      assert.equal(state.about.contextCount, 0);
      assert.match(
        state.about.introductionText,
        /I studied engineering in Nanjing and Singapore.*AI agents and multimodal systems/,
      );
      assert.deepEqual(
        state.about.loopSteps.map(({ label }) => label),
        ["FRAME", "CONNECT", "OBSERVE", "VERIFY"],
      );
      assert.equal(state.about.loopSteps.every(({ text, visible }) => (
        visible && text.length > 0
      )), true);
      assert.ok(state.about.travelMap);
      assert.equal(state.about.travelMap.visible, true);
      assert.equal(state.about.travelMap.svgRole, "img");
      assert.equal(state.about.travelMap.mapId, "travel-map-canvas");
      assert.equal(state.about.travelMap.mapReady, "false");
      assert.equal(state.about.travelMap.mapView, "focus");
      assert.equal(state.about.travelMap.mapCanvasOpacity, 1);
      assert.equal(state.about.travelMap.loading, null);
      assert.notEqual(state.about.travelMap.viewBox, "0 0 800 400");
      assert.equal(state.about.travelMap.preserveAspectRatio, "xMidYMid meet");
      assert.equal(state.about.travelMap.filterActive, "false");
      assert.equal(state.about.travelMap.airportCount, generatedTravelData.counts.airports);
      assert.equal(
        state.about.travelMap.airportEmphasis.every((emphasis) => emphasis === "idle"),
        true,
      );
      assert.equal(
        state.about.travelMap.controlCount,
        generatedTravelData.counts.countries,
      );
      assert.deepEqual(state.about.travelMap.regionCountryCodes, generatedCountryCodes);
      assert.equal(state.about.travelMap.controlGrid?.tagName, "UL");
      assert.equal(state.about.travelMap.controlScroller?.count, 1);
      if (viewport.width <= 600) {
        assert.equal(state.about.travelMap.controlGrid?.display, "flex");
        assert.equal(state.about.travelMap.controlGrid?.flexWrap, "nowrap");
        assert.equal(state.about.travelMap.controlGrid?.singleRow, true);
        assert.equal(state.about.travelMap.controlGrid?.columnCount, generatedCountryCodes.length);
        assert.equal(state.about.travelMap.controlGrid?.rowCount, 1);
        assert.equal(state.about.travelMap.controlScroller?.overflowX, "auto");
        assert.equal(state.about.travelMap.controlScroller?.railMotion, "static");
        assert.ok(
          state.about.travelMap.controlScroller.scrollWidth
            > state.about.travelMap.controlScroller.clientWidth,
          `${viewport.width}x${viewport.height} no-JS signal rail was not internally scrollable`,
        );
        const manualRailScrollLeft = await page.locator(".travel-map-flags-scroll")
          .evaluate((rail) => {
            rail.scrollLeft = Math.min(96, rail.scrollWidth - rail.clientWidth);
            return rail.scrollLeft;
          });
        assert.ok(
          manualRailScrollLeft > 0,
          `${viewport.width}x${viewport.height} no-JS signal rail rejected manual scrolling`,
        );
        await page.locator(".travel-map-flags-scroll").evaluate((rail) => {
          rail.scrollLeft = 0;
        });
      } else {
        assert.equal(state.about.travelMap.controlGrid?.display, "grid");
        assert.equal(state.about.travelMap.controlGrid?.columnCount, generatedCountryCodes.length);
        assert.equal(state.about.travelMap.controlGrid?.rowCount, 1);
        assert.equal(state.about.travelMap.controlScroller?.overflowX, "visible");
        assert.ok(
          state.about.travelMap.controlScroller.scrollWidth
            <= state.about.travelMap.controlScroller.clientWidth + 1,
          `${viewport.width}x${viewport.height} no-JS signal rail overflowed internally`,
        );
      }
      assert.equal(state.about.travelMap.controlsHaveRailStructure, true);
      assert.deepEqual(state.about.travelMap.rail, {
        ariaLabel: "Flight footprint controls",
        display: "flex",
        role: "group",
      });
      assert.equal(state.about.travelMap.legacySummaryCount, 0);
      assert.equal(state.about.travelMap.filterStatus, "Map filter All routes");
      assert.equal(
        state.about.travelMap.controls.some(({ filterValue }) => filterValue === "all"),
        false,
      );
      assert.deepEqual(
        state.about.travelMap.controls
          .map(({ accessibleName, countryCode }) => ({ code: countryCode, name: accessibleName }))
          .sort((a, b) => a.code.localeCompare(b.code)),
        generatedCountries,
      );
      assert.equal(state.about.travelMap.controls.every((button) => (
        button.tagName === "BUTTON"
        && button.type === "button"
        && button.ariaControls === "travel-map-canvas"
        && button.ariaDisabled === "true"
        && button.ariaPressed === "false"
        && button.disabled === true
        && button.selected === "false"
        && button.filterValue === button.countryCode
        && button.accessibleName.length > 0
      )), true);
      assert.equal(state.about.travelMap.routeCount, generatedTravelData.counts.routes);
      assert.equal(
        state.about.travelMap.routeEmphasis.every((emphasis) => emphasis === "idle"),
        true,
      );
      assert.equal(state.about.travelMap.routesUnique, true);
      assert.deepEqual(state.about.travelMap.stats, [
        String(generatedTravelData.counts.countries).padStart(2, "0"),
      ]);
      assert.doesNotMatch(
        state.about.travelMap.copy,
        /Flight segments|Airports reached|Approximately [\d,]+ kilometers flown/i,
      );
      assert.doesNotMatch(state.about.travelMap.copy, /Trace window|DATA LAYER/i);
      for (const { name } of generatedCountries) {
        assert.equal(
          await page.getByRole("button", { exact: true, name }).count(),
          1,
          `${viewport.width}x${viewport.height} no-JS region control ${name} lost its accessible name`,
        );
      }
      assert.equal(
        await page.getByRole("button", { exact: true, name: "All routes" }).count(),
        0,
        `${viewport.width}x${viewport.height} no-JS fallback retained the removed ALL control`,
      );
      assert.ok(state.navigation);
      assert.equal(state.navigation.clipPath, "none");
      assert.equal(state.navigation.opacity, "1");
      assert.equal(state.navigation.pointerEvents, "auto");
      assert.equal(state.navigation.visibility, "visible");
      assert.ok(
        state.navigation.scrollWidth <= state.navigation.clientWidth,
        `${viewport.width}x${viewport.height} no-JS navigation overflowed horizontally`,
      );
      for (const target of state.navigation.targets) {
        assert.ok(
          target.width >= 44 && target.height >= 44,
          `${viewport.width}x${viewport.height} ${target.href} was ${target.width}x${target.height}`,
        );
        assert.ok(
          target.left >= 0 && target.right <= viewport.width,
          `${viewport.width}x${viewport.height} ${target.href} was clipped`,
        );
      }
      assert.equal(state.globe?.visible, true);
      assert.equal(state.globe?.canvasCount, 1);
      assert.deepEqual(state.globe?.fallback, {
        complete: true,
        height: "960",
        naturalWidth: 960,
        src: "/assets/atlas-poster.webp",
        width: "960",
      });
      assert.equal(state.terminalCount, 0);

      const researchNavigationLink = page.locator(
        '#primary-navigation a[href="#research"]',
      );
      assert.equal(await researchNavigationLink.count(), 1);
      await researchNavigationLink.click();
      await page.waitForFunction(() => location.hash === "#research");
      assert.equal(await page.locator("#research-title").isVisible(), true);
      const titleBox = await page.locator("#research-title").boundingBox();
      const panelBox = await page.locator("#primary-navigation").boundingBox();
      assert.ok(titleBox.y >= panelBox.y + panelBox.height);
      await page.locator(".nav-disclosure summary").click();
      assert.equal(await page.locator("#primary-navigation").isVisible(), false);
    } finally {
      await context.close();
    }
  }
});

test("reduced-motion mobile keeps the travel signal rail still and Dock glyphs unscaled", { timeout: 15_000 }, async () => {
  const { context, page } = await createReleasePageSession(browser, {
    reducedMotion: "reduce",
    viewport: { width: 390, height: 844 },
  });

  try {
    await page.goto(origin, { timeout: 5_000, waitUntil: "load" });
    const rail = page.locator(".travel-map-flags-scroll");
    await rail.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => (
      document.querySelector(".about-travel")?.getAttribute("data-map-ready") === "true"
      && document.querySelector(".travel-map-flags-scroll")
        ?.getAttribute("data-rail-motion") === "reduced"
      && document.querySelector(".travel-map-flags-scroll")
        ?.getAttribute("data-dock-proximity") === "reduced"
    ), null, { timeout: 3_000 });
    await page.waitForTimeout(250);

    assert.equal(
      await rail.getAttribute("data-rail-motion"),
      "reduced",
    );

    await page.getByRole("button", { exact: true, name: "China" }).hover();

    const before = await rail.evaluate((element) => ({
      allControlCount: element.querySelectorAll('[data-filter-value="all"]').length,
      clientWidth: element.clientWidth,
      dockProximity: element.getAttribute("data-dock-proximity"),
      filterStatus: document.querySelector(".travel-map-filter-status strong")
        ?.textContent?.trim() ?? "",
      glyphs: Array.from(element.querySelectorAll(".travel-map-flag-icon")).map((glyph) => {
        const transform = getComputedStyle(glyph).transform;
        const matrix = transform === "none"
          ? new DOMMatrixReadOnly()
          : new DOMMatrixReadOnly(transform);
        return { scaleX: matrix.a, scaleY: matrix.d, transform };
      }),
      motion: element.getAttribute("data-rail-motion"),
      pressedCount: element.querySelectorAll('[aria-pressed="true"]').length,
      scrollLeft: element.scrollLeft,
      scrollWidth: element.scrollWidth,
      selectedCount: element.querySelectorAll('[data-selected="true"]').length,
    }));
    assert.equal(before.allControlCount, 0);
    assert.equal(before.motion, "reduced");
    assert.equal(before.dockProximity, "reduced");
    assert.equal(before.filterStatus, "All routes");
    assert.equal(before.glyphs.length, generatedTravelData.counts.countries);
    assert.equal(before.pressedCount, 0);
    assert.equal(before.selectedCount, 0);
    assert.equal(
      before.glyphs.every(({ scaleX, scaleY, transform }) => (
        transform === "none"
        && Math.abs(scaleX - 1) <= .001
        && Math.abs(scaleY - 1) <= .001
      )),
      true,
      `reduced-motion Dock glyphs were transformed: ${JSON.stringify(before.glyphs)}`,
    );
    assert.ok(before.scrollWidth > before.clientWidth);

    await page.waitForTimeout(1_000);
    const after = await rail.evaluate((element) => ({
      dockProximity: element.getAttribute("data-dock-proximity"),
      glyphsUnscaled: Array.from(element.querySelectorAll(".travel-map-flag-icon"))
        .every((glyph) => {
          const transform = getComputedStyle(glyph).transform;
          const matrix = transform === "none"
            ? new DOMMatrixReadOnly()
            : new DOMMatrixReadOnly(transform);
          return transform === "none"
            && Math.abs(matrix.a - 1) <= .001
            && Math.abs(matrix.d - 1) <= .001;
        }),
      motion: element.getAttribute("data-rail-motion"),
      scrollLeft: element.scrollLeft,
    }));
    assert.equal(after.motion, "reduced");
    assert.equal(after.dockProximity, "reduced");
    assert.equal(after.glyphsUnscaled, true);
    assert.ok(
      Math.abs(after.scrollLeft - before.scrollLeft) <= .5,
      `reduced-motion signal rail drifted from ${before.scrollLeft}px to ${after.scrollLeft}px`,
    );
  } finally {
    await context.close();
  }
});

test("reduced-motion touch keeps a user-selected travel rail position", { timeout: 15_000 }, async () => {
  const { context, page } = await createReleasePageSession(browser, {
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
    viewport: { width: 430, height: 932 },
  });

  try {
    await page.goto(origin, { timeout: 5_000, waitUntil: "load" });
    const rail = page.locator(".travel-map-flags-scroll");
    await rail.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => (
      document.querySelector(".about-travel")?.getAttribute("data-map-ready") === "true"
      && document.querySelector(".travel-map-flags-scroll")
        ?.getAttribute("data-rail-motion") === "reduced"
    ), null, { timeout: 3_000 });

    const targetScrollLeft = await rail.evaluate((element) => (
      Math.min(96, element.scrollWidth - element.clientWidth)
    ));
    assert.ok(targetScrollLeft > 0, "reduced-motion rail did not overflow horizontally");

    await rail.dispatchEvent("pointerdown", {
      bubbles: true,
      isPrimary: true,
      pointerId: 1,
      pointerType: "touch",
    });
    await rail.evaluate((element, target) => {
      element.scrollLeft = target;
      element.dispatchEvent(new Event("scroll"));
    }, targetScrollLeft);
    await rail.dispatchEvent("pointerup", {
      bubbles: true,
      isPrimary: true,
      pointerId: 1,
      pointerType: "touch",
    });
    await page.waitForTimeout(100);

    const settled = await rail.evaluate((element) => ({
      motion: element.getAttribute("data-rail-motion"),
      scrollLeft: element.scrollLeft,
    }));
    assert.equal(settled.motion, "reduced");
    assert.ok(
      Math.abs(settled.scrollLeft - targetScrollLeft) <= .5,
      `reduced-motion touch rail snapped from ${targetScrollLeft}px to ${settled.scrollLeft}px`,
    );
  } finally {
    await context.close();
  }
});

test("coarse-pointer touch keeps travel Dock proximity idle", { timeout: 15_000 }, async () => {
  const { context, page } = await createReleasePageSession(browser, {
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });

  try {
    await page.goto(origin, { timeout: 5_000, waitUntil: "load" });
    const rail = page.locator(".travel-map-flags-scroll");
    await rail.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => (
      document.querySelector(".about-travel")?.getAttribute("data-map-ready") === "true"
      && document.querySelector(".travel-map-flags-scroll")
        ?.getAttribute("data-dock-proximity") === "idle"
    ), null, { timeout: 3_000 });

    assert.deepEqual(await page.evaluate(() => ({
      coarsePointer: matchMedia("(pointer: coarse)").matches,
      fineHover: matchMedia("(hover: hover) and (pointer: fine)").matches,
    })), {
      coarsePointer: true,
      fineHover: false,
    });

    assert.deepEqual(await rail.evaluate((element) => ({
      allControlCount: element.querySelectorAll('[data-filter-value="all"]').length,
      controlCount: element.querySelectorAll(".travel-map-flags > li").length,
      filterStatus: document.querySelector(".travel-map-filter-status strong")
        ?.textContent?.trim() ?? "",
      motion: element.getAttribute("data-rail-motion"),
      pressedCount: element.querySelectorAll('[aria-pressed="true"]').length,
      selectedCount: element.querySelectorAll('[data-selected="true"]').length,
    })), {
      allControlCount: 0,
      controlCount: generatedTravelData.counts.countries,
      filterStatus: "All routes",
      motion: "manual",
      pressedCount: 0,
      selectedCount: 0,
    });

    const railBox = await rail.boundingBox();
    assert.ok(railBox, "touch rail had no rendered box");
    const cdp = await context.newCDPSession(page);
    const touchY = railBox.y + railBox.height / 2;
    const touchStartX = railBox.x + railBox.width * .8;
    const touchTravel = railBox.width * .55;
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: touchStartX, y: touchY }],
    });
    for (let step = 1; step <= 8; step += 1) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{
          x: touchStartX - touchTravel * (step / 8),
          y: touchY,
        }],
      });
      await page.waitForTimeout(16);
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(120);
    const gestureScrollLeft = await rail.evaluate((element) => element.scrollLeft);
    assert.ok(
      gestureScrollLeft >= 24,
      `native touch swipe did not move the travel rail: ${gestureScrollLeft}px`,
    );
    await cdp.detach();
    await rail.evaluate((element) => { element.scrollLeft = 0; });

    const china = page.getByRole("button", { exact: true, name: "China" });
    await china.tap();
    await page.waitForFunction(() => (
      document.querySelector(".about-travel")?.getAttribute("data-filter-active") === "true"
      && document.querySelector('[data-country-code="CN"]')
        ?.getAttribute("data-selected") === "true"
      && document.querySelector('[data-country-code="CN"] .travel-map-flag-button')
        ?.getAttribute("aria-pressed") === "true"
      && document.querySelector(".travel-map-filter-status strong")
        ?.textContent?.trim() === "China"
    ));

    await china.tap();
    await page.waitForFunction(() => (
      document.querySelector(".about-travel")?.getAttribute("data-filter-active") === "false"
      && document.querySelector('[data-country-code="CN"]')
        ?.getAttribute("data-selected") === "false"
      && document.querySelector('[data-country-code="CN"] .travel-map-flag-button')
        ?.getAttribute("aria-pressed") === "false"
      && document.querySelector(".travel-map-filter-status strong")
        ?.textContent?.trim() === "All routes"
      && Array.from(document.querySelectorAll(".travel-map-airport, .travel-map-route"))
        .every((element) => element.getAttribute("data-emphasis") === "idle")
    ));
    await page.evaluate(() => new Promise((resolveFrame) => {
      requestAnimationFrame(() => requestAnimationFrame(resolveFrame));
    }));

    const proximity = await rail.evaluate((element) => ({
      influences: Array.from(element.querySelectorAll(".travel-map-flags > li"))
        .map((item) => item.style.getPropertyValue("--travel-dock-influence")),
      state: element.getAttribute("data-dock-proximity"),
    }));
    assert.equal(proximity.state, "idle");
    assert.equal(proximity.influences.every((value) => value === ""), true);
  } finally {
    await context.close();
  }
});

test("mobile navigation stays usable when its enhancement never hydrates", { timeout: 15_000 }, async () => {
  const { context, page } = await createReleasePageSession(browser, {
    viewport: { width: 390, height: 844 },
  });
  page.setDefaultTimeout(3_000);
  let stalledNavigationRequests = 0;

  try {
    await context.route("**/assets/Navigation-*.js", (route) => {
      stalledNavigationRequests += 1;
      return route.fulfill({
        body: "await new Promise(() => {}); export function Navigation() { return null; }",
        contentType: "text/javascript; charset=utf-8",
        status: 200,
      });
    });
    await page.goto(origin, { timeout: 5_000, waitUntil: "load" });
    await page.waitForTimeout(350);

    await openStaticMenu(page);
    const fallback = await page.evaluate(() => {
      const header = document.querySelector(".site-header");
      if (!header) {
        return {
          bodyText: document.body?.textContent?.trim() ?? "",
          href: location.href,
          missing: true,
          readyState: document.readyState,
        };
      }
      const navigation = header.querySelector("#primary-navigation");
      const menuButton = header.querySelector('[aria-controls="primary-navigation"]');
      const navigationStyle = getComputedStyle(navigation);

      return {
        enhanced: header.dataset.navigationReady === "true",
        menuButtonDisplay: getComputedStyle(menuButton).display,
        navigation: {
          clipPath: navigationStyle.clipPath,
          opacity: navigationStyle.opacity,
          pointerEvents: navigationStyle.pointerEvents,
          visibility: navigationStyle.visibility,
        },
        targets: Array.from(navigation.querySelectorAll("a")).map((link) => {
          const rect = link.getBoundingClientRect();
          return {
            height: rect.height,
            href: link.getAttribute("href"),
            width: rect.width,
          };
        }),
      };
    });

    assert.ok(stalledNavigationRequests > 0, "Navigation enhancement chunk was not requested");
    assert.equal(fallback.missing, undefined, `static navigation disappeared: ${JSON.stringify(fallback)}`);
    assert.equal(fallback.enhanced, false);
    assert.equal(fallback.menuButtonDisplay, "none");
    assert.deepEqual(fallback.navigation, {
      clipPath: "none",
      opacity: "1",
      pointerEvents: "auto",
      visibility: "visible",
    });
    assert.deepEqual(
      fallback.targets.map(({ href }) => href),
      ["#about", "#travel", "#experience", "#foundations", "#research", "#contact"],
    );
    assert.equal(
      fallback.targets.every(({ height, width }) => height >= 44 && width >= 44),
      true,
    );

    await page.locator('#primary-navigation a[href="#research"]').click();
    await page.waitForFunction(() => location.hash === "#research");
    assert.equal(await page.locator("#research-title").isVisible(), true);
  } finally {
    await context.close();
  }
});

test("mobile travel map stays visible when enhancement stalls", { timeout: 15_000 }, async () => {
  const { context, page } = await createReleasePageSession(browser, {
    viewport: { width: 390, height: 844 },
  });
  page.setDefaultTimeout(3_000);
  let stalledTravelMapRequests = 0;

  try {
    await context.route("**/assets/TravelMap-*.js", (route) => {
      stalledTravelMapRequests += 1;
      return route.fulfill({
        body: "await new Promise(() => {}); export function TravelMap() { return null; }",
        contentType: "text/javascript; charset=utf-8",
        status: 200,
      });
    });
    await page.goto(origin, { timeout: 5_000, waitUntil: "load" });
    await page.waitForTimeout(350);
    await page.locator(".travel-map-viewport").scrollIntoViewIfNeeded();

    const fallback = await page.locator(".about-travel").evaluate((figure) => {
      const canvas = figure.querySelector(".travel-map-canvas");
      const controls = Array.from(figure.querySelectorAll(".travel-map-flags > li"));
      const loading = figure.querySelector(".travel-map-loading");
      const rail = figure.querySelector(".travel-map-flags-scroll");

      return {
        allControlCount: figure.querySelectorAll('[data-filter-value="all"]').length,
        canvasOpacity: canvas
          ? Number.parseFloat(getComputedStyle(canvas).opacity)
          : null,
        controlCount: controls.length,
        controlsDisabled: controls.every((item) => {
          const button = item.querySelector(".travel-map-flag-button");
          return button?.disabled === true
            && button.getAttribute("aria-disabled") === "true";
        }),
        filterActive: figure.getAttribute("data-filter-active"),
        filterStatus: figure.querySelector(".travel-map-filter-status strong")
          ?.textContent?.trim() ?? "",
        loading: loading ? {
          display: getComputedStyle(loading).display,
          role: loading.getAttribute("role"),
          text: loading.textContent?.trim() ?? "",
        } : null,
        renderedRoutes: canvas.querySelectorAll(".travel-map-route").length,
        mapReady: figure.getAttribute("data-map-ready"),
        mapView: canvas?.getAttribute("data-map-view") ?? null,
        pressedCount: figure.querySelectorAll('[aria-pressed="true"]').length,
        railHasHorizontalOverflow: rail
          ? rail.scrollWidth > rail.clientWidth + 1
          : null,
        railMotion: rail?.getAttribute("data-rail-motion") ?? null,
        railOverflowX: rail ? getComputedStyle(rail).overflowX : null,
        railScrollLeft: rail?.scrollLeft ?? null,
        selectedCount: figure.querySelectorAll('[data-selected="true"]').length,
        singleRow: controls.every((item) => (
          Math.abs(
            item.getBoundingClientRect().top - controls[0].getBoundingClientRect().top,
          ) <= 1
        )),
      };
    });

    assert.ok(stalledTravelMapRequests > 0, "TravelMap enhancement chunk was not requested");
    assert.equal(fallback.allControlCount, 0);
    assert.equal(fallback.controlCount, generatedTravelData.counts.countries);
    assert.equal(fallback.controlsDisabled, true);
    assert.equal(fallback.filterActive, "false");
    assert.equal(fallback.filterStatus, "All routes");
    assert.equal(fallback.mapReady, "false");
    assert.equal(fallback.mapView, "focus");
    assert.equal(fallback.canvasOpacity, 1);
    assert.equal(fallback.loading, null);
    assert.equal(fallback.renderedRoutes, generatedTravelData.counts.routes);
    assert.equal(fallback.pressedCount, 0);
    assert.equal(fallback.railHasHorizontalOverflow, true);
    assert.equal(fallback.railMotion, "static");
    assert.equal(fallback.railOverflowX, "auto");
    assert.equal(fallback.railScrollLeft, 0);
    assert.equal(fallback.selectedCount, 0);
    assert.equal(fallback.singleRow, true);
  } finally {
    await context.close();
  }
});

test("skip link transfers keyboard focus to main content", { timeout: 15_000 }, async () => {
  const { context, page } = await createReleasePageSession(browser, {
    viewport: { width: 390, height: 844 },
  });

  try {
    await page.goto(origin, { timeout: 5_000, waitUntil: "load" });
    await page.keyboard.press("Tab");
    assert.equal(
      await page.evaluate(() => document.activeElement?.classList.contains("skip-link")),
      true,
    );
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => (
      location.hash === "#content"
      && document.activeElement === document.querySelector("main#content")
    ));
  } finally {
    await context.close();
  }
});

test("mobile internal guides share one static vertical axis", { timeout: 15_000 }, async () => {
  const { context, page } = await createReleasePageSession(browser, {
    viewport: { width: 430, height: 932 },
  });

  try {
    await page.goto(origin, { timeout: 5_000, waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);

    const state = await page.evaluate(() => {
      const guideMetrics = (selector) => {
        const host = document.querySelector(selector);
        const hostRect = host.getBoundingClientRect();
        const guide = getComputedStyle(host, "::before");
        const width = Number.parseFloat(guide.width);

        return {
          animationName: guide.animationName,
          backgroundImage: guide.backgroundImage,
          centerX: hostRect.left + Number.parseFloat(guide.left) + width / 2,
          height: Number.parseFloat(guide.height),
          transitionDuration: guide.transitionDuration,
          width,
        };
      };
      const nodeCenter = (selector, pseudo = null) => {
        const node = document.querySelector(selector);
        const rect = node.getBoundingClientRect();
        if (pseudo === null) return rect.left + rect.width / 2;

        const marker = getComputedStyle(node, pseudo);
        return (
          rect.left
          + Number.parseFloat(marker.left)
          + Number.parseFloat(marker.width) / 2
        );
      };

      return {
        experience: {
          nodeAnimation: getComputedStyle(
            document.querySelector(".timeline-node"),
            "::before",
          ).animationName,
          scanCount: document.querySelectorAll(".experience-scan-track").length,
          traceMotion: document.querySelector("#experience")?.getAttribute("data-trace-motion"),
          traceProgress: document.querySelector(".experience-log")
            ?.getAttribute("data-trace-progress"),
        },
        guides: [
          guideMetrics(".about-loop-list"),
          guideMetrics(".experience-log"),
          guideMetrics(".education-timeline"),
          guideMetrics(".toolchain-list"),
        ],
        nodeCenters: [
          nodeCenter(".about-loop-node"),
          nodeCenter(".timeline-node"),
          nodeCenter(".education-node"),
          nodeCenter(".toolchain-module", "::after"),
        ],
      };
    });

    for (const guide of state.guides) {
      assert.ok(guide.width <= 1.25, `mobile guide width was ${guide.width}px`);
      assert.ok(guide.height >= 48, `mobile guide height was ${guide.height}px`);
      assert.equal(guide.animationName, "none");
      assert.equal(guide.transitionDuration, "0s");
      assert.notEqual(guide.backgroundImage, "none");
    }

    const guideCenters = state.guides.map(({ centerX }) => centerX);
    assert.equal(new Set(state.guides.map(({ backgroundImage }) => backgroundImage)).size, 1);
    assert.ok(
      Math.max(...guideCenters) - Math.min(...guideCenters) <= 0.75,
      `mobile guide centers diverged: ${guideCenters.join(", ")}`,
    );
    state.nodeCenters.forEach((centerX, index) => {
      assert.ok(
        Math.abs(centerX - guideCenters[index]) <= 0.75,
        `mobile guide ${index + 1} node=${centerX}px missed rail=${guideCenters[index]}px`,
      );
    });
    assert.deepEqual(state.experience, {
      nodeAnimation: "none",
      scanCount: 0,
      traceMotion: null,
      traceProgress: null,
    });
  } finally {
    await context.close();
  }
});

test("page background state pauses remaining ambient loops", { timeout: 10_000 }, async () => {
  const { context, page } = await createReleasePageSession(browser, {
    viewport: { width: 1280, height: 800 },
  });

  try {
    await page.addInitScript(() => {
      let hidden = false;
      Object.defineProperty(document, "hidden", {
        configurable: true,
        get: () => hidden,
      });
      window.__setDocumentHidden = (value) => {
        hidden = value;
        document.dispatchEvent(new Event("visibilitychange"));
      };
    });
    await page.goto(origin, { timeout: 5_000, waitUntil: "load" });
    await page.waitForFunction(() => document.documentElement.dataset.pageActive === "true");
    assert.equal(await page.locator(".contact-marquee-track").count(), 0);
    await page.waitForFunction(() => (
      document.querySelector("#hero")?.getAttribute("data-section-visible") === "true"
      && document.querySelector('.atlas-globe[data-motion="idle"]')
    ));
    assert.equal(
      await page.locator(".atlas-plane").evaluate(
        (element) => getComputedStyle(element).animationPlayState,
      ),
      "running",
    );

    await page.evaluate(() => window.__setDocumentHidden(true));
    await page.waitForFunction(() => document.documentElement.dataset.pageActive === "false");
    assert.equal(
      await page.locator(".atlas-plane").evaluate(
        (element) => getComputedStyle(element).animationPlayState,
      ),
      "paused",
    );

    await page.evaluate(() => window.__setDocumentHidden(false));
    await page.waitForFunction(() => document.documentElement.dataset.pageActive === "true" && document.querySelector('.atlas-globe[data-motion="idle"]'));
    assert.equal(
      await page.locator(".atlas-plane").evaluate(
        (element) => getComputedStyle(element).animationPlayState,
      ),
      "running",
    );
  } finally {
    await context.close();
  }
});

test("experience guide stays static while keyboard focus remains responsive", { timeout: 15_000 }, async () => {
  const { context, page } = await createReleasePageSession(browser, {
    viewport: { width: 1440, height: 900 },
  });

  try {
    await page.goto(origin, { timeout: 5_000, waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);

    await page.locator("#experience").evaluate((element) => {
      element.scrollIntoView({ block: "start" });
    });

    const measureGuide = () => page.locator(".experience-log").evaluate((element) => {
      const rail = getComputedStyle(element, "::before");
      const node = element.querySelector(".timeline-node");
      const elementRect = element.getBoundingClientRect();
      const nodeRect = node.getBoundingClientRect();
      const railCenterX = (
        elementRect.left
        + Number.parseFloat(rail.left)
        + Number.parseFloat(rail.width) / 2
      );

      return {
        axisDelta: Math.abs(railCenterX - (nodeRect.left + nodeRect.width / 2)),
        backgroundImage: rail.backgroundImage,
        centerX: railCenterX,
        hasRevealAnimation: element.classList.contains("reveal"),
        nodeAnimation: getComputedStyle(node, "::before").animationName,
        runningAnimations: element.getAnimations({ subtree: true })
          .filter((animation) => animation.playState === "running").length,
        scanCount: element.querySelectorAll(".experience-scan-track").length,
        traceMotion: document.querySelector("#experience")?.getAttribute("data-trace-motion"),
        traceProgress: element.getAttribute("data-trace-progress"),
      };
    });

    const guideBefore = await measureGuide();
    await page.evaluate(() => window.scrollBy(0, 120));
    await page.evaluate(() => new Promise((resolveFrame) => {
      requestAnimationFrame(() => requestAnimationFrame(resolveFrame));
    }));
    const guideAfter = await measureGuide();
    assert.deepEqual(guideAfter, guideBefore);
    assert.ok(guideBefore.axisDelta <= 0.75);
    assert.notEqual(guideBefore.backgroundImage, "none");
    assert.deepEqual(
      {
        hasRevealAnimation: guideBefore.hasRevealAnimation,
        nodeAnimation: guideBefore.nodeAnimation,
        runningAnimations: guideBefore.runningAnimations,
        scanCount: guideBefore.scanCount,
        traceMotion: guideBefore.traceMotion,
        traceProgress: guideBefore.traceProgress,
      },
      {
        hasRevealAnimation: false,
        nodeAnimation: "none",
        runningAnimations: 0,
        scanCount: 0,
        traceMotion: null,
        traceProgress: null,
      },
    );

    const contact = page.locator("#contact");
    await contact.scrollIntoViewIfNeeded();
    await contact.focus();
    await page.keyboard.press("Tab");
    assert.equal(
      await page.locator(".contact-primary a").evaluate((element) => document.activeElement === element),
      true,
    );
    await page.keyboard.press("Tab");
    assert.equal(await page.locator(".copy-email").evaluate(element => document.activeElement === element), true);
    await page.keyboard.press("Tab");
    const githubSelector = '.contact-socials a[href="https://github.com/JaxonHu1024"]';
    const github = page.locator(githubSelector);
    assert.equal(await github.locator(".endpoint-icon").isVisible(), true);
    await page.waitForFunction((selector) => {
      const link = document.querySelector(selector);
      return document.activeElement === link
        && Number.parseFloat(getComputedStyle(link, "::before").opacity) > 0.5;
    }, githubSelector);
    await github.evaluate(async (element) => {
      await Promise.allSettled(
        element.getAnimations({ subtree: true }).map((animation) => animation.finished),
      );
    });
    const focusState = await github.evaluate((element) => ({
      afterOpacity: Number.parseFloat(getComputedStyle(element, "::after").opacity),
      arrowX: new DOMMatrixReadOnly(
        getComputedStyle(element.querySelector(".endpoint-arrow")).transform,
      ).e,
      beforeOpacity: Number.parseFloat(getComputedStyle(element, "::before").opacity),
      iconColor: getComputedStyle(element.querySelector(".endpoint-icon")).color,
      iconY: new DOMMatrixReadOnly(
        getComputedStyle(element.querySelector(".endpoint-icon")).transform,
      ).f,
      linkColor: getComputedStyle(element).color,
      outlineStyle: getComputedStyle(element).outlineStyle,
      outlineWidth: getComputedStyle(element).outlineWidth,
      pointerEventsAfter: getComputedStyle(element, "::after").pointerEvents,
      pointerEventsBefore: getComputedStyle(element, "::before").pointerEvents,
    }));
    assert.ok(focusState.beforeOpacity > 0.5 && focusState.afterOpacity > 0.5);
    assert.deepEqual(
      [focusState.pointerEventsBefore, focusState.pointerEventsAfter],
      ["none", "none"],
    );
    assert.deepEqual(
      [focusState.outlineStyle, focusState.outlineWidth],
      ["solid", "2px"],
    );
    assert.equal(focusState.iconColor, focusState.linkColor);
    assert.ok(Math.abs(focusState.iconY + 1) <= 0.1);
    assert.ok(Math.abs(focusState.arrowX - 3) <= 0.1);

    await github.evaluate((element) => element.blur());
    await github.hover();
    await github.evaluate(async (element) => {
      await Promise.allSettled(
        element.getAnimations({ subtree: true }).map((animation) => animation.finished),
      );
      element.addEventListener("click", (event) => event.preventDefault(), { once: true });
    });
    const hoverState = await github.evaluate((element) => ({
      arrowX: new DOMMatrixReadOnly(
        getComputedStyle(element.querySelector(".endpoint-arrow")).transform,
      ).e,
      background: getComputedStyle(element).backgroundColor,
    }));
    await page.mouse.down();
    await page.waitForFunction(
      (selector) => document.querySelector(selector)?.matches(":active"),
      githubSelector,
    );
    await github.evaluate(async (element) => {
      await Promise.allSettled(
        element.getAnimations({ subtree: true }).map((animation) => animation.finished),
      );
    });
    const pressedState = await github.evaluate((element) => ({
      arrowX: new DOMMatrixReadOnly(
        getComputedStyle(element.querySelector(".endpoint-arrow")).transform,
      ).e,
      background: getComputedStyle(element).backgroundColor,
    }));
    assert.ok(Math.abs(hoverState.arrowX - 3) <= 0.1);
    assert.ok(Math.abs(pressedState.arrowX - 1) <= 0.1);
    assert.notEqual(pressedState.background, hoverState.background);
    await page.mouse.up();
    assert.deepEqual(await measureGuide(), guideBefore);
  } finally {
    await context.close();
  }
});
