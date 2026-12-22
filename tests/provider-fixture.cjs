// Loaded only by the isolated Playwright server. No upstream model calls.
const original = globalThis.fetch;
globalThis.fetch = async function (resource, opts) {
  const url = String(resource.url || resource);
  if (!url.includes("api.deepseek.com")) return original(resource, opts);
  const { messages, model } = JSON.parse(opts.body);
  if (!String(opts.headers.Authorization).endsWith("test-fixture-key-0001") || model !== "deepseek-flash")
    return new Response(null, { status: 401 });
  const input = messages[1].content;
  let content = "测试导师：你先尝试了什么？";
  if (Array.isArray(input)) {
    if (!input[1].image_url.url.startsWith("data:image/jpeg;base64,"))
      return new Response(null, { status: 400 });
    content = "图中有一根长度为 3 m 的绳子。";
  } else if (JSON.parse(input).task) {
    content = "测试追问：先检查方向，你选择哪边为正？";
  }
  return Response.json({ choices: [{ message: { content }, finish_reason: "stop" }] });
};
