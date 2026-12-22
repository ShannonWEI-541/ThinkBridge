export type Goal = "own" | "basics" | "diagnostic" | "recommend";
export type Stage =
  | "welcome"
  | "own"
  | "diagnostic"
  | "concept"
  | "guided"
  | "fade"
  | "transfer"
  | "reflect"
  | "review"
  | "summary";
export type Choice = { id: string; label: string };
export type ChoiceTurn = { prompt: string; options: Choice[] };
export type Verdict = { correct: boolean; note: string; signal?: string; disconfirms?: string };
export type Observation = {
  id: number;
  at?: number;
  round: number;
  stage: Stage;
  kind: "choice" | "answer" | "remark" | "confusion" | "control";
  value: string;
  correct?: boolean;
  item?: string;
};
export type Hypothesis = {
  id: number;
  round: number;
  signal: string;
  claim: string;
  evidence: { observation: number; quote: string };
  uncertainty: string;
  status: "open" | "withdrawn" | "superseded";
  correction?: string;
  revision?: { observation: number; quote: string };
};
export type Transfer = {
  round: number;
  item: string;
  observation: number;
  correct: boolean;
  independent: boolean;
};
export type Exposure = {
  item: string;
  round: number;
  shown: number;
  repeat: boolean;
  version: number;
  helped?: boolean;
  revealed?: boolean;
  linked?: number;
  pending?: boolean;
};
export type StudyRound = {
  reasoning?: string;
  method?: number;
  repeat?: boolean;
  shown?: number;
  round: number;
  lesson: string;
  end: "submitted" | "skipped" | "stopped";
  transfer: { item: string; correct: boolean; independent: boolean; answer: string | null } | null;
};
export type Lesson = { title: string; guided: string; fade: string; transfer: string; owned?: string };
export type Event =
  | { type: "REFLECT"; value: string; method?: number }
  | { type: "RETRY_TRANSFER" }
  | { type: "SELECT_GOAL"; goal: Goal }
  | { type: "SELECT_LESSON"; lesson: string }
  | { type: "START"; lesson: string; owned?: string }
  | { type: "ANSWER" | "CHECK_STEP"; value: string }
  | { type: "CONTINUE" | "CONFUSED" | "HINT" | "EXPLAIN" | "REVEAL" | "SKIP" | "STOP" | "CHANGE_GOAL" }
  | { type: "CORRECT_HYPOTHESIS"; id: number; value: string }
  | { type: "DELETE_HYPOTHESIS"; id: number };

export type Adapter = {
  chooseTransfer?: (lesson: string, session: Session, owned?: string) => string;
  recommend: string;
  basics: string;
  lesson: (id: string, owned?: string) => Lesson | null;
  diagnostic: (value: string) => { lesson: string; verdict: Verdict; label: string } | null;
  concept: (lesson: string, support: number, value: string) => (Verdict & { label: string }) | null;
  grade: (item: string, value: string, owned?: string) => Verdict | null;
  hypothesis: (signal: string) => { claim: string; uncertainty: string } | null;
};

export type Session = {
  schema: "crp-active/1";
  stage: Stage;
  goal: Goal | null;
  lesson: string | null;
  owned?: string;
  round: number;
  support: number;
  assisted: boolean;
  revealed: boolean;
  closed: "complete" | "stopped" | null;
  notice: string;
  serial: number;
  observations: Observation[];
  hypotheses: Hypothesis[];
  muted: string[];
  transfers: Transfer[];
  agent: AgentTrace[];
  rounds?: StudyRound[];
  newItem?: string;
  seen?: Exposure[];
  goalText?: string;
  memories?: Record<string, string | null>;
  editedMemory?: string[];
  dialogue?: { role: "user" | "assistant"; text: string }[];
  lastCoach?: { round: number; stage: Stage; text: string };
  events?: { id: number; round: number; stage: Stage; action: Event["type"]; at: number }[];
};
export type AgentTrace = {
  round: number;
  observation: number;
  outcome: "model" | "invalid" | "mock" | "timeout" | "network" | "unavailable" | "limited";
  requests: number;
  model?: string;
  inputTokens?: number;
  outputTokens?: number;
  costUSD?: number;
  text?: string;
};

export function createSession(): Session {
  return {
    schema: "crp-active/1",
    stage: "welcome",
    goal: null,
    lesson: null,
    round: 0,
    support: 0,
    assisted: false,
    revealed: false,
    closed: null,
    notice: "",
    serial: 0,
    observations: [],
    hypotheses: [],
    muted: [],
    transfers: [],
    agent: [],
  };
}

export function activeItem(session: Session, adapter: Adapter): string | null {
  const lesson = session.lesson && adapter.lesson(session.lesson, session.owned);
  if (!lesson) return null;
  if (session.stage === "guided") return lesson.guided;
  if (session.stage === "fade") return lesson.fade;
  if (session.stage === "transfer" || session.stage === "reflect" || session.stage === "review")
    return session.newItem ?? lesson.transfer;
  return null;
}

function log(
  session: Session,
  kind: Observation["kind"],
  value: string,
  correct?: boolean,
  item?: string,
): Session {
  const id = session.serial + 1;
  return {
    ...session,
    serial: id,
    observations: [
      ...session.observations,
      { id, at: Date.now(), round: session.round, stage: session.stage, kind, value, correct, item },
    ].slice(-120),
    hypotheses: session.hypotheses.filter((row) => row.evidence.observation > id - 120),
  };
}

function infer(session: Session, verdict: Verdict, adapter: Adapter): Session {
  const evidence = session.observations.at(-1)!;
  const reference = { observation: evidence.id, quote: evidence.value };
  if (verdict.disconfirms) {
    return {
      ...session,
      hypotheses: session.hypotheses.map((row) =>
        row.round === session.round && row.status === "open" && row.signal === verdict.disconfirms
          ? { ...row, status: "superseded", revision: reference }
          : row,
      ),
    };
  }
  const signal = verdict.signal;
  const judgment = signal && adapter.hypothesis(signal);
  if (
    !signal ||
    !judgment ||
    session.muted.includes(`${session.round}:${signal}`) ||
    session.hypotheses.some((row) => row.round === session.round && row.signal === signal)
  )
    return session;
  return {
    ...session,
    hypotheses: [
      ...session.hypotheses,
      { id: evidence.id, round: session.round, signal, ...judgment, status: "open", evidence: reference },
    ],
  };
}

function start(session: Session, lessonID: string, adapter: Adapter, owned?: string): Session {
  const lesson = adapter.lesson(lessonID, owned);
  if (!lesson) return session;
  const newItem = adapter.chooseTransfer?.(lessonID, session, owned) ?? lesson.transfer;
  return {
    ...session,
    newItem,
    stage: "concept",
    lesson: lessonID,
    owned: lesson.owned,
    closed: null,
    support: 0,
    notice: "",
    assisted: false,
    revealed: false,
  };
}

function advance(session: Session, stage: Stage, notice = ""): Session {
  return { ...session, stage, notice, support: 0, revealed: false, assisted: false };
}

function saveRound(session: Session, end: StudyRound["end"]): Session {
  const { round, lesson, rounds = [] } = session;
  if (!lesson || round === 0 || rounds.some((entry) => entry.round === round)) return session;
  const attempt = session.transfers.find((entry) => entry.round === round);
  const answer =
    attempt &&
    session.observations.find((entry) => entry.id === attempt.observation && entry.round === round)?.value;
  const transfer = attempt
    ? {
        item: attempt.item,
        correct: attempt.correct,
        independent: attempt.independent,
        answer: answer ?? null,
      }
    : null;
  const display = session.seen?.find((row) => row.round === round);
  return {
    ...session,
    rounds: [
      ...rounds,
      {
        round,
        lesson,
        repeat: display?.repeat,
        shown: display?.shown,
        end: transfer ? "submitted" : end,
        transfer,
      },
    ],
  };
}

function answer(session: Session, value: string, adapter: Adapter): Session {
  if (!value) return session;
  if (session.stage === "diagnostic") {
    const diagnostic = adapter.diagnostic(value);
    if (!diagnostic) return { ...session, notice: "请选择最符合你判断的一项。" };
    const seen = infer(
      log(session, "choice", diagnostic.label, diagnostic.verdict.correct),
      diagnostic.verdict,
      adapter,
    );
    return { ...start(seen, diagnostic.lesson, adapter), notice: diagnostic.verdict.note };
  }
  if (session.stage === "concept") {
    const verdict = adapter.concept(session.lesson!, session.support, value);
    if (!verdict)
      return {
        ...log(session, "remark", value),
        support: session.support + 1,
        notice: "我记下了你的想法。我们换一个角度，再做这个判断。",
      };
    const seen = infer(log(session, "choice", verdict.label, verdict.correct), verdict, adapter);
    if (verdict.correct) return advance(seen, "guided", verdict.note);
    return { ...seen, support: session.support + 1, notice: verdict.note };
  }
  if (!["guided", "fade", "transfer"].includes(session.stage)) return session;
  const item = activeItem(session, adapter);
  if (!item) return session;
  const verdict = adapter.grade(item, value, session.owned);
  if (!verdict) {
    if (session.stage === "guided" && !/^\s*[+\d０-９]/u.test(value))
      return {
        ...log(session, "remark", value, undefined, item),
        support: session.support + 1,
        notice: "我记下了这一步的想法。我们先看看怎样继续。",
      };
    const format =
      session.lesson === "functions"
        ? "请写数值或分数，例如 1/2。"
        : session.lesson === "moles"
          ? "请写数值和单位，例如 0.2 mol。"
          : "请写大小和方向，例如 2 向西。";
    return {
      ...session,
      seen: session.seen?.map((row) => (row.round === session.round ? { ...row, pending: true } : row)),
      notice: "待核对 · " + format,
    };
  }
  const seen = log(session, "answer", value, verdict.correct, item);
  if (session.stage === "transfer") {
    return saveRound(
      {
        ...advance(seen, "reflect"),
        seen: seen.seen?.map((x) => (x.round === session.round ? { ...x, pending: false } : x)),
        transfers: [
          ...session.transfers,
          {
            round: session.round,
            item,
            observation: seen.serial,
            correct: verdict.correct,
            independent: !session.assisted,
          },
        ].slice(-32),
      },
      "submitted",
    );
  }
  if (!verdict.correct)
    return { ...infer(seen, verdict, adapter), support: session.support + 1, notice: verdict.note };
  return advance(infer(seen, verdict, adapter), session.stage === "guided" ? "fade" : "transfer", verdict.note);
}

export function transition(session: Session, event: Event, adapter: Adapter): Session {
  const updated = applyEvent(session, event, adapter);
  if (updated === session) return session;
  const events = session.events ?? [];
  const entry = {
    id: (events.at(-1)?.id ?? 0) + 1,
    round: updated.round,
    stage: updated.stage,
    action: event.type,
    at: Date.now(),
  };
  return { ...updated, events: [...events.slice(-799), entry] };
}

function applyEvent(session: Session, event: Event, adapter: Adapter): Session {
  if (session.stage === "reflect") {
    if (event.type !== "REFLECT" && event.type !== "SKIP") return session;
    const reasoning = event.type === "REFLECT" ? event.value.trim().slice(0, 360) : "";
    const row = session.rounds?.find((row) => row.round === session.round);
    const result = row?.transfer;
    const feedback = result?.answer && adapter.grade(result.item, result.answer)?.note;
    const topic = session.lesson!;
    const rows = session.rounds?.filter((r) => r.lesson === topic && r.transfer) ?? [];
    const fresh = rows.filter((r) => r.shown && !r.repeat && r.transfer?.independent);
    const helps = rows.filter((r) => !r.transfer?.independent).length;
    const misses = rows.filter((r) => !r.transfer?.correct).length;
    const memo =
      "初见新题独立提交 " +
      fresh.length +
      " 次，答对 " +
      fresh.filter((r) => r.transfer?.correct).length +
      " 次。共 " +
      helps +
      " 次在检测中求助，" +
      misses +
      " 次需复核。" +
      (result?.correct ? "建议换个情境再试。" : feedback || "建议重新核对条件。");
    const memories =
      session.memories?.[topic] === null || session.editedMemory?.includes(topic)
        ? session.memories
        : { ...session.memories, [topic]: memo };
    return {
      ...advance(session, "review", feedback || "已核对首次作答。"),
      memories,
      rounds: session.rounds?.map((r) =>
        r.round === session.round
          ? { ...r, reasoning, method: event.type === "REFLECT" ? event.method : undefined }
          : r,
      ),
    };
  }
  const next = step(session, event, adapter);
  if (next === session) return session;
  if (next.stage === "transfer") {
    const item = activeItem(next, adapter);
    if (!item) return next;
    const history = next.seen ?? [];
    const current = history.find((row) => row.round === next.round);
    const display: Exposure = current ?? {
      item,
      round: next.round,
      version: 1,
      shown: Date.now(),
      linked: event.type === "RETRY_TRANSFER" ? session.round : undefined,
      repeat:
        history.some((row) => row.item === item) ||
        next.transfers.some((row) => row.item === item) ||
        !!next.rounds?.some((row) => row.transfer?.item === item),
    };
    return {
      ...next,
      seen: [
        ...history.filter((row) => row.round !== next.round),
        { ...display, helped: next.assisted, revealed: next.revealed },
      ],
    };
  }
  return next;
}

function step(session: Session, event: Event, adapter: Adapter): Session {
  if (event.type === "REFLECT") return session;
  switch (event.type) {
    case "SELECT_GOAL": {
      if (session.stage !== "welcome") return session;
      const next = { ...session, goal: event.goal, round: session.round + 1, notice: "", closed: null };
      if (event.goal === "own" || event.goal === "diagnostic") return { ...next, stage: event.goal };
      return start(next, event.goal === "basics" ? adapter.basics : adapter.recommend, adapter);
    }
    case "RETRY_TRANSFER": {
      if (
        session.stage !== "summary" ||
        !session.lesson ||
        !session.transfers.some((attempt) => attempt.round === session.round)
      )
        return session;
      const next = start({ ...session, goal: "recommend", round: session.round + 1 }, session.lesson, adapter);
      return advance(next, "transfer", "同类自测 · 这一次直接试题，提交后再看解法。");
    }
    case "SELECT_LESSON": {
      if (!adapter.lesson(event.lesson)) return session;
      const previous =
        session.stage === "welcome" || session.stage === "summary" ? session : saveRound(session, "stopped");
      return start({ ...previous, goal: "recommend", round: session.round + 1 }, event.lesson, adapter);
    }
    case "START":
      return session.stage === "own" ? start(session, event.lesson, adapter, event.owned) : session;
    case "ANSWER":
      return answer(session, event.value.trim().slice(0, 240), adapter);
    case "CHECK_STEP": {
      if (session.stage !== "guided" || session.support < 3) return session;
      const verdict = adapter.concept(session.lesson!, session.support, event.value.trim().slice(0, 240));
      if (!verdict)
        return {
          ...log(session, "remark", event.value.trim().slice(0, 240)),
          support: session.support + 1,
          notice: "我记下了这一步的想法。",
        };
      const seen = infer(log(session, "choice", verdict.label, verdict.correct), verdict, adapter);
      return { ...seen, support: verdict.correct ? 0 : session.support, notice: verdict.note };
    }
    case "CORRECT_HYPOTHESIS": {
      const value = event.value.trim().slice(0, 240);
      if (!value) return session;
      return {
        ...session,
        hypotheses: session.hypotheses.map((row) =>
          row.id === event.id ? { ...row, status: "withdrawn", correction: value } : row,
        ),
      };
    }
    case "DELETE_HYPOTHESIS": {
      const deleted = session.hypotheses.find((row) => row.id === event.id);
      if (!deleted) return session;
      return {
        ...session,
        hypotheses: session.hypotheses.filter((row) => row.id !== event.id),
        muted: [...session.muted, `${deleted.round}:${deleted.signal}`].slice(-60),
      };
    }
    case "CHANGE_GOAL": {
      const previous = session.stage === "summary" ? session : saveRound(session, "stopped");
      return {
        ...advance(previous, "welcome"),
        goal: null,
        lesson: null,
        newItem: undefined,
        owned: undefined,
        closed: null,
      };
    }
    case "STOP":
      return saveRound(
        { ...advance(log(session, "control", "STOP"), "summary"), closed: "stopped" },
        "stopped",
      );
    case "CONTINUE":
      if (session.stage === "review") return { ...advance(session, "summary"), closed: "complete" };
      if (session.stage === "concept") return advance(log(session, "control", "CONTINUE"), "guided");
      return session;
    case "SKIP": {
      const seen = log(session, "control", "SKIP");
      if (session.stage === "diagnostic") return start(seen, adapter.recommend, adapter);
      if (session.stage === "concept") return advance(seen, "guided", "已跳过概念检查。");
      if (session.stage === "guided") return advance(seen, "fade", "已跳过带练。");
      if (session.stage === "fade") return advance(seen, "transfer", "已跳过巩固题。");
      if (session.stage === "transfer")
        return saveRound({ ...advance(seen, "summary", "已跳过迁移题。"), closed: "complete" }, "skipped");
      if (session.stage === "review") return { ...advance(seen, "summary"), closed: "complete" };
      return session;
    }
    case "CONFUSED":
    case "HINT":
    case "EXPLAIN":
    case "REVEAL": {
      if (session.stage === "diagnostic")
        return start(log(session, "confusion", event.type), adapter.basics, adapter);
      if (!["concept", "guided", "fade", "transfer"].includes(session.stage)) return session;
      const seen = log(session, event.type === "CONFUSED" ? "confusion" : "control", event.type);
      return {
        ...seen,
        assisted: true,
        support: session.support + 1,
        revealed: session.revealed || event.type === "REVEAL",
        notice: session.stage === "transfer" ? "你已请求协助，本题会记为辅助练习。" : "",
      };
    }
  }
}

export function inspectSession(session: Session) {
  const observations = session.observations.filter((row) => row.round === session.round);
  const transfer = session.transfers.find((row) => row.round === session.round) ?? null;
  return {
    observations: observations.length,
    checkedAnswers: observations.filter((row) => row.kind === "answer").length,
    correctAnswers: observations.filter((row) => row.kind === "answer" && row.correct).length,
    supportRequests: observations.filter(
      (row) => row.kind === "confusion" || ["HINT", "EXPLAIN", "REVEAL"].includes(row.value),
    ).length,
    openHypotheses: session.hypotheses.filter((row) => row.round === session.round && row.status === "open")
      .length,
    firstTransfer: transfer,
    firstIndependentTransfer:
      session.transfers.find((row) => row.round === session.round && row.independent) ?? null,
  };
}
