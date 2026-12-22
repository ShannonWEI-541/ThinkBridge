import { useState } from "react";
import { ArrowRight, Lightbulb, Check, CornerDownLeft } from "lucide-react";
import type { Studio } from "./use-studio";
import { classroom, lookup } from "../../lib/curriculum.ts";
import { studyHistory, roundStatus } from "../../lib/study-progress.ts";
import { diagnosticTurn, parseOwned } from "../../lib/physics-adapter.ts";
import { Experiment } from "./diagrams";
import { methodCheck, methodFeedback } from "../../lib/reasoning.ts";
import { Share } from "./progress";

const steps = ["concept", "guided", "fade", "transfer", "reflect", "review", "summary"];
const captions = ["诊断", "带练", "巩固", "独立检测", "说明思路", "复盘", "总结"];
export default function Lesson({ a }: { a: Studio }) {
  return <Turn a={a} key={a.s.round + ":" + a.s.stage} />;
}
function Turn({ a }: { a: Studio }) {
  const { s, go, act, busy, profile } = a;
  const [value, type] = useState("");
  const [method, select] = useState<number>();
  const probe = methodCheck(s.newItem ?? "");
  const v = classroom(s);
  const stage = s.stage;
  const diagnostic = stage === "diagnostic",
    concept = stage === "concept";
  const input = ["guided", "fade", "transfer"].includes(stage);
  const reflect = stage === "reflect",
    review = stage === "review",
    summary = stage === "summary";
  const index = steps.indexOf(stage);
  const row = studyHistory(s).find((r) => r.round === s.round);
  const question = summary && row?.transfer ? lookup(row.transfer.item) : v?.question;
  const choice = diagnostic ? diagnosticTurn : concept ? v?.concept : null;
  const reveal = review || summary || s.revealed;
  const seen = s.seen?.find((x) => x.round === s.round);
  const ai = profile.mode !== "none";
  const title = summary
    ? "本轮总结"
    : reflect
      ? "说说你的思路"
      : (choice?.prompt ?? question?.title ?? "自带题");
  if (stage === "welcome")
    return (
      <button className="primary" onClick={() => go("home")}>
        选择主题
      </button>
    );
  if (stage === "own")
    return (
      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault();
          const q = parseOwned(value);
          if (q) void act({ type: "START", lesson: q.lesson, owned: value });
          else a.setError("请按示例填写已知量。");
        }}
      >
        <label>
          自带题
          <input value={value} onChange={(e) => type(e.target.value)} placeholder="9 N/C 向东，5 N/C 向西" />
        </label>
        <button className="primary">开始带练</button>
      </form>
    );
  return (
    <>
      {index >= 0 && (
        <ol className="steps">
          {captions.map((label, i) => (
            <li key={label} aria-current={index === i ? "step" : undefined} className={index > i ? "done" : ""}>
              <span>{index > i ? <Check /> : i + 1}</span>
              {label}
            </li>
          ))}
        </ol>
      )}
      <div className="lesson">
        <section className="panel question">
          <div className="tag">
            {v?.topic.title ?? "快速诊断"}　·　第 {s.round} 轮
          </div>
          {concept && <p>{v?.intro}</p>}
          <h1 ref={a.heading} tabIndex={-1}>
            {title}
          </h1>
          {question && <p className="statement">{question.prompt}</p>}
          {s.notice && !reflect && (
            <p className="feedback" role="status">
              {s.notice}
            </p>
          )}
          {stage === "transfer" && (
            <p className="subtle">
              {seen?.repeat ? "这道题见过了，计入复练。" : "本题由本地规则判分。求助或查看答案将记为辅助练习。"}
            </p>
          )}
          {reflect && (
            <>
              <p>答案已提交。{v?.why}</p>
              <p className="subtle">这一步可跳过，不影响首次得分。提交或跳过后再查看解法。</p>
              <textarea
                aria-label="关键步骤"
                placeholder="我先……因为……"
                maxLength={360}
                value={value}
                onChange={(e) => type(e.target.value)}
              />
              <fieldset className="methods">
                {probe && (
                  <>
                    <legend>{probe.question}（可选）</legend>
                    {probe.options.map((label, i) => (
                      <label className="check" key={i}>
                        <input type="radio" name="method" checked={method === i} onChange={() => select(i)} />
                        {label}
                      </label>
                    ))}
                  </>
                )}
              </fieldset>
              <div className="actions">
                <button
                  disabled={busy || (!value.trim() && method === undefined)}
                  className="primary"
                  onClick={() => act({ type: "REFLECT", value, method })}
                >
                  提交思路
                </button>
                <button className="quiet" disabled={busy} onClick={() => act({ type: "SKIP" })}>
                  跳过说明
                </button>
              </div>
            </>
          )}
          {choice && (
            <div className="choices">
              {choice.options.map((o, i) => (
                <button
                  key={o.id}
                  aria-label={o.label}
                  disabled={busy}
                  onClick={() => act({ type: "ANSWER", value: o.id })}
                >
                  <span>{String.fromCharCode(65 + i)}</span>
                  {o.label}
                  <ArrowRight />
                </button>
              ))}
            </div>
          )}
          {(concept || input) && (
            <>
              {s.support > 0 && !s.revealed && (
                <div className="hint">
                  <b>
                    {s.lastCoach?.round === s.round && s.lastCoach.stage === stage ? "导师追问" : "分步提示"}
                  </b>
                  <p>
                    {s.lastCoach?.round === s.round && s.lastCoach.stage === stage ? s.lastCoach.text : v?.hint}
                  </p>
                </div>
              )}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (value.trim() && (await act({ type: "ANSWER", value }))) type("");
                }}
              >
                <label htmlFor="answer">{concept ? "用一句话说说想法（可选）" : "你的答案"}</label>
                {!concept && <small>{v?.format}</small>}
                <div className="entry">
                  <input
                    id="answer"
                    disabled={busy}
                    autoComplete="off"
                    maxLength={240}
                    value={value}
                    onChange={(e) => type(e.target.value)}
                  />
                  <button className="primary" disabled={busy || !value.trim()}>
                    提交
                    <CornerDownLeft />
                  </button>
                </div>
              </form>
              <div className="actions">
                <button className="quiet" disabled={busy} onClick={() => act({ type: "CONFUSED" })}>
                  <Lightbulb />
                  我不会
                </button>
                <button className="quiet" disabled={busy} onClick={() => act({ type: "HINT" })}>
                  给个提示
                </button>
                <button className="quiet" disabled={busy} onClick={() => act({ type: "REVEAL" })}>
                  查看答案
                </button>
              </div>
              {(concept || stage === "guided") && (
                <small>
                  {ai
                    ? "已启用 DeepSeek · 求助或答错时发送本题与近期作答"
                    : "本地提示 · 可在设置中启用 DeepSeek"}
                </small>
              )}
            </>
          )}
          {reveal && (
            <div className="solution">
              {row && (
                <>
                  <strong>{roundStatus(row)}</strong>
                  <p>首次作答　{row.transfer?.answer ?? "未提交"}</p>
                  <p>关键步骤　{row.reasoning || "未说明"}</p>
                  <p>{methodFeedback(row)}</p>
                </>
              )}
              <b>{question ? "参考解法" : "核心概念"}</b>
              <p>{question?.explanation ?? v?.takeaway}</p>
            </div>
          )}
          {review && (
            <button className="primary" disabled={busy} onClick={() => act({ type: "CONTINUE" })}>
              查看本轮总结
              <ArrowRight />
            </button>
          )}
          {summary && (
            <>
              {!row?.transfer && <p>本轮没有完成独立检测。</p>}
              <div className="actions">
                {row?.transfer && (
                  <button className="primary" disabled={busy} onClick={() => act({ type: "RETRY_TRANSFER" })}>
                    再测一道同类题
                  </button>
                )}
                <a
                  href="/#history"
                  onClick={(e) => {
                    e.preventDefault();
                    go("history");
                  }}
                >
                  查看学习进度
                </a>
                <button className="quiet" disabled={busy} onClick={() => act({ type: "CHANGE_GOAL" })}>
                  换一个目标
                </button>
              </div>
              {row && <Share row={row} />}
            </>
          )}
          {!summary && !review && !reflect && (
            <details>
              <summary>本轮操作</summary>
              <div className="actions">
                {concept && (
                  <button className="quiet" disabled={busy} onClick={() => act({ type: "CONTINUE" })}>
                    直接做一道
                  </button>
                )}
                <button className="quiet" disabled={busy} onClick={() => act({ type: "SKIP" })}>
                  跳过这一步
                </button>
                <button className="quiet" disabled={busy} onClick={() => act({ type: "CHANGE_GOAL" })}>
                  改学习目标
                </button>
                <button className="quiet" disabled={busy} onClick={() => act({ type: "STOP" })}>
                  停止本轮
                </button>
              </div>
            </details>
          )}
        </section>
        <aside>
          {v && (!["transfer", "reflect"].includes(stage) || (s.assisted && !reflect)) ? (
            <Experiment id={v.topic.id} />
          ) : (
            <section className="solo">
              <span>ThinkBridge</span>
              <h2>{diagnostic ? "从一个判断开始" : reflect ? "先回想，再核对" : "这一题，自己试试。"}</h2>
              <p>
                {diagnostic
                  ? "根据你的选择推荐合适的起点。"
                  : "独立检测不调用 AI。题目、首次答案和求助情况会保存在复盘里。"}
              </p>
            </section>
          )}
          {v && (
            <p className="side-note">
              {stage === "transfer" || reflect
                ? "遇到困难可以使用本题提示。说明思路时将暂缓显示结果。"
                : "图示使用示例数据，试着改变条件观察结果。"}
            </p>
          )}
        </aside>
      </div>
    </>
  );
}
