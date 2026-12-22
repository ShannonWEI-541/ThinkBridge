"use client";

import { useEffect, useId, useRef, useState } from "react";
import { modeNames, failedCall, type Engine, type Mode, type ModelResult, RELEASE } from "../lib/contracts.ts";
import { constraints, directions, emptyAnswer, methods, questionSets, trackNames, type Answer } from "../lib/questions.ts";
import {
  act, advance, answerProbe, pendingProbe, probeChoices, type ProbeChoice, assessment, candidates, current, hasAnswer, hintAlreadyUsed, interpretationRecords, lastAttempt, normalizeAnswer,
  observationHypothesis, revise, startSession, submit, summaryMetrics, type Intent, type Session,
} from "../lib/session.ts";
import { key, restore } from "../lib/storage.ts";
import { cardsPath, configuredModel, chooseAction } from "../lib/client-config.ts";
import Cards from "./card-view";

const views = ["home", "learn", "journey", "summary", "research"] as const;
type View = typeof views[number];
const nav: [View, string][] = [["learn","学习"],["journey","推理路径"],["summary","总结"],["research","研究"]];
const stageNames = { pre:"前测", guided:"引导练习", transfer:"独立迁移" };
const stateNames = { Elicit:"引出思路", Interpret:"建立暂时理解", "Co-Reason":"共同推理", Reconstruct:"修正与核对", "Fade & Transfer":"独立迁移", Complete:"学习完成" };
const actionNames = { ASK:"提问", HINT:"提示", CHALLENGE:"反例", EXPLAIN:"解释", CONTINUE:"继续", VERIFY:"规则核对", REFLECT:"反思" };
const sources = { mock:"模拟回复", model:"模型选定", fallback:"规则降级", rule:"固定教学规则" };

function answerStatus(value: boolean | null | undefined) {
  return value === true ? "通过" : value === false ? "需复核" : "尚未确认";
}

function Select({ label, value, choices, change }: {
  label: string; value: string; choices: Record<string, string>; change: (value: string) => void;
}) {
  const id = useId();
  return <div className="select-field"><label htmlFor={id}>{label}</label><select id={id} value={value} onChange={(event) => change(event.target.value)}>
    <option value="">暂不选择</option>
    {Object.entries(choices).map(([id, text]) => <option key={id} value={id}>{text}</option>)}
  </select></div>;
}

function Home({ begin }: { begin: () => void }) {
  return <>
    <section className="hero">
      <div className="hero-copy">
        <p className="eyebrow"><span className="signal"/> 高中物理 · 静电场</p>
        <h1>ThinkBridge<span>.</span></h1>
        <p className="tagline">Think with AI, not just ask AI.</p>
        <p className="lead">先说出你会怎么做，再和 AI 一起检查依据。最后独立做一道新题，看看这个方法能不能用在别处。</p>
        <div className="row hero-actions"><button className="primary" onClick={begin}>开始学习</button><a className="button" href="#research">了解研究</a></div>
        <p className="muted small">免费体验 · 无需注册 · 默认使用模拟导师</p>
      </div>
      <figure className="field">
        <figcaption><span>电场强度</span><span>矢量合成</span></figcaption>
        <div className="graph" role="img" aria-label="正交分量图。一个分量向东，一个分量向北，合场强沿平行四边形对角线指向东北。">
          <span className="axis axis-h"/><span className="axis axis-v"/>
          <span className="projection projection-h"/><span className="projection projection-v"/>
          <span className="vector vector-x"/><span className="vector vector-y"/><span className="vector vector-r"/>
          <span className="origin"/><span className="label lx">Eₓ</span><span className="label ly">Eᵧ</span><span className="label lr">E</span><span className="label lo">O</span>
        </div>
        <div className="figure-formula"><span>两个分量</span><strong>合场强 E</strong></div>
      </figure>
    </section>
    <section className="home-bottom" aria-label="学习过程">
      <article><span className="home-icon">◇</span><h2>写下判断</h2><p>能写多少就写多少，保留自己的初始思路。</p></article>
      <article><span className="home-icon">↗</span><h2>检查依据</h2><p>看清哪些来自你的原话，哪些只是暂时假设。</p></article>
      <article><span className="home-icon">◎</span><h2>独立迁移</h2><p>在无提示的新题里检验自己能否选对方法。</p></article>
    </section>
  </>;
}

function Research() {
  return <div className="content"><p className="eyebrow">ThinkBridge 研究原型</p><h1>AI 能帮学生更独立地推理吗？</h1>
    <p className="lead">我们想检验结构化、自适应的提示词交互，是否能比普通 AI 家教更有效地帮助学生在新题中独立使用方法。</p>
    <div className="split">
      <article className="panel"><h2>G0 · 标准家教</h2><p>提供解释、提示和练习，使用同一题库与基础模型。适合对照普通答疑流程。</p></article>
      <article className="panel"><h2>G1 · 固定提问</h2><p>按题目给出固定问题，可自行请求提示或继续独立作答。</p></article>
      <article className="panel"><h2>G2 · 认知共建</h2><p>根据学生写出的依据选择提问或反馈，展示可以纠正的暂时假设，并在迁移题撤除提示。</p></article>
    </div>
    <section className="panel research-notes"><h2>如何理解记录</h2>
      <p>观察来自学生主动输入。假设是对这些表达的有限解释，证据来自具体作答或规则核对。一次作答只说明这道题上的表现。</p>
      <p>原型的模拟导师用于验证流程。真实学习效果需要参与者数据和对照实验。学习记录默认仅保存在当前浏览器。</p>
      <p>项目负责人 Shannon Wei · Hackbridge × neXus AI for Good 2027</p>
    </section>
  </div>;
}

function Journey({ session }: { session: Session | null }) {
  return <div className="content"><p className="eyebrow">Reasoning Journey</p><h1>推理路径</h1><p className="lead">按时间查看你提交的判断、导师干预和独立作答。</p>
    {session ? <ol className="timeline">{session.journey.map((entry, index) => {
      const observation = session.observations.find((item) => item.id === entry.observation);
      return <li key={index}>
        <span className="kicker">{entry.question} · {stateNames[entry.state]}</span><p>{entry.text}</p>
        {observation?.answer.reasoning && <blockquote>{observation.answer.reasoning}</blockquote>}
      </li>;
    })}</ol> : <p className="panel empty">开始学习后会在这里显示记录。</p>}
  </div>;
}

function Summary({ session, download }: { session: Session | null; download: () => void }) {
  const results = session?.state === "Complete" ? assessment(session) : null;
  const metrics = session ? summaryMetrics(session) : null;
  const transfer = results?.transfer;
  const verifiedSkills = session ? questionSets[session.track].filter((question) => session.attempts.some((attempt) =>
    attempt.question === question.id && !attempt.solutionSeen && attempt.grade.correct && attempt.grade.method && attempt.grade.constraint))
    .map((question) => methods[question.method]) : [];
  const practice = session ? questionSets[session.track].filter((question) => !verifiedSkills.includes(methods[question.method]))
    .map((question) => methods[question.method]) : [];
  const changes = session?.hypotheses.filter((item) => item.status !== "open") ?? [];
  return <div className="content"><p className="eyebrow">学习记录</p><h1>学习总结</h1>
    {session && results && metrics ? <>
      <p className="lead">{session.state === "Complete" ? "本轮学习已结束。" : "本轮学习仍在进行。"} 单题结果只能反映该次作答。</p>
      <div className="split">
        <article className="panel"><h2>前测与独立迁移</h2>
          <table><thead><tr><th>观察项</th><th>前测</th><th>迁移</th></tr></thead><tbody>
            <tr><th>完整答案</th><td>{answerStatus(results.pre?.grade.correct)}</td><td>{answerStatus(transfer?.grade.correct)}</td></tr>
            <tr><th>方法选择</th><td>{answerStatus(results.pre?.grade.method)}</td><td>{answerStatus(transfer?.grade.method)}</td></tr>
            <tr><th>关键条件</th><td>{answerStatus(results.pre?.grade.constraint)}</td><td>{answerStatus(transfer?.grade.constraint)}</td></tr>
            <tr><th>写出依据</th><td>{results.pre?.reasonProvided ? "已提交" : "未提交"}</td><td>{transfer?.reasonProvided ? "已提交" : "未提交"}</td></tr>
            <tr><th>填写数量与方向</th><td>{results.pre?.answer.magnitude && results.pre.answer.direction ? "已填写" : "未填写完整"}</td><td>{transfer?.answer.magnitude && transfer.answer.direction ? "已填写" : "未填写完整"}</td></tr>
            <tr><th>提交前无内置提示</th><td>{results.pre?.independent ? "是" : "无记录"}</td><td>{transfer?.independent ? "是" : "无记录"}</td></tr>
          </tbody></table>
        </article>
        <article className="panel"><h2>知识点与待练习内容</h2>
          <p><strong>本轮核对通过</strong><br/>{[...new Set(verifiedSkills)].join("、") || "尚未确认"}</p>
          <p><strong>仍需核对</strong><br/>{[...new Set(practice)].join("、") || "试着在另一个情境里再验证一次。"}</p>
          <p><strong>已修正的推断</strong><br/>{changes.length ? changes.map((item) => item.correction || observationHypothesis(item)).join("；") : "无记录"}</p>
        </article>
      </div>
      <section className="panel research-notes"><h2>下次做题前</h2>
        <p>画出方向，再说清方法成立的条件。算完检查符号、象限和单位。</p>
        <p className="muted">教学交互 {metrics.rounds} 次 · 提示 {metrics.hints} 次 · 模型请求 {metrics.requests} 次 · {metrics.costUSD === null ? "费用未知" : `估算 US$ ${metrics.costUSD.toFixed(6)}`}</p>
        <button className="button" onClick={download}>导出 JSON 学习记录</button>
      </section>
    </> : <p className="panel empty">{session ? "完成本轮后可以核对前测和迁移表现。" : "开始学习后可以在这里核对前测和迁移表现。"}</p>}
    {(!session || session.state === "Complete") && <section><div className="subheading"><h2>物理模型公式卡片</h2><a href={cardsPath}>打开离线阅读页</a></div><Cards/></section>}
  </div>;
}

function Understanding({ session, busy, change }: { session: Session; busy: boolean; change: (id: number, correction: string | null) => void }) {
  const [editing, setEditing] = useState<number | null>(null);
  const [correction, setCorrection] = useState("");
  const question = current(session);
  const observation = session.observations.findLast((item) => item.question === question.id);
  const attempt = lastAttempt(session);
  const hypotheses = session.hypotheses.filter((item) => item.status === "open" &&
    session.observations.find((obs) => obs.id === item.observation)?.question === question.id);
  return <aside className="panel model" id="cognitive-record" tabIndex={-1}>
    <p className="eyebrow">本题证据</p><h2>认知记录</h2>
    <section><h3><span className="marker observation"/>已观察</h3>
      {observation ? <>
        <p>{[observation.answer.magnitude && `数量 ${observation.answer.magnitude}`, question.unit === "项" && observation.answer.direction === "none" ? "不适用" : directions[observation.answer.direction as keyof typeof directions],
          methods[observation.answer.method as keyof typeof methods], constraints[observation.answer.constraint as keyof typeof constraints]]
          .filter(Boolean).join(" · ") || "本轮未填写结构化选项"}</p>
        {observation.answer.reasoning && <blockquote>{observation.answer.reasoning}</blockquote>}
        {observation.answer.unsure && <p>学生标记不确定 · {observation.answer.unsure}</p>}
      </> : <p>等待学生提交本题表达。</p>}
    </section>
    <section><h3><span className="marker hypothesis"/>暂时假设</h3>
      {hypotheses.length ? hypotheses.map((item) => <div key={item.id} className="hypothesis-card">
        <p>{observationHypothesis(item)}</p>
        <blockquote>{item.quote}</blockquote>
        <p className="small muted">{item.uncertainty}</p>
        <p className="small muted">删除后，本题停止生成新推断。</p>
        {editing === item.id ? <div>
          <label>你的纠正<textarea value={correction} maxLength={250} onChange={(event) => setCorrection(event.target.value)}/></label>
          <div className="row"><button disabled={busy} className="button" onClick={() => { change(item.id, correction); setEditing(null); }}>保存纠正</button>
            <button className="plain" onClick={() => setEditing(null)}>取消</button></div>
        </div> : <div className="row"><button disabled={busy} className="plain" onClick={() => { setEditing(item.id); setCorrection(""); }}>纠正判断</button>
          <button disabled={busy} className="plain" onClick={() => change(item.id, null)}>删除判断</button></div>}
      </div>) : <p>尚未确认。</p>}
      <details><summary>回看其他题或已修正的推断</summary>
        {session.hypotheses.filter((item) => !hypotheses.includes(item)).map((item) => <article className="past" key={item.id}>
          <p>{observationHypothesis(item)} · {item.status === "open" ? "暂时" : item.status === "revised" ? "已撤销" : "学生已纠正"}</p>
          {item.correction && <p>{item.correction}</p>}
          <button disabled={busy} className="plain" onClick={() => change(item.id, null)}>删除这条记录</button>
          {item.status === "open" && <button disabled={busy} className="plain" onClick={() => change(item.id, "")}>撤销此判断</button>}
        </article>)}
      </details>
    </section>
    <section><h3><span className="marker evidence"/>规则核对</h3>
      <p>{question.stage === "pre" ? "前测结果将在总结中显示。" : `答案 ${answerStatus(attempt?.grade.correct)} · 方法 ${answerStatus(attempt?.grade.method)} · 条件 ${answerStatus(attempt?.grade.constraint)}`}</p>
    </section>
    <section><h3>可以继续改进</h3><p>{attempt?.grade.correct === true && question.stage !== "pre" ? "用一句话说明方法成立的条件。" : "可以写下你的依据，或标记自己不确定的地方。"}</p></section>
  </aside>;
}

function Lesson({ session, busy, consent, consentChange, respond, probeAnswer, action, next, reviseHypothesis, download, clear }: {
  session: Session; busy: boolean; consent: boolean; consentChange: (value: boolean) => void;
  probeAnswer: (choice: ProbeChoice) => void; respond: (answer: Answer) => void; action: (intent: Intent) => void; next: () => void;
  reviseHypothesis: (id: number, correction: string | null) => void; download: () => void; clear: () => void;
}) {
  const [answer, setAnswer] = useState<Answer>(emptyAnswer);
  const question = current(session);
  const attempt = lastAttempt(session);
  const locked = question.stage !== "guided" && Boolean(attempt);
  const messages = session.messages.filter((item) => item.question === question.id);
  const change = (field: keyof Answer, value: string) => setAnswer({ ...answer, [field]:value });
  const metrics = summaryMetrics(session);
  const directionsForQuestion = question.unit === "项" ? { none:"不适用" } : directions;
  const call = session.calls.at(-1);
  const failures = { unavailable:"模型不可用", invalid:"响应校验失败", timeout:"模型超时", limited:"已达请求上限", network:"模型连接失败" };
  return <div className="lesson">
    <header className="lesson-header"><div><p className="eyebrow">静电场基础 / {trackNames[session.track]}</p><h1>学习工作台</h1></div>
      <span className="mode-badge">{modeNames[session.mode]} · {session.engine === "mock" ? "Mock" : "外部模型"}</span>
    </header>
    <div className={`lesson-grid ${session.mode !== "crp" ? "single" : ""}`}>
      <div className="lesson-main">
        <section className="panel task">
          <div className="row between"><span className="stage">{stageNames[question.stage]}</span><span className="muted small">第 {session.index + 1} / {questionSets[session.track].length} 题</span></div>
          <progress aria-label="学习进度" max={questionSets[session.track].length} value={session.index + 1}/>
          <h2>{question.title}</h2><p>{question.prompt}</p>
          <p className="task-note">{question.stage === "guided" ? "学习目标 · 检查方向和方法成立的条件。" : "独立作答 · 首次提交前隐藏提示和解释。"}</p>
          {session.mode === "crp" && <p className="state" aria-live="polite">CRP · {stateNames[session.state]} <span>{session.state}</span></p>}
        </section>
        <section className="panel conversation">
          <div className="row between"><h2>{session.mode === "crp" ? "共同推理" : session.mode === "socratic" ? "固定提问" : "家教答疑"}</h2>
            {session.mode === "crp" && <button className="plain mobile-record" onClick={() => document.getElementById("cognitive-record")?.focus()}>查看认知记录</button>}
          </div>
          {messages.length ? <ol className="messages" aria-label="教学对话" aria-live="polite">{messages.map((message, index) => <li key={index} className={message.speaker}>
            <div className="message-meta">{message.speaker === "student" ? "你" : `${actionNames[message.action!]} · ${sources[message.source!]}`}</div>
            <p>{message.text}</p>
          </li>)}</ol> : <p className="muted">{question.stage === "transfer" ? "提交后即可查看规则反馈和例解。" : "写出你现在的判断。只填写其中一项也可以提交。"}</p>}
          {pendingProbe(session) && <fieldset className="probe" disabled={busy}><legend>你的判断（选答）</legend>
            <div className="row">{(Object.keys(probeChoices) as ProbeChoice[]).map(choice =>
              <button className="button" key={choice} onClick={() => probeAnswer(choice)}>{probeChoices[choice]}</button>)}</div>
          </fieldset>}
          {!locked && <form onSubmit={(event) => { event.preventDefault(); if (hasAnswer(normalizeAnswer(answer))) { respond(answer); setAnswer(emptyAnswer); } }}>
            <fieldset disabled={busy}>
              <div className="form-grid">
                <label>{question.unit === "项" ? "数量（项）" : "大小（N/C）"}<input value={answer.magnitude} inputMode="decimal" placeholder="填入非负数" maxLength={24} onChange={(event) => change("magnitude", event.target.value)}/></label>
                <Select label="方向" value={answer.direction} choices={directionsForQuestion} change={(value) => change("direction", value)}/>
                <Select label="你选择的方法" value={answer.method} choices={methods} change={(value) => change("method", value)}/>
                <Select label="你使用的关键条件" value={answer.constraint} choices={constraints} change={(value) => change("constraint", value)}/>
              </div>
              <label>我的依据 <span className="optional">选填</span><textarea value={answer.reasoning} maxLength={500} onChange={(event) => change("reasoning", event.target.value)} placeholder="用一两句话说明你怎么判断。"/></label>
              <label>不确定的地方 <span className="optional">选填</span><input value={answer.unsure} maxLength={250} onChange={(event) => change("unsure", event.target.value)} placeholder="可以留空"/></label>
              <button className="primary" disabled={!hasAnswer(normalizeAnswer(answer))} type="submit">{busy ? "正在核对…" : "发送回答"}</button>
            </fieldset>
          </form>}
          <div className="row controls">
            {question.stage === "guided" && <>
              <button disabled={busy} className="button" onClick={() => action("hint")}>请求提示</button>
              <button disabled={busy} className="button" onClick={() => action("explain")}>我还不理解</button>
              <button disabled={busy} className="button" onClick={() => action("full")}>查看完整解释</button>
              <button disabled={busy || session.paused} className="button" onClick={() => action("pause")}>继续独立作答</button>
            </>}
            <button disabled={busy} className="plain" onClick={() => action("skip")}>跳过这一步</button>
            {(attempt || session.revealed) && <button disabled={busy} className="primary" onClick={next}>{question.stage === "transfer" ? "查看学习总结" : "进入下一题"}</button>}
          </div>
        </section>
        <details className="panel session-options"><summary>隐私与本次会话</summary>
          <p>{session.engine === "mock" ? "Mock 模拟回复由本地题库和规则生成。" : "外部模型只处理需要选择教学动作的引导练习。"} 学习记录保存在当前浏览器。</p>
          {session.engine === "external" && <label className="check"><input type="checkbox" checked={consent} disabled={busy} onChange={(event) => consentChange(event.target.checked)}/>
            允许发送当前引导题、教学资料和本轮回答给配置的服务商。可随时关闭。</label>}
          <p className="muted">模型 {session.model ?? "Mock"} · 请求 {metrics.requests}/12 · {metrics.costUSD === null ? "费用未知" : `累计估算 US$ ${metrics.costUSD.toFixed(6)}`}</p>
          {call && <ul className="call-history" aria-label="模型交互记录">{session.calls.map((item, index) => <li key={index}>
            第 {index + 1} 次选择 · {item.outcome === "model" ? "模型成功" : failures[item.outcome]} · 请求 {item.requests} · {item.inputTokens ?? "未知"} / {item.outputTokens ?? "未知"} tokens · {item.costUSD === null ? "费用未知" : `估算 US$ ${item.costUSD.toFixed(6)}`}
          </li>)}</ul>}
          <div className="row"><button disabled={busy} className="button" onClick={download}>导出 JSON</button><button disabled={busy} className="plain" onClick={clear}>清除本模式记录</button></div>
        </details>
      </div>
      {session.mode === "crp" && <Understanding session={session} busy={busy} change={reviseHypothesis}/>}
    </div>
  </div>;
}

function readSession(mode: Mode) {
  try { return restore(localStorage.getItem(key(mode)), mode); } catch { return null; }
}

export default function Workbench() {
  const [view, setView] = useState<View>("home");
  const [mode, setMode] = useState<Mode>("crp");
  const [session, setSession] = useState<Session | null>(null);
  const [track, setTrack] = useState(0);
  const [engine, setEngine] = useState<Engine>("mock");
  const [model, setModel] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [settings, setSettings] = useState(false);
  const [storageIssue, setStorageIssue] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    function navigate() {
      const value = location.hash.slice(1);
      setView(views.includes(value as View) ? value as View : "home");
      window.scrollTo(0, 0);
    }
    navigate();
    let initialMode: Mode = "crp";
    try { const saved = localStorage.getItem("thinkbridge.mode"); if (saved && Object.hasOwn(modeNames, saved)) initialMode = saved as Mode; } catch {}
    setMode(initialMode);
    setSession(readSession(initialMode));
    window.addEventListener("hashchange", navigate);
    configuredModel().then(setModel).catch(() => {});
    if ("serviceWorker" in navigator) void navigator.serviceWorker.register("/cards-sw.js").catch(() => {});
    return () => window.removeEventListener("hashchange", navigate);
  }, []);

  const display = (page: View) => { location.hash = page; setView(page); };
  function update(next: Session) {
    setSession(next);
    try { localStorage.setItem(key(next.mode), JSON.stringify(next)); setStorageIssue(false); }
    catch { setStorageIssue(true); }
  }
  function selectMode(next: Mode) {
    setMode(next); setSession(readSession(next)); setConsent(false); setEngine("mock");
    try { localStorage.setItem("thinkbridge.mode", next); } catch {}
  }
  function create() {
    if (engine === "external" && (!consent || !model)) return;
    update(startSession(mode, engine, track, engine === "external" ? model : null));
    setSettings(false);
  }
  function apply(next: Session) {
    update(next);
    if (next.state === "Complete") display("summary");
  }
  async function respond(answer: Answer) {
    if (!session || inFlight.current) return;
    const normalized = normalizeAnswer(answer);
    const options = candidates(session, normalized);
    let result: ModelResult | undefined;
    if (session.engine === "external" && options.length >= 2) {
      const requests = summaryMetrics(session).requests;
      if (requests >= 12) result = failedCall("limited");
      else if (consent && session.model && session.model === model) {
        inFlight.current = true;
        setBusy(true);
        try {
          result = await chooseAction({ consent:true, mode:session.mode, model:session.model,
            question:current(session).id, hintUsed:hintAlreadyUsed(session), openQuestions:Math.min(session.openQuestions, 1),
            allowedActions:options.map(option => option.action), answer:normalized });
        }
        finally { inFlight.current = false; setBusy(false); }
      } else result = failedCall("unavailable");
    }
    apply(submit(session, normalized, result));
  }
  function download() {
    if (!session) return;
    const pretest = questionSets[session.track][0].id;
    const feedbackPending = session.state !== "Complete";
    const attempts = session.attempts.map(attempt => feedbackPending && attempt.question === pretest
      ? { ...attempt, grade:null } : attempt);
    const metrics = summaryMetrics(session);
    const value = JSON.stringify({
      provenance:session.engine === "mock" ? "mock_tutor; participant identity unverified" : "external_or_fallback; participant identity unverified",
      ...session, attempts, interpretations:interpretationRecords(session),
      pretestFeedback:feedbackPending ? "withheld_until_complete" : "available",
      metrics:feedbackPending ? { ...metrics, preCorrect:null, answers:null, correctAnswers:null } : metrics,
    }, null, 2);
    const url = URL.createObjectURL(new Blob([value], { type:"application/json" }));
    const link = document.createElement("a");
    link.href = url; link.download = `thinkbridge-${session.mode}-session.json`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function clear() {
    if (!window.confirm("清除当前模式的学习记录？")) return;
    try { localStorage.removeItem(key(mode)); setStorageIssue(false); } catch { setStorageIssue(true); return; }
    setSession(null); setConsent(false); setSettings(false); display("learn");
  }
  return <div className="shell">
    <header className="site-header"><div className="brand"><a href="#home" aria-label="ThinkBridge 首页"><span className="brand-mark">T</span>ThinkBridge</a><span className="brand-version">V0.2</span></div>
      <nav aria-label="主导航">{nav.map(([id, label]) =>
        <a key={id} href={`#${id}`} aria-current={view === id ? "page" : undefined}>{label}</a>)}</nav>
    </header>
    <main>
      {storageIssue && <p className="storage" role="status">浏览器存储不可用，刷新前请导出记录。</p>}
      {view === "home" && <Home begin={() => display("learn")}/>}
      {view === "research" && <Research/>}
      {view === "journey" && <Journey session={session}/>}
      {view === "summary" && <Summary session={session} download={download}/>}
      {view === "learn" && <>
        <div className="setup-link">{session && <button disabled={busy} className="plain" onClick={() => setSettings(!settings)}>{settings ? "收起设置" : "学习与实验设置"}</button>}</div>
        {(!session || settings) && <section className="content setup" inert={busy}>
          <p className="eyebrow">开始一轮练习</p><h1>选择学习模式</h1>
          <div className="panel">
            <div className="form-grid">
              <Select label="实验模式" value={mode} choices={modeNames} change={(value) => { if (value) selectMode(value as Mode); }}/>
              <Select label="练习主题" value={String(track)} choices={Object.fromEntries(trackNames.map((name, index) => [String(index), name]))} change={(value) => { if (value) setTrack(Number(value)); }}/>
              {model && <Select label="导师来源" value={engine} choices={{mock:"模拟导师 · Mock", external:`外部模型 · ${model}`}} change={(value) => { if (value) { setEngine(value as Engine); setConsent(false); } }}/>}
            </div>
            {engine === "external" && <label className="check"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)}/>
              我同意发送当前引导题、配套教学资料及本轮回答给配置的模型服务商。服务商可能收费。请勿写入个人信息。</label>}
            <p className="muted">{session ? "继续已保存的练习，或开启一轮新练习。" : "每轮四题。前测、两道引导练习、独立迁移。"} {engine === "mock" && "模拟导师无需 API 密钥。"}</p>
            <button className="primary" disabled={engine === "external" && !consent}
              onClick={() => { if (!session || window.confirm("新练习会替换当前模式的记录。继续？")) create(); }}>开始本轮</button>
          </div>
        </section>}
        {session?.state === "Complete" && <section className="content"><h1>本轮学习已完成</h1><div className="row"><a className="button primary" href="#summary">查看学习总结</a><button className="plain" onClick={clear}>清除本模式记录</button></div></section>}
        {session && session.state !== "Complete" && <Lesson key={`${mode}-${session.track}-${session.index}`}
          session={session} busy={busy} consent={consent} consentChange={setConsent} respond={(answer) => { void respond(answer); }}
          probeAnswer={(choice) => apply(answerProbe(session, choice))} action={(intent) => apply(act(session, intent))} next={() => apply(advance(session))}
          reviseHypothesis={(id, correction) => update(revise(session, id, correction))} download={download} clear={clear}/>}
      </>}
    </main>
    <footer><span>ThinkBridge · Shannon Wei</span>{(!session || session.state === "Complete") && <a href={cardsPath}>物理公式卡片</a>}</footer>
  </div>;
}
