import type { ReactNode } from "react";
import { cardsPath } from "../lib/client-config.ts";

export default function ActiveShell({children, wide = false}: {children:ReactNode; wide?: boolean}) {
  return <div className="tb">
    <header className="tb-header">
      <a href="/" className="tb-brand" aria-label="ThinkBridge 学习首页"><span aria-hidden="true">↗</span>ThinkBridge</a>
      <nav aria-label="站点"><a href="/study/">学习计划</a><a href="/about/">关于项目</a><a href="/research/">研究控制台</a></nav>
    </header>
    <div className={wide ? "tb-main tb-main-wide" : "tb-main"}>{children}</div>
    <footer className="tb-footer"><span>ThinkBridge <span aria-hidden="true">·</span> V1.0</span><a href={cardsPath}>公式卡片</a></footer>
  </div>;
}
