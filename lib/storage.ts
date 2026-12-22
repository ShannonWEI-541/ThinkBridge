import { RELEASE, type Mode } from "./contracts.ts";
import { hypotheses } from "./evidence.ts";
import { DATASET, emptyAnswer, questionSets } from "./questions.ts";
import { probeChoices, type Session } from "./session.ts";

export function key(mode: Mode) {
  return `thinkbridge.session.${RELEASE.record}.${mode}`;
}

type Row = Record<string, unknown>;
const object = (v:unknown):v is Row => typeof v === "object" && v !== null && !Array.isArray(v);
const int = (v:unknown) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const answer = (v:unknown) => object(v) && Object.keys(emptyAnswer).every(f => typeof v[f] === "string");
const states = ["Elicit","Interpret","Co-Reason","Reconstruct","Fade & Transfer","Complete"];
const rows = (v:unknown, valid:(r:Row)=>boolean) => Array.isArray(v) && v.every(r=>object(r) && valid(r));
const grade = (v:unknown) => object(v) && ["correct","method","constraint","direction","magnitude"].every(f=>v[f]===null || typeof v[f]==="boolean");

export function restore(raw: string | null, mode: Mode): Session | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    if (!object(v) || !object(v.version) || v.version.record !== RELEASE.record ||
        typeof v.version.protocol !== "string" || typeof v.version.prompts !== "string" ||
        v.mode !== mode || v.dataset !== DATASET || !int(v.track) || !int(v.index) ||
        !questionSets[Number(v.track)]?.[Number(v.index)] || !["mock","external"].includes(String(v.engine)) ||
        !states.includes(String(v.state)) || !["turns","hints","corrections","openQuestions"].every(k=>int(v[k])) ||
        !["assist","revealed","paused"].every(k=>typeof v[k]==="boolean") ||
        (v.model !== null && typeof v.model !== "string")) return null;
    if (!rows(v.observations,r=>int(r.id) && typeof r.question==="string" && answer(r.answer)) ||
        !rows(v.attempts,r=>typeof r.question==="string" && answer(r.answer) && grade(r.grade)) ||
        !rows(v.hypotheses,r=>int(r.id) && int(r.observation) && Object.hasOwn(hypotheses,String(r.cue)) &&
          typeof r.quote==="string" && typeof r.uncertainty==="string" && ["open","corrected","revised"].includes(String(r.status)) &&
          (r.correction===undefined || typeof r.correction==="string") &&
          (r.validation===undefined || object(r.validation) && Object.hasOwn(probeChoices,String(r.validation.choice)) && int(r.validation.turn))) ||
        !rows(v.messages,r=>typeof r.question==="string" && typeof r.text==="string" && ["student","tutor"].includes(String(r.speaker))) ||
        !rows(v.journey,r=>typeof r.question==="string" && typeof r.text==="string" && states.includes(String(r.state))) ||
        !rows(v.calls,r=>int(r.requests) && (r.costUSD===null || typeof r.costUSD==="number")) ||
        (v.muteInference!==undefined && !(Array.isArray(v.muteInference) && v.muteInference.every(q=>typeof q==="string")))) return null;
    const session = v as unknown as Session;
    if (session.version.protocol !== RELEASE.protocol && session.state !== "Complete") {
      session.resumedFrom ??= {protocol:session.version.protocol,prompts:session.version.prompts,afterTurn:session.turns};
      session.version=RELEASE;
    }
    return session;
  } catch { return null; }
}
