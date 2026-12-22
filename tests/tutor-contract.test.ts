import assert from "node:assert/strict";
import test from "node:test";
import { parseContext, parseTutorReply } from "../lib/tutor-contract.ts";

const practice = {
  lesson: "linear", stage: "guided", support: 1, signal: "incorrect", learnerUtterance: "我把两个大小相加了",
};

test("model context accepts practice and excludes the independent question and its data", () => {
  assert.deepEqual(parseContext(practice), practice);
  assert.equal(parseContext({ ...practice, stage: "transfer" }), null);
  assert.equal(parseContext({ ...practice, transferQuestion: "独立新题" }), null);
  assert.equal(parseContext({ ...practice, history: [] }), null);
});

test("model context rejects oversized or contact-like student text", () => {
  assert.equal(parseContext({ ...practice, learnerUtterance: "东".repeat(161) }), null);
  assert.equal(parseContext({ ...practice, learnerUtterance: "请回复 learner@example.test" }), null);
  assert.equal(parseContext({ ...practice, learnerUtterance: "手机 12345678901" }), null);
});

test("a successful model response needs both a bounded hint and one follow-up question", () => {
  const result = {
    outcome: "model", requests: 1, model: "test-model", hint: "先给每个分量标符号。",
    followUp: "向西的分量应写成什么符号？", inputTokens: 30, outputTokens: 20,
  };
  assert.deepEqual(parseTutorReply(result), result);
  assert.equal(parseTutorReply({ ...result, followUp: "先判断方向。" }), null);
  assert.equal(parseTutorReply({ ...result, followUp: "向哪里？为什么？" }), null);
  assert.equal(parseTutorReply({ ...result, hint: "东".repeat(151) }), null);
  assert.deepEqual(parseTutorReply({ outcome: "timeout", requests: 1 }), { outcome: "timeout", requests: 1 });
});
