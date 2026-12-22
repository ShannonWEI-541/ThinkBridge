export type Context = {
  lesson: "linear" | "foundations" | "perpendicular";
  stage: "concept" | "guided";
  support: 0 | 1 | 2 | 3;
  signal: "start" | "confused" | "incorrect" | "requested";
  learnerUtterance?: string;
};
export const references = ["concept","example","analogy"] as const;
export type Reference = typeof references[number];
export type TutorHelp = { hint: string; followUp: string };
const failures = ["invalid", "timeout", "network", "unavailable", "limited"] as const;
export type TutorReply =
  | (TutorHelp & { outcome: "model"; requests: 1; model: string; inputTokens?: number; outputTokens?: number })
  | { outcome: typeof failures[number]; requests: 0 | 1 };

export function isObject(value: unknown): value is Record<string,unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseContext(value: unknown): Context | null {
  if (!isObject(value) || Object.keys(value).some(key => !["lesson", "stage", "support", "signal", "learnerUtterance"].includes(key))) return null;
  const { lesson, stage, support, signal, learnerUtterance } = value;
  if (lesson !== "linear" && lesson !== "foundations" && lesson !== "perpendicular") return null;
  if (stage !== "concept" && stage !== "guided") return null;
  if (support !== 0 && support !== 1 && support !== 2 && support !== 3) return null;
  if (signal !== "start" && signal !== "confused" && signal !== "incorrect" && signal !== "requested") return null;
  const context = { lesson, stage, support, signal } satisfies Context;
  if (!Object.hasOwn(value, "learnerUtterance")) return context;
  if (typeof learnerUtterance !== "string" || learnerUtterance.length > 160 ||
      /[\p{C}<>@]|https?:|(?:\d[\s()+-]*){10,}|手机号|身份证|微信号/iu.test(learnerUtterance)) return null;
  const utterance = learnerUtterance.trim();
  return utterance ? { ...context, learnerUtterance: utterance } : context;
}

export function parseTutorHelp(value: unknown): TutorHelp | null {
  if (!isObject(value) || Object.keys(value).length !== 2) return null;
  if (typeof value.hint !== "string" || typeof value.followUp !== "string") return null;
  const hint = value.hint.trim();
  const followUp = value.followUp.trim();
  if (!hint || hint.length > 150 || followUp.length > 100 || !/^[^？?]+[？?]$/u.test(followUp)) return null;
  if (/[\p{C}<>@]|https?:/iu.test(hint + followUp)) return null;
  return { hint, followUp };
}

export function readTokenCount(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

export function parseTutorReply(value: unknown): TutorReply | null {
  if (!isObject(value) || (value.requests !== 0 && value.requests !== 1)) return null;
  const failure = failures.find(outcome => outcome === value.outcome);
  if (failure) return { outcome: failure, requests: value.requests };
  if (value.outcome !== "model" || value.requests !== 1 || typeof value.model !== "string" || !value.model.trim()) return null;
  const help = parseTutorHelp({ hint: value.hint, followUp: value.followUp });
  return help && {
    ...help, outcome: "model", requests: 1, model: value.model,
    inputTokens: readTokenCount(value.inputTokens), outputTokens: readTokenCount(value.outputTokens),
  };
}
