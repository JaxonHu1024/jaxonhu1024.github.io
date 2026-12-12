import type { ReactNode } from "react";

export function text(english: ReactNode, chinese: ReactNode) {
  return <><span lang="en">{english}</span><span lang="zh-CN">{chinese}</span></>;
}
