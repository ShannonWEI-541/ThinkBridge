import { directions, emptyAnswer, questions, score, type Direction, type Method, type Question } from "./questions.ts";
import { extraQuestions, transferBank } from "./transfer-bank.ts";
import { studyHistory } from "./study-progress.ts";
import { cueFor } from "./evidence.ts";
import type { Adapter, ChoiceTurn, Session } from "./crp-controller.ts";
import { activeItem } from "./crp-controller.ts";

type Topic = "foundations" | "linear" | "perpendicular";
const plans = {
  foundations:{title:"电场强度的含义",guided:"F01",fade:"F03",transfer:"F04"},
  linear:{title:"方向相反的场强怎样合成",guided:"L01",fade:"L03",transfer:"L04"},
  perpendicular:{title:"两个垂直场强怎样合成",guided:"P01",fade:"P03",transfer:"P04"},
};
const lessons: Record<Topic, {
  intro:string; support:[string,string,string]; takeaway:string;
  first:ChoiceTurn; firstCorrect:string; mini:ChoiceTurn; miniCorrect:string; signal:string;
}> = {
  foundations:{
    intro:"电场强度描述某一点上，单位正电荷受到的电场力。我们先把题里的两个量认清楚。",
    support:[
      "把「受到多大力」和「放了多少正电荷」分开。要求每库仑受到的力，用总电场力除以正电荷量。方向跟正电荷的受力一致。",
      "举个例子，正电荷量是 1 μC，向东受力 2 μN。每 1 μC 受到 2 μN，所以场强是 2 N/C、向东。两个量都用了微单位，前缀相消。",
      "先想平均分。把 10 枚棋子平均分给 2 人，每人得到 10 ÷ 2 枚。算每库仑受到多少力，也是先找总量，再除以有几份。棋子例子只说明除法。",
    ],
    takeaway:"同一点用正试探电荷时，E = F / q，方向与正试探电荷的受力一致。",
    first:{prompt:"要找单位正电荷受到的力，你会怎么用 F 和 q？",options:[{id:"divide",label:"用电场力 F 除以电荷量 q"},{id:"reverse",label:"用电荷量 q 除以电场力 F"},{id:"force",label:"直接把电场力 F 当作场强"}]},
    firstCorrect:"divide",
    mini:{prompt:"先找被分成每份的总量。题里哪个量是总电场力？",options:[{id:"total",label:"电场力 F"},{id:"charge",label:"电荷量 q"}]},
    miniCorrect:"total",signal:"quantity",
  },
  linear:{
    intro:"场强有大小，也有方向。先把向东记作正、向西记作负，再合并同一条轴上的分量。",
    support:[
      "先把场强画成两支箭头。箭头共线且相反，所以一个贡献是正的，另一个是负的。带符号相加后，正数朝东，负数朝西。",
      "看一组新的数。向东 2 N/C、向西 1 N/C，把它们写成 +2 和 −1，相加得 +1 N/C。正号告诉我们方向是东。",
      "想象两人一起拉一条绳。两边的力朝相反方向，较大的那一边决定净拉力朝哪。这个类比帮我们看方向，题里仍按场强的带符号分量计算。",
    ],
    takeaway:"同一点上的共线分量带符号相加。合场强的大小是结果的绝对值，结果为零时没有确定方向。",
    first:{prompt:"如果向东记作正，向西的分量应该写成什么？",options:[{id:"minus",label:"负数"},{id:"plus",label:"正数"},{id:"zero",label:"零"}]},
    firstCorrect:"minus",
    mini:{prompt:"在东西轴上，向东和向西的两支箭头指向一样吗？",options:[{id:"opposite",label:"相反，一支朝东、一支朝西"},{id:"same",label:"一样，都是同一个方向"}]},
    miniCorrect:"opposite",signal:"direction",
  },
  perpendicular:{
    intro:"先画出从同一点出发的两支场强箭头。它们互相垂直时，合箭头是直角三角形的斜边。",
    support:[
      "垂直的两个分量分别沿东西轴和南北轴。它们是直角边，用 E = √(Eₓ² + Eᵧ²) 求大小，再看两支箭头朝向哪个象限。",
      "用一组不同的数试试。向东 1 N/C、向北 1 N/C，两支箭头等长且垂直，合场强大小是 √2 N/C，方向在东北。",
      "想象先沿一条街向东走，再转直角向北。起点到终点的直线是斜边。合场强也可以这样画，东西和南北各贡献一条直角边。",
    ],
    takeaway:"两个分场强正交时，用 E = √(Eₓ² + Eᵧ²) 求大小，方向由两个分量的方向共同决定。",
    first:{prompt:"两支互相垂直的场强箭头，可以用哪种方法求合场强的大小？",options:[{id:"triangle",label:"用勾股定理求斜边"},{id:"add",label:"直接相加两个大小"},{id:"subtract",label:"直接相减两个大小"}]},
    firstCorrect:"triangle",
    mini:{prompt:"向东与向北的两支箭头，夹角是多少？",options:[{id:"right",label:"直角"},{id:"straight",label:"平角"}]},
    miniCorrect:"right",signal:"axes",
  },
};

export const diagnosticTurn: ChoiceTurn = {
  prompt:"有两个分场强，一个向东、一个向北。你会先用什么方法求合场强的大小？",
  options:[{id:"triangle",label:"先画直角三角形"},{id:"add",label:"把两个大小直接相加"},{id:"subtract",label:"把两个大小直接相减"},{id:"unknown",label:"我还不会判断"}],
};

const directionTerms = {
  east:["east","东","向东","正东"], west:["west","西","向西","正西"],
  ne:["ne","东北","向东北","东北象限"], se:["se","东南","向东南","东南象限"],
  none:["none","零矢量","无方向","没有方向","不适用","无"],
} satisfies Record<Direction,string[]>;

function parseAnswer(value: string, question: Question) {
  const normalized = value.normalize("NFKC").replaceAll("−","-").trim().toLowerCase();
  if (question.id === "L04" || question.id === "L05") {
    const signed = normalized.match(/^([+-])([0-9]+(?:\.[0-9]+)?)\s*(?:n\s*\/\s*c|v\s*\/\s*m)?$/);
    if (signed) return {...emptyAnswer,magnitude:signed[2],direction:(signed[1]==="+") === (question.id==="L04") ? "east":"west"};
  }
  const head = normalized.replace(/v\s*\/\s*m/,"n/c").split(/[,，;；。]\s*(?:因为|依据|理由)|\s+因为/u,1)[0];
  const match = head.match(/^(?:大小(?:是|为|:)?\s*)?(\+?(?:\d+(?:\.\d*)?|\.\d+))\s*(n\s*\/\s*c|项)?\s*[,，、;；]?\s*(?:方向(?:是|为|:)?\s*)?([^;；,.，。 ]*)[。.]?$/u);
  if (!match) return null;
  const unit = match[2]?.replace(/\s/g,"");
  const phrase = match[3];
  const direction = (Object.keys(directionTerms) as Direction[]).find(key => directionTerms[key].includes(phrase));
  if (!direction && !(Number(match[1]) === 0 && !phrase) && !(question.unit === "项" && !phrase)) return null;
  if (unit && unit !== question.unit.toLowerCase()) return "unit";
  return {...emptyAnswer,magnitude:match[1],direction:direction ?? "none"};
}

const directionWords = { 东:"east", 西:"west", 北:"north", 南:"south" } as const;
type Compass = keyof typeof directionWords;
const magnitudePattern = "(\\d{1,4}(?:\\.\\d{1,3})?)";
const field = new RegExp(`^${magnitudePattern}\\s*N\\s*/\\s*C\\s*[（(]?(?:向)?([东西南北])[）)]?$`,"iu");
const force = new RegExp(`^(?:正试探电荷\\s*)?\\+${magnitudePattern}\\s*[μµu]C\\s*[,， ]+\\s*(?:受力\\s*)?${magnitudePattern}\\s*[μµu]N\\s*[（(]?(?:向)?([东西])[）)]?$`,"iu");

export const ownExamples = ["9 N/C 向东，5 N/C 向西","3 N/C 向东，4 N/C 向北","+2 μC，6 μN 向西"];

export function parseOwned(raw: string): { lesson: Topic; question: Question } | null {
  const input = raw.trim().normalize("NFKC").replace(/[。?？]$/u,"").trim();
  if (!input || input.length > 150) return null;
  const build = (lesson: Topic, method: Method, answer: number, direction: Direction, explanation: string, description: string) => ({
    lesson, question:{id:"OWN",title:"你带来的题",prompt:`${description}。求该点场强的大小和方向。`,
      method,answer,direction,explanation,unit:"N/C",difficulty:1,stage:"guided",hint:"先写出题中给出的量与方向。",probe:"你会先使用哪个量或方向？",misconception:"先检查方向与方法。",
    } satisfies Question,
  });
  const f = input.match(force);
  if (f) {
    const q = Number(f[1]), F = Number(f[2]);
    if (!(q > 0 && F > 0 && F/q < 100_000)) return null;
    return build("foundations","meaning",F/q,directionWords[f[3] as "东"|"西"],`E = F / q = ${F} / ${q} ≈ ${displayNumber(F/q)} N/C，方向与正试探电荷所受力一致，向${f[3]}。`,`同一点的正试探电荷量是 ${q} μC，受到 ${F} μN、向${f[3]}的电场力`);
  }
  const parts = input.split(/[,，、和]/u).map(x => x.trim());
  if (parts.length !== 2) return null;
  const a = parts[0].match(field), b = parts[1].match(field);
  if (!a || !b) return null;
  const A = Number(a[1]), B = Number(b[1]);
  if (A <= 0 || B <= 0) return null;
  const d1 = a[2] as Compass, d2 = b[2] as Compass;
  const prompt = `同一点的两个分场强为 ${A} N/C（向${d1}）和 ${B} N/C（向${d2}）`;
  if ((d1 === "东" || d1 === "西") && (d2 === "东" || d2 === "西")) {
    const x = (d1 === "东" ? A : -A) + (d2 === "东" ? B : -B);
    const direction = x > 0 ? "east" : x < 0 ? "west" : "none";
    return build("linear",d1 === d2 ? "sum" : "difference",Math.abs(x),direction,`以向东为正，带符号相加后得到 ${displayNumber(x)} N/C，大小为 ${displayNumber(Math.abs(x))} N/C（${directions[direction]}）。`,prompt);
  }
  if (d1 === "东" && (d2 === "北" || d2 === "南") || d2 === "东" && (d1 === "北" || d1 === "南")) {
    const e = Math.hypot(A,B), direction = d1 === "北" || d2 === "北" ? "ne" : "se";
    return build("perpendicular","pythagoras",e,direction,`两分量垂直，E = √(${A}² + ${B}²) ≈ ${displayNumber(e)} N/C，方向在${directions[direction]}。`,prompt);
  }
  return null;
}

function displayNumber(value: number) { return String(Number(value.toFixed(3))); }
function topicOf(lesson: string) { return Object.hasOwn(lessons,lesson) ? lessons[lesson as Topic] : null; }

export function getQuestion(id: string, own?: string) {
  return id === "OWN" && own ? parseOwned(own)?.question : questions.find(q => q.id === id) ?? extraQuestions.find(q => q.id === id);
}

function selectOption(turn: ChoiceTurn,value: string, aliases: Record<string,string> = {}) {
  const needle = value.normalize("NFKC").replace(/[。！？!?]/g,"").trim();
  return turn.options.find(option => option.id === needle || option.label === needle || aliases[needle] === option.id);
}

const conceptAliases: Record<string,string> = {"负":"minus","正":"plus","0":"zero","西是负数":"minus","向西是负数":"minus","用勾股":"triangle","勾股定理":"triangle","相加":"add","相减":"subtract","F/q":"divide","F/q。":"divide","相反":"opposite","一样":"same","F":"total","q":"charge","90度":"right","90°":"right","直角":"right","平角":"straight"};
const judgments: Record<string,{claim:string;uncertainty:string}> = {
  direction:{claim:"可能没有把方向带入分量计算。",uncertainty:"一次选择或答案只能支持暂时判断，还需要新的作答。"},
  axes:{claim:"可能把不同轴的分量按一条轴处理。",uncertainty:"还未看到画图或说明，无法确定原因。"},
  quantity:{claim:"可能还在区分电场力、电荷量和场强。",uncertainty:"本轮答案也可能是换算或书写问题。"},
};
export const physicsAdapter: Adapter = {
  basics:"foundations",recommend:"linear",
  chooseTransfer(id,session,owned) {
    const bank = transferBank(id as Topic);
    const prior = studyHistory(session).find(row => row.lesson === id && row.transfer);
    const last = session.seen?.findLast(row=>bank.some(q=>q.id===row.item));
    const previous = bank.findIndex(q => q.id === (last?.item ?? prior?.transfer?.item));
    const custom = owned && parseOwned(owned)?.question;
    for (let offset = 1; offset <= bank.length; offset++) {
      const q = bank[(previous + offset) % bank.length];
      if (!custom || q.direction !== custom.direction || Math.abs(q.answer - custom.answer) > 0.005) return q.id;
    }
    return bank[0].id;
  },
  lesson(id,owned) {
    if (!Object.hasOwn(plans,id)) return null;
    const plan = plans[id as Topic];
    if (!owned) return plan;
    const parsed = parseOwned(owned);
    if (!parsed || parsed.lesson !== id) return null;
    const alternates = {foundations:"F01",linear:"L02",perpendicular:"P01"}[id as Topic];
    const collides = (item: string) => {
      const q = getQuestion(item);
      return q && Math.abs(q.answer - parsed.question.answer) < 0.005 && q.direction === parsed.question.direction;
    };
    return {...plan,title:id === "linear" ? "场强怎样沿同一条轴合成" : plan.title,guided:"OWN",owned,
      fade:collides(plan.fade) ? alternates : plan.fade,transfer:collides(plan.transfer) ? alternates : plan.transfer};
  },
  diagnostic(value) {
    const option = selectOption(diagnosticTurn,value,conceptAliases);
    if (!option) return null;
    if (option.id === "triangle") return {lesson:"linear",label:option.label,verdict:{correct:true,note:"你识别出了垂直分量。接下来练容易混淆的反向合成。"}};
    if (option.id === "unknown") return {lesson:"foundations",label:option.label,verdict:{correct:false,note:"我们从场强的含义练起。"}};
    return {lesson:"perpendicular",label:option.label,verdict:{correct:false,note:"我们先画这两个分量的方向，再选方法。",signal:"axes"}};
  },
  concept(id,support,value) {
    const topic = topicOf(id);
    if (!topic) return null;
    const small = support >= 3;
    const option = selectOption(small ? topic.mini : topic.first,value,conceptAliases);
    if (!option) return null;
    const correct = option.id === (small ? topic.miniCorrect : topic.firstCorrect);
    return {label:option.label,correct,note:correct ? "这一步对了。现在把它用在一道题上。" : "我们把这一步拆开再试。",signal:correct ? undefined : topic.signal,disconfirms:correct && !small ? topic.signal : undefined};
  },
  grade(id, value, owned) {
    const q = getQuestion(id,owned);
    if (!q) return null;
    const answer = parseAnswer(value,q);
    if (!answer) return null;
    if (answer === "unit") return {correct:false,note:"先核对答案单位。场强使用 N/C。"};
    const grade = score(q,answer);
    const wrongDirection = grade.magnitude === true && grade.direction === false;
    const reasoning = value.split(/因为|依据|理由/,2)[1] ?? "";
    const attributed = /同桌|同学|别人|有人|老师|课本|朋友|引用/.test(reasoning);
    const cue = attributed ? null : cueFor(q,reasoning);
    const explicitReverse = !attributed && !/不|没|未|撤回|放弃|最初|原来|刚才|[「」“”]/.test(reasoning) &&
      /^(?:我(?:用|直接用|先用))?(?:电荷量除以|q\s*\/\s*f)/i.test(reasoning.trim());
    const signal = cue === "scalar_add" ? q.method === "pythagoras" ? "axes" : "direction" :
      q.method === "meaning" && explicitReverse ? "quantity" : undefined;
    const disconfirms = grade.correct && cue === "right_angle" ? "axes" :
      grade.correct && cue === "signed_axis" ? "direction" :
      grade.correct && cue === "force_division" ? "quantity" : undefined;
    const note = grade.correct ? "大小和方向都对。" : wrongDirection ? "大小对了，再检查结果指向哪里。" : grade.direction ? "方向对了，再核对大小。" : "大小和方向都值得再检查。";
    return {correct:grade.correct === true,note,signal:grade.correct ? undefined : signal,disconfirms};
  },
  hypothesis:signal => Object.hasOwn(judgments,signal) ? judgments[signal] : null,
};

const supportNames = ["先看基本概念","换一道例子","用一个类比"] as const;
export function lessonView(session: Session) {
  const topic = session.lesson && topicOf(session.lesson);
  if (!topic) return null;
  const item = activeItem(session,physicsAdapter);
  const question = item && getQuestion(item,session.owned) || null;
  const level = Math.min(3,session.support);
  const support = level ? {label:supportNames[level-1],text:topic.support[level-1]} : null;
  return {topic,question,support,concept:level >= 3 ? topic.mini : topic.first};
}

export function coachFact(lesson: string, reference: "concept"|"example"|"analogy") {
  const topic = topicOf(lesson);
  const index = {concept:0,example:1,analogy:2}[reference];
  return topic && {label:supportNames[index],text:topic.support[index]};
}

const followUps = {
  foundations:{diagram:"先标出正试探电荷受到的力指向哪里。",condition:"从题目找出电场力和正电荷量，核对它们的单位。",method:"题目要求每库仑的力。先写出该用的两个量。",reason:"试着用「每库仑」解释你为什么选择这个方法。"},
  linear:{diagram:"把两支场强箭头画在同一条东西轴上。",condition:"先检查两支箭头的方向是否相同。",method:"选定向东为正，给每个分量写下符号。",reason:"算完核对结果的符号，再说出它代表的方向。"},
  perpendicular:{diagram:"从同一点分别画出两个分量的箭头。",condition:"先看两支箭头夹角，再判断能不能用勾股。",method:"圈出直角三角形的两条直角边，再写算式。",reason:"看两个分量各朝哪里，核对合箭头应落在哪个象限。"},
};

export function coachDetail(lesson:string,example?:{a:number;b:number},question?:keyof typeof followUps.linear) {
  if (!Object.hasOwn(lessons,lesson)) return null;
  const topic = lesson as Topic;
  let worked = "";
  if (example) {
    const {a,b} = example;
    if (topic === "foundations") worked = `另题例子：正电荷量为 ${b} μC，向东受力 ${a} μN。E = F / q = ${a} / ${b} ≈ ${displayNumber(a/b)} N/C，向东。`;
    if (topic === "linear") worked = `另题例子：两个分量分别向东 ${a} N/C、向西 ${b} N/C。带符号相加得 ${a-b} N/C，大小 ${Math.abs(a-b)} N/C，${a === b ? "无方向" : a > b ? "向东" : "向西"}。`;
    if (topic === "perpendicular") worked = `另题例子：向东 ${a} N/C、向北 ${b} N/C 的两个分量垂直。E = √(${a}² + ${b}²) ≈ ${displayNumber(Math.hypot(a,b))} N/C，方向为东北象限。`;
  }
  return {worked,followUp:question ? followUps[topic][question] : ""};
}
