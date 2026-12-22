import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

const endpoint = "/api/workspace/";
const click = (p: Page, name: string) => p.getByRole("button", { name, exact: true }).click();
async function submit(page: Page, value: string) {
  await page.getByLabel("你的答案").fill(value);
  await click(page, "提交");
}
const token = "test-fixture-key-0001";
const read = async (p: Page) => (await p.request.get(endpoint)).json();
async function post(p: Page, values: object) {
  return p.request.post(endpoint, { headers: { Origin: new URL(p.url()).origin }, data: values });
}
async function login(p: Page, name: string, first: boolean) {
  await p.goto("/#settings");
  await p.getByLabel("用户名").fill(name);
  await p.getByLabel("密码", { exact: true }).fill("fictional-password");
  await click(p, first ? "注册本机账号" : "登录账号");
  await expect(p.getByRole("button", { name: "退出账号" })).toBeVisible();
}
async function key(p: Page, vault: boolean) {
  await p.getByLabel("DeepSeek API Key").fill(token);
  if (vault) await p.getByRole("checkbox").check();
  await click(p, "授权并启用");
  await expect(p.getByText(vault ? /当前状态.*已加密托管/ : /当前状态.*临时使用中/)).toBeVisible();
}
test("responsive home and three units", async ({ page }, info) => {
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 946 });
    await page.goto("/study/");
    await expect(page.locator(".unit")).toHaveCount(3);
    await page.screenshot({
      path: info.outputPath("home" + width + ".png"),
      fullPage: true,
      animations: "disabled",
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await page.getByRole("link", { name: /函数与图像/ }).click();
    await expect(page.locator(".experiment")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await page.screenshot({
      path: info.outputPath("math" + width + ".png"),
      fullPage: true,
      animations: "disabled",
    });
  }
});
test("two devices, guide, assisted detection, reflection, report, isolation and revocation", async ({
  page,
  browser,
}) => {
  const name = randomUUID().slice(0, 22);
  await login(page, name, true);
  await key(page, true);
  const peer = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await login(peer, name, false);
    await expect(peer.getByText(/当前状态.*已加密托管/)).toBeVisible();
    await page.goto("/?topic=functions");
    await click(page, "用 3 替换式子里的 x");
    await submit(page, "8");
    await expect(page.getByText(/测试追问/)).toBeVisible();
    await submit(page, "7");
    await submit(page, "1");
    await expect(page.getByRole("heading", { name: "图像上的纵坐标" })).toBeVisible();
    await click(page, "给个提示");
    await expect(page.getByText(/本题会记为辅助/)).toBeVisible();
    const prior = await read(page);
    expect(prior.session.assisted).toBe(true);
    const locked = await post(page, {
      uid: prior.user.uid,
      rev: prior.rev,
      version: prior.version,
      mode: prior.mode,
      action: "chat",
      text: "告诉我答案",
    });
    expect(locked.status()).toBe(400);
    await peer.goto("/#lesson");
    await submit(peer, "1/2");
    await expect(peer.getByText("说说你的思路")).toBeVisible();
    const stale = await post(page, {
      action: "sync",
      uid: prior.user.uid,
      rev: prior.rev,
      session: prior.session,
    });
    expect(stale.status()).toBe(409);
    await page.reload();
    await expect(page.getByText("说说你的思路")).toBeVisible();
    await page.goto("/research/");
    await expect(page.getByText(/请先完成独立检测/)).toBeVisible();
    await page.goto("/#history");
    await expect(page.locator("summary")).toHaveCount(0);
    await click(page, "完成思路说明后查看最新结果");
    await page.getByLabel("关键步骤").fill("先代入负一，算括号后除以二。");
    await click(page, "提交思路");
    await expect(page.getByText("求助后答对")).toBeVisible();
    await click(page, "查看本轮总结");
    await click(page, "分享本轮");
    await expect(page.getByAltText("本轮学习报告预览")).toBeVisible();
    const stored = await read(page);
    expect(stored.session.rounds).toHaveLength(1);
    expect(JSON.stringify(stored)).not.toContain(token);
    await click(page, "设置");
    page.once("dialog", (d) => d.accept());
    await click(page, "撤销托管");
    await expect(page.getByText(/当前状态.*未启用/)).toBeVisible();
    expect(
      (
        await post(peer, {
          action: "chat",
          uid: prior.user.uid,
          rev: stored.rev,
          version: stored.version,
          mode: "vault",
          text: "hello",
        })
      ).status(),
    ).toBe(403);
    await click(page, "退出账号");
    await expect(page.getByLabel("用户名")).toBeVisible();
    await login(page, "b" + name, true);
    expect((await read(page)).session).toBe(null);
    expect(
      (await post(page, { action: "sync", uid: stored.user.uid, rev: null, session: stored.session })).status(),
    ).toBe(409);
    const cleared = await post(peer, { action: "clear", uid: stored.user.uid, rev: stored.rev });
    expect(cleared.ok()).toBeTruthy();
    expect(
      (
        await post(peer, { action: "sync", uid: stored.user.uid, rev: stored.rev, session: stored.session })
      ).status(),
    ).toBe(409);
    expect((await read(peer)).session).toBeNull();
  } finally {
    await peer.close();
  }
});
test("crop is local until confirmation, model response stays editable and no original is saved", async ({
  page,
}) => {
  await login(page, randomUUID().slice(0, 20), true);
  await key(page, false);
  const calls: string[] = [];
  page.on("request", (req) => {
    if (req.method() === "POST") calls.push(req.postDataJSON().action);
  });
  await click(page, "学习空间");
  const sample = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 480;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 600, 480);
    ctx.fillStyle = "black";
    ctx.font = "30px sans-serif";
    ctx.fillText("3 m →", 150, 210);
    return canvas.toDataURL().split(",")[1];
  });
  const upload = () =>
    page
      .locator("input[type=file]")
      .setInputFiles({ name: "test.png", mimeType: "image/png", buffer: Buffer.from(sample, "base64") });
  await click(page, "拍照提问");
  await upload();
  await expect(page.getByText("智能裁剪")).toBeVisible();
  await click(page, "取消拍照");
  expect(calls).toEqual([]);
  await click(page, "拍照提问");
  await upload();
  await page.getByRole("slider").first().press("ArrowRight");
  await click(page, "确认选区并识别");
  const text = page.getByRole("textbox");
  await expect(text).toHaveValue(/3 m/);
  expect(calls).toEqual(["scan"]);
  await text.fill("图中长 4 m。");
  await click(page, "发送问题");
  await expect(page.getByText(/测试导师/)).toBeVisible();
  const state = await read(page);
  expect(state.session.dialogue[0].text).toContain("4 m");
  expect(JSON.stringify(state)).not.toContain("data:image");
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(token);
  await click(page, "设置");
  await click(page, "结束临时授权");
  await expect(page.getByText(/当前状态.*未启用/)).toBeVisible();
});
test("chemistry, missing units and persistence across reload", async ({ page }) => {
  await page.goto("/?topic=moles");
  await click(page, "m ÷ M");
  await submit(page, "2 mol");
  await submit(page, "250 mmol");
  await submit(page, "0.5");
  await expect(page.getByText(/待核对/)).toBeVisible();
  await submit(page, "500 mmol");
  await expect(page.getByLabel("关键步骤")).toBeVisible();
  await page.reload();
  await click(page, "跳过说明");
  await expect(page.getByText("独立答对")).toBeVisible();
  await click(page, "查看本轮总结");
  await click(page, "再测一道同类题");
  await expect(page.getByText("读懂天平单位")).toBeVisible();
});
test("lost network, competing first answers and stale writes", async ({ page, context }) => {
  await login(page, randomUUID().slice(0, 18), true);
  await page.goto("/?topic=moles");
  await click(page, "m ÷ M");
  await submit(page, "2 mol");
  await submit(page, "250 mmol");
  await expect(page.getByRole("heading", { name: "测量二氧化碳" })).toBeVisible();
  await context.setOffline(true);
  await submit(page, "0.5 mol");
  await expect(page.getByRole("alert").filter({ hasText: "尚未同步" })).toBeVisible();
  await expect(page.getByLabel("你的答案")).toHaveValue("0.5 mol");
  await context.setOffline(false);
  const second = await context.newPage();
  await second.goto("/#lesson");
  await second.getByLabel("你的答案").fill("0.2 mol");
  await Promise.all([click(second, "提交"), click(page, "提交")]);
  await expect(page.getByLabel("关键步骤")).toBeVisible();
  await expect(second.getByLabel("关键步骤")).toBeVisible();
  const state = await read(page);
  expect(state.session.rounds).toHaveLength(1);
  expect(state.session.transfers).toHaveLength(1);
  const row = state.session.rounds[0];
  row.transfer.answer = row.transfer.correct ? "0.2 mol" : "0.5 mol";
  row.transfer.correct = !row.transfer.correct;
  expect(
    (
      await post(page, { action: "sync", uid: state.user.uid, rev: state.rev, session: state.session })
    ).status(),
  ).toBe(409);
});
test("invalid model credentials, failure fallback and request budget", async ({ page }) => {
  await login(page, randomUUID().slice(0, 17), true);
  const uid = (await read(page)).user.uid;
  const bad = {
    uid,
    action: "key",
    kind: "vault",
    key: "wrong-fixture-1234",
    version: null,
    vaultVersion: null,
  };
  expect((await post(page, bad)).status()).toBe(400);
  expect((await post(page, { ...bad, kind: "temporary" })).status()).toBe(200);
  const current = await read(page);
  const chat = {
    uid,
    action: "chat",
    mode: "temporary",
    version: current.version,
    rev: null,
    text: "如何计算距离？",
  };
  expect(await (await post(page, chat)).json()).toEqual({ error: "密钥无效，请重新设置。" });
  for (let i = 1; i < 12; i++) expect((await post(page, chat)).status()).toBe(502);
  expect((await post(page, chat)).status()).toBe(429);
  await page.goto("/?topic=linear");
  await click(page, "我不会");
  await expect(page.getByText("分步提示")).toBeVisible();
  await expect(page.getByText(/请求过于频繁/)).toBeVisible();
});
