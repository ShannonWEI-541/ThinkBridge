import { useState, useRef } from "react";
import { Camera, ArrowUp, ScanLine, X, MessageCircle } from "lucide-react";
import { parseOwned } from "../../lib/physics-adapter.ts";
import { academy } from "../../lib/curriculum.ts";
import { transition } from "../../lib/crp-controller.ts";
import type { Studio } from "./use-studio";

type Box = { left: number; top: number; right: number; bottom: number };
const whole: Box = { left: 0, top: 0, right: 100, bottom: 100 };
function suggest(canvas: HTMLCanvasElement): Box {
  const sample = document.createElement("canvas");
  sample.width = 256;
  sample.height = Math.max(1, Math.round((canvas.height * 256) / canvas.width));
  if (sample.height > 1024) return whole;
  const c = sample.getContext("2d")!;
  c.drawImage(canvas, 0, 0, 256, sample.height);
  const data = c.getImageData(0, 0, 256, sample.height).data;
  let left = 256,
    right = 0,
    top = sample.height,
    bottom = 0;
  for (let y = 0; y < sample.height; y++) {
    let start = 256,
      end = 0,
      pixels = 0;
    for (let x = 0; x < 256; x++) {
      const i = (y * 256 + x) * 4;
      if (data[i] + data[i + 1] + data[i + 2] < 485) {
        pixels++;
        start = Math.min(start, x);
        end = x;
      }
    }
    if (pixels > 2) {
      left = Math.min(left, start);
      right = Math.max(right, end);
      top = Math.min(top, y);
      bottom = y;
    }
  }
  if (right <= left || bottom <= top) return whole;
  return {
    left: Math.max(0, Math.floor(left / 2.56) - 4),
    right: Math.min(100, Math.ceil((right + 1) / 2.56) + 4),
    top: Math.max(0, Math.floor((top * 100) / sample.height) - 4),
    bottom: Math.min(100, Math.ceil(((bottom + 1) * 100) / sample.height) + 4),
  };
}
function Photo({ a, close, onText }: { a: Studio; close: () => void; onText: (text: string) => void }) {
  const original = useRef<HTMLCanvasElement>(null);
  const [box, set] = useState(whole),
    [loaded, show] = useState(false);
  const cancelled = useRef(false);
  async function pick(f: File) {
    show(false);
    if (f.size > 12 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(f.type))
      return a.setError("请使用 12 MB 以内的 JPEG、PNG 或 WebP 图片。");
    try {
      const bitmap = await createImageBitmap(f);
      const canvas = original.current;
      if (!canvas) {
        bitmap.close();
        return;
      }
      const scale = Math.min(1, 1500 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const c = canvas.getContext("2d")!;
      c.fillStyle = "#fff";
      c.fillRect(0, 0, canvas.width, canvas.height);
      c.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      set(suggest(canvas));
      show(true);
      a.setError("");
    } catch {
      a.setError("无法读取图片，请换一张清晰的照片。");
    }
  }
  async function scan() {
    const canvas = original.current!;
    const crop = document.createElement("canvas");
    crop.width = Math.max(1, Math.floor((canvas.width * (box.right - box.left)) / 100));
    crop.height = Math.max(1, Math.floor((canvas.height * (box.bottom - box.top)) / 100));
    crop
      .getContext("2d")!
      .drawImage(
        canvas,
        Math.floor((canvas.width * box.left) / 100),
        Math.floor((canvas.height * box.top) / 100),
        crop.width,
        crop.height,
        0,
        0,
        crop.width,
        crop.height,
      );
    const { answer } = await a.send("scan", { image: crop.toDataURL("image/jpeg", 0.88) });
    if (!cancelled.current) onText(answer);
  }
  return (
    <section className="panel photo">
      <div className="section-title">
        <h2>选择一道题</h2>
        <button
          aria-label="取消拍照"
          disabled={a.busy}
          onClick={() => {
            cancelled.current = true;
            close();
          }}
        >
          <X />
        </button>
      </div>
      <p>在本机识别文字区域，调整边界避开姓名和人脸。确认后仅将框内图片发送给 DeepSeek。</p>
      <label className="light">
        <Camera />
        {loaded ? "换一张" : "拍照或选择图片"}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={a.busy}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void pick(f);
            e.target.value = "";
          }}
        />
      </label>
      <div className="photo-frame" hidden={!loaded}>
        <div>
          <canvas ref={original} />
          <i
            style={{
              left: box.left + "%",
              right: 100 - box.right + "%",
              top: box.top + "%",
              bottom: 100 - box.bottom + "%",
            }}
          />
        </div>
      </div>
      {loaded && (
        <>
          <div className="sliders">
            {(["left", "right", "top", "bottom"] as const).map((id, i) => (
              <label key={id}>
                {["左", "右", "上", "下"][i]}边界　{box[id]}%
                <input
                  type="range"
                  value={box[id]}
                  min={id === "right" ? box.left + 3 : id === "bottom" ? box.top + 3 : 0}
                  max={id === "left" ? box.right - 3 : id === "top" ? box.bottom - 3 : 100}
                  onChange={(e) => set({ ...box, [id]: +e.target.value })}
                />
              </label>
            ))}
          </div>
          <div className="actions">
            <button
              className="primary"
              disabled={a.busy || a.profile.mode === "none"}
              onClick={() => a.run(scan)}
            >
              <ScanLine />
              {a.busy ? "识别中…" : "确认选区并识别"}
            </button>
            <button className="quiet" onClick={() => set(whole)}>
              选择整张
            </button>
            <button className="quiet" onClick={() => set(suggest(original.current!))}>
              智能裁剪
            </button>
          </div>
        </>
      )}
    </section>
  );
}
export default function Chat({ a, capture, close }: { a: Studio; capture: boolean; close: () => void }) {
  const [value, edit] = useState(""),
    [photo, show] = useState(false),
    [scan, marked] = useState(false);
  const { s, busy, profile } = a;
  const enabled = profile.mode !== "none";
  const log = s.dialogue ?? [];
  const input = useRef<HTMLTextAreaElement>(null);
  const hide = () => {
    close();
    show(false);
  };
  const submitted = value.trim();
  const own = parseOwned(submitted);
  const ask = () =>
    a.run(async () => {
      const { answer } = await a.send("chat", { text: submitted });
      await a.persist({
        ...s,
        dialogue: [...log.slice(-10), { role: "user", text: submitted }, { role: "assistant", text: answer }],
      });
      edit("");
      marked(false);
      requestAnimationFrame(() => input.current?.scrollIntoView({ block: "nearest" }));
    });
  async function offline() {
    if (!own) return;
    if (!["welcome", "summary"].includes(s.stage) && !confirm("结束当前练习并带练这道题？")) return;
    const base = s.stage === "welcome" ? s : transition(s, { type: "CHANGE_GOAL" }, academy);
    const started = transition(base, { type: "SELECT_GOAL", goal: "own" }, academy);
    const next = transition(started, { type: "START", lesson: own.lesson, owned: submitted }, academy);
    if (await a.save(next)) a.go("lesson");
  }
  if (["transfer", "reflect"].includes(s.stage))
    return (
      <section className="panel">
        <h1>请先完成独立检测</h1>
        <p>检测期间暂停模型对话。需要帮助时可以在题目下方请求本地提示。</p>
        <button className="primary" onClick={() => a.go("lesson")}>
          返回本题
        </button>
      </section>
    );
  return (
    <div className="narrow">
      <div className="section-title">
        <h1>问导师</h1>
        {!!log.length && (
          <button
            className="quiet"
            disabled={busy}
            onClick={() => {
              if (confirm("删除本次对话记录？")) void a.save({ ...s, dialogue: [] });
            }}
          >
            清除对话
          </button>
        )}
      </div>
      {!enabled && (
        <div className="feedback">
          全学科对话和图片识别需要自己的 DeepSeek 密钥。
          <button className="quiet" onClick={() => a.go("settings")}>
            前往设置 →
          </button>
        </div>
      )}
      <section className="panel conversation">
        {log.length === 0 ? (
          <>
            <h2>
              <MessageCircle /> 哪一步卡住了？
            </h2>
            <p>写下题目和你试过的方法。也可以从一个例子开始。</p>
            <div className="actions">
              {[
                "为什么负数的平方是正数？",
                "9 N/C 向东，5 N/C 向西",
                "如何区分英语里的现在完成时和过去时？",
              ].map((q) => (
                <button
                  key={q}
                  className="light"
                  onClick={() => {
                    edit(q);
                    input.current?.focus();
                  }}
                >
                  {q}
                </button>
              ))}
            </div>
          </>
        ) : (
          log.map((line, i) => (
            <div key={i} className={"bubble " + line.role}>
              <b>{line.role === "user" ? "我" : "导师"}</b>
              <p>{line.text}</p>
            </div>
          ))
        )}
      </section>
      {(capture || photo) && (
        <Photo
          a={a}
          close={hide}
          onText={(answer) => {
            edit(answer);
            marked(true);
            hide();
            input.current?.focus();
          }}
        />
      )}
      <form
        className="panel compose"
        onSubmit={(e) => {
          e.preventDefault();
          if (submitted && enabled && submitted.length <= 2400) void ask();
        }}
      >
        <label>
          {scan ? "请核对公式、单位及图形描述，修改后再提问" : "你的问题"}
          <textarea
            ref={input}
            rows={4}
            disabled={busy}
            value={value}
            maxLength={2400}
            placeholder="例如，已知这两个条件，我先试了……"
            onChange={(e) => edit(e.target.value)}
          />
        </label>
        {submitted.length > 2400 && <small>请精简到 2400 字以内。</small>}
        <div className="actions">
          <button disabled={busy} type="button" className="light" onClick={() => show(true)}>
            <Camera />
            拍照提问
          </button>
          {own && (
            <button type="button" className="light" disabled={busy} onClick={offline}>
              本地静电场带练
            </button>
          )}
          <button className="primary" disabled={busy || !enabled || !submitted || submitted.length > 2400}>
            {busy ? "请稍候…" : "发送问题"}
            <ArrowUp />
          </button>
        </div>
        <small>保留最近 6 轮问答。AI 回复可能有误，请核对关键步骤。</small>
      </form>
    </div>
  );
}
