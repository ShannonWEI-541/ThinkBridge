import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, copyFileSync, readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { createSession } from "../lib/crp-controller.ts";

const root = resolve(".tb-data/test");
mkdirSync(root, { recursive: true });
const folder = mkdtempSync(join(root, "restart-"));
const db = join(folder, "workspace.sqlite"),
  backup = join(folder, "recovery.sqlite");
const origin = "http://127.0.0.1:13299";
let server,
  cookie = "";
async function request(body) {
  const response = await fetch(origin + "/api/workspace/", {
    method: body ? "POST" : "GET",
    body: JSON.stringify(body),
    headers: { cookie, origin, "content-type": "application/json" },
  });
  if (response.headers.has("set-cookie")) cookie = response.headers.get("set-cookie").split(";")[0];
  return { status: response.status, ...(await response.json()) };
}
async function start(overrides = {}) {
  server = spawn(
    process.execPath,
    [
      "--require",
      "./tests/provider-fixture.cjs",
      "scripts/next.mjs",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      "13299",
    ],
    {
      windowsHide: true,
      env: {
        ...process.env,
        TB_DATA_DIR: folder,
        TB_DISABLE_AI: "0",
        TB_DISABLE_SYNC: "0",
        TB_DISABLE_SCAN: "0",
        TB_VAULT_KEY: "",
        SUPABASE_URL: "",
        ...overrides,
      },
    },
  );
  for (let i = 0; i < 100; i++) {
    await pause(100);
    if (server.exitCode !== null) throw Error("Test server failed to start");
    if (
      await request()
        .then((r) => r.status === 200)
        .catch(() => false)
    )
      return;
  }
  throw Error("Test server unavailable");
}
async function stop() {
  if (!server || server.exitCode !== null || server.signalCode !== null) return;
  const closed = once(server, "exit");
  server.kill();
  await closed;
}
async function post(body) {
  const state = await request();
  return request({
    uid: state.user?.uid,
    rev: state.rev,
    version: state.version,
    vaultVersion: state.vaultVersion,
    mode: state.mode,
    ...body,
  });
}
try {
  await start();
  const credentials = { name: "restart", proof: "test-only-not-a-password" };
  assert.equal((await request({ ...credentials, action: "register" })).status, 200);
  const state = { ...createSession(), goalText: "核对符号" };
  assert.equal((await post({ action: "sync", session: state })).status, 200);
  const key = "test-fixture-key-0001";
  assert.equal((await post({ action: "key", kind: "temporary", key })).status, 200);
  assert.equal((await request()).mode, "temporary");
  await stop();
  copyFileSync(db, backup);
  await start();
  assert.equal((await request()).mode, "none");
  assert.equal((await post({ action: "key", kind: "vault", key, consent: true })).status, 200);
  await stop();
  assert.equal(readFileSync(db).includes(key), false);
  await start();
  assert.equal((await request()).mode, "vault");
  assert.equal((await post({ action: "chat", text: "test" })).status, 200);
  await stop();
  await start({ TB_DISABLE_AI: "1" });
  assert.equal((await post({ action: "chat", text: "test" })).status, 503);
  assert.equal((await post({ action: "clear" })).status, 200);
  await stop();
  copyFileSync(backup, db);
  await start({ TB_DISABLE_SCAN: "1" });
  assert.equal((await request()).session.goalText, state.goalText);
  assert.equal((await post({ action: "scan" })).status, 503);
  await stop();
  await start({ TB_DISABLE_SYNC: "1" });
  assert.equal((await request()).offline, true);
  console.log("PASS local backup restore, encrypted vault, volatile grant, emergency switches");
} finally {
  await stop();
}
