export const DATASET = "electrostatics/0.1.0";

export const methods = {
  meaning: "单位正电荷所受电场力",
  vector: "通过方向区分矢量和标量",
  sum: "同向矢量合成",
  difference: "反向矢量合成",
  pythagoras: "正交分量勾股合成",
} as const;

export const constraints = {
  meaning: "同一点，使用正试探电荷",
  vector: "电场强度有大小和方向",
  sum: "两分场强方向相同",
  difference: "两分场强共线且方向相反",
  pythagoras: "两分场强互相垂直",
} as const;

export type Method = keyof typeof methods;
export type Direction = "east" | "west" | "ne" | "se" | "none";
export const directions: Record<Direction, string> = {
  east: "向东", west: "向西", ne: "东北象限", se: "东南象限", none: "零矢量，无方向",
};

export type Stage = "pre" | "guided" | "transfer";
type Fixed = {
  id: string; title: string; prompt: string; method: Method;
  answer: number; direction: Direction; unit: "N/C" | "项";
  explanation: string; difficulty: 1 | 2 | 3;
};
export type Question = Fixed & {
  stage: Stage; hint: string; probe: string; misconception: string;
};

const guidance: Record<Method, Pick<Question, "hint" | "probe" | "misconception">> = {
  meaning: {
    hint: "先找出电场力 F 和正试探电荷量 q。",
    probe: "要求每库仑受到的力，该用题中的哪两个量？",
    misconception: "把电场强度当成电场力，或颠倒 F 与 q。",
  },
  vector: {
    hint: "试着给每个量加上一个方向，看看哪些量的定义允许这样做。",
    probe: "这几个量里，哪个量只写大小还不能描述完整？",
    misconception: "把所有带单位的量都当作矢量。",
  },
  sum: {
    hint: "画出两支箭头，用同一个方向作为正方向。",
    probe: "把同向的两支箭头首尾相接，合箭头会变长还是变短？",
    misconception: "忽略方向，把同向分量相减。",
  },
  difference: {
    hint: "选向东为正方向，再为每个分量赋予正负号。",
    probe: "用向东为正方向，你会给每个分量写什么符号？",
    misconception: "把方向相反的两个大小直接相加。",
  },
  pythagoras: {
    hint: "把两个方向画成从同一点出发的箭头，观察夹角。",
    probe: "两支场强箭头的夹角是多少？",
    misconception: "把垂直场强的大小直接相加。",
  },
};

const tracks: Fixed[][] = [
  [
    { id:"P01", title:"两个场源的合场强", prompt:"O 点的两个分场强分别为 3 N/C（向东）和 4 N/C（向北）。合场强的大小和方向象限是什么？", method:"pythagoras", answer:5, direction:"ne", unit:"N/C", explanation:"两矢量垂直。大小 √(3² + 4²) = 5 N/C，两分量分别向东和向北，合方向在东北象限。", difficulty:2 },
    { id:"P02", title:"相反方向上的分量", prompt:"两个场源在 O 点产生的分场强分别为 7 N/C（向东）和 4 N/C（向西）。求合场强。", method:"difference", answer:3, direction:"east", unit:"N/C", explanation:"以向东为正，E = 7 + (−4) = 3 N/C，正号表示向东。", difficulty:1 },
    { id:"P03", title:"从箭头找到直角三角形", prompt:"O 点的两个分场强为 6 N/C（向东）和 8 N/C（向北）。求合场强大小及方向象限。", method:"pythagoras", answer:10, direction:"ne", unit:"N/C", explanation:"两支垂直箭头对应直角三角形的两条直角边。√(6² + 8²) = 10 N/C，方向在东北象限。", difficulty:2 },
    { id:"P04", title:"传感器的两条测量轴", prompt:"一只传感器在同一点测得合电场沿两条轴的分量。沿东轴为 +5 N/C，沿北轴为 −12 N/C，两轴互相垂直。合场强大小及方向象限是什么？", method:"pythagoras", answer:13, direction:"se", unit:"N/C", explanation:"北轴负值代表向南。两个分量正交，大小 √(5² + 12²) = 13 N/C，方向在东南象限。", difficulty:3 },
  ],
  [
    { id:"L01", title:"两电极相向", prompt:"同一点的分场强分别为 9 N/C（向东）和 5 N/C（向西）。求合场强。", method:"difference", answer:4, direction:"east", unit:"N/C", explanation:"两个矢量共线反向，大小之差为 4 N/C，方向与较强的向东分量一致。", difficulty:1 },
    { id:"L02", title:"同向加强", prompt:"同一点有两个向西的分场强，大小分别是 4 N/C 和 2 N/C。求合场强。", method:"sum", answer:6, direction:"west", unit:"N/C", explanation:"两箭头同向，可把大小相加得 6 N/C，方向仍向西。", difficulty:1 },
    { id:"L03", title:"恰好抵消", prompt:"同一点的两个分场强大小均为 8 N/C，一个向东、一个向西。求合场强。", method:"difference", answer:0, direction:"none", unit:"N/C", explanation:"以向东为正时，E = 8 − 8 = 0。零矢量没有确定方向。", difficulty:2 },
    { id:"L04", title:"同一轴上的设备读数", prompt:"同一传感器位置的东西轴以东为正，两个场源读数分别为 −11 N/C 和 +6 N/C。求合场强。", method:"difference", answer:5, direction:"west", unit:"N/C", explanation:"两读数方向相反。带符号相加为 −5 N/C，所以大小为 5 N/C，方向向西。", difficulty:2 },
  ],
  [
    { id:"F01", title:"场强的单位和含义", prompt:"O 点的 +2 μC 试探电荷受到向东的 6 μN 电场力。求该点场强。", method:"meaning", answer:3, direction:"east", unit:"N/C", explanation:"在该点，E = F/q = 6/2 = 3 N/C，方向与正试探电荷受力相同，向东。", difficulty:1 },
    { id:"F02", title:"给物理量分类", prompt:"电场强度、质量、温度中，一共有几项矢量？本题只判断数量，方向填「不适用」。", method:"vector", answer:1, direction:"none", unit:"项", explanation:"电场强度具有大小和方向，是矢量。质量与温度是标量，共一项矢量。", difficulty:1 },
    { id:"F03", title:"换一个正试探电荷", prompt:"某点的 +4 μC 电荷受到大小为 20 μN、方向向西的电场力。求该点场强。", method:"meaning", answer:5, direction:"west", unit:"N/C", explanation:"E = F/q = 20/4 = 5 N/C。正电荷受力向西，因此场强向西。", difficulty:1 },
    { id:"F04", title:"读取探针记录", prompt:"静电传感器报告称，带电量为 +3 × 10⁻⁶ C 的探针在测量点受到 12 × 10⁻⁶ N 的向西电场力。该点场强是多少，方向如何？", method:"meaning", answer:4, direction:"west", unit:"N/C", explanation:"用同一位置的 F 与 q，得到 12/3 = 4 N/C。正试探电荷所受力向西，场强也向西。", difficulty:2 },
  ],
];

export const trackNames = ["垂直合成", "共线合成", "场强与矢量基础"];
export const questionSets: Question[][] = tracks.map((track) =>
  track.map((question, index) => ({
    ...question, ...guidance[question.method],
    stage: index === 0 ? "pre" : index === track.length - 1 ? "transfer" : "guided",
  })),
);
export const questions = questionSets.flat();

export type Answer = {
  magnitude: string; direction: string; method: string; constraint: string;
  reasoning: string; unsure: string;
};
export const emptyAnswer: Answer = { magnitude:"", direction:"", method:"", constraint:"", reasoning:"", unsure:"" };

export type Grade = {
  magnitude: boolean | null; direction: boolean | null; correct: boolean | null;
  method: boolean | null; constraint: boolean | null;
};

export function score(question: Question, answer: Answer): Grade {
  const raw = answer.magnitude.trim().normalize("NFKC");
  const numeric = /^\+?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw) ? Number(raw) : NaN;
  const magnitude = raw ? Math.abs(numeric - question.answer) <= 0.005 : null;
  const direction = answer.direction ? answer.direction === question.direction : null;
  const correct = magnitude === false || direction === false ? false
    : magnitude === true && direction === true ? true : null;
  return {
    magnitude, direction, correct,
    method: answer.method ? answer.method === question.method : null,
    constraint: answer.constraint ? answer.constraint === question.method : null,
  };
}

export const cards = [
  { title:"电场强度与矢量", conditions:"在同一点使用足够小的正试探电荷。", formula:"E = F / q（q > 0）", judgment:"大小表示单位正电荷受到的电场力大小，方向与正试探电荷受力方向相同。", pitfalls:"电场强度的单位是 N/C。质量和温度只有大小，电场强度还有方向。" },
  { title:"同向与反向合成", conditions:"在同一点叠加各电场，且分场强共线。", formula:"Eₓ = E₁ₓ + E₂ₓ", judgment:"选定正方向后给每个分量带符号。合场强大小为 |Eₓ|，方向由符号决定。", pitfalls:"反向时直接相加两个大小会出错。两个反向等大矢量抵消后没有确定方向。" },
  { title:"垂直场强合成", conditions:"同一点的两个分场强互相垂直。", formula:"E = √(Eₓ² + Eᵧ²)", judgment:"先检查夹角，再由两个分量的正负判断方向象限。任意夹角时可先分别求各轴合分量。", pitfalls:"不能直接相加两个垂直分量的大小，也不能丢掉负号所表示的方向。" },
];
