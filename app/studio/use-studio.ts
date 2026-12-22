"use client";
import { useEffect, useRef, useState } from "react";
import { createSession, transition, type Session, type Event } from "../../lib/crp-controller.ts";
import { academy } from "../../lib/curriculum.ts";
import { findStudyTopic } from "../../lib/study-catalog.ts";
import { activeStorageKey, readActiveSnapshot, writeActive } from "../../lib/active-storage.ts";

export type Screen = "home" | "lesson" | "chat" | "history" | "memory" | "settings" | "lab";
type Profile = {
  version?: string | null;
  vaultVersion?: string | null;
  offline?: boolean;
  user: { uid: string; label: string } | null;
  mode: "temporary" | "vault" | "none";
  stored: boolean;
  cloud: boolean;
};
type State = Profile & { session: Session | null; rev: string | null };
const blank: Profile = { user: null, mode: "none", stored: false, cloud: false };
export async function api(body?: Record<string, unknown>) {
  let result: Response;
  try {
    result = await fetch("/api/workspace/", {
      cache: "no-store",
      ...(body
        ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
        : {}),
    });
  } catch {
    throw Error("网络连接中断，请重试。");
  }
  const data = await result.json();
  if (!result.ok) throw Object.assign(Error(data.error || "同步失败。"), { status: result.status });
  return data;
}
export function useStudio() {
  const [s, set] = useState<Session>(createSession);
  const [profile, setProfile] = useState<Profile>(blank);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [screen, setScreen] = useState<Screen>("home");
  const [requested, request] = useState<string | null>(null);
  const lock = useRef(false),
    revision = useRef<string | null>(null),
    local = useRef<string | null>(null);
  const active = useRef(s);
  const user = useRef<Profile>(blank);
  const epoch = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  function go(target: Screen) {
    setScreen(target);
    setError("");
    request(null);
    window.history.replaceState(null, "", target === "home" ? "/study/" : "/#" + target);
    window.scrollTo(0, 0);
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  }
  function adopt(session: Session | null) {
    active.current = session ?? createSession();
    set(active.current);
  }
  function localLoad() {
    const current = readActiveSnapshot();
    local.current = current.raw;
    if (current.raw !== null && !current.session) throw Error("无法读取旧记录，请在设置里恢复备份。");
    adopt(current.session);
  }
  async function load(initial = false) {
    const id = ++epoch.current;
    const data: State = await api();
    if (id !== epoch.current || (lock.current && !initial)) return;
    if ((!initial || user.current.user) && data.user?.uid !== user.current.user?.uid) {
      location.reload();
      return;
    }
    const old = revision.current;
    revision.current = data.rev ?? null;
    user.current = {
      offline: data.offline,
      version: data.version ?? null,
      vaultVersion: data.vaultVersion ?? null,
      user: data.user,
      mode: data.mode ?? "none",
      stored: !!data.stored,
      cloud: data.cloud,
    };
    setProfile(user.current);
    if (data.user) {
      if (initial || old !== revision.current) adopt(data.session);
    } else if (initial) localLoad();
    if (initial) {
      const url = new URL(location.href),
        topic = findStudyTopic(url.searchParams.get("topic"));
      const state = active.current;
      if (topic) {
        go("lesson");
        if (state.stage === "summary" || state.stage === "welcome")
          await act({ type: "SELECT_LESSON", lesson: topic.id });
        else if (state.lesson !== topic.id) request(topic.id);
      } else if (["chat", "memory", "settings", "history", "lab", "lesson"].includes(location.hash.slice(1)))
        setScreen(location.hash.slice(1) as Screen);
      else if (url.pathname === "/" && state.stage !== "welcome") setScreen("lesson");
      setReady(true);
    }
  }
  useEffect(() => {
    void load(true).catch((e) => {
      try {
        if (!user.current.user) localLoad();
      } catch {}
      setError(e.message);
      setReady(true);
    });
    const sync = () => {
      if (document.visibilityState === "visible" && !lock.current) void load().catch(() => {});
    };
    const storage = (e: StorageEvent) => {
      if (e.key === "tb-login") {
        location.reload();
        return;
      }
      if (!user.current.user && (e.key === activeStorageKey || !e.key))
        try {
          localLoad();
        } catch (e) {
          setError((e as Error).message);
        }
    };
    const route = () => {
      if (!lock.current) void load(true).catch((e) => setError(e.message));
    };
    window.addEventListener("hashchange", route);
    const timer = setInterval(() => {
      if (user.current.user) sync();
    }, 10000);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("storage", storage);
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("pageshow", restore);
    return () => {
      epoch.current++;
      clearInterval(timer);
      window.removeEventListener("hashchange", route);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("storage", storage);
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  async function run(fn: () => Promise<void>) {
    if (lock.current) return false;
    lock.current = true;
    epoch.current++;
    setBusy(true);
    setError("");
    try {
      await fn();
      return true;
    } catch (e) {
      const failure = e as Error & { status?: number };
      if (failure.status === 401 || failure.status === 409 || failure.status === 403) {
        lock.current = false;
        await load().catch(() => {});
      }
      setError(failure.message);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function send(action: string, body: Record<string, unknown> = {}) {
    return api({
      ...body,
      version: user.current.version,
      vaultVersion: user.current.vaultVersion,
      action,
      uid: user.current.user?.uid,
      mode: user.current.mode,
      rev: revision.current,
    });
  }
  async function persist(next: Session | null) {
    if (user.current.user) {
      let result;
      try {
        result = await send(next ? "sync" : "clear", { session: next });
      } catch (error) {
        if (!(error as { status?: number }).status) throw Error("尚未同步，请检查网络并重新提交。");
        throw error;
      }
      revision.current = result.rev;
    } else {
      const result = writeActive(next, local.current);
      if (!result.saved) {
        localLoad();
        throw Error("另一页已更新进度，请重试。");
      }
      local.current = result.raw;
    }
    adopt(next);
  }
  const save = (next: Session | null) => run(() => persist(next));
  async function act(event: Event) {
    return run(async () => {
      const previous = active.current;
      const next = transition(previous, event, academy);
      if (next === previous) return;
      await persist(next);
      if (next.stage === "welcome") {
        go("home");
        return;
      }
      if (previous.stage !== next.stage || previous.round !== next.round) go("lesson");
      if (
        user.current.mode !== "none" &&
        ["guided", "concept"].includes(next.stage) &&
        !next.revealed &&
        (["HINT", "EXPLAIN", "CONFUSED"].includes(event.type) ||
          (event.type === "ANSWER" && next.support > previous.support))
      ) {
        const { answer } = await send("guide", { text: "value" in event ? event.value : "我需要下一步提示" });
        await persist({ ...next, lastCoach: { round: next.round, stage: next.stage, text: answer } });
      }
    });
  }
  function start(lesson: string) {
    if (s.stage === "reflect" || (s.stage !== "welcome" && s.stage !== "summary" && s.lesson === lesson)) {
      go("lesson");
      return;
    }
    if (s.stage !== "welcome" && s.stage !== "summary") {
      request(lesson);
      return;
    }
    void act({ type: "SELECT_LESSON", lesson });
  }
  return {
    s,
    ready,
    busy,
    error,
    setError,
    profile,
    heading,
    screen,
    go,
    start,
    requested,
    request,
    act,
    save,
    send,
    run,
    persist,
    load,
    revision,
  };
}
export type Studio = ReturnType<typeof useStudio>;
