"use client";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Camera,
  BookOpen,
  Brain,
  ChartNoAxesColumn,
  House,
  MessageCircle,
  Settings2,
  ChevronRight,
  X,
  Compass,
} from "lucide-react";
import { useStudio, type Screen, type Studio } from "./use-studio";
import { modules } from "../../lib/curriculum.ts";
import { findStudyTopic, studyTopics } from "../../lib/study-catalog.ts";
import { studyHistory, practiceSummary, recommendTopic, roundStatus } from "../../lib/study-progress.ts";
import { Sketch } from "./diagrams";
import Lesson from "./lesson";
import { History, Memory } from "./progress";
import Account from "./account";
import Chat from "./chat";
import "./space.css";

const nav = [
  ["home", House, "学习空间"],
  ["chat", MessageCircle, "问导师"],
  ["history", ChartNoAxesColumn, "练习记录"],
  ["memory", Brain, "学习记忆"],
  ["settings", Settings2, "设置"],
] as const;
function Bridge() {
  return (
    <svg viewBox="0 0 520 264" className="bridge-scene" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="hill" x1="0" y1="0" x2=".7" y2="1">
          <stop stopColor="#78ac91" />
          <stop offset="1" stopColor="#1d594f" />
        </linearGradient>
        <linearGradient id="span">
          <stop stopColor="#d8e9b4" />
          <stop offset="1" stopColor="#90c896" />
        </linearGradient>
      </defs>
      <circle cx="340" cy="116" r="67" fill="#e6efae" />
      {[86, 109, 132].map((r) => (
        <circle
          key={r}
          cx="340"
          cy="116"
          r={r}
          stroke="#e6efae"
          opacity=".15"
          strokeDasharray={r === 109 ? "3 6" : "none"}
        />
      ))}
      <path d="M10 264Q137 136 207 152T340 139T520 77V264Z" fill="#326f62" />
      <path d="M135 264Q219 212 288 207T411 152T520 105V264Z" fill="url(#hill)" />
      <path d="M10 264Q106 217 167 195T241 161Q198 198 204 264Z" fill="#487e65" />
      <path d="M0 264Q155 202 221 216T330 244T520 179V264Z" fill="#113f39" />
      <path
        d="M133 191Q306 105 517 151L520 161Q485 154 459 153Q427 159 415 222L400 229Q393 145 354 145C308 145 288 200 278 242L263 239Q269 154 221 168Q193 176 181 213L159 218Q164 189 133 200Z"
        fill="url(#span)"
      />
      <path d="M135 185Q308 99 519 145" stroke="#c1e6ad" strokeWidth="1.5" />
      {Array.from({ length: 25 }, (_, i) => {
        const t = i / 24;
        return (
          <path
            key={i}
            d={"M" + (135 + 346 * t + 38 * t * t) + " " + (185 - 172 * t + 132 * t * t) + "v7"}
            stroke="#c1e6ad"
          />
        );
      })}
      <g fill="#163f34">
        <circle cx="300" cy="124" r="3" />
        <path d="M297 128h6l2 10h-10z" />
        <path d="M298 137l-3 7m7-7 2 6" stroke="#163f34" strokeWidth="2" />
      </g>
      <path d="M400 264Q481 175 520 171v93Z" fill="#0d332d" />
      <g stroke="#e6efae" className="stars">
        <path d="M148 66h14m-7-7v14M437 49h9m-4-5v10M98 147h9m-4-5v10" />
        <circle cx="223" cy="51" r="2" />
        <circle cx="182" cy="116" r="1" />
      </g>
      <path d="M159 111q13-8 26 0 5-14 21-11M192 83q7-3 14 1 4-8 12-6" stroke="#dfefbd" strokeWidth="2" />
    </svg>
  );
}
function Dashboard({ a, photo }: { a: Studio; photo: () => void }) {
  const { s, start, go } = a;
  const rows = studyHistory(s),
    stats = practiceSummary(rows);
  const open = !["summary", "welcome"].includes(s.stage);
  const pick = rows.length ? recommendTopic(rows).topic : findStudyTopic("linear")!;
  const target = findStudyTopic(s.lesson);
  const [show, setShow] = useState(false);
  return (
    <>
      <section className="hero">
        <Bridge />
        <div className="hero-copy">
          <div className="eyebrow">
            <i />
            {open ? "第 " + s.round + " 轮 · 进行中" : "今日练习"}
          </div>
          <h1>
            {open ? (target?.title ?? "继续上次的练习") : rows.length ? "再向前走一步。" : "今天，想学点什么？"}
          </h1>
          <p>
            {open
              ? "从上次提交的步骤继续，保留你当时的思路。"
              : rows.length
                ? "建议下一步 · " + pick.title
                : "从一个问题出发，练到自己也能解出来。"}
          </p>
          <div className="actions">
            <button className="lime" onClick={() => (open ? go("lesson") : start(pick.id))}>
              {open ? "继续本轮" : "开始练习"}
              <ArrowRight />
            </button>
            <button className="outline" onClick={photo}>
              <Camera />
              拍照提问
            </button>
          </div>
        </div>
      </section>
      <div className="section-title">
        <h2>专项课堂</h2>
        <button className="quiet" onClick={() => go("chat")}>
          全学科问答 <ArrowUpRight />
        </button>
      </div>
      <div className="units">
        {modules.map((unit, i) => {
          const record = rows.find((r) =>
            i === 1 ? !["functions", "moles"].includes(r.lesson) : r.lesson === unit.id,
          );
          return (
            <a
              key={unit.id}
              href={"/?topic=" + unit.id}
              className={"unit u" + i}
              onClick={(e) => {
                e.preventDefault();
                start(unit.id);
              }}
              aria-label={unit.subject + " · " + unit.name + (i === 1 ? " 同一直线上的场强合成" : "")}
            >
              <div className="unit-image">
                <Sketch unit={unit.id} />
                <span>{unit.subject}</span>
              </div>
              <div className="unit-body">
                <h3>
                  {unit.name}
                  <ArrowUpRight />
                </h3>
                <p>{unit.detail}</p>
                <small>{record ? roundStatus(record) : i === 1 ? "3 个主题" : "诊断 · 带练 · 自测"}</small>
              </div>
            </a>
          );
        })}
      </div>
      <button className="quiet extra-topics" aria-expanded={show} onClick={() => setShow(!show)}>
        <BookOpen />
        静电场其他主题 <ChevronRight />
      </button>
      {show && (
        <div className="panel select-physics">
          {studyTopics.slice(0, 3).map((t) => (
            <button className="light" key={t.id} onClick={() => start(t.id)}>
              {t.title}
              <ChevronRight />
            </button>
          ))}
          <button
            className="quiet"
            onClick={() => a.act({ type: "SELECT_GOAL", goal: "diagnostic" })}
            disabled={s.stage !== "welcome"}
          >
            快速诊断
          </button>
        </div>
      )}
      <div className="section-title">
        <h2>学习概览</h2>
        <button className="quiet" onClick={() => go("history")}>
          全部记录 <ChevronRight />
        </button>
      </div>
      <section className="panel overview">
        <div>
          <small>练习记录</small>
          <strong>
            {rows.length} <small>轮</small>
          </strong>
        </div>
        <div>
          <small>新题独立提交</small>
          <strong>
            {stats.independentAttempts} <small>次</small>
          </strong>
        </div>
        <div>
          <small>独立答对</small>
          <strong>
            {stats.independentPasses} <small>次</small>
          </strong>
        </div>
        <button onClick={() => go("memory")} className="quiet">
          <Compass />
          {s.goalText?.slice(0, 18) || "设定学习目标"}
          <ChevronRight />
        </button>
      </section>
    </>
  );
}

export default function Space() {
  const a = useStudio();
  const [capture, photo] = useState(false);
  const { screen, go, profile, ready } = a;
  const change = (screen: Screen) => {
    photo(false);
    go(screen);
  };
  return (
    <div className="studio">
      <header className="bar">
        <div className="bar-inner">
          <button className="brand" onClick={() => change("home")} aria-label="ThinkBridge 学习首页">
            <svg viewBox="0 0 36 36" aria-hidden="true">
              <rect width="36" height="36" rx="11" fill="#145945" />
              <path
                d="M6 25V13h24v12M7 25c1-14 21-14 22 0M9 9h18"
                stroke="#dcf4aa"
                strokeWidth="2.4"
                fill="none"
                strokeLinecap="round"
              />
            </svg>
            ThinkBridge
          </button>
          <nav aria-label="学习导航">
            {nav.map(([id, Icon, name]) => (
              <button key={id} aria-current={screen === id ? "page" : undefined} onClick={() => change(id)}>
                <Icon />
                {name}
              </button>
            ))}
          </nav>
          <button className="identity" onClick={() => change("settings")}>
            <span>{profile.user?.label[0].toUpperCase() ?? "访"}</span>
            {profile.user ? profile.user.label.split("@")[0].slice(0, 10) : "登录"}
          </button>
        </div>
      </header>
      <main className="canvas">
        <div className="crumb">
          <strong>{screen === "lesson" ? "专项课堂" : nav.find((n) => n[0] === screen)?.[2]}</strong>
          <span aria-live="polite">
            {a.busy
              ? "处理中…"
              : profile.user
                ? profile.cloud
                  ? "已同步到账号"
                  : "本机账号"
                : "访客 · 本浏览器保存"}
          </span>
        </div>
        {a.error && (
          <div role="alert" className="warn">
            {a.error}
            <button aria-label="关闭" onClick={() => a.setError("")}>
              <X />
            </button>
          </div>
        )}
        {a.requested && (
          <section className="panel switcher">
            <h2>切换到{findStudyTopic(a.requested)?.title}？</h2>
            <p>当前练习将结束，已提交的作答会保留。</p>
            <div className="actions">
              <button className="primary" onClick={() => go("lesson")}>
                继续当前练习
              </button>
              <button className="quiet" onClick={() => a.act({ type: "SELECT_LESSON", lesson: a.requested! })}>
                结束本轮并切换
              </button>
            </div>
          </section>
        )}
        {!ready ? (
          <p role="status">正在读取学习进度…</p>
        ) : screen === "home" ? (
          <Dashboard
            a={a}
            photo={() => {
              photo(true);
              go("chat");
            }}
          />
        ) : screen === "lesson" ? (
          <Lesson a={a} />
        ) : screen === "history" ? (
          <History a={a} />
        ) : screen === "memory" ? (
          <Memory a={a} />
        ) : screen === "chat" ? (
          <Chat a={a} capture={capture} close={() => photo(false)} />
        ) : (
          <Account a={a} />
        )}
        <footer>
          <span>ThinkBridge　/　1.0</span>
          <a href="/cards.html/">公式卡片</a>
          <a href="/about/">关于</a>
          <a href="/research/">研究控制台</a>
        </footer>
      </main>
    </div>
  );
}
