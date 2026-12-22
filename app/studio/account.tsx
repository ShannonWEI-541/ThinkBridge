import { useState, useRef } from "react";
import { KeyRound, Download, Upload } from "lucide-react";
import type { Studio } from "./use-studio";
import { exportActive, parseActiveBackup, readActiveSnapshot } from "../../lib/active-storage.ts";
import type { Session } from "../../lib/crp-controller.ts";

export function Backups({ a }: { a: Studio }) {
  const [notice, set] = useState("");
  const [pending, review] = useState<{ next: Session; before: Session } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const logged = !!a.profile.user;
  const [guest] = useState(() => {
    try {
      return logged ? readActiveSnapshot().session : null;
    } catch {
      return null;
    }
  });
  const canImport = !logged || (!a.s.round && !a.s.dialogue?.length && !a.s.goalText);
  const frozen = a.s.stage === "reflect";
  function preview(next: Session | null) {
    review(next ? { next, before: a.s } : null);
    set(
      next
        ? "即将导入 " + next.round + " 轮记录及相关记忆、对话。请确认来源与内容。"
        : "无法识别备份或未找到访客记录。",
    );
  }
  async function confirm() {
    if (!pending) return;
    if (a.s !== pending.before || !canImport) {
      set("学习进度已更新，未替换。请重新选择备份。");
      review(null);
      return;
    }
    if (await a.save(pending.next)) {
      review(null);
      set("已导入学习记录。");
    }
  }
  return (
    <section className="panel">
      <h2>学习备份</h2>
      <p>备份包含个人作答、对话和学习记忆，请妥善保管。密钥和题目图片不会导出。</p>
      {frozen ? (
        <p>完成本轮思路说明后，再导出或恢复记录。</p>
      ) : (
        <>
          <div className="actions">
            <button className="light" onClick={() => exportActive(a.s)}>
              <Download />
              导出学习备份
            </button>
            {canImport && (
              <>
                <button className="light" onClick={() => file.current?.click()}>
                  <Upload />
                  导入备份
                </button>
                <input
                  hidden
                  type="file"
                  ref={file}
                  accept=".json,application/json"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    try {
                      preview(f.size <= 4 * 1024 * 1024 ? parseActiveBackup(await f.text()) : null);
                    } catch {
                      preview(null);
                    }
                  }}
                />
                {logged && (
                  <button className="quiet" onClick={() => preview(readActiveSnapshot().session)}>
                    导入本浏览器访客记录
                  </button>
                )}
              </>
            )}
          </div>
          {canImport && guest && (
            <p>本浏览器有 {guest.round} 轮访客练习。可以先预览再导入，也可以继续留在本机。</p>
          )}
          {!canImport && <small>仅空账号可导入，防止覆盖已提交的作答。</small>}
          {notice && <p role="status">{notice}</p>}
          {pending && (
            <div className="actions">
              <button disabled={a.busy} className="primary" onClick={confirm}>
                {logged ? "确认导入账号" : "替换本机记录"}
              </button>
              <button
                className="quiet"
                onClick={() => {
                  review(null);
                  set("");
                }}
              >
                取消
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
export default function Account({ a }: { a: Studio }) {
  const { cloud, user, mode, stored } = a.profile;
  const [name, rename] = useState(""),
    [proof, password] = useState(""),
    [key, change] = useState("");
  const [vault, toggle] = useState(false),
    [message, notify] = useState("");
  const auth = (action: string) =>
    a.run(async () => {
      notify("");
      const data = await a.send(action, { name, proof: action === "otp" ? "" : proof });
      if (data.sent) {
        notify("验证码已发送，请查看邮箱。");
        return;
      }
      try {
        localStorage.setItem("tb-login", String(Date.now()));
      } finally {
        location.reload();
      }
    });
  const authorize = (action: string, kind: string) =>
    a.run(async () => {
      notify("");
      await a.send(action, { kind, ...(action === "key" ? { key, consent: vault } : {}) });
      change("");
      toggle(false);
      await a.load(true);
      notify(action === "key" ? "已启用，首次调用时验证密钥。" : "已移除授权。");
    });
  return (
    <div className="narrow">
      <h1>账号与设置</h1>
      <section className="panel">
        <h2>{cloud ? "邮箱登录与同步" : "本机账号"}</h2>
        <p>
          {cloud
            ? "登录后自动同步学习记录。访客数据仅在你选择导入后才会同步。"
            : "当前是本机版。账号和学习记录保存在这台电脑的服务目录，未连接云端。访客记录单独保存在浏览器。"}
        </p>
        {a.profile.offline ? (
          <p>同步服务已暂停，仍可使用访客课堂。</p>
        ) : user ? (
          <div className="actions">
            <strong>{user.label}</strong>
            <button className="light" disabled={a.busy} onClick={() => auth("logout")}>
              退出账号
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void auth("login");
            }}
          >
            <label>
              {cloud ? "电子邮箱" : "用户名"}
              <input
                required
                type={cloud ? "email" : "text"}
                autoComplete="username"
                value={name}
                onChange={(e) => rename(e.target.value)}
              />
            </label>
            <label>
              {cloud ? "邮箱验证码" : "密码"}
              <input
                required
                type={cloud ? "text" : "password"}
                autoComplete={cloud ? "one-time-code" : "current-password"}
                placeholder={cloud ? "请输入收到的验证码" : "至少 8 个字符"}
                value={proof}
                onChange={(e) => password(e.target.value)}
              />
            </label>
            <div className="actions">
              <button disabled={a.busy} className="primary">
                登录账号
              </button>
              <button
                disabled={a.busy || !name.trim()}
                type="button"
                className="light"
                onClick={() => auth(cloud ? "otp" : "register")}
              >
                {cloud ? "发送验证码" : "注册本机账号"}
              </button>
            </div>
          </form>
        )}
      </section>
      {message && (
        <p role="status" className="feedback">
          {message}
        </p>
      )}
      <section className="panel">
        <h2>
          <KeyRound /> DeepSeek 私人导师
        </h2>
        <p>
          使用自己的 API Key，费用由 DeepSeek
          收取。全科问答发送近期对话与目标，带练发送当前题、近期作答和本主题记忆。拍照仅发送确认的选区。独立检测不调用模型。
        </p>
        {!user ? (
          <small>登录后可授权。无需密钥即可学习三个专项单元。</small>
        ) : (
          <>
            <strong>
              当前状态　{mode === "none" ? "未启用" : mode === "temporary" ? "临时使用中" : "已加密托管"}
            </strong>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void authorize("key", vault ? "vault" : "temporary");
              }}
            >
              <label>
                DeepSeek API Key
                <input
                  type="password"
                  value={key}
                  autoComplete="off"
                  maxLength={200}
                  required
                  onChange={(e) => change(e.target.value)}
                />
              </label>
              <label className="check">
                <input type="checkbox" checked={vault} onChange={(e) => toggle(e.target.checked)} />
                我同意加密托管，供此账号的其他登录设备使用
              </label>
              <small>
                {vault
                  ? cloud
                    ? "由服务端加密保存，可随时撤销。"
                    : "预览环境将密文和加密密钥分别保存在本机同一目录，仅适合本机试用。"
                  : "仅存服务进程内存，30 分钟后、退出或服务重启后失效。"}
                {stored && !vault ? "临时授权结束后恢复托管授权。" : ""}
              </small>
              <div className="actions">
                <button className="primary" disabled={!key.trim() || a.busy}>
                  授权并启用
                </button>
                {mode === "temporary" && (
                  <button type="button" className="light" onClick={() => authorize("forget", "temporary")}>
                    结束临时授权
                  </button>
                )}
                {stored && (
                  <button
                    type="button"
                    className="quiet"
                    onClick={() => {
                      if (confirm("从此账号移除托管密钥？其他设备也将停止使用此托管授权。"))
                        void authorize("forget", "vault");
                    }}
                  >
                    撤销托管
                  </button>
                )}
              </div>
            </form>
          </>
        )}
      </section>
      <Backups a={a} />
      <section className="panel">
        <h2>数据管理</h2>
        <p>清空当前{user ? "账号" : "访客"}的全部练习、记忆和对话。此操作无法撤销，授权需单独移除。</p>
        <button
          className="danger"
          disabled={a.busy}
          onClick={async () => {
            if (confirm("确认永久清空当前学习记录？") && (await a.save(null))) a.go("home");
          }}
        >
          清空学习记录
        </button>
      </section>
    </div>
  );
}
