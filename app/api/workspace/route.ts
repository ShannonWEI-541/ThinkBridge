import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import {
  cloud,
  consume,
  digest,
  drop,
  login,
  Problem,
  read,
  save,
  seal,
  unseal,
  type Identity,
} from "../../../lib/server/store.ts";
import { mentor } from "../../../lib/server/mentor.ts";
import { restoreActive } from "../../../lib/active-storage.ts";
import { createSession, type Session } from "../../../lib/crp-controller.ts";
import { academy } from "../../../lib/curriculum.ts";
import { isObject } from "../../../lib/tutor-contract.ts";

export const runtime = "nodejs";
const cookie = cloud ? "__Host-tb_access" : "tb_access";
const opts = { httpOnly: true, secure: cloud, sameSite: "strict" as const, path: "/" };
const hours = 12;
const temporary = new Map<string, { key: string; end: number; uid: string; version: string }>();
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } });
async function bodyOf(req: NextRequest) {
  if (!req.headers.get("content-type")?.startsWith("application/json") || !req.body)
    throw new Problem("请求格式错误。");
  const stream = req.body.getReader();
  let size = 0;
  const decoder = new TextDecoder();
  let str = "";
  while (true) {
    const part = await stream.read();
    if (part.done) break;
    size += part.value.length;
    if (size > 4 * 1024 * 1024) {
      await stream.cancel();
      throw new Problem("内容超过 4 MB。", 413);
    }
    str += decoder.decode(part.value, { stream: true });
  }
  let value: unknown;
  try {
    value = JSON.parse(str + decoder.decode());
  } catch {
    throw new Problem("请发送有效的 JSON。");
  }
  if (!isObject(value) || typeof value.action !== "string") throw new Problem("未知操作。");
  return value;
}
function verify(data: unknown, prior: Session | null) {
  if (data === null) throw new Problem("清除数据请使用专用操作。");
  const session = restoreActive(JSON.stringify(data));
  if (!session) throw new Problem("学习记录格式不正确。");
  for (const item of session.rounds ?? []) {
    const answer = item.transfer;
    if (!answer?.answer) continue;
    const result = academy.grade(answer.item, answer.answer);
    if (!result || result.correct !== answer.correct) throw new Problem("规则核对不一致，请刷新后重试。", 409);
  }
  if (prior) {
    for (const original of prior.seen ?? []) {
      const current = session.seen?.find((r) => r.round === original.round);
      if (
        !current ||
        current.item !== original.item ||
        current.shown !== original.shown ||
        current.repeat !== original.repeat ||
        (original.helped && !current.helped) ||
        (original.revealed && !current.revealed)
      )
        throw new Problem("检测记录已变化，请重新读取。", 409);
    }
    for (const old of prior.rounds ?? []) {
      const row = session.rounds?.find((r) => r.round === old.round);
      if (
        !row ||
        row.lesson !== old.lesson ||
        row.end !== old.end ||
        row.transfer?.item !== old.transfer?.item ||
        row.transfer?.answer !== old.transfer?.answer ||
        row.transfer?.independent !== old.transfer?.independent ||
        row.transfer?.correct !== old.transfer?.correct ||
        row.shown !== old.shown ||
        row.repeat !== old.repeat ||
        (old.reasoning !== undefined && (row.reasoning !== old.reasoning || row.method !== old.method))
      )
        throw new Problem("首次作答已经记录，不能覆盖。", 409);
    }
  }
  return session;
}
async function handle(req: NextRequest) {
  if (process.env.TB_DISABLE_SYNC === "1") {
    if (req.method === "GET") return json({ user: null, cloud: false, offline: true });
    throw new Problem("同步已暂停，请先使用访客练习。", 503);
  }
  const host = req.headers.get("host") ?? "";
  const origin = cloud ? process.env.TB_ORIGIN : "http://" + host;
  if (!cloud && !/^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(host))
    throw new Problem("本机模式只接受本机访问。", 403);
  if (cloud && !origin?.startsWith("https://")) throw new Problem("云端需要配置 HTTPS 站点。", 503);
  if (req.method === "POST" && req.headers.get("origin") !== origin) throw new Problem("请求来源不匹配。", 403);
  const raw = req.cookies.get(cookie)?.value;
  const sid = "session:" + digest(raw ?? "");
  const now = Date.now();
  for (const [id, row] of temporary) if (row.end <= now) temporary.delete(id);
  const auth = raw ? (await read<Identity>(sid))?.payload : null;
  const user = auth && auth.expiry > now ? auth : null;
  if (raw && !user) {
    temporary.delete(sid);
    if (auth) await drop(sid);
  }
  const input: Record<string, unknown> = req.method === "POST" ? await bodyOf(req) : { action: "load" };
  const action = String(input.action);
  if (action === "logout") {
    temporary.delete(sid);
    if (user) await drop(sid);
    const reply = json({ ok: true });
    reply.cookies.set(cookie, "", { ...opts, maxAge: 0 });
    return reply;
  }
  if (["otp", "login", "register"].includes(action)) {
    if (user) throw new Problem("请先退出当前账号。");
    const name = String(input.name ?? "").slice(0, 170);
    await consume("auth-global", 100);
    await consume("auth:" + name.trim().toLowerCase(), 6);
    const profile = await login(action, name, String(input.proof ?? ""));
    if (!profile) return json({ sent: true });
    const token = randomBytes(32).toString("hex");
    await save("session:" + digest(token), { ...profile, expiry: now + hours * 3600000 }, null);
    const reply = json({ ok: true });
    reply.cookies.set(cookie, token, { ...opts, maxAge: hours * 3600 });
    return reply;
  }
  if (!user) {
    if (action === "load") return json({ cloud, user: null });
    throw new Problem("请重新登录。", 401);
  }
  const uid = user.uid,
    id = "study:" + uid,
    vaultId = "vault:" + uid;
  if (action !== "load" && input.uid !== uid) throw new Problem("账号已更换，请刷新。", 409);
  const row = await read<Session | null>(id);
  if (action === "sync" || action === "clear") {
    if ((row?.rev ?? null) !== input.rev)
      throw new Problem("另一台设备已更新进度。已保留最新记录，请重试。", 409);
    const session = action === "clear" ? null : verify(input.session, row?.payload ?? null);
    const rev = await save(id, session, input.rev as string | null);
    if (!rev) throw new Problem("保存冲突，请重新读取。", 409);
    return json({ rev });
  }
  const vault = await read<{ data: string }>(vaultId);
  const temp = temporary.get(sid);
  const mode = temp ? "temporary" : vault ? "vault" : "none";
  const version = temp?.version ?? vault?.rev ?? null;
  if (action === "load")
    return json({
      cloud,
      version,
      vaultVersion: vault?.rev ?? null,
      user: { uid, label: user.label },
      session: row?.payload ?? null,
      rev: row?.rev ?? null,
      mode,
      stored: !!vault,
    });
  if (
    ["forget", "key"].includes(action) &&
    (input.version !== version || input.vaultVersion !== (vault?.rev ?? null))
  )
    throw new Problem("授权已变更，请刷新。", 409);
  if (action === "forget") {
    if (input.kind === "vault") await drop(vaultId);
    else temporary.delete(sid);
    return json({ ok: true });
  }
  if (action === "key") {
    const key = String(input.key ?? "").trim();
    if (!/^[A-Za-z0-9._-]{12,200}$/.test(key)) throw new Problem("请检查密钥格式。");
    if (input.kind === "vault") {
      if (input.consent !== true) throw new Problem("需要明确同意密钥托管。");
      if (!(await save(vaultId, { data: seal(uid, key) }, vault?.rev ?? null)))
        throw new Problem("授权已发生变化，请刷新。", 409);
      temporary.delete(sid);
    } else {
      const record = { key, end: now + 30 * 60000, uid, version: randomBytes(16).toString("hex") };
      temporary.set(sid, record);
      setTimeout(() => {
        if (temporary.get(sid) === record) temporary.delete(sid);
      }, 30 * 60000).unref();
    }
    return json({ ok: true });
  }
  if (["guide", "scan", "chat"].includes(action)) {
    if (process.env.TB_DISABLE_AI === "1" || (action === "scan" && process.env.TB_DISABLE_SCAN === "1"))
      throw new Problem("此功能已暂停，请使用本地练习或文字输入。", 503);
    if ((!temp && !vault) || input.mode !== mode || input.version !== version)
      throw new Problem("模型授权已失效或更改，请在设置中确认。", 403);
    if ((row?.rev ?? null) !== input.rev) throw new Problem("学习进度已更新，请重新读取。", 409);
    await consume("model-global", 150);
    await consume("model-" + sid, 12);
    await consume(uid, 16);
    if (temp ? temporary.get(sid) !== temp || temp.end <= Date.now() : (await read(vaultId))?.rev !== version)
      throw new Problem("模型授权已失效。", 403);
    const key = temp?.key ?? unseal(uid, vault!.payload.data);
    const answer = await mentor(key, action, input, row?.payload ?? createSession(), req.signal);
    return json({ answer });
  }
  throw new Problem("不支持的操作。");
}
async function route(req: NextRequest) {
  try {
    return await handle(req);
  } catch (e) {
    return e instanceof Problem
      ? json({ error: e.message }, e.status)
      : json({ error: "服务暂时不可用，请检查连接与配置。" }, 503);
  }
}
export { route as GET, route as POST };
