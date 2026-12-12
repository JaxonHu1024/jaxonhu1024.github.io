"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { flushSync } from "react-dom";
import {
  IconArrowLeft, IconArrowRight, IconArrowsHorizontal, IconArrowUpRight, IconMinus, IconPlaneFilled, IconPlus,
} from "@tabler/icons-react";
import { city, rankedRoutes, reliefSource, routeId, travelData } from "../lib/flights";
import type { mountGlobe } from "../lib/globe";

const subscribe = () => () => undefined;
const sections = [
  ["hero", "Flight atlas"],
  ["about", "My story"],
  ["experience", "Work"],
  ["research", "Research"],
] as const;

export function FlightAtlas({ children }: { children: ReactNode }) {
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const globe = useRef<ReturnType<typeof mountGlobe>>(undefined);
  const mapButton = useRef<HTMLButtonElement>(null);
  const texture = useRef<HTMLImageElement | null>(null);
  const [view, setView] = useState<"globe" | "loading" | "relief" | "error">("globe");
  const [index, setIndex] = useState(0);
  const route = rankedRoutes[index];
  const expanded = view === "relief";
  const loading = view === "loading";

  useEffect(() => {
    let disposed = false;
    const element = canvas.current;
    if (!element) return;
    void import("../lib/globe").then(({ mountGlobe }) => {
      if (disposed) return;
      globe.current = mountGlobe(element, setIndex);
      globe.current?.focus(Number(element.dataset.routeIndex));
    }).catch(() => {
      if (!disposed) element.dataset.globeReady = "error";
    });
    return () => {
      disposed = true;
      texture.current = null;
      globe.current?.dispose();
      globe.current = undefined;
    };
  }, []);

  useEffect(() => { globe.current?.focus(index); }, [index]);

  useLayoutEffect(() => {
    globe.current?.setRelief(expanded ? texture.current : null);
  }, [expanded]);

  function switchView(open: boolean) {
    const update = () => flushSync(() => setView(open ? "relief" : "globe"));
    if (document.startViewTransition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.startViewTransition(update);
    } else update();
  }

  async function toggleMap() {
    if (loading) {
      texture.current = null;
      setView("globe");
    } else if (expanded || texture.current) {
      switchView(!expanded);
    } else {
      const image = new Image();
      texture.current = image;
      setView("loading");
      image.src = reliefSource;
      try {
        await image.decode();
        if (texture.current === image) switchView(true);
      } catch {
        if (texture.current === image) {
          texture.current = null;
          setView("error");
        }
      }
    }
  }

  function changeRoute(step: number) {
    setIndex(current => (current + step + rankedRoutes.length) % rankedRoutes.length);
  }

  return (
    <div className="hero-layout" data-view={view} onKeyDown={event => {
      if (event.key === "Escape" && (expanded || loading)) {
        void toggleMap();
        mapButton.current?.focus({ preventScroll: true });
      }
    }}>
      <nav className="atlas-index" aria-label="Explore Jaxon’s site">
        {sections.map(([id, label], position) => (
          <a
            href={`#${id}`}
            key={id}
            className={id === "about" ? "hero-cta" : undefined}
            onClick={id === "hero" ? () => globe.current?.focus(index) : undefined}
          >
            <span className="atlas-number" aria-hidden="true">0{position + 1}</span>
            <span className="atlas-label">{label}</span>
          </a>
        ))}
      </nav>
      <div className="atlas-view">
        <div className="atlas-frame">
          <picture>
            <img
              className="atlas-poster"
              src="/assets/atlas-poster.webp"
              alt="Topographic globe centered on East Asia"
              width="960"
              height="960"
              decoding="async"
              fetchPriority="high"
            />
          </picture>
          <canvas
            className="atlas-globe"
            id="atlas-canvas"
            data-route-index={index}
            ref={canvas}
            width="960"
            height="960"
            role="slider"
            aria-label={expanded ? "Pan the relief map" : "Rotate the flight globe"}
            aria-describedby="atlas-instructions"
            aria-valuemin={-180}
            aria-valuemax={180}
            aria-valuenow={0}
            aria-disabled="true"
            tabIndex={-1}
          />
          <IconPlaneFilled className="atlas-plane" aria-hidden="true" />
          {children}
        </div>
        <span className="sr-only" id="atlas-instructions">
          {expanded ? "Arrows pan. Plus and minus zoom. Escape returns to the globe." : "Use the arrow keys to rotate."} Press Home to return to the selected route.
        </span>
        <div className="atlas-hint" role="status">
          <span className="atlas-drag">
            {loading ? "Loading relief…" : view === "error" ? "Map unavailable" : (
              <><IconArrowsHorizontal stroke={1.4} aria-hidden="true" /> Drag to {expanded ? "explore" : "rotate"}</>
            )}
          </span>
          <span className="atlas-loading">Loading globe…</span>
          <span className="atlas-static">Static view</span>
        </div>
        {expanded && (
          <div className="atlas-zoom">
            <button type="button" aria-label="Zoom in" onClick={() => globe.current?.zoom(1)}><IconPlus aria-hidden="true" /></button>
            <button type="button" aria-label="Zoom out" onClick={() => globe.current?.zoom(-1)}><IconMinus aria-hidden="true" /></button>
          </div>
        )}
      </div>
      {route && (
        <div className="atlas-route">
          <div aria-live="polite" aria-atomic="true">
            <p className="atlas-kicker">{expanded ? "Selected route" : index === 0 ? "Most flown" : `Route ${String(index + 1).padStart(2, "0")}`}</p>
            <p className="atlas-cities">
              {city(route.from).replaceAll("'", "’")} – {city(route.to).replaceAll("'", "’")}
            </p>
            <p className="atlas-total">{route.from} – {route.to}</p>
          </div>
          <div className="atlas-steps">
            <button type="button" aria-label="Previous route" disabled={!hydrated} onClick={() => changeRoute(-1)}>
              <IconArrowLeft stroke={1.6} aria-hidden="true" />
            </button>
            <button type="button" aria-label="Next route" disabled={!hydrated} onClick={() => changeRoute(1)}>
              <IconArrowRight stroke={1.6} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
      <div className="atlas-details">
        <button type="button" ref={mapButton} className="atlas-switch" onClick={toggleMap} aria-controls="atlas-canvas">
          <span>{loading ? "Cancel" : expanded ? "View globe" : view === "error" ? "Retry map" : "Open map"}</span>
          <IconArrowUpRight aria-hidden="true" stroke={1.6} />
        </button>
        <a className="atlas-map-link" href="#travel" data-route-link={route && routeId(route)}>
          <span>{travelData.counts.airports} airports</span> / <span>{travelData.counts.routes} routes</span>
          <IconArrowUpRight aria-hidden="true" stroke={1.6} />
        </a>
      </div>
    </div>
  );
}
