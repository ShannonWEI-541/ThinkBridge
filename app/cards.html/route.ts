export const dynamic = "force-static";
import { cards } from "../../lib/questions.ts";

export function GET() {
  const sections = cards.map((card) => `<section><h2>${card.title}</h2><dl>
    <dt>适用条件</dt><dd>${card.conditions}</dd><dt>核心公式</dt><dd>${card.formula}</dd>
    <dt>判断方法</dt><dd>${card.judgment}</dd><dt>易错点</dt><dd>${card.pitfalls}</dd></dl></section>`).join("");
  return new Response(`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1"><title>物理公式卡片 · ThinkBridge</title>
  <style>
    body{font:16px/1.65 system-ui,sans-serif;background:#f4f7f4;color:#172a23;max-width:720px;margin:50px auto;padding:0 22px}
    section{background:#fff;border:1px solid #dbe5dd;border-radius:14px;padding:14px 24px;margin:16px 0}
    dt{font-weight:650}dd{margin:0 0 12px}a{color:#126048}
  </style><main><a href="/">ThinkBridge 首页</a><h1>静电场公式卡片</h1>${sections}</main></html>`,
  { headers:{ "Content-Type":"text/html; charset=utf-8" } });
}
