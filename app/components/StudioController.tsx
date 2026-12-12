"use client";

import { useEffect } from "react";
import { createHashNavigation } from "../lib/hash-navigation";
import { rainOnGlass } from "../lib/rain";

function localizedMetadata() {
  const chinese = document.documentElement.lang === "zh-CN";
  const recovery = document.querySelector(".recovery");
  document.title = recovery
    ? (chinese ? "找不到这个页面 — Jaxon Hu" : "Page not found — Jaxon Hu")
    : (chinese ? "Jaxon Hu — AI 工程师" : "Jaxon Hu — AI Engineer");
  const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  if (meta && !recovery) {
    meta.content = chinese ? "我专注于 AI 智能体与多模态系统的研发。了解我的工作、经历和联系方式。"
      : "I build AI agents and multimodal systems. Explore my work, background and contact details.";
  }
}

function switchLanguage() {
  const root = document.documentElement;
  const boundary = document.querySelector(".masthead")!.getBoundingClientRect().bottom + 16;
  const anchors = document.querySelectorAll("main > section, article, .bio, .history, .history > div, #publications");
  const summary = document.querySelector("#publications[open] summary");
  const summaryTop = summary?.getBoundingClientRect().top ?? Infinity;
  const anchor = summaryTop >= 0 && summaryTop < innerHeight
    ? summary
    : [...anchors].filter((element) => element.getBoundingClientRect().top <= boundary).at(-1);
  const offset = anchor?.getBoundingClientRect().top ?? 0;
  const atEnd = scrollY + innerHeight >= root.scrollHeight - 1;
  root.lang = root.lang === "en" ? "zh-CN" : "en";
  localizedMetadata();
  if (anchor) {
    const top = atEnd ? root.scrollHeight : scrollY + anchor.getBoundingClientRect().top - offset;
    window.scrollTo({ top, behavior: "instant" });
  }
  try {
    localStorage.setItem("jaxon.lang", root.lang);
  } catch {
    return;
  }
}

function setupStudio(signal: AbortSignal, menu: HTMLDetailsElement) {
  const root = document.documentElement;
  const picture = document.querySelector<HTMLElement>(".scene")!;
  const image = document.querySelector<HTMLImageElement>("#portrait")!;
  const motion = document.querySelector<HTMLButtonElement>(".motion")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const rain = rainOnGlass(document.querySelector("canvas")!, picture);
  let paused = reduced.matches;
  let visible = false;
  const sync = () => {
    const active = visible && !menu.open && !document.hidden && root.dataset.image === "ready";
    root.toggleAttribute("data-paused", paused);
    root.dataset.motion = paused ? "paused" : !rain ? "static" : active ? "running" : "idle";
    if (root.dataset.motion === "running") rain?.play();
    else rain?.pause();
  };
  const imageState = () => {
    root.dataset.image = image.naturalWidth ? "ready" : "error";
    sync();
  };
  if (image.complete) imageState();
  image.addEventListener("load", imageState, { signal });
  image.addEventListener("error", imageState, { signal });
  motion.disabled = false;
  motion.addEventListener("click", () => {
    paused = !paused;
    sync();
  }, { signal });
  reduced.addEventListener("change", () => {
    paused = reduced.matches;
    sync();
  }, { signal });
  document.addEventListener("visibilitychange", sync, { signal });
  menu.addEventListener("toggle", sync, { signal });
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.target === picture) {
        visible = entry.intersectionRatio >= .15;
        sync();
      } else if (entry.isIntersecting) {
        entry.target.classList.add("in-view");
        observer.unobserve(entry.target);
      }
    }
  }, { threshold: [0, .15] });
  observer.observe(picture);
  document.querySelectorAll(".feature").forEach((section) => observer.observe(section));
  signal.addEventListener("abort", () => {
    observer.disconnect();
    rain?.destroy();
  });
}

function setupCopy(signal: AbortSignal) {
  const email = document.querySelector<HTMLElement>(".email")!;
  const address = email.querySelector("a")!;
  const copy = email.querySelector("button")!;
  let timer: number;
  copy.disabled = false;
  copy.addEventListener("click", async () => {
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(address.innerText);
      email.dataset.result = "copied";
    } catch {
      window.getSelection()?.selectAllChildren(address);
      email.dataset.result = "manual";
    }
    timer = window.setTimeout(() => delete email.dataset.result, 3000);
  }, { signal });
  signal.addEventListener("abort", () => clearTimeout(timer));
}

function setupNavigation(signal: AbortSignal, menu: HTMLDetailsElement, main: HTMLElement) {
  const trigger = menu.querySelector("summary")!;
  const navigation = createHashNavigation(window, document);
  const language = document.querySelector<HTMLButtonElement>(".language")!;
  const updateHeader = () => document.documentElement.classList.toggle("scrolled", scrollY > 36);
  updateHeader();
  main.inert = menu.open;
  localizedMetadata();
  language.disabled = false;
  language.addEventListener("click", () => {
    navigation.cancel();
    switchLanguage();
  }, { signal });
  window.addEventListener("scroll", updateHeader, { passive: true, signal });
  menu.addEventListener("toggle", () => {
    main.inert = menu.open;
    if (menu.open) navigation.cancel();
  }, { signal });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.open) {
      menu.open = false;
      trigger.focus({ preventScroll: true });
    }
    if (event.key === "Tab" && menu.open) {
      const first = document.querySelector<HTMLAnchorElement>(".brand")!;
      const last = menu.querySelector<HTMLElement>(".motion") ?? menu.querySelector<HTMLAnchorElement>(".menu-foot a")!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }, { signal });
  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>("a[href^='#']");
    if (!link || event.defaultPrevented || event.button || event.altKey || event.ctrlKey || event.shiftKey || event.metaKey) return;
    menu.open = false;
    main.inert = false;
    navigation.navigate(event, link.hash);
  }, { signal });
  const client = window as Window & {
    __VINEXT_RSC_NAVIGATE__?: (url: string, depth?: number, kind?: string, ...args: unknown[]) => Promise<unknown>;
  };
  const original = client.__VINEXT_RSC_NAVIGATE__;
  const current = location.pathname + location.search;
  if (original) {
    client.__VINEXT_RSC_NAVIGATE__ = (href, depth, kind, ...args) => {
      const target = new URL(href, location.href);
      if (kind === "traverse" && target.pathname + target.search === current) return Promise.resolve();
      return original(href, depth, kind, ...args);
    };
  }
  const restore = () => {
    navigation.cancel();
    menu.open = false;
    main.inert = false;
    const target = document.getElementById(location.hash.slice(1) || "home");
    if (target) {
      target.scrollIntoView({ block: "start", behavior: "instant" });
      target.focus({ preventScroll: true });
    }
  };
  window.addEventListener("popstate", restore, { signal });
  signal.addEventListener("abort", () => {
    navigation.cancel();
    if (original) client.__VINEXT_RSC_NAVIGATE__ = original;
  });
}

export function StudioController() {
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const menu = document.querySelector<HTMLDetailsElement>(".menu")!;
    const main = document.querySelector("main")!;
    setupNavigation(signal, menu, main);
    if (document.getElementById("home")) {
      setupCopy(signal);
      setupStudio(signal, menu);
    }
    document.documentElement.dataset.ready = "true";
    return () => controller.abort();
  }, []);
  return null;
}
