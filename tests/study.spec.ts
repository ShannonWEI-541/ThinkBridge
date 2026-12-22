import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

const key = "thinkbridge.crp-active/1";
const current = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? "null"),key);
const click = (page: Page, name: string) => page.getByRole("button",{name,exact:true}).click();
const answer = async (page: Page, value: string) => {
  await page.getByLabel("你的答案").fill(value);
  await click(page,"提交");
};

test("resume, submit, review, rotate and restore a local backup", async ({page,context},info) => {
  const calls:string[] = [];
  page.on("request", request => {
    if (request.method() === "POST" && request.url().includes("/api/")) calls.push(request.url());
  });
  await page.goto("/study/");
  await expect(page.getByRole("heading",{name:"专项课堂"})).toBeVisible();
  await page.getByRole("link",{name:/同一直线上的场强合成/}).click();
  await click(page,"负数");
  await expect(page.getByRole("heading",{name:"两电极相向"})).toBeVisible();
  await page.reload();
  await answer(page,"4 向东");
  await answer(page,"0 无方向");
  await answer(page,"5 向西");
  await click(page,"跳过说明");
  await click(page,"查看本轮总结");
  await page.getByRole("link",{name:"查看学习进度"}).click();
  await page.locator("summary").filter({hasText:"独立答对"}).click();
  await expect(page.locator("details")).toContainText("5 向西");
  await page.screenshot({path:info.outputPath("study.png"),fullPage:true,animations:"disabled"});
  for (const width of [390,320]) {
    await page.setViewportSize({width,height:844});
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    if (width === 390) await page.screenshot({path:info.outputPath("mobile.png"),fullPage:true,animations:"disabled"});
  }
  const [csv] = await Promise.all([page.waitForEvent("download"), page.getByRole("button",{name:/进度 CSV/}).click()]);
  const summary = await readFile(await csv.path(),"utf8");
  expect(summary).toContain("独立答对");
  expect(summary).not.toContain("5 向西");
  const [backup] = await Promise.all([page.waitForEvent("download"),click(page,"导出学习备份")]);
  const path = await backup.path();
  const input = page.locator("input[type=file]");
  await expect(input).toBeHidden();
  await input.setInputFiles({name:"wrong.json",mimeType:"application/json",buffer:Buffer.from("{}")});
  await expect(page.getByRole("status")).toContainText("无法识别");
  await input.setInputFiles(path);
  await expect(page.getByText("替换本机记录")).toBeVisible();
  const other = await context.newPage();
  await other.goto("/?topic=linear");
  await expect(other.getByRole("button",{name:"负数"})).toBeVisible();
  expect((await current(other)).newItem).toBe("L05");
  await expect(page.getByText("继续本轮")).toBeVisible();
  await click(page,"替换本机记录");
  await expect(page.getByRole("status")).toContainText("未替换");
  expect((await current(page)).round).toBe(2);
  await input.setInputFiles(path);
  await click(page,"替换本机记录");
  await expect(other.getByRole("heading",{name:"本轮总结"})).toBeVisible();
  expect((await current(page)).round).toBe(1);
  expect(calls).toEqual([]);
});

test("switching subjects requires confirmation, preserving a stopped round", async ({page}) => {
  await page.goto("/?topic=foundations");
  await expect(page.locator(".tag").filter({hasText:"电场强度的含义"})).toBeVisible();
  await page.goto("/?topic=perpendicular");
  await expect(page.getByRole("button",{name:"继续当前练习"})).toBeVisible();
  expect((await current(page)).lesson).toBe("foundations");
  await click(page,"结束本轮并切换");
  const next = await current(page);
  expect(next.lesson).toBe("perpendicular");
  expect(next.rounds[0].end).toBe("stopped");
  await page.reload();
  await expect(page.locator(".tag").filter({hasText:"相互垂直的场强合成"})).toBeVisible();
  expect((await current(page)).round).toBe(2);
});

test("retry starts a different item and a hint never counts as independent",async ({page})=>{
  await page.goto("/");
  await click(page,"开始练习");
  await click(page,"负数");
  await answer(page,"4 向东");
  await answer(page,"0 无方向");
  await answer(page,"5 向东");
  await click(page,"跳过说明");
  await click(page,"查看本轮总结");
  await click(page,"再测一道同类题");
  await expect(page.getByRole("heading",{name:"直线上的两个场源"})).toBeVisible();
  await click(page,"我不会");
  await answer(page,"7 向东");
  await click(page,"跳过说明");
  await click(page,"查看本轮总结");
  await page.getByRole("link",{name:"查看学习进度"}).click();
  await page.getByRole("button",{name:/只看错题/}).click();
  await expect(page.locator("details")).toHaveCount(2);
  await expect(page.locator("summary").first()).toContainText("求助后答对");
  await page.locator("summary").last().click();
  await expect(page.locator("details").last()).toContainText("大小对了，再检查结果指向哪里");
  await expect(page.locator("dl div").last()).toContainText("0 次");
});
