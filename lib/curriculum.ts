import { activeItem, type Adapter, type Session, type Verdict } from "./crp-controller.ts";
import { physicsAdapter, getQuestion, lessonView } from "./physics-adapter.ts";
import { studyTopics, findStudyTopic } from "./study-catalog.ts";

type Item = {
  id: string;
  title: string;
  prompt: string;
  explanation: string;
  answer: number;
  stage: "guided" | "transfer";
};
type Unit = {
  title: string;
  lesson: string;
  diagnostic: string;
  options: string[];
  right: number;
  intro: string;
  takeaway: string;
  hints: string[];
  format: string;
  why: string;
  items: Item[];
};
function bank(code: string, rows: [string, string, number, string][]): Item[] {
  return rows.map(([title, prompt, answer, explanation], i) => ({
    id: code + "0" + (i + 1),
    title,
    prompt,
    answer,
    explanation,
    stage: i < 2 ? "guided" : "transfer",
  }));
}
const functions: Unit = {
  title: "函数与图像",
  lesson: "functions",
  intro: "给定一个输入 x，函数会为它确定唯一的输出。",
  diagnostic: "已知 f(x) = 2x + 1，求 f(3) 时第一步怎么做？",
  options: ["把整个式子乘 3", "用 3 替换式子里的 x", "把 x 换成 2"],
  right: 1,
  hints: [
    "先圈出输入值，再找到表达式中的每一个 x。",
    "代入负数时要给它加括号。先算乘方，再乘除，最后加减。",
    "例如 g(x) = 3x − 1，g(2) = 3 × 2 − 1 = 5。",
  ],
  takeaway: "代入时保留符号与括号。图像上横坐标是输入，纵坐标是函数值。",
  format: "填写数值或分数，例如 0.25 或 1/4。",
  why: "你代入了哪个值？先算哪一部分？",
  items: bank("M", [
    ["代入一个输入值", "f(x) = 2x + 1，求 f(3)。", 7, "将 x 换成 3，2 × 3 + 1 = 7。"],
    ["输入变成负数", "g(x) = x² − 3，求 g(−2)。", 1, "g(−2) = (−2)² − 3 = 4 − 3 = 1。"],
    [
      "图像上的纵坐标",
      "直线 y = (x + 2) / 2 上有一点，横坐标为 −1。求纵坐标。",
      0.5,
      "代入 x = −1，y = (−1 + 2) / 2 = 1/2。",
    ],
    ["抛物线上的一点", "已知 f(x) = 2 − x²，求 f(−3)。", -7, "负数平方为正，2 − (−3)² = 2 − 9 = −7。"],
    ["先平移再平方", "h(x) = (x − 1)² + 2，求 h(−1)。", 6, "括号内是 −2，平方后加 2，得到 6。"],
    ["读出变化后的值", "f(x) = 3x − 4，求 f(1/2)。", -2.5, "3 × 1/2 − 4 = −5/2。"],
    ["给定输出反求输入", "直线 y = 3x + 1 上一点的纵坐标为 −5。求横坐标。", -2, "3x + 1 = −5，解得 x = −2。"],
  ]),
};
const moles: Unit = {
  title: "物质的量",
  lesson: "moles",
  intro: "质量相同的两份物质，所含的粒子数可能不同。摩尔质量是连接质量和物质的量的桥梁。",
  diagnostic: "质量 m 的单位是 g，摩尔质量 M 的单位是 g/mol。怎样得到 mol？",
  options: ["m × M", "M ÷ m", "m ÷ M"],
  right: 2,
  hints: [
    "列出质量 m 和摩尔质量 M，先统一质量单位。",
    "每摩尔有 M 克，m 克里有几份？",
    "例如 8 g 氦气的摩尔质量为 4 g/mol，n = 8 ÷ 4 = 2 mol。",
  ],
  takeaway: "n = m / M，先统一质量单位。1 mol = 1000 mmol。",
  format: "写上单位，例如 0.2 mol 或 200 mmol。",
  why: "你如何统一单位？为什么这样计算？",
  items: bank("C", [
    ["计算水的物质的量", "36 g 水的摩尔质量为 18 g/mol。求水的物质的量。", 2, "n = 36 g ÷ 18 g/mol = 2 mol。"],
    ["同一种气体", "氧气的摩尔质量是 32 g/mol，求 8 g 氧气的物质的量。", 0.25, "n = 8 ÷ 32 = 0.25 mol。"],
    [
      "测量二氧化碳",
      "22 g 二氧化碳，M = 44 g/mol。求物质的量，单位任选 mol 或 mmol。",
      0.5,
      "n = 22 ÷ 44 = 0.5 mol，即 500 mmol。",
    ],
    [
      "读懂天平单位",
      "180 mg 水，M = 18 g/mol。求物质的量。",
      0.01,
      "180 mg = 0.18 g，n = 0.18 ÷ 18 = 0.01 mol。",
    ],
    ["换一种物质", "5.85 g 氯化钠，M = 58.5 g/mol。求物质的量。", 0.1, "n = 5.85 ÷ 58.5 = 0.1 mol。"],
    [
      "从千克换算",
      "0.084 kg 氮气，M = 28 g/mol。求氮气的物质的量。",
      3,
      "0.084 kg = 84 g，n = 84 ÷ 28 = 3 mol。",
    ],
    [
      "一份样品",
      "6 g 碳，M = 12 g/mol，取其一半。求取出部分的物质的量。",
      0.25,
      "取出 3 g，n = 3 ÷ 12 = 0.25 mol。",
    ],
  ]),
};
export const modules = [
  {
    id: "functions",
    subject: "数学",
    name: "函数与图像",
    formula: "f(x) = ax + b",
    detail: "从代入到读图，理解输入和输出。",
  },
  {
    id: "linear",
    subject: "物理",
    name: "静电场",
    formula: "E = F / q",
    detail: "分清方向，练习共线与正交合成。",
  },
  {
    id: "moles",
    subject: "化学",
    name: "物质的量",
    formula: "n = m / M",
    detail: "连接质量、摩尔质量与粒子数。",
  },
];
export const allTopics = [...studyTopics];
const unit = (id: unknown) => (id === "functions" ? functions : id === "moles" ? moles : null);
export function lookup(item: string, owned?: string) {
  return (
    functions.items.find((q) => q.id === item) ??
    moles.items.find((q) => q.id === item) ??
    getQuestion(item, owned)
  );
}

function numericGrade(q: Item, value: string): Verdict | null {
  const input = value
    .normalize("NFKC")
    .replace(/−/g, "-")
    .split(/因为|理由|依据/)[0]
    .trim()
    .replace(/[，,。]$/, "")
    .replace(/\s+/g, "");
  const parts = input.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))(?:\/([+-]?\d+))?(mmol|mol|g|kg|mg|毫摩尔|摩尔)?$/);
  if (!parts || Number(parts[2] ?? 1) === 0) return null;
  const chemical = q.id.startsWith("C"),
    u = parts[3];
  if ((chemical && !u) || (!chemical && u)) return null;
  if (chemical && !["mol", "mmol", "毫摩尔", "摩尔"].includes(u))
    return { correct: false, note: "再检查单位。物质的量要用 mol 或 mmol 表示。" };
  const n = Number(parts[1]) / Number(parts[2] ?? 1) / (["mmol", "毫摩尔"].includes(u) ? 1000 : 1);
  if (!Number.isFinite(n)) return null;
  return Math.abs(n - q.answer) < 1e-9
    ? { correct: true, note: "核对通过。" }
    : {
        correct: false,
        note: chemical ? "先检查质量单位，再核对 m 和 M 的顺序。" : "检查代入的数值、负号和运算顺序。",
      };
}

export const academy: Adapter = {
  ...physicsAdapter,
  lesson(id, owned) {
    const u = unit(id);
    if (!u) return physicsAdapter.lesson(id, owned);
    if (owned) return null;
    return { title: u.title, guided: u.items[0].id, fade: u.items[1].id, transfer: u.items[2].id };
  },
  chooseTransfer(id, s, owned) {
    const u = unit(id);
    const pool =
      u?.items.slice(2).map((x) => x.id) ?? ["04", "05", "06"].map((x) => findStudyTopic(id)!.family + x);
    const first = u ? pool[0] : physicsAdapter.chooseTransfer!(id, s, owned);
    const seen = new Set([
      ...(s.seen ?? []).map((x) => x.item),
      ...(s.rounds ?? []).map((x) => x.transfer?.item),
      ...s.transfers.map((x) => x.item),
    ]);
    const candidates = [first, ...pool].filter((code) => {
      const question = lookup(code);
      const own = owned && getQuestion("OWN", owned);
      return (
        !own ||
        !question ||
        !("direction" in question) ||
        own.direction !== question.direction ||
        Math.abs(own.answer - question.answer) > 0.005
      );
    });
    return (
      candidates.find((x) => !seen.has(x)) ??
      candidates.find((x) => x !== s.seen?.findLast((e) => pool.includes(e.item))?.item) ??
      first
    );
  },
  concept(id, support, value) {
    const u = unit(id);
    if (!u) return physicsAdapter.concept(id, support, value);
    const index = u.options.findIndex((v, i) => v === value || String(i) === value);
    if (index < 0) return null;
    return {
      label: u.options[index],
      correct: index === u.right,
      note: index === u.right ? "判断正确。把它用到下一题。" : u.hints[Math.min(support, 2)],
    };
  },
  grade(item, value, owned) {
    const q = lookup(item, owned);
    if (!q) return null;
    return "direction" in q ? physicsAdapter.grade(item, value, owned) : numericGrade(q, value);
  },
};

export function classroom(s: Session) {
  const u = unit(s.lesson),
    item = activeItem(s, academy);
  const ph = !u && lessonView(s);
  const question = item ? lookup(item, s.owned) : null;
  if (!s.lesson || (!u && !ph)) return null;
  const data = ph ? ph.topic : null;
  return {
    topic: findStudyTopic(s.lesson)!,
    question,
    intro: u?.intro ?? data!.intro,
    takeaway: u?.takeaway ?? data!.takeaway,
    concept: u
      ? { prompt: u.diagnostic, options: u.options.map((label, i) => ({ id: String(i), label })) }
      : (ph || null)!.concept,
    hint: (u?.hints ?? data!.support)[Math.max(0, Math.min(s.support - 1, 2))],
    format: u?.format ?? "填写大小和方向，例如 2 向西、5 东北或 0 无方向。",
    why: u?.why ?? "你怎样确定电场的大小和方向？",
  };
}
