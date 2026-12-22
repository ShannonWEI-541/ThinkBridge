import type { Question } from "./questions.ts";

export const hypotheses = {
  scalar_add: "可能在直接加两个场强的大小。",
  right_angle: "可能已用两分量垂直这一条件选择勾股合成。",
  signed_axis: "可能已在统一的轴上区分两个分量的正负。",
  force_division: "可能已用单位正电荷受力来计算场强。",
} as const;

export type Cue = keyof typeof hypotheses;

export function cueFor(question: Question, text: string): Cue | null {
  const sentence = text.trim().normalize("NFKC").replace(/\s+/g, "");
  // A previous or withdrawn strategy is ambiguous as evidence of the student's present approach.
  if (/撤回|放弃|作废|划掉|删掉|改用|改成|先前|原先|原本|一开始|最初|刚才|之前/.test(sentence)) return null;
  if (!sentence || /不|没|未|反对|否定|反驳|排除|避免|错误|错的|错在|也许|可能|难道|老师说|课本说|别人说|同学说|朋友说|有人说|据说|要是|如果|例如|或者|据称|假设|试试看|[？?「」“”]/.test(sentence)) return null;
  const addsSizes = /直接相加|把.{0,12}大小相加|只加大小/.test(sentence);
  if (addsSizes && /勾股|平方和|带符号|正负|相减/.test(sentence)) return null;
  if (["pythagoras", "difference"].includes(question.method) && addsSizes) return "scalar_add";
  if (question.method === "pythagoras" && /垂直|90度|90°|直角/.test(sentence) && /勾股|平方和/.test(sentence)) return "right_angle";
  if (question.method === "difference" && /正负|为正|为负/.test(sentence) && /相加|带符号|相减/.test(sentence)) return "signed_axis";
  if (question.method === "meaning" && /F[÷/]q|电场力除以电荷量/i.test(sentence)) return "force_division";
  return null;
}
