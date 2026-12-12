import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("wires the hero CTA to About through cancellable navigation without client-rendering the page", async () => {
  const controller = await readFile(
    new URL("../app/components/HeroInteractionController.tsx", import.meta.url),
    "utf8",
  );
  const layout = await readFile(new URL("../app/layout.tsx", import.meta.url), "utf8");
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  const packageJson = await readFile(new URL("../package.json", import.meta.url), "utf8");

  const atlas = await readFile(new URL("../app/components/FlightAtlas.tsx", import.meta.url), "utf8");
  assert.match(atlas, /\["about", "My story"\]/);
  assert.match(atlas, /href="#travel" data-route-link=/);
  assert.match(controller, /#hero a\[href\^=['"]#['"]\]/);
  assert.match(controller, /createHashNavigation/);
  assert.match(layout, /<HeroInteractionController \/>/);
  assert.doesNotMatch(page, /^"use client";/);
  assert.match(css, /@keyframes\s+atlas-flight/);
  assert.match(css, /#hero\[data-section-visible="false"\] \.atlas-plane,[\s\S]*?html\[data-page-active="false"\] \.atlas-plane[\s\S]*?animation-play-state:\s*paused/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.atlas-plane\s*\{[\s\S]*?animation:\s*none !important/);
  assert.doesNotMatch(packageJson, /["'](?:motion|framer-motion)["']/);
});

test("navigation can emit root-document links without intercepting them", async () => {
  const navigation = await readFile(
    new URL("../app/components/Navigation.tsx", import.meta.url),
    "utf8",
  );

  assert.match(navigation, /type NavigationProps = \{\s*homePath\?: "\/";\s*\}/);
  assert.match(navigation, /export function Navigation\(\{ homePath \}: NavigationProps = \{\}\)/);
  assert.match(navigation, /href=\{homePath \?\? "#hero"\}/);
  assert.match(navigation, /href=\{homePath \? `\$\{homePath\}#\$\{id\}` : `#\$\{id\}`\}/);
  assert.equal(
    (navigation.match(/onClick=\{homePath \? undefined : \(event\) => navigateToSection/g) ?? []).length,
    2,
  );
});

test("keeps the Context path static-first and progressively enhances travel filtering", async () => {
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  const travelMap = await readFile(
    new URL("../app/components/TravelMap.tsx", import.meta.url),
    "utf8",
  );
  const signalHeading = await readFile(
    new URL("../app/components/SignalHeading.tsx", import.meta.url),
    "utf8",
  );
  const controller = await readFile(
    new URL("../app/components/HeroInteractionController.tsx", import.meta.url),
    "utf8",
  );
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");

  assert.doesNotMatch(page, /^"use client";/);
  assert.doesNotMatch(page, /AboutContextCompiler|AboutParticleField|about-particle|<canvas\b/);
  assert.match(page, /<div className="about-layout">/);
  assert.match(page, /<header className="about-copy reveal">/);
  assert.match(page, /<section className="about-working-loop" aria-labelledby="about-loop-title">/);
  assert.match(page, /<ol className="about-loop-list">/);
  assert.match(page, /className="about-loop-step"/);
  assert.match(page, /<TravelMap \/>/);
  assert.equal((page.match(/label: "(?:FRAME|CONNECT|OBSERVE|VERIFY)"/g) ?? []).length, 4);
  assert.match(
    page,
    /I’m Jaxon\. I studied engineering in Nanjing and Singapore/,
  );
  assert.doesNotMatch(page, /aboutFocus|about-context|label: "Focus"/);
  assert.doesNotMatch(page, /Current threads|Core belief|YIELDS/);
  assert.ok(
    page.indexOf('<header className="about-copy reveal">')
      < page.indexOf("<TravelMap />")
      && page.indexOf("<TravelMap />") < page.indexOf('className="experience-log"')
      && page.indexOf('className="experience-log"') < page.indexOf('<section className="about-working-loop"'),
    "the personal introduction and travel should precede work and the working loop",
  );
  assert.match(travelMap, /^"use client";/);
  assert.doesNotMatch(signalHeading, /^"use client";/);
  assert.match(signalHeading, /"signal-heading"/);
  assert.match(signalHeading, /className="signal-heading__label"/);
  assert.match(signalHeading, /className="signal-heading__rule" aria-hidden="true"/);
  assert.match(signalHeading, /className="signal-heading__end" aria-hidden="true"/);
  assert.doesNotMatch(signalHeading, /level|signal-heading--nested/);
  assert.match(page, /WORKING\.LOOP/);
  assert.doesNotMatch(
    `${page}\n${css}`,
    /signal-heading--nested|section-kicker--compact|kicker-rule|label-rule|square-end/,
  );
  assert.match(travelMap, /role="img"/);
  assert.match(travelMap, /href="\/assets\/travel-world-solid\.svg"/);
  assert.match(travelMap, /preserveAspectRatio="xMidYMid meet"/);
  assert.match(travelMap, /WIDE_MAP_ASPECT_RATIO = 2/);
  assert.match(travelMap, /MOBILE_MAP_ASPECT_RATIO = 6 \/ 5/);
  assert.match(
    travelMap,
    /createFocusedViewBox\(travelData\.airports, MOBILE_MAP_ASPECT_RATIO\)/,
  );
  assert.match(
    travelMap,
    /createFocusedViewBox\(travelData\.airports, WIDE_MAP_ASPECT_RATIO\)/,
  );
  assert.match(travelMap, /data-map-view=/);
  assert.match(travelMap, /Math\.abs\(horizontalDistance\) <= MAP_WIDTH \/ 2/);
  assert.match(travelMap, /travelData\.routes\.map\(\(route\) =>/);
  assert.match(travelMap, /data-route-key=\{key\}/);
  assert.match(travelMap, /data-route-direction=\{route\.bidirectional \? "both" : "one-way"\}/);
  assert.match(travelMap, /className="travel-map-dock"/);
  assert.match(travelMap, /aria-label="Flight footprint controls"/);
  assert.match(travelMap, /className="travel-map-legend" aria-label="Map legend"/);
  assert.match(travelMap, /className="travel-map-flags"/);
  assert.match(travelMap, /aria-label="Filter flight footprint by country or region"/);
  assert.doesNotMatch(travelMap, /data-filter-value="all"|Reset view/);
  assert.match(travelMap, /data-country-code=\{country\.code\}/);
  assert.match(travelMap, /className="travel-map-flag-button"/);
  assert.match(travelMap, /aria-pressed=\{isSelected\}/);
  assert.match(travelMap, /aria-controls="travel-map-canvas"/);
  assert.match(travelMap, /onClick=\{\(\) => toggleCountry\(country\.code\)\}/);
  assert.match(travelMap, /onClick=\{resetMap\}>Reset map/);
  assert.match(travelMap, /event.key === "Escape" && filtered/);
  assert.match(travelMap, /onClick=\{pickOnMap\}/);
  assert.match(travelMap, /data-emphasis=/);
  assert.match(travelMap, /className="travel-map-flag-icon"/);
  assert.match(travelMap, /className="travel-map-region-code"/);
  assert.match(travelMap, /className="travel-map-country-name"/);
  assert.match(travelMap, /Aggregated routes · itinerary details kept private/);
  assert.doesNotMatch(travelMap, /travel-map-flag-tooltip/);
  assert.doesNotMatch(travelMap, /Flight segments|Airports reached|travel-map-distance|formatDistance/);
  assert.doesNotMatch(css, /\.travel-map-distance/);
  assert.match(
    css,
    /\.travel-map-flags\s*\{[^}]*display:\s*grid;[^}]*grid-auto-flow:\s*column;[^}]*grid-auto-columns:\s*minmax\(0, 1fr\)/,
  );
  assert.match(
    css,
    /@media \(max-width: 600px\)[\s\S]*?\.travel-map-flags-scroll\s*\{[\s\S]*?overflow-x:\s*auto;/,
  );
  assert.match(
    css,
    /@media \(max-width: 600px\)[\s\S]*?\.travel-map-flags\s*\{[\s\S]*?display:\s*flex;[\s\S]*?width:\s*max-content;/,
  );
  assert.match(
    css,
    /\.travel-map-stage\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)/s,
  );
  assert.doesNotMatch(
    css,
    /grid-template-columns:\s*minmax\(0, 3fr\)\s+minmax\(17rem, 1fr\)/,
  );
  const travelRailRules = Array.from(
    css.matchAll(/\.travel-map-flags-scroll\s*\{([^}]*)\}/g),
    (match) => match[1],
  );
  assert.ok(travelRailRules.length >= 2);
  assert.equal(
    travelRailRules.every((rule) => !rule.includes("mask-image")),
    true,
    "the mobile overflow layer should not carry a compositing mask",
  );
  assert.match(travelMap, /MOBILE_RAIL_SPEED_PX_PER_MS/);
  assert.match(travelMap, /requestAnimationFrame\(tick\)/);
  assert.match(travelMap, /const automaticMotionQuery = window\.matchMedia\(DOCK_POINTER_QUERY\)/);
  assert.match(travelMap, /automaticMotionQuery\.matches \? "paused" : "manual"/);
  assert.match(travelMap, /setMotionState\("manual"\)/);
  assert.match(travelMap, /new IntersectionObserver/);
  assert.match(travelMap, /REDUCED_MOTION_QUERY/);
  assert.match(travelMap, /DOCK_POINTER_QUERY = "\(hover: hover\) and \(pointer: fine\)"/);
  assert.match(travelMap, /DOCK_INFLUENCE_DISTANCE_PX = 112/);
  assert.match(travelMap, /data-rail-motion="static"/);
  assert.match(travelMap, /data-dock-proximity="idle"/);
  assert.match(travelMap, /rail\.addEventListener\("pointerenter"/);
  assert.match(travelMap, /rail\.addEventListener\("pointermove"/);
  assert.match(travelMap, /rail\.addEventListener\("focusin"/);
  assert.match(travelMap, /linearInfluence \* linearInfluence \* \(3 - 2 \* linearInfluence\)/);
  assert.match(travelMap, /--travel-dock-influence/);
  assert.match(css, /--travel-dock-influence:\s*0/);
  assert.match(css, /data-dock-proximity="active"/);
  assert.match(
    css,
    /@media \(max-width: 600px\) and \(hover: hover\) and \(pointer: fine\)/,
  );
  assert.match(
    css,
    /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.travel-map-flag-icon,[\s\S]*?transform:\s*none !important/,
  );
  assert.match(travelMap, /verticalSpread <= 1[\s\S]*?"horizontal"/);
  assert.doesNotMatch(travelMap, /routeIndex|--travel-route-delay/);
  assert.doesNotMatch(travelMap, /createCurvedPath|selectRepresentativeRoutes|markerStart|markerEnd/);
  assert.doesNotMatch(travelMap, /Trace window|DATA LAYER/i);
  assert.doesNotMatch(travelMap, /<canvas\b|motion\/react|dotted-map|next-themes/);
  assert.doesNotMatch(controller, /useAboutSpotlight|data-about-spotlight/);
  assert.doesNotMatch(css, /@keyframes\s+travel-route-acquire|--travel-route-delay/);
  assert.match(css, /\.about-loop-list::before\s*\{/);
  assert.doesNotMatch(`${page}\n${css}`, /about-experience-bridge/);
  assert.doesNotMatch(page, /about-loop-step[^\n]*tabIndex/);

  for (const component of ["AboutContextCompiler.tsx", "AboutParticleField.tsx"]) {
    await assert.rejects(
      readFile(new URL(`../app/components/${component}`, import.meta.url), "utf8"),
      { code: "ENOENT" },
    );
  }
});

test("travel filter affordances stay inert until their buttons are enabled", async () => {
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");

  assert.match(
    css,
    /\.travel-map-flags button:not\(:disabled\)\s*\{[^}]*cursor:\s*pointer/s,
  );
  assert.match(css, /\.travel-map-flags button:not\(:disabled\):active\s*\{/);
  assert.match(
    css,
    /\.travel-map-flags button:not\(:disabled\):hover\s*\{/,
  );
  assert.match(
    css,
    /\.travel-map-flags button:disabled\s*\{[^}]*cursor:\s*default;[^}]*opacity:\s*1;/s,
  );
});

test("keeps the site tracing beam responsive, pausable, and dependency-light", async () => {
  const component = await readFile(
    new URL("../app/components/SiteTracingBeam.tsx", import.meta.url),
    "utf8",
  );
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  const layout = await readFile(new URL("../app/layout.tsx", import.meta.url), "utf8");
  const packageJson = await readFile(new URL("../package.json", import.meta.url), "utf8");
  const beamCss = css.match(/\.site-tracing-beam\s*\{[^}]*\}/s)?.[0] ?? "";
  const activeBeamCss = css.match(
    /\.site-tracing-beam\[data-trace-visibility="active"\]\s*\{[^}]*\}/s,
  )?.[0] ?? "";

  assert.match(layout, /<SiteTracingBeam \/>/);
  assert.match(component, /^"use client";/);
  assert.match(component, /aria-hidden="true"/);
  assert.match(component, /const TRACE_IDLE_DELAY_MS = 900/);
  assert.match(component, /data-trace-visibility="idle"/);
  assert.match(component, /beam\.dataset\.traceVisibility = "active"/);
  assert.match(component, /window\.setTimeout\(settleIdle, TRACE_IDLE_DELAY_MS\)/);
  assert.match(component, /window\.addEventListener\("scroll", handleScroll, \{ passive: true \}\)/);
  assert.match(component, /window\.requestAnimationFrame\(animate\)/);
  assert.match(component, /new ResizeObserver\(\(entries\) =>/);
  assert.match(component, /resizeObserver\.observe\(document\.body\)/);
  assert.match(component, /resizeObserver\.observe\(beam\)/);
  assert.match(component, /beamEntry\.contentRect/);
  assert.match(component, /pointOnSiteTrace\(normalizedProgress\)/);
  assert.match(component, /headRef\.current\.style\.transform/);
  assert.doesNotMatch(component, /style\.setProperty\("--site-trace-progress"/);
  assert.doesNotMatch(css, /--site-trace-progress/);
  assert.match(component, /prefers-reduced-motion: reduce/);
  assert.match(component, /visibilitychange/);
  assert.match(component, /window\.clearTimeout\(idleTimer\)/);
  assert.match(component, /window\.removeEventListener\("scroll", handleScroll\)/);
  assert.match(beamCss, /position:\s*fixed/);
  assert.match(beamCss, /left:\s*calc\(env\(safe-area-inset-left, 0px\) \+ var\(--site-trace-edge-gap\)\)/);
  assert.match(beamCss, /right:\s*auto/);
  assert.match(beamCss, /pointer-events:\s*none/);
  assert.match(beamCss, /opacity:\s*0/);
  assert.match(beamCss, /transform:\s*translate3d\(-2px, 0, 0\)/);
  assert.match(beamCss, /opacity 300ms var\(--ease-out\)/);
  assert.match(beamCss, /transform 300ms var\(--ease-out\)/);
  assert.doesNotMatch(beamCss, /transition:\s*all/);
  assert.match(activeBeamCss, /opacity:\s*1/);
  assert.match(activeBeamCss, /transition-duration:\s*150ms/);
  assert.match(css, /--site-trace-lane-width:\s*calc\(/);
  assert.match(css, /--site-trace-edge-gap:\s*4px/);
  assert.match(css, /--site-trace-width:\s*12px/);
  assert.match(component, /import \{ SITE_TRACE_PATH, pointOnSiteTrace \}/);
  assert.equal((component.match(/d=\{SITE_TRACE_PATH\}/g) ?? []).length, 2);
  assert.match(component, /gradientUnits="userSpaceOnUse"/);
  assert.match(component, /gradientCenter - 16/);
  assert.match(component, /gradientCenter \+ 12/);
  assert.match(component, /gradientRef\.current\?\.setAttribute\("y1"/);
  assert.match(component, /stopColor="var\(--color-accent\)" stopOpacity="0"/);
  assert.match(component, /stopColor="var\(--color-accent-signal\)"/);
  assert.match(component, /stopColor="var\(--color-trace-terminal\)" stopOpacity="0"/);
  assert.match(css, /\.site-tracing-beam__track\s*\{[\s\S]*?stroke-opacity:\s*\.09/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.site-tracing-beam\s*\{[\s\S]*?transition:\s*none !important/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.site-tracing-beam__progress/);
  assert.doesNotMatch(packageJson, /["'](?:motion|framer-motion)["']/);
  await assert.rejects(
    readFile(new URL("../app/components/TextType.tsx", import.meta.url), "utf8"),
    { code: "ENOENT" },
  );
});

test("research motion honors its intersection-ratio visibility threshold", async () => {
  const component = await readFile(
    new URL("../app/components/ResearchVisual.tsx", import.meta.url),
    "utf8",
  );
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  const paperVisual = css.match(/\.paper-visual\s*\{[^}]*\}/s)?.[0] ?? "";

  assert.match(component, /const RESEARCH_VISIBILITY_THRESHOLD = 0\.05/);
  assert.match(
    component,
    /visible = entry\.isIntersecting\s*&&\s*entry\.intersectionRatio >= RESEARCH_VISIBILITY_THRESHOLD/,
  );
  assert.match(component, /threshold:\s*\[0, RESEARCH_VISIBILITY_THRESHOLD\]/);
  assert.doesNotMatch(component, /useResearchSpotlight|research-spotlight/);
  assert.doesNotMatch(css, /--research-spotlight|data-research-spotlight/);
  assert.doesNotMatch(paperVisual, /radial-gradient/);
});

test("keeps globe motion bounded and the Experience guide fully static", async () => {
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  const globe = await readFile(new URL("../app/lib/globe.ts", import.meta.url), "utf8");
  const controller = await readFile(
    new URL("../app/components/HeroInteractionController.tsx", import.meta.url),
    "utf8",
  );
  const scrollCss = await readFile(
    new URL("../app/scroll-performance.css", import.meta.url),
    "utf8",
  );
  assert.match(css, /\.atlas-globe\s*\{[^}]*touch-action:\s*pan-y pinch-zoom/);
  assert.match(globe, /new IntersectionObserver/);
  assert.match(globe, /new ResizeObserver/);
  assert.match(globe, /document\.addEventListener\("visibilitychange"/);
  assert.match(globe, /canvas\.setPointerCapture\(event\.pointerId\)/);
  for (const name of ["pointercancel", "lostpointercapture", "pointerup", "pointermove"]) {
    assert.ok(globe.includes('addEventListener("' + name + '"'));
    assert.ok(globe.includes('removeEventListener("' + name + '"'));
  }
  assert.match(globe, /Math\.min\(2, devicePixelRatio\)/);
  assert.doesNotMatch(globe, /setInterval/);
  assert.match(page, /<div className="experience-log">/);
  assert.doesNotMatch(`${page}\n${css}\n${controller}`, /experience-scan-(?:track|fill|cursor)/);
  assert.doesNotMatch(
    `${css}\n${controller}`,
    /--experience-trace-|#experience[^\n{]*\[data-trace-|\.experience-[^\n{]*\[data-trace-/,
  );
  assert.doesNotMatch(controller, /useExperienceTrace|scheduleTrace|updateTrace/);
  assert.doesNotMatch(css, /active-node-pulse|timeline-node::before/);
  assert.match(css, /\.experience-log::before\s*\{[^}]*background:\s*var\(--guide-rail-vertical\)/s);
  assert.match(css, /\.experience-row\.is-current \.timeline-node\s*\{[^}]*--guide-node-tone:\s*var\(--color-accent\)/s);
  assert.match(
    scrollCss,
    /#hero\[data-section-visible="false"\][\s\S]*?pointer-events:\s*none/s,
  );
  assert.match(
    scrollCss,
    /@media \(max-width: 1100px\)[\s\S]*?\.reveal\s*\{[^}]*animation:\s*none/s,
  );
  assert.doesNotMatch(css, /trace-out|outbound-packet|--packet-travel/);
});

test("globe teardown cancels pending texture decoding, drawing and observers", async () => {
  const globe = await readFile(new URL("../app/lib/globe.ts", import.meta.url), "utf8");
  assert.match(globe, /texture\.onload = texture\.onerror = null/);
  assert.match(globe, /cancelAnimationFrame\(frame\)/);
  assert.match(globe, /observer\.disconnect\(\)/);
  assert.match(globe, /resize\.disconnect\(\)/);
});

test("the flight atlas uses the public route model and a reserved image", async () => {
  const atlas = await readFile(new URL("../app/components/FlightAtlas.tsx", import.meta.url), "utf8");
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(atlas, /rankedRoutes\[index\]/);
  assert.match(atlas, /width="960"/);
  assert.match(atlas, /height="960"/);
  assert.match(atlas, /fetchPriority="high"/);
  assert.match(page, /<FlightAtlas>/);
  assert.doesNotMatch(page, /PixelatedCanvas|HeroPixelPortrait/);
  assert.doesNotMatch(page, /HeroSignalGraphic|hero-signal-graphic/);
  assert.doesNotMatch(page, /HeroTerminal|hero-terminal|agentctl|CLI/);
  assert.match(css, /--background:\s*#05070b/);
  assert.match(css, /--text:\s*#e9fff9/);
  assert.match(css, /--mint:\s*#4ff7d5/);
  assert.match(css, /--violet:\s*#8a72ff/);
  assert.match(css, /--coral:\s*#ff6b57/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.atlas-plane/s);
  for (const removedComponent of ["HeroSignalGraphic.tsx", "HeroTerminal.tsx"]) {
    await assert.rejects(
      readFile(new URL(`../app/components/${removedComponent}`, import.meta.url), "utf8"),
      { code: "ENOENT" },
    );
  }
});

test("keeps public links free of the removed terminal visual grammar", async () => {
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  const notFound = await readFile(new URL("../app/not-found.tsx", import.meta.url), "utf8");
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");

  assert.doesNotMatch(`${page}\n${notFound}`, /terminal-button|className="button-arrow"/);
  assert.doesNotMatch(css, /--terminal|\.terminal-button/);
  assert.match(page, /className="paper-link"[^>]*target="_blank"/);
  assert.match(notFound, /className="not-found-link" href="\/"/);
});
