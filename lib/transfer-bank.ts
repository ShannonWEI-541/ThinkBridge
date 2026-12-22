import { questions, type Question } from "./questions.ts";
type StudyTopicId = keyof typeof templates;

// Keep the legacy experiment's fixed question sets and their order intact.
const templates = { foundations: "F04", linear: "L04", perpendicular: "P04" } as const;
type Variant = Pick<Question, "id" | "title" | "prompt" | "answer" | "direction" | "explanation">;
const variants: Record<StudyTopicId, Variant[]> = {
  foundations: [
    { id:"F05", title:"标定电场探头", prompt:"一个带 +5 μC 电荷的探头受到 35 μN、向东的电场力。求探头所在点的场强。",
      answer:7, direction:"east", explanation:"微牛和微库仑的前缀相消，E = 35 / 5 = 7 N/C。探头带正电，场强向东。" },
    { id:"F06", title:"换算仪表单位", prompt:"一颗带 +2 μC 电荷的微粒在某点受到 0.018 mN、向西的电场力。该点的电场强度是多少，方向如何？",
      answer:9, direction:"west", explanation:"0.018 mN = 18 μN，所以 E = 18 / 2 = 9 N/C。正电荷受力向西，场强也向西。" },
  ],
  linear: [
    { id:"L05", title:"直线上的两个场源", prompt:"规定向西为正。同一点的两项场强分量为 +8 N/C 与 −15 N/C。求合场强大小和实际方向。",
      answer:7, direction:"east", explanation:"沿西轴相加得 8 − 15 = −7 N/C。负号表示向东，大小为 7 N/C。" },
    { id:"L06", title:"屏蔽前后的读数", prompt:"屏蔽一个场源时，探头只测到向东的 3 N/C。解除屏蔽后，另一个场源在该处产生向西的 12 N/C。求此时的合场强。",
      answer:9, direction:"west", explanation:"以向东为正，3 − 12 = −9 N/C，所以大小为 9 N/C，方向向西。" },
  ],
  perpendicular: [
    { id:"P05", title:"东轴和南轴", prompt:"探头的东轴读数为 +8 N/C，南轴读数为 −15 N/C。求合场强大小和方向象限。",
      answer:17, direction:"ne", explanation:"南轴负值表示向北。两轴垂直，大小为 √(8² + 15²) = 17 N/C，方向在东北象限。" },
    { id:"P06", title:"两个正交场源", prompt:"某点的东西向分量为向东 7 N/C，南北向分量为向南 24 N/C。求合场强大小和方向象限。",
      answer:25, direction:"se", explanation:"两个分量垂直，大小为 √(7² + 24²) = 25 N/C，方向在东南象限。" },
  ],
};

export function transferBank(topic: StudyTopicId): Question[] {
  const base = questions.find(q => q.id === templates[topic])!;
  return [base, ...variants[topic].map(variant => ({ ...base, ...variant }))];
}

export const extraQuestions = Object.keys(templates).flatMap(key => transferBank(key as StudyTopicId).slice(1));
