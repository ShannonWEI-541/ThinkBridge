import ActiveShell from "../active-shell";

export default function About() {
  return <ActiveShell><main className="tb-card tb-text">
    <p className="tb-kicker">关于项目</p>
    <h1>把思路练到能独立使用</h1>
    <p>ThinkBridge 是学生的私人学习导师，支持全学科问答和高中数理化专项练习。导师先带你做一个判断，卡住时换成概念、另题例子或类比，能继续后逐步收起帮助，再给一道同类新题。</p>
    <h2>共同推理协议</h2>
    <p>Co-Reasoning Protocol（CRP）区分观察、带证据的暂时判断和不确定性。你可以纠正或删除判断，也可以跳过练习、请求答案、改目标或随时停止。第一次独立迁移通过规则评分。</p>
    <h2>研究与隐私</h2>
    <p>访客记录保存在浏览器。登录后保存到当前账号，可导出或清除。启用模型后，概念练习与带练会向 DeepSeek 发送当前题、近期作答和本主题记忆。问答会使用近期对话与学习目标。图片只发送确认的选区。独立新题由本地规则核对，并记录作答和求助情况。</p>
    <p>这是小范围试用版。专项课堂覆盖函数与图像、静电场和物质的量。独立新题的表现用于记录本轮，样本不足以证明普遍教学效果。</p>
    <div className="tb-actions"><a className="tb-primary" href="/">开始学习</a><a className="tb-link" href="/study/">学习计划</a><a className="tb-link" href="/research/">打开研究控制台</a></div>
  </main></ActiveShell>;
}
