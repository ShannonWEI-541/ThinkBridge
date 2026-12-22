import type { Session } from "./crp-controller.ts";
import { findStudyTopic } from "./study-catalog.ts";
import { studyHistory } from "./study-progress.ts";
import { lookup as getQuestion, academy as physicsAdapter } from "./curriculum.ts";
import { isObject } from "./tutor-contract.ts";

export const activeStorageKey = "thinkbridge.crp-active/1";
const stages = [
  "welcome",
  "own",
  "diagnostic",
  "concept",
  "guided",
  "fade",
  "transfer",
  "reflect",
  "review",
  "summary",
];
const goals = ["own", "basics", "diagnostic", "recommend"];
const observationKinds = ["choice", "answer", "remark", "confusion", "control"];
const decisions = ["open", "withdrawn", "superseded"];
const modelOutcomes = ["model", "invalid", "mock", "timeout", "network", "unavailable", "limited"];

export type ActiveSnapshot = { raw: string | null; session: Session | null };

function counter(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function choice(values: string[], value: unknown) {
  return typeof value === "string" && values.includes(value);
}

function evidence(value: unknown) {
  return isObject(value) && counter(value.observation) && typeof value.quote === "string";
}

function isRound(value: unknown) {
  if (
    !isObject(value) ||
    !counter(value.round) ||
    value.round === 0 ||
    !findStudyTopic(value.lesson) ||
    !choice(["submitted", "skipped", "stopped"], value.end)
  )
    return false;
  if (value.method !== undefined && (!counter(value.method) || value.method > 2)) return false;
  if (
    (value.shown !== undefined && !counter(value.shown)) ||
    (value.repeat !== undefined && typeof value.repeat !== "boolean")
  )
    return false;
  if (value.end !== "submitted") return value.transfer === null;
  const transfer = value.transfer;
  return (
    isObject(transfer) &&
    typeof transfer.item === "string" &&
    validItem(transfer.item, value.lesson) &&
    typeof transfer.independent === "boolean" &&
    typeof transfer.correct === "boolean" &&
    (transfer.answer === null || typeof transfer.answer === "string")
  );
}

function validItem(item: string, lesson?: unknown) {
  const topic = findStudyTopic(lesson);
  return !!getQuestion(item) && (!topic || item.startsWith(topic.family));
}

export function restoreActive(raw: string | null): Session | null {
  if (!raw) return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (
      !isObject(data) ||
      data.schema !== "crp-active/1" ||
      !choice(stages, data.stage) ||
      (data.lesson !== null && !findStudyTopic(data.lesson)) ||
      (data.goal !== null && !choice(goals, data.goal)) ||
      (data.closed !== null && !choice(["complete", "stopped"], data.closed)) ||
      (data.owned !== undefined && typeof data.owned !== "string") ||
      !["round", "support", "serial"].every((key) => counter(data[key])) ||
      typeof data.notice !== "string" ||
      typeof data.revealed !== "boolean" ||
      typeof data.assisted !== "boolean"
    )
      return null;
    if (
      !Array.isArray(data.observations) ||
      !data.observations.every(
        (row: unknown) =>
          isObject(row) &&
          counter(row.id) &&
          counter(row.round) &&
          choice(stages, row.stage) &&
          choice(observationKinds, row.kind) &&
          typeof row.value === "string",
      )
    )
      return null;
    if (
      !Array.isArray(data.hypotheses) ||
      !data.hypotheses.every(
        (row: unknown) =>
          isObject(row) &&
          counter(row.id) &&
          counter(row.round) &&
          typeof row.signal === "string" &&
          typeof row.claim === "string" &&
          typeof row.uncertainty === "string" &&
          choice(decisions, row.status) &&
          evidence(row.evidence) &&
          (row.correction === undefined || typeof row.correction === "string") &&
          (row.revision === undefined || evidence(row.revision)),
      )
    )
      return null;
    if (
      !Array.isArray(data.transfers) ||
      !data.transfers.every(
        (row: unknown) =>
          isObject(row) &&
          counter(row.round) &&
          counter(row.observation) &&
          typeof row.item === "string" &&
          validItem(row.item) &&
          typeof row.independent === "boolean" &&
          typeof row.correct === "boolean",
      )
    )
      return null;
    if (!Array.isArray(data.muted) || !data.muted.every((value: unknown) => typeof value === "string"))
      return null;
    if (
      !Array.isArray(data.agent) ||
      !data.agent.every(
        (row: unknown) =>
          isObject(row) &&
          counter(row.round) &&
          counter(row.observation) &&
          counter(row.requests) &&
          choice(modelOutcomes, row.outcome),
      )
    )
      return null;
    if (data.rounds !== undefined && (!Array.isArray(data.rounds) || !data.rounds.every(isRound))) return null;
    if (
      data.seen !== undefined &&
      (!Array.isArray(data.seen) ||
        !data.seen.every(
          (x: unknown) =>
            isObject(x) &&
            counter(x.round) &&
            counter(x.shown) &&
            typeof x.item === "string" &&
            validItem(x.item) &&
            typeof x.repeat === "boolean",
        ))
    )
      return null;
    if (
      data.editedMemory !== undefined &&
      (!Array.isArray(data.editedMemory) || !data.editedMemory.every((x) => typeof x === "string"))
    )
      return null;
    if (data.goalText !== undefined && typeof data.goalText !== "string") return null;
    if (
      data.memories !== undefined &&
      (!isObject(data.memories) ||
        Object.values(data.memories).some((x) => x !== null && typeof x !== "string"))
    )
      return null;
    if (
      data.dialogue !== undefined &&
      (!Array.isArray(data.dialogue) ||
        !data.dialogue.every(
          (x: unknown) => isObject(x) && choice(["user", "assistant"], x.role) && typeof x.text === "string",
        ))
    )
      return null;
    if (data.lastCoach !== undefined && (!isObject(data.lastCoach) || typeof data.lastCoach.text !== "string"))
      return null;
    if (
      Array.isArray(data.rounds) &&
      data.rounds.some(
        (x: unknown) => isObject(x) && x.reasoning !== undefined && typeof x.reasoning !== "string",
      )
    )
      return null;
    if (
      data.events !== undefined &&
      (!Array.isArray(data.events) ||
        data.events.length > 800 ||
        !data.events.every(
          (e) =>
            isObject(e) &&
            counter(e.id) &&
            counter(e.at) &&
            counter(e.round) &&
            choice(stages, e.stage) &&
            typeof e.action === "string",
        ))
    )
      return null;
    if (
      data.dialogue !== undefined &&
      Array.isArray(data.dialogue) &&
      (data.dialogue.length > 12 || data.dialogue.some((e) => e.text.length > 6000))
    )
      return null;
    const session = data as Session;
    const rows = session.rounds ?? [],
      seen = session.seen ?? [];
    if (
      new Set(rows.map((r) => r.round)).size !== rows.length ||
      new Set(seen.map((e) => e.round)).size !== seen.length
    )
      return null;
    if (seen.some((e) => e.round > session.round || getQuestion(e.item)?.stage !== "transfer")) return null;
    if (rows.some((r) => r.transfer && getQuestion(r.transfer.item)?.stage !== "transfer")) return null;
    if (
      session.stage === "reflect" &&
      !rows.find((r) => r.round === session.round && r.transfer?.item === session.newItem)
    )
      return null;
    if (session.stage === "transfer" && rows.some((r) => r.round === session.round)) return null;
    for (const row of rows) {
      if (!row.shown) continue;
      const exposure = seen.find((e) => e.round === row.round);
      if (!exposure || exposure.shown !== row.shown || exposure.repeat !== row.repeat) return null;
      if (
        row.transfer &&
        (row.transfer.item !== exposure.item ||
          row.transfer.independent === !!(exposure.helped || exposure.revealed))
      )
        return null;
    }
    if (
      ["concept", "guided", "fade", "transfer", "reflect", "review"].includes(session.stage) &&
      !session.lesson
    )
      return null;
    if (session.lesson && !physicsAdapter.lesson(session.lesson, session.owned)) return null;
    if (session.stage === "transfer" && session.lesson && !session.newItem)
      session.newItem = physicsAdapter.lesson(session.lesson, session.owned)?.transfer;
    if (
      session.newItem !== undefined &&
      (!session.lesson ||
        typeof session.newItem !== "string" ||
        !validItem(session.newItem, session.lesson) ||
        getQuestion(session.newItem)?.stage !== "transfer")
    )
      return null;
    if (
      session.rounds?.some((entry) => entry.round > session.round) ||
      session.transfers.some((entry) => entry.round > session.round || entry.round < 1)
    )
      return null;
    // Preserve v1 attempts before the legacy rolling observation/transfer buffers evict them.
    if (!session.rounds && session.transfers.length) session.rounds = studyHistory(session).reverse();
    return session;
  } catch {
    return null;
  }
}

export function loadActive() {
  return readActiveSnapshot().session;
}

export function readActiveSnapshot(): ActiveSnapshot {
  const raw = localStorage.getItem(activeStorageKey);
  return { raw, session: restoreActive(raw) };
}

export function writeActive(session: Session | null, expected: string | null) {
  const previous = localStorage.getItem(activeStorageKey);
  if (previous !== expected)
    return { saved: false as const, snapshot: { raw: previous, session: restoreActive(previous) } };
  const raw = session ? JSON.stringify(session) : null;
  if (raw === null) localStorage.removeItem(activeStorageKey);
  else localStorage.setItem(activeStorageKey, raw);
  return { saved: true as const, raw };
}

export function parseActiveBackup(raw: string): Session | null {
  try {
    const backup: unknown = JSON.parse(raw);
    if (isObject(backup) && backup.source === "active-crp")
      return restoreActive(JSON.stringify(backup.session));
    return restoreActive(raw);
  } catch {
    return null;
  }
}

export function exportActive(session: Session) {
  const json = JSON.stringify({ version: "1.0.0", source: "active-crp", session }, null, 2);
  downloadStudyFile(json, "application/json", "ThinkBridge-CRP-session.json");
}

export function downloadStudyFile(contents: string, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
