import type { StudyRound } from "./crp-controller.ts";

// An optional, separately scored method check. Free text is for reflection only.
type Prompt = [string, string, string, string];
const probes: Record<string, Prompt> = {
  F: [
    "为什么要考虑探针电荷的正负？",
    "正电荷的受力与场强同向",
    "所有电荷的受力总与场强同向",
    "电荷的符号决定场强大小",
  ],
  L: ["共线分量如何合成？", "选定一个正方向，按符号相加", "把各个分量的绝对值相加", "只保留较大的分量"],
  P: [
    "两条测量轴相互垂直，怎样求大小？",
    "先对分量平方求和，再开方",
    "两个分量直接相减",
    "两个分量的绝对值相加",
  ],
  M: [
    "从横坐标求纵坐标时怎样处理输入？",
    "用给定值替换每一个 x，负数加括号",
    "先去掉输入值的符号再代入",
    "把输入值乘在整个表达式外",
  ],
  M07: [
    "已知纵坐标，如何找横坐标？",
    "让函数值等于给出的纵坐标，解方程",
    "把该纵坐标直接代替 x",
    "把式子中的常数项换成纵坐标",
  ],
  C: [
    "质量与摩尔质量怎样换算成物质的量？",
    "用质量（g）除以摩尔质量（g/mol）",
    "直接将质量和摩尔质量相乘",
    "摩尔质量除以质量",
  ],
  C07: [
    "取出一半样品，哪个量发生变化？",
    "质量减半，摩尔质量不变",
    "质量不变，摩尔质量减半",
    "质量和摩尔质量都减半",
  ],
};
export function methodCheck(item: string) {
  const probe = probes[item] ?? probes[item[0]];
  if (!probe) return null;
  const [question, correct, ...others] = probe;
  const index = (item.charCodeAt(0) + Number(item.slice(1))) % 3;
  const options = [...others];
  options.splice(index, 0, correct);
  return { question, options, index, correct };
}
export function methodFeedback(row: StudyRound) {
  if (!row.transfer) return "";
  const check = methodCheck(row.transfer.item);
  if (!check || row.method === undefined) return "未做方法核对。";
  return row.method === check.index ? "方法选择正确。" : "方法还需复核。" + check.correct + "。";
}
