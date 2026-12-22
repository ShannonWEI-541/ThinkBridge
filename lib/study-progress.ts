import type { Session, StudyRound } from "./crp-controller.ts";
import { findStudyTopic, studyTopics } from "./study-catalog.ts";

export function studyHistory(session: Session | null): StudyRound[] {
  if (!session) return [];
  const byRound = new Map<number, StudyRound>();
  for (const attempt of session.transfers) {
    const topic = attempt.round === session.round && findStudyTopic(session.lesson) ||
      studyTopics.find(entry => attempt.item.startsWith(entry.family));
    if (!topic || byRound.has(attempt.round)) continue;
    const answer = session.observations.find(row => row.id === attempt.observation && row.round === attempt.round && row.item === attempt.item && row.kind === "answer")?.value ?? null;
    byRound.set(attempt.round, {
      round: attempt.round, lesson: topic.id, end: "submitted",
      transfer: { item: attempt.item, independent: attempt.independent, correct: attempt.correct, answer },
    });
  }
  for (const round of session.rounds ?? []) byRound.set(round.round, round);
  return [...byRound.values()].filter(row=>session.stage!=="reflect" || row.round!==session.round).sort((left, right) => right.round - left.round);
}

export function roundStatus(round?: StudyRound): string {
  if (!round) return "还未练习";
  if (!round.transfer) return round.end === "skipped" ? "跳过了新题" : "未完成新题";
  if (round.repeat) return round.transfer.correct ? "复练答对" : "复练 · 需复核";
  if (round.transfer.independent) return round.transfer.correct ? "独立答对" : "独立作答 · 需复核";
  return round.transfer.correct ? "求助后答对" : "求助后作答 · 需复核";
}

export function recommendTopic(history: StudyRound[]) {
  const attempts = studyTopics.map(topic => ({ topic, latest: history.find(row => row.lesson === topic.id && row.transfer) }));
  const retry = attempts.find(entry => entry.latest?.transfer &&
    (!entry.latest.transfer.independent || !entry.latest.transfer.correct));
  if (retry) return { topic: retry.topic, reason: "上次需要帮助或还有错误，适合换一道题再练。" };
  const fresh = attempts.find(entry => !entry.latest);
  if (fresh) return { topic: fresh.topic, reason: "从概念判断开始，最后独立解题。" };
  const oldest = attempts.reduce((earliest, entry) => (entry.latest?.round ?? Infinity) < (earliest.latest?.round ?? Infinity) ? entry : earliest);
  return { topic: oldest.topic, reason: "所有主题都已有独立答对记录。从最久没练的主题开始巩固。" };
}

export function practiceSummary(history: StudyRound[]) {
  const independent = history.filter(round => !!round.shown && !round.repeat && round.transfer?.independent);
  return {
    topicsPracticed: new Set(history.filter(round => round.transfer).map(round => round.lesson)).size,
    independentAttempts: independent.length,
    independentPasses: independent.filter(round => round.transfer?.correct).length,
  };
}

export function studyProgressCsv(history: StudyRound[]): string {
  const rows = history.map(round => [
    round.round,
    findStudyTopic(round.lesson)?.title ?? "静电场练习",
    round.transfer?.item ?? "",
    roundStatus(round),
    round.transfer ? (round.transfer.independent ? "是" : "否") : "",
    round.transfer ? (round.transfer.correct ? "通过" : "需复核") : "未提交",
  ]);
  return "\uFEFF" + [["轮次", "主题", "题号", "练习结果", "是否独立", "规则核对"], ...rows]
    .map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\r\n");
}
