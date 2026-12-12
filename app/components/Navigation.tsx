"use client";

import { IconArrowUpRight, IconEqual, IconPlayerPause, IconPlayerPlay, IconX } from "@tabler/icons-react";
import { email, homeHref } from "../profile";
import { text } from "./text";

const links = [
  ["home", "Home", "首页"],
  ["work", "Work", "工作"],
  ["about", "About", "关于我"],
  ["contact", "Contact", "联系"],
] as const;

export function Navigation({ recovery = false }: { recovery?: boolean }) {
  return (
    <>
      <a href="#content" className="skip">{text("Skip to content", "跳到正文")}</a>
      <header className="masthead">
        <a className="brand" href={recovery ? homeHref : "#home"} aria-label="Jaxon Hu">
          <picture><img src="/assets/jh.webp" alt="" width="320" height="115" /></picture>
        </a>
        <button className="language" disabled>
          <span aria-hidden="true" className="en">EN</span>
          <i aria-hidden="true">/</i>
          <span aria-hidden="true" className="zh">中</span>
          <span className="sr-only">{text("Switch to Chinese", "切换至英文")}</span>
        </button>
        <details className="menu">
          <summary aria-controls="primary-navigation">
            <span className="closed">{text("Menu", "菜单")}<IconEqual stroke={1.16} aria-hidden /></span>
            <span className="opened">{text("Close", "关闭")}<IconX stroke={1.3} aria-hidden /></span>
          </summary>
          <div className="overlay" id="primary-navigation">
            <nav>
              {links.map(([id, english, chinese], index) => (
                <a key={id} href={`${recovery ? "/" : ""}#${id}`}>
                  <small aria-hidden>0{index}</small>
                  {text(english, chinese)}
                  <IconArrowUpRight aria-hidden stroke={1.3} />
                </a>
              ))}
            </nav>
            <div className="menu-foot">
              <a href={`mailto:${email}`}>{email}</a>
              {!recovery && (
                <button className="motion" disabled>
                  <span className="pause"><IconPlayerPause aria-hidden />{text("Pause motion", "暂停动效")}</span>
                  <span className="play"><IconPlayerPlay aria-hidden />{text("Resume motion", "开启动效")}</span>
                </button>
              )}
            </div>
          </div>
        </details>
      </header>
    </>
  );
}
