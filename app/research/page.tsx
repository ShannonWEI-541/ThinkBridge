"use client";
import ActiveShell from "../active-shell";
import TransferReview from "../transfer-review";
import { useStudio } from "../studio/use-studio";
import { inspectSession } from "../../lib/crp-controller.ts";
export default function ResearchConsole() {
  const { s, profile, ready, error } = useStudio();
  const blocked = ["reflect", "transfer"].includes(s.stage);
  const info = inspectSession(s);
  return (
    <ActiveShell>
      <main className="tb-research">
        <section className="tb-card tb-text">
          <p className="tb-kicker">研究控制台</p>
          <h1>当前学习记录</h1>
          {error ||
            (!ready ? (
              "正在读取…"
            ) : blocked ? (
              <p>请先完成独立检测和思路说明。</p>
            ) : (
              <>
                <p>
                  {profile.user ? "账号数据" : "本浏览器访客数据"}　·　{info.observations} 条观察　·　
                  {info.openHypotheses} 条待确认判断
                </p>
                <TransferReview transfer={info.firstTransfer} observations={s.observations} />
                <details>
                  <summary>查看观察、判断与撤回</summary>
                  <pre>
                    {JSON.stringify({ 观察: s.observations, 判断: s.hypotheses, 展示: s.seen }, null, 2)}
                  </pre>
                </details>
                {!profile.user && (
                  <p>
                    <a href="/research/legacy/">进入独立保存的 V0.2 实验工作台</a>
                  </p>
                )}
              </>
            ))}
          <p>
            <a href="/">返回学习</a>
          </p>
        </section>
      </main>
    </ActiveShell>
  );
}
