import { isObject, parseTutorReply, type Context, type TutorReply } from "./tutor-contract.ts";

export type Lease = { token: string; model: string };

async function tutorRequest(options: RequestInit): Promise<unknown> {
  try {
    const response = await fetch("/api/tutor/", { cache: "no-store", ...options });
    return await response.json();
  } catch {
    return null;
  }
}

export async function availableTutor(signal: AbortSignal): Promise<string | null> {
  const result = await tutorRequest({ signal });
  return isObject(result) && typeof result.model === "string" ? result.model : null;
}

export async function enableTutor(): Promise<Lease | null> {
  const result = await tutorRequest({
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "enable" }),
  });
  return isObject(result) && typeof result.token === "string" && typeof result.model === "string"
    ? { token: result.token, model: result.model } : null;
}

export async function disableTutor(lease: Lease): Promise<void> {
  await tutorRequest({ method: "DELETE", headers: { Authorization: `Bearer ${lease.token}` }, keepalive: true });
}

export async function requestCoach(lease: Lease, context: Context, signal: AbortSignal): Promise<TutorReply> {
  const result = await tutorRequest({
    method: "POST", headers: { Authorization: `Bearer ${lease.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ action: "coach", context }), signal,
  });
  return parseTutorReply(result) ?? { outcome: result === null ? "network" : "invalid", requests: 0 };
}
