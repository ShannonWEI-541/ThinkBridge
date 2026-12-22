import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { createSession } from "../lib/crp-controller.ts";
const origin = "https://preview.invalid",
  url = "http://127.0.0.1:13298/api/workspace/";
const child = spawn(
  process.execPath,
  [
    "--require",
    "./tests/cloud-fixture.cjs",
    "scripts/next.mjs",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    "13298",
  ],
  {
    windowsHide: true,
    env: {
      ...process.env,
      TB_DISABLE_SYNC: "0",
      TB_ORIGIN: origin,
      SUPABASE_URL: "https://tb-fixture.invalid",
      SUPABASE_SERVICE_ROLE_KEY: "test-only",
      TB_VAULT_KEY: randomBytes(32).toString("hex"),
    },
  },
);
async function run(cookie = "", data, from = origin) {
  const res = await fetch(url, {
    method: data ? "POST" : "GET",
    headers: { Origin: from, Cookie: cookie, "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return { status: res.status, cookie: res.headers.get("set-cookie"), body: await res.json() };
}
async function auth(name) {
  const verify = { action: "login", name, proof: "654321" };
  assert.equal((await run("", { action: "otp", name })).body.sent, true);
  const logged = await run("", verify);
  assert.match(logged.cookie, /HttpOnly/i);
  assert.match(logged.cookie, /Secure/i);
  return logged.cookie.split(";")[0];
}
try {
  for (let i = 0; i < 80; i++) {
    if (child.exitCode !== null) throw Error("Test port not available");
    if (
      await run()
        .then((x) => x.body.cloud)
        .catch(() => false)
    )
      break;
    await wait(150);
  }
  assert.equal((await run("", { action: "otp", name: "a@example.org" }, "https://other.invalid")).status, 403);
  const first = await auth("a@example.org"),
    second = await auth("b@example.org");
  const uid = (await run(first)).body.user.uid;
  const sync = { action: "sync", uid, rev: null, session: createSession() };
  const [a, b] = await Promise.all([run(first, sync), run(first, sync)]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  assert.equal((await run(second, sync)).status, 409);
  assert.equal((await run(second)).body.session, null);
  const profile = (await run(first)).body;
  assert.equal(profile.session.schema, "crp-active/1");
  assert.equal((await run(first, { action: "clear", uid, rev: profile.rev })).status, 200);
  assert.equal((await run(first)).body.session, null);
  assert.equal((await run(first, { action: "logout" })).status, 200);
  assert.equal((await run(first)).body.user, null);
  console.log("PASS simulated OTP, HTTPS origin, cross-account, CAS race, deletion and logout");
} finally {
  child.kill();
}
