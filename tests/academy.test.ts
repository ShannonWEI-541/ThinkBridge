import { test } from "node:test";
import assert from "node:assert/strict";
import { createSession, transition, type Event, type Session } from "../lib/crp-controller.ts";
import { academy } from "../lib/curriculum.ts";
import { studyHistory, practiceSummary } from "../lib/study-progress.ts";
import { parseActiveBackup } from "../lib/active-storage.ts";
import { methodCheck, methodFeedback } from "../lib/reasoning.ts";

const move = (s: Session, e: Event) => transition(s, e, academy);
function sample(s: Session, id: string) {
  s = move(s, { type: "SELECT_LESSON", lesson: id });
  for (let i = 0; i < 3; i++) s = move(s, { type: "SKIP" });
  assert.equal(s.stage, "transfer");
  return s;
}
test("equivalent expressions, missing units, wrong units and signed axes", () => {
  for (const [item, answer] of [
    ["M03", "1/2"],
    ["M03", "０．５"],
    ["C03", "500 mmol"],
    ["C03", "1/2 摩尔"],
    ["L04", "−5 N/C"],
    ["L05", "-7"],
  ])
    assert.equal(academy.grade(item, answer)?.correct, true);
  for (const [item, answer] of [
    ["M03", "1/0"],
    ["M03", ""],
    ["C03", "500"],
    ["L04", "5"],
    ["C03", "?"],
  ])
    assert.equal(academy.grade(item, answer), null);
  assert.equal(academy.grade("C03", "0.5 g")?.correct, false);
  assert.equal(academy.grade("L05", "+7")?.correct, false);
});
test("locked answer and optional method check survive reload without exposing results", () => {
  let s = sample(createSession(), "functions");
  s = move(s, { type: "ANSWER", value: "1/2" });
  s = parseActiveBackup(JSON.stringify(s))!;
  assert.equal(s.stage, "reflect");
  assert.deepEqual(studyHistory(s), []);
  for (const event of [
    { type: "REVEAL" },
    { type: "ANSWER", value: "0" },
    { type: "SELECT_LESSON", lesson: "moles" },
  ] as const)
    assert.equal(move(s, event), s);
  const check = methodCheck(s.newItem!)!;
  const reviewed = move(s, { type: "REFLECT", value: "先代入", method: (check.index + 1) % 3 });
  assert.equal(studyHistory(reviewed)[0].transfer?.correct, true);
  assert.match(methodFeedback(studyHistory(reviewed)[0]), /复核/);
  assert.equal(studyHistory(move(s, { type: "SKIP" }))[0].transfer?.correct, true);
});
test("revealed or skipped questions are never new again, pending entries are not failures", () => {
  let s = createSession();
  for (let i = 0; i < 5; i++) {
    s = sample(s, "moles");
    assert.equal(s.seen?.at(-1)?.repeat, false);
    s = move(s, { type: "ANSWER", value: "1" });
    assert.equal(s.seen?.at(-1)?.pending, true);
    s = move(move(s, { type: "REVEAL" }), { type: "SKIP" });
  }
  s = sample(s, "moles");
  assert.equal(s.seen?.at(-1)?.repeat, true);
  s = move(move(s, { type: "ANSWER", value: "0.5 mol" }), { type: "SKIP" });
  assert.equal(practiceSummary(studyHistory(s)).independentAttempts, 0);
  assert.equal(studyHistory(s).filter((r) => r.transfer).length, 1);
});
test("edited and deleted memory remains under student control", () => {
  for (const memo of ["请用图像", null]) {
    const s = sample(
      { ...createSession(), memories: { functions: memo }, editedMemory: ["functions"] },
      "functions",
    );
    const reviewed = move(move(s, { type: "ANSWER", value: "0.5" }), { type: "SKIP" });
    assert.equal(reviewed.memories?.functions, memo);
  }
});
