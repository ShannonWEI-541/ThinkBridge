import { methodFeedback } from "../../lib/reasoning.ts";
import { Backups } from "./account";
import { useState } from "react";
import { ArrowRight, Download, Share2 } from "lucide-react";
import { studyTopics, findStudyTopic } from "../../lib/study-catalog.ts";
import { practiceSummary, roundStatus, studyHistory, studyProgressCsv } from "../../lib/study-progress.ts";
import { downloadStudyFile } from "../../lib/active-storage.ts";
import { lookup, academy } from "../../lib/curriculum.ts";
import type { StudyRound } from "../../lib/crp-controller.ts";
import type { Studio } from "./use-studio";

export function Share({ row }: { row: StudyRound }) {
  const [preview, setPreview] = useState("");
  const topic = findStudyTopic(row.lesson);
  function generate() {
    const canvas = document.createElement("canvas");
    canvas.width = 1000;
    canvas.height = 720;
    const g = canvas.getContext("2d")!;
    g.fillStyle = "#f5f5ed";
    g.fillRect(0, 0, 1000, 720);
    g.fillStyle = "#154b40";
    g.fillRect(0, 0, 1000, 225);
    g.fillStyle = "#dbedab";
    g.font = "bold 32px sans-serif";
    g.fillText("ThinkBridge     /     单次练习报告", 62, 78);
    g.fillStyle = "#fff";
    g.font = "bold 52px sans-serif";
    g.fillText(topic?.title ?? "专项课堂", 62, 164);
    g.font = "32px sans-serif";
    g.fillStyle = "#174c3c";
    const lines = [
      "练习结果　" + roundStatus(row),
      "作答方式　" + (!row.transfer ? "未提交" : row.transfer.independent ? "本题未求助" : "提交前请求过帮助"),
      "练习类型　" + (row.repeat ? "复练" : row.shown ? "首次展示" : "历史记录"),
      "下次练习　" +
        (row.transfer?.correct ? "换一道新情境题，验证方法。" : "先核对条件与单位，再独立试一次。"),
    ];
    lines.forEach((line, i) => g.fillText(line, 62, 315 + 91 * i, 875));
    g.fillStyle = "#58736c";
    g.font = "24px sans-serif";
    g.fillText("本报告仅反映本轮练习，不代表长期掌握程度。", 62, 669);
    setPreview(canvas.toDataURL("image/png"));
  }
  return (
    <div className="report">
      <button className="light" onClick={() => (preview ? setPreview("") : generate())}>
        <Share2 />
        {preview ? "收起预览" : "分享本轮"}
      </button>
      {preview && (
        <>
          <img src={preview} alt="本轮学习报告预览" />
          <p>只包含本轮概要。下载后由你决定发给谁。</p>
          <a className="primary" href={preview} download={"ThinkBridge-" + row.round + ".png"}>
            保存报告图片
          </a>
        </>
      )}
    </div>
  );
}
export function History({ a }: { a: Studio }) {
  const [filter, toggle] = useState(false);
  const [limit, expand] = useState(12);
  const rows = studyHistory(a.s);
  const errors = rows.filter((r) => r.transfer && (!r.transfer.independent || !r.transfer.correct));
  const shown = filter ? errors : rows;
  const stats = practiceSummary(rows);
  const pending = a.s.seen?.filter((e) => e.pending).length ?? 0;
  const total =
    a.s.seen?.filter((e) => !e.repeat && !(a.s.stage === "reflect" && e.round === a.s.round)).length ?? 0;
  return (
    <>
      <div className="section-title">
        <h1>练习记录</h1>
        <button
          disabled={!rows.length}
          className="light"
          onClick={() =>
            downloadStudyFile(studyProgressCsv(rows), "text/csv;charset=utf-8", "ThinkBridge-progress.csv")
          }
        >
          <Download />
          导出进度 CSV
        </button>
      </div>
      {!["summary", "welcome", "reflect"].includes(a.s.stage) && (
        <button className="light" onClick={() => a.go("lesson")}>
          继续本轮
        </button>
      )}
      {a.s.stage === "reflect" && (
        <button className="primary" onClick={() => a.go("lesson")}>
          完成思路说明后查看最新结果
        </button>
      )}
      <dl className="panel overview">
        {[
          ["首次展示", total],
          ["独立提交", stats.independentAttempts],
          ["独立答对", stats.independentPasses],
        ].map(([label, n]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{n} 次</dd>
          </div>
        ))}
      </dl>
      <p className="subtle">
        独立正确率　
        {stats.independentAttempts
          ? Math.round((100 * stats.independentPasses) / stats.independentAttempts) + "%"
          : "样本不足"}
        　·　独立提交率　{total ? Math.round((100 * stats.independentAttempts) / total) + "%" : "样本不足"}
        　·　待核对 {pending} 次 · 跳过 {rows.filter((r) => r.end === "skipped").length} 次 ·
        复练和旧版记录单列。
      </p>
      <div className="panel records">
        {errors.length > 0 && (
          <button className="quiet" onClick={() => toggle(!filter)}>
            {filter ? "显示全部记录" : "只看错题和求助题（" + errors.length + "）"}
          </button>
        )}
        {!shown.length && (
          <>
            <p>完成一轮练习后，原题、作答和解法会保存在这里。</p>
            <button className="primary" onClick={() => a.go("home")}>
              选择单元
            </button>
          </>
        )}
        {shown.slice(0, limit).map((row) => {
          const t = row.transfer,
            q = t && lookup(t.item);
          return (
            <details key={row.round}>
              <summary>
                <span>
                  第 {row.round} 轮　{findStudyTopic(row.lesson)?.label}
                </span>
                <b>{roundStatus(row)}</b>
              </summary>
              <div className="record-body">
                {row.shown && (
                  <small>
                    {new Date(row.shown).toLocaleString("zh-CN")}　{row.repeat ? "复练" : "首次展示"}
                  </small>
                )}
                {t ? (
                  <>
                    <p>{q?.prompt}</p>
                    <p>
                      <b>首次作答　</b>
                      {t.answer ?? "原始作答已不可查看"}
                    </p>
                    <p>
                      <b>关键步骤　</b>
                      {row.reasoning || "未说明"}
                    </p>
                    <p>{methodFeedback(row)}</p>
                    {!t.correct && t.answer && <p>{academy.grade(t.item, t.answer)?.note}</p>}
                    <p>
                      <b>参考解法　</b>
                      {q?.explanation}
                    </p>
                    {a.s.seen?.find((x) => x.round === row.round)?.linked && (
                      <p>本题是第 {a.s.seen.find((x) => x.round === row.round)?.linked} 轮的同类复测。</p>
                    )}
                  </>
                ) : (
                  <p>本轮未提交，不计为答错。</p>
                )}
                <button className="primary" onClick={() => a.start(row.lesson)}>
                  练习这个主题
                  <ArrowRight />
                </button>
                <Share row={row} />
              </div>
            </details>
          );
        })}
        {shown.length > limit && (
          <button className="quiet" onClick={() => expand(limit + 12)}>
            显示更多
          </button>
        )}
      </div>
      <Backups a={a} />
    </>
  );
}

function Editable({
  name,
  initial,
  onSave,
}: {
  name: string;
  initial: string;
  onSave: (v: string | null) => Promise<boolean>;
}) {
  const [editing, toggle] = useState(false),
    [text, set] = useState(initial);
  return editing ? (
    <div>
      <textarea aria-label={name} value={text} onChange={(e) => set(e.target.value)} maxLength={240} />
      <div className="actions">
        <button
          className="primary"
          disabled={!text.trim()}
          onClick={async () => {
            if (await onSave(text.trim())) toggle(false);
          }}
        >
          保存
        </button>
        <button className="quiet" onClick={() => toggle(false)}>
          取消
        </button>
      </div>
    </div>
  ) : (
    <>
      <p>{initial || "还没有设置"}</p>
      <div className="actions">
        <button
          className="light"
          onClick={() => {
            set(initial);
            toggle(true);
          }}
        >
          {initial ? "修改" : "设定"}
          {name}
        </button>
        {initial && (
          <button className="quiet" onClick={() => onSave(null)}>
            删除{name}
          </button>
        )}
      </div>
    </>
  );
}
export function Memory({ a }: { a: Studio }) {
  const { s, save } = a;
  const history = studyHistory(s);
  return (
    <>
      <h1>学习记忆</h1>
      <p>根据练习记录整理。你可以纠正或删除摘要，原始复盘单独保留。</p>
      <section className="panel">
        <h2>我的目标</h2>
        <Editable
          name="学习目标"
          initial={s.goalText ?? ""}
          onSave={(v) => save({ ...s, goalText: v ?? "" })}
        />
      </section>
      {studyTopics.map((topic) => {
        const rows = history.filter((r) => r.transfer && r.lesson === topic.id);
        if (!rows.length) return null;
        const memory = s.memories?.[topic.id];
        const stats = practiceSummary(rows);
        return (
          <section className="panel" key={topic.id}>
            <h2>{topic.title}</h2>
            <small>
              复盘依据 · {rows.length} 道已交　{stats.independentPasses} 道初见独立答对
            </small>
            <details>
              <summary>查看练习依据</summary>
              {rows.map((r) => (
                <p key={r.round}>
                  第 {r.round} 轮 · {r.transfer?.item}　{roundStatus(r)}　{methodFeedback(r)}
                </p>
              ))}
            </details>
            {memory === null ? (
              <p>已删除本主题记忆。</p>
            ) : (
              <Editable
                name="记忆"
                initial={memory ?? "暂无摘要"}
                onSave={(v) =>
                  save({
                    ...s,
                    editedMemory: [...new Set([...(s.editedMemory ?? []), topic.id])],
                    memories: { ...s.memories, [topic.id]: v },
                  })
                }
              />
            )}
            <button className="quiet" onClick={() => a.start(topic.id)}>
              再练一次 <ArrowRight />
            </button>
          </section>
        );
      })}
      {s.hypotheses.length > 0 && (
        <section className="panel">
          <h2>导师的暂时判断</h2>
          {s.hypotheses.map((h) => (
            <div key={h.id}>
              <p>
                {h.status === "open" ? "待确认" : h.status === "withdrawn" ? "已撤回" : "已有新证据"}　{h.claim}
              </p>
              <small>
                依据 · {h.evidence.quote}　{h.uncertainty}
              </small>
              <Editable
                name="判断"
                initial={h.correction ?? h.claim}
                onSave={(value) =>
                  a.act(
                    value
                      ? { type: "CORRECT_HYPOTHESIS", id: h.id, value }
                      : { type: "DELETE_HYPOTHESIS", id: h.id },
                  )
                }
              />
            </div>
          ))}
        </section>
      )}
      {!history.length && <p>首次提交检测题后，这里会显示本轮学习摘要。</p>}
    </>
  );
}
