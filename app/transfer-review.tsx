import type { Session, Transfer } from "../lib/crp-controller.ts";
import { lookup as getQuestion } from "../lib/curriculum.ts";

export default function TransferReview({ transfer, observations }: {
  transfer: Transfer | null;
  observations: Session["observations"];
}) {
  const question = transfer && getQuestion(transfer.item);
  const answer = transfer && observations.find(observation =>
    observation.id === transfer.observation && observation.round === transfer.round &&
    observation.item === transfer.item && observation.kind === "answer"
  );

  return <section aria-labelledby="tb-transfer-review-heading">
    <h2 id="tb-transfer-review-heading">首次新题复盘</h2>
    {transfer ? <>
      {question && <div className="tb-support">
        <b>{question.title}</b>
        <p>{question.prompt}</p>
      </div>}
      <dl className="tb-results">
        <div><dt>首次作答</dt><dd>{answer?.value ?? "原始作答已不可查看"}</dd></div>
        <div><dt>作答方式</dt><dd>{transfer.independent ? "独立作答" : "提交前请求过帮助"}</dd></div>
        <div><dt>规则判分</dt><dd><span className="tb-verdict" data-pass={transfer.correct || undefined}>
          {transfer.correct ? "核对通过" : "需复核"}
        </span></dd></div>
      </dl>
      {question && <details className="tb-more">
        <summary>查看参考解法</summary>
        <p>{question.explanation}</p>
      </details>}
    </> : <p className="tb-lede">本轮还没有提交新题。</p>}
  </section>;
}
