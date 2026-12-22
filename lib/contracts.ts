export const RELEASE = { protocol: "crp/0.2.0", prompts: "tutor/0.2.0", record: 1 } as const;
export const actions = ["ASK","HINT","CHALLENGE","EXPLAIN","CONTINUE","VERIFY","REFLECT"] as const;
export type Action = typeof actions[number];
export type Mode = "standard" | "socratic" | "crp";
export const modeNames = { standard:"G0 · 标准家教", socratic:"G1 · 固定提问", crp:"G2 · 认知共建" } as const;
export type Engine = "mock" | "external";
export type Candidate = { action: Action; text: string };
export type Suggestion = { action: Action; quote: string | null };

export function parseSuggestion(value: unknown, allowed: Action[], reasoning: string): Suggestion | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const item = value as Record<string, unknown>;
  if (Object.keys(item).length !== 2 || !allowed.includes(item.action as Action)) return null;
  if (item.quote !== null && (
    typeof item.quote !== "string" || item.quote.trim().length < 2 ||
    item.quote.length > 160 || !reasoning.includes(item.quote)
  )) return null;
  return { action: item.action as Action, quote: item.quote as string | null };
}

export type Call = {
  outcome: "model" | "unavailable" | "invalid" | "timeout" | "limited" | "network";
  requests: number; inputTokens: number | null; outputTokens: number | null; costUSD: number | null;
};
export type ModelResult = { suggestion: Suggestion | null; call: Call };

export function failedCall(outcome: Call["outcome"], requests = 0): ModelResult {
  return { suggestion: null, call: { outcome, requests, inputTokens:null, outputTokens:null, costUSD:null } };
}
