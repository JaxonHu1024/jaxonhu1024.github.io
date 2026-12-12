"use client";

import { IconArrowUpRight } from "@tabler/icons-react";
import { Navigation } from "./components/Navigation";
import { text } from "./components/text";
import { homeHref } from "./profile";

export default function NotFound() {
  return (
    <>
      <Navigation recovery />
      <main id="content" className="recovery" tabIndex={-1}>
        <p className="role">404</p>
        <h1>{text("Page not found", "找不到这个页面")}</h1>
        <a href={homeHref}>{text("Return home", "返回首页")}<IconArrowUpRight aria-hidden stroke={1.5} /></a>
      </main>
    </>
  );
}
