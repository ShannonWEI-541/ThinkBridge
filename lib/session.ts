import { type Action, type Call, type Candidate, type Engine, type Mode, type ModelResult, RELEASE } from "./contracts.ts";
import { cueFor, hypotheses, type Cue } from "./evidence.ts";
import { type Answer, type Grade, type Question, questionSets, score, DATASET } from "./questions.ts";

export type State = "Elicit" | "Interpret" | "Co-Reason" | "Reconstruct" | "Fade & Transfer" | "Complete";
export type Intent = "hint" | "explain" | "full" | "skip" | "pause";
type Observation = { timing?: "before_support" | "after_support"; id: number; question: string; answer: Answer; nextAction?: Action };
export const probeChoices = { larger:"变大", same:"一样大", unsure:"还不能判断" } as const;
export type ProbeChoice = keyof typeof probeChoices;
const rotationProbe = "保持两支箭头的大小，把它们转到同向。与原题相比，合场强的大小怎样变化？";
type Hypothesis = {
  id: number; observation: number; cue: Cue; quote: string;
  source: "rule" | "model"; status: "open" | "revised" | "corrected";
  validation?: { choice: ProbeChoice; turn: number };
  uncertainty: string; correction?: string;
};
type Message = { question: string; speaker: "student" | "tutor"; text: string; action?: Action; source?: "mock" | "model" | "fallback" | "rule" };
type Entry = { question: string; state: State; text: string; observation?: number };
type Attempt = {
  question: string; answer: Answer; grade: Grade; solutionSeen: boolean;
  independent: boolean; reasonProvided: boolean;
};
export type Session = {
  version: {protocol:string; prompts:string; record:number}; resumedFrom?: {protocol:string; prompts:string; afterTurn:number}; muteInference?: string[]; dataset: string; mode: Mode; engine: Engine;
  model: string | null; track: number; index: number; state: State;
  turns: number; hints: number; corrections: number; assist: boolean; revealed: boolean;
  openQuestions: number; paused: boolean;
  observations: Observation[]; hypotheses: Hypothesis[];
  attempts: Attempt[]; messages: Message[]; journey: Entry[]; calls: Call[];
};

export function current(session: Session): Question {
  return questionSets[session.track][session.index];
}

function log(session: Session, state: State, text: string) {
  session.state = state;
  session.journey.push({ question: current(session).id, state, text });
}

export function startSession(mode: Mode, engine: Engine, track: number, model: string | null = null): Session {
  const session: Session = {
    version: RELEASE, dataset: DATASET, mode, engine, model,
    track: questionSets[track] ? track : 0, index: 0, state: "Elicit",
    turns: 0, hints: 0, corrections: 0, assist: false, revealed: false, openQuestions: 0, paused: false,
    observations: [], hypotheses: [], attempts: [], messages: [], journey: [], calls: [],
  };
  log(session, "Elicit", "进入前测，先记录自己的判断");
  return session;
}

export function normalizeAnswer(answer: Answer): Answer {
  return {
    magnitude: answer.magnitude.trim().slice(0, 24), direction: answer.direction.trim().slice(0, 12),
    method: answer.method.trim().slice(0, 16), constraint: answer.constraint.trim().slice(0, 16),
    reasoning: answer.reasoning.trim().slice(0, 500), unsure: answer.unsure.trim().slice(0, 250),
  };
}

export function hasAnswer(answer: Answer) {
  return Object.values(answer).some(Boolean);
}

export function lastAttempt(session: Session) {
  return session.attempts.findLast((attempt) => attempt.question === current(session).id);
}

function verified(grade: Grade) {
  if (grade.correct === true && (grade.method === false || grade.constraint === false))
    return "数量和方向正确，所选方法或条件仍需核对。";
  if (grade.correct === true) return "数量和方向核对通过。";
  if (grade.magnitude === false && grade.direction === false) return "填写的数量和方向都需要复核。";
  if (grade.magnitude === false) return "填写的数量需要复核。";
  if (grade.direction === false) return "填写的方向需要复核。";
  return "信息仍不足以核对完整答案。";
}

const reflection = "先记住你判断方法时用到的条件。下一题试着独立应用这条判断。";

export function hintAlreadyUsed(session: Session) {
  return session.messages.some((item) => item.question === current(session).id && item.action === "HINT");
}

export function candidates(session: Session, raw: Answer, hintUsed = hintAlreadyUsed(session)): Candidate[] {
  const question = current(session);
  if (question.stage !== "guided" || session.paused) return [];
  const answer = normalizeAnswer(raw);
  if (!hasAnswer(answer)) return [];
  const grade = score(question, answer);
  const mismatch = grade.method === false || grade.constraint === false;
  if (grade.correct === true && !mismatch) return [{ action:"VERIFY", text:verified(grade) }];
  if (session.mode === "socratic") return [{ action:"ASK", text:question.probe }];
  if (session.mode === "crp" && grade.correct === true && mismatch) {
    return session.openQuestions ? [{ action:"VERIFY", text:verified(grade) }] :
      [{ action:"ASK", text:verified(grade) + " " + question.probe }];
  }
  if (session.mode === "standard") return [
    { action:"EXPLAIN", text:question.explanation }, { action:"HINT", text:question.hint },
  ];
  const independent: Candidate = { action:"CONTINUE", text:"先按你的方法再试一次，需要时可以查看完整解释。" };
  const hint: Candidate = { action:"HINT", text:question.hint };
  if (session.openQuestions >= 1) return hintUsed ? [independent] : [hint, independent];
  const base: Candidate[] = [{ action:"ASK", text:question.probe }, hintUsed ? independent : hint];
  if (canInfer(session, "scalar_add") && cueFor(question, answer.reasoning) === "scalar_add") {
    base.unshift({ action:"CHALLENGE", text:rotationProbe });
  }
  if (answer.unsure && !hintUsed) base.unshift(hint);
  return base.filter((candidate, index) => base.findIndex((other) => other.action === candidate.action) === index);
}

function reply(session: Session, candidate: Candidate, source: Message["source"], revealsSolution = candidate.action === "EXPLAIN") {
  session.messages.push({ question:current(session).id, speaker:"tutor", ...candidate, source });
  if (candidate.action === "HINT") session.hints++;
  if (["ASK", "CHALLENGE"].includes(candidate.action)) session.openQuestions++;
  if (["ASK", "HINT", "CHALLENGE", "EXPLAIN"].includes(candidate.action)) session.assist = true;
  if (revealsSolution) session.revealed = true;
}

function canInfer(session: Session, cue: Cue) {
  const id = current(session).id;
  return !session.muteInference?.includes(id) && !session.hypotheses.some(h =>
    h.cue === cue && (h.status === "corrected" || h.validation) &&
    session.observations.some(o => o.id === h.observation && o.question === id));
}

export function pendingProbe(session: Session) {
  const message = session.messages.at(-1);
  if (session.state === "Complete" || session.paused || current(session).stage !== "guided" ||
      message?.question !== current(session).id || message.action !== "CHALLENGE" || message.text !== rotationProbe) return;
  return session.hypotheses.find(h => h.status === "open" && h.cue === "scalar_add" && !h.validation &&
    session.observations.some(o => o.id === h.observation && o.question === message.question));
}

export function answerProbe(session: Session, choice: ProbeChoice): Session {
  const pending = pendingProbe(session);
  if (!pending || !Object.hasOwn(probeChoices, choice)) return session;
  const next = structuredClone(session);
  const item = next.hypotheses.find(h => h.id === pending.id)!;
  item.validation = { choice, turn: ++next.turns };
  next.messages.push({question:current(next).id, speaker:"student", text:probeChoices[choice]});
  if (choice === "larger") {
    item.status = "revised";
    item.uncertainty = "反事实判断与只加大小的预测不符，撤回先前推断。";
  } else {
    item.uncertainty = choice === "same" ? "回答与原假设相容，仍可能有其他解释。" : "后续回答不足以区分两种解释。";
  }
  log(next, "Reconstruct", item.uncertainty);
  reply(next, {action:"CONTINUE", text:item.uncertainty + " 可以继续自己的解法。"}, "rule");
  return next;
}

function recordHypothesis(session: Session, observation: Observation, result?: ModelResult) {
  const cue = cueFor(current(session), observation.answer.reasoning);
  if (!cue || !canInfer(session, cue)) return;
  const previous = session.hypotheses.filter((item) => {
    if (item.status !== "open") return false;
    const prior = session.observations.find((obs) => obs.id === item.observation);
    return questionSets[session.track].some((question) =>
      question.id === prior?.question && question.method === current(session).method);
  });
  const conflicting = previous.filter((item) => item.cue !== cue);
  if (conflicting.length > 0) {
    for (const item of conflicting) item.status = "revised";
    log(session, "Reconstruct", "同一知识点上的新表达改变了原有暂时假设");
  }
  if (previous.some((item) => item.cue === cue &&
    session.observations.find((obs) => obs.id === item.observation)?.question === observation.question)) return;
  const quote = result?.suggestion?.quote;
  const accepted = quote && observation.answer.reasoning.includes(quote) && cueFor(current(session), quote) === cue;
  session.hypotheses.push({
    id: observation.id, observation: observation.id, cue,
    quote: accepted ? quote : observation.answer.reasoning, source: accepted ? "model" : "rule",
    status:"open", uncertainty:"仅根据本题的一次明确表达，仍需用新作答核对。",
  });
}

export function submit(session: Session, raw: Answer, result?: ModelResult): Session {
  const answer = normalizeAnswer(raw);
  const question = current(session);
  if (!hasAnswer(answer) || session.state === "Complete" || (question.stage !== "guided" && lastAttempt(session))) return session;
  const options = candidates(session, answer);
  const next = structuredClone(session);
  const grade = score(question, answer);
  const earlier = lastAttempt(next);
  next.turns++;
  next.attempts.push({
    question: question.id, answer, grade, solutionSeen: next.revealed,
    independent: !next.assist && !next.revealed, reasonProvided: Boolean(answer.reasoning),
  });
  const student = [
    answer.magnitude && `数量 ${answer.magnitude}`,
    answer.reasoning, answer.unsure && `不确定：${answer.unsure}`,
  ].filter(Boolean).join(" · ") || "提交了所选选项";
  next.messages.push({ question:question.id, speaker:"student", text:student });

  if (question.stage === "pre") {
    if (next.mode === "crp") {
      const observation: Observation = { id:next.turns, question:question.id, timing:next.assist ? "after_support" : "before_support", answer, nextAction:"CONTINUE" };
      next.observations.push(observation);
      log(next, "Interpret", "记录初始回答，区分原话和暂时假设");
      next.journey.at(-1)!.observation = observation.id;
      recordHypothesis(next, observation);
    }
    reply(next, { action:"CONTINUE", text:"前测已记录，反馈会在总结页显示。可以开始引导练习。" }, "rule");
    return next;
  }
  if (question.stage === "transfer") {
    log(next, "Fade & Transfer", "已提交独立迁移题，记录规则核对结果");
    if (next.mode === "crp") {
      const observation: Observation = { id:next.turns, question:question.id, timing:next.assist ? "after_support" : "before_support", answer, nextAction:"VERIFY" };
      next.observations.push(observation);
      next.journey.at(-1)!.observation = observation.id;
    }
    reply(next, { action:"VERIFY", text: `${verified(grade)} ${question.explanation}` }, "rule");
    return next;
  }
  const suggestion = options.find((item) => item.action === result?.suggestion?.action);
  const chosen = suggestion ?? options[0];
  if (next.mode === "crp") {
    const observation: Observation = { id:next.turns, question:question.id, timing:next.assist ? "after_support" : "before_support", answer,
      nextAction:next.paused ? "VERIFY" : chosen?.action };
    next.observations.push(observation);
    log(next, earlier ? "Reconstruct" : "Interpret", earlier ? "用新作答更新当前证据" : "记录学生明确提供的依据");
    next.journey.at(-1)!.observation = observation.id;
    recordHypothesis(next, observation, result);
  }
  if (result) next.calls.push(result.call);
  if (next.paused) {
    next.paused = false;
    reply(next, { action:"VERIFY", text:verified(grade) }, "rule");
  } else if (chosen) {
    if (next.mode === "crp") log(next, chosen.action === "VERIFY" ? "Reconstruct" : "Co-Reason", chosen.action === "VERIFY" ? "核对作答，结束本轮自动干预" : `选择教学动作 ${chosen.action}`);
    const source = suggestion ? "model" : next.engine === "mock" ? "mock" : result ? "fallback" : "rule";
    reply(next, chosen, source);
    if (grade.correct === true && next.mode === "crp" && grade.method === true && grade.constraint === true && next.assist)
      reply(next, { action:"REFLECT", text:reflection }, "rule");
  }
  return next;
}

export function act(session: Session, intent: Intent): Session {
  if (session.state === "Complete") return session;
  const question = current(session);
  if (intent === "skip") return advance(session, true);
  if (question.stage !== "guided") return session;
  const next = structuredClone(session);
  next.turns++;
  if (intent === "pause") {
    next.paused = true;
    if (next.mode === "crp") log(next, "Co-Reason", "学生选择继续独立作答");
    reply(next, { action:"CONTINUE", text:"你可以继续作答，提交后只进行规则核对。" }, "rule");
  } else {
    next.paused = false;
    if (next.mode === "crp") log(next, "Co-Reason", "学生主动请求教学支持");
    const basics = {
      meaning:"场强描述每库仑正电荷受到多大的电场力，以及力的方向。",
      vector:"矢量同时有大小和方向。温度升高或降低描述的是变化，温度本身没有空间方向。",
      sum:"电场强度可以用箭头表示。同向的箭头沿同一方向累加。",
      difference:"选定一条正方向后，方向相反的箭头可以用一正一负表示。",
      pythagoras:"电场强度有方向。垂直分量可以画成直角三角形的两条直角边。",
    }[question.method];
    const help: Record<Exclude<Intent, "skip" | "pause">, Candidate> = {
      hint:{ action:"HINT", text:question.hint },
      explain:{ action:"EXPLAIN", text:basics },
      full:{ action:"EXPLAIN", text:question.explanation },
    };
    reply(next, help[intent], "rule", intent === "full");
  }
  return next;
}

export function advance(session: Session, skip = false): Session {
  if (session.state === "Complete" || (!skip && !session.revealed && !lastAttempt(session))) return session;
  const next = structuredClone(session);
  if (skip) log(next, next.state, "学生跳过当前题");
  if (current(next).stage === "transfer") {
    log(next, "Complete", "生成学习总结");
    return next;
  }
  next.index++;
  next.assist = false;
  next.revealed = false;
  next.openQuestions = 0;
  next.paused = false;
  if (current(next).stage === "transfer") log(next, "Fade & Transfer", "进入独立迁移，提交前隐藏所有教学提示");
  else log(next, "Elicit", "进入下一道引导练习");
  return next;
}

export function revise(session: Session, id: number, correction: string | null): Session {
  if (!session.hypotheses.some((item) => item.id === id)) return session;
  const next = structuredClone(session);
  next.turns++;
  if (correction === null) {
    const qid = next.observations.find(o => o.id === id)?.question;
    if (qid) next.muteInference = [...new Set([...(next.muteInference ?? []), qid])];
    next.hypotheses = next.hypotheses.filter((item) => item.id !== id);
    log(next, session.state, "学生删除了一条推断");
  } else {
    const item = next.hypotheses.find((entry) => entry.id === id)!;
    if (item.status !== "corrected") next.corrections++;
    item.status = "corrected";
    item.correction = correction.trim().slice(0, 250);
    const state = current(next).stage === "guided" && session.state !== "Complete" ? "Reconstruct" : session.state;
    log(next, state, "学生纠正了一条推断");
  }
  return next;
}

export function assessment(session: Session) {
  const first = (stage: "pre" | "transfer") => session.attempts.find((attempt) =>
    questionSets[session.track].some((question) => question.stage === stage && question.id === attempt.question));
  return { pre: first("pre"), transfer: first("transfer") };
}

export function summaryMetrics(session: Session) {
  const { pre, transfer } = assessment(session);
  const scored = session.attempts.filter((attempt) => attempt.grade.correct !== null);
  const priced = session.calls.filter((call) => call.requests > 0);
  return {
    answers: scored.length,
    correctAnswers: scored.filter((attempt) => attempt.grade.correct).length,
    independentTransfer: transfer?.independent ? transfer.grade.correct : null,
    preCorrect: pre?.grade.correct ?? null,
    rounds: session.turns, hints: session.hints,
    requests: session.calls.reduce((total, call) => total + call.requests, 0),
    costUSD: priced.length === 0 ? 0 : priced.every((call) => call.costUSD !== null)
      ? priced.reduce((total, call) => total + (call.costUSD ?? 0), 0) : null,
    userCorrections: session.corrections,
  };
}

export function observationHypothesis(item: Hypothesis) {
  return hypotheses[item.cue];
}

export function interpretationRecords(session: Session) {
  return session.observations.map((observation) => {
    const currentHypothesis = session.hypotheses.find((item) => item.observation === observation.id);
    return {
      id:observation.id,
      question:observation.question,
      observed_statement:observation.answer,
      timing:observation.timing ?? "legacy_unknown",
      inferred_hypothesis:currentHypothesis ? {
        text:observationHypothesis(currentHypothesis),
        validation:currentHypothesis.validation, status:currentHypothesis.status, source:currentHypothesis.source, correction:currentHypothesis.correction,
      } : null,
      supporting_evidence:currentHypothesis ? { observation:observation.id, quote:currentHypothesis.quote } : null,
      uncertainty:currentHypothesis?.uncertainty ?? "尚未确认。",
      next_action:observation.nextAction ?? null,
    };
  });
}
