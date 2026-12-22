import "server-only";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import {
  randomBytes,
  randomUUID,
  createHash,
  scrypt,
  timingSafeEqual,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { promisify } from "node:util";
import type { DatabaseSync } from "node:sqlite";

export const cloud = !!process.env.SUPABASE_URL;
export class Problem extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}
const root = resolve(/* turbopackIgnore: true */ process.env.TB_DATA_DIR || ".tb-data");
let db: DatabaseSync | undefined;
function database() {
  if (!db) {
    mkdirSync(root, { recursive: true, mode: 0o700 });
    const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as typeof import("node:sqlite");
    db = new DatabaseSync(resolve(root, "workspace.sqlite"));
    db.exec(
      "PRAGMA busy_timeout=4000; CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY,rev TEXT NOT NULL,payload TEXT NOT NULL)",
    );
  }
  return db;
}
export async function remote(path: string, init: RequestInit) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || !process.env.SUPABASE_URL?.startsWith("https://")) throw new Problem("云端配置不完整。", 503);
  const headers = new Headers(init.headers);
  headers.set("apikey", secret);
  if (!secret.startsWith("sb_secret_")) headers.set("Authorization", "Bearer " + secret);
  headers.set("Content-Type", "application/json");
  return fetch(process.env.SUPABASE_URL.replace(/\/$/, "") + path, {
    ...init,
    headers,
    signal: AbortSignal.timeout(12000),
    cache: "no-store",
    redirect: "error",
  });
}
const table = "/rest/v1/tb_records";
type Row<T> = { rev: string; payload: T };
export async function read<T>(id: string): Promise<Row<T> | null> {
  if (cloud) {
    const response = await remote(table + "?select=rev,payload&id=eq." + encodeURIComponent(id), {});
    if (!response.ok) throw new Problem("无法读取云端记录。", 503);
    return (await response.json())[0] ?? null;
  }
  const row = database().prepare("SELECT rev,payload FROM records WHERE id=?").get(id);
  return row ? { rev: String(row.rev), payload: JSON.parse(String(row.payload)) } : null;
}
// One compare-and-set for both the local database and PostgREST.
export async function save(id: string, payload: unknown, previous: string | null) {
  const rev = randomUUID();
  if (cloud) {
    const res = await remote(
      table + (previous ? "?id=eq." + encodeURIComponent(id) + "&rev=eq." + encodeURIComponent(previous) : ""),
      {
        method: previous ? "PATCH" : "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ id, rev, payload }),
      },
    );
    if (res.status === 409) return null;
    if (!res.ok) throw new Problem("写入云端失败，请重试。", 503);
    return (await res.json()).length ? rev : null;
  }
  const data = JSON.stringify(payload);
  const result = previous
    ? database().prepare("UPDATE records SET rev=?,payload=? WHERE id=? AND rev=?").run(rev, data, id, previous)
    : database().prepare("INSERT OR IGNORE INTO records VALUES(?,?,?)").run(id, rev, data);
  return result.changes ? rev : null;
}
export async function drop(id: string) {
  if (!cloud) database().prepare("DELETE FROM records WHERE id=?").run(id);
  else if (!(await remote(table + "?id=eq." + encodeURIComponent(id), { method: "DELETE" })).ok)
    throw new Problem("删除失败，请重试。", 503);
}

export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export type Identity = { uid: string; label: string; expiry: number };
export async function login(action: string, name: string, proof: string) {
  name = name.trim().toLowerCase();
  if (cloud) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(name) || name.length > 160) throw new Problem("请输入有效邮箱。");
    const send = action === "otp";
    const res = await remote("/auth/v1/" + (send ? "otp" : "verify"), {
      method: "POST",
      body: JSON.stringify(
        send ? { email: name, create_user: true } : { email: name, token: proof.trim(), type: "email" },
      ),
    });
    if (!res.ok) throw new Problem(send ? "邮件发送失败或请求过于频繁。" : "验证码无效或已过期。");
    if (send) return null;
    const user = (await res.json()).user;
    if (!user?.id || user.email?.toLowerCase() !== name) throw new Problem("无法确认身份。");
    return { uid: String(user.id), label: name };
  }
  if (!/^[\p{L}\d_.-]{2,32}$/u.test(name) || proof.length < 8 || proof.length > 128)
    throw new Problem("本机用户名需 2–32 个字符，密码需 8–128 个字符。");
  const id = "user:" + digest(name);
  const prior = await read<{ salt: string; hash: string; uid: string }>(id);
  const salt = prior?.payload.salt ?? randomBytes(16).toString("hex");
  const hash = (await promisify(scrypt)(proof, salt, 64)) as Buffer;
  if (action === "register") {
    const uid = randomUUID();
    if (prior || !(await save(id, { salt, hash: hash.toString("hex"), uid }, null)))
      throw new Problem("本机用户名已存在。");
    return { uid, label: name };
  }
  if (!prior || !timingSafeEqual(hash, Buffer.from(prior.payload.hash, "hex")))
    throw new Problem("用户名或密码不正确。", 401);
  return { uid: prior.payload.uid, label: name };
}

function master() {
  const configured = process.env.TB_VAULT_KEY;
  if (configured && /^[a-f0-9]{64}$/i.test(configured)) return Buffer.from(configured, "hex");
  if (cloud || configured) throw new Problem("请先为托管服务配置独立加密密钥。", 503);
  database();
  const file = resolve(root, "local-vault.key");
  if (!existsSync(file)) writeFileSync(file, randomBytes(32), { mode: 0o600, flag: "wx" });
  return readFileSync(file);
}
export function seal(uid: string, key: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", master(), iv);
  c.setAAD(Buffer.from(uid));
  return Buffer.concat([iv, c.update(key, "utf8"), c.final(), c.getAuthTag()]).toString("base64");
}
export function unseal(uid: string, data: string) {
  const buf = Buffer.from(data, "base64");
  const d = createDecipheriv("aes-256-gcm", master(), buf.subarray(0, 12));
  d.setAAD(Buffer.from(uid));
  d.setAuthTag(buf.subarray(-16));
  return Buffer.concat([d.update(buf.subarray(12, -16)), d.final()]).toString("utf8");
}

export async function consume(bucket: string, max: number) {
  for (let i = 0; i < 4; i++) {
    const id = "limit:" + digest(bucket);
    const row = await read<{ used: number; until: number }>(id);
    const current =
      row && row.payload.until > Date.now() ? row.payload : { used: 0, until: Date.now() + 60000 };
    if (current.used >= max) break;
    if (await save(id, { ...current, used: current.used + 1 }, row?.rev ?? null)) return;
  }
  throw new Problem("请求过于频繁，请稍后再试。", 429);
}
