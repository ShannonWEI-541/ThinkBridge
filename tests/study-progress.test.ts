import { test } from "node:test";
import assert from "node:assert/strict";
import { activeItem, createSession, transition, type Event, type Session } from "../lib/crp-controller.ts";
import { physicsAdapter } from "../lib/physics-adapter.ts";
import { parseActiveBackup, restoreActive } from "../lib/active-storage.ts";
import { studyTopics } from "../lib/study-catalog.ts";
import { practiceSummary, recommendTopic, roundStatus, studyHistory, studyProgressCsv } from "../lib/study-progress.ts";

const act = (session: Session, event: Event) => transition(session,event,physicsAdapter);
function reachTransfer(session: Session, lesson: string) {
  let next = act(session, {type:"SELECT_LESSON", lesson});
  for (let step = 0; step < 3; step++) next = act(next,{type:"SKIP"});
  assert.equal(next.stage,"transfer");
  return next;
}
const submit = (session: Session, value: string) => act(act(session,{type:"ANSWER",value}),{type:"REFLECT",value:""});

test("new questions rotate within each topic and the submitted item remains stable on review and reload", () => {
  const keys = [["4 向西","7 向东","9 向西"],["5 向西","7 向东","9 向西"],["13 东南","17 东北","25 东南"]];
  let session = createSession();
  for (const [i,topic] of studyTopics.slice(0,3).entries()) {
    for (let j=0;j<3;j++) {
      session = reachTransfer(session,topic.id);
      const item = topic.family + "0" + (4+j);
      assert.equal(activeItem(session,physicsAdapter),item);
      assert.equal(physicsAdapter.grade(item,"1 向西")?.correct,false);
      session = submit(session,keys[i][j]);
      session = restoreActive(JSON.stringify(session))!;
      assert.equal(activeItem(session,physicsAdapter),item);
      assert.equal(studyHistory(session)[0].transfer?.correct,true);
    }
  }
  const history = studyHistory(session);
  assert.deepEqual(practiceSummary(history),{topicsPracticed:3,independentAttempts:9,independentPasses:9});
  assert.equal(recommendTopic(history).topic.id,"functions");
  assert.equal(activeItem(reachTransfer(session,"linear"),physicsAdapter),"L04");
});

test("assistance, incorrect independent answers, switching and skipping remain distinct", () => {
  let s = reachTransfer(createSession(),"linear");
  s = submit(act(s,{type:"HINT"}),"5 向西");
  s = act(reachTransfer(s,"perpendicular"),{type:"SKIP"});
  s = act(s,{type:"SELECT_LESSON",lesson:"linear"});
  s = submit(reachTransfer(s,"foundations"),"4 向东");
  const rows = studyHistory(s);
  assert.deepEqual(rows.map(roundStatus),["独立作答 · 需复核","未完成新题","跳过了新题","求助后答对"]);
  assert.deepEqual(practiceSummary(rows),{topicsPracticed:2,independentAttempts:1,independentPasses:0});
  assert.equal(recommendTopic(rows).topic.id,"foundations");
  assert.equal(recommendTopic(studyHistory(submit(reachTransfer(s,"perpendicular"),"13 东南"))).topic.id,"foundations");
  assert.doesNotMatch(studyProgressCsv(rows),/5 向西|4 向东/);
  assert.equal(act(s,{type:"SELECT_LESSON",lesson:"bad-topic"}),s);
});

test("legacy backup, missing evidence and rolling log eviction preserve first attempts", () => {
  const old = submit(reachTransfer(createSession(),"linear"),"5 向西");
  delete old.rounds;
  delete old.newItem;
  let restored = parseActiveBackup(JSON.stringify({source:"active-crp",version:"0.2.1",session:old}))!;
  assert.equal(studyHistory(restored)[0].transfer?.answer,"5 向西");
  assert.equal(studyHistory(restoreActive(JSON.stringify({...old,observations:[]})))[0].transfer?.answer,null);
  for (let i=0;i<40;i++) restored = submit(reachTransfer(restored,"linear"),"8 向东");
  const rows = studyHistory(parseActiveBackup(JSON.stringify(restored)));
  assert.equal(rows.length,41);
  assert.equal(rows.at(-1)?.transfer?.answer,"5 向西");
});

test("malformed backups and mismatched question plans are rejected", () => {
  const session = reachTransfer(createSession(),"linear");
  for (const patch of [{lesson:null},{lesson:"invalid"},{newItem:"F05"},{newItem:"L01"},
    {owned:"invalid"},{rounds:[{}]},{transfers:[{}]},{observations:[{}]},{agent:[{}]}]) {
    assert.equal(parseActiveBackup(JSON.stringify({...session,...patch})),null);
  }
  assert.equal(parseActiveBackup("{bad"),null);
});

test("a custom problem with the usual transfer answer gets a different new question", () => {
  const s = act(createSession(),{type:"SELECT_GOAL",goal:"own"});
  const lesson = act(s,{type:"START",lesson:"linear",owned:"8 N/C 向西，3 N/C 向东"});
  assert.equal(lesson.newItem,"L05");
  assert.ok(restoreActive(JSON.stringify(lesson)));
});
