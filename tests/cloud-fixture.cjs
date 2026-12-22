// Isolated REST/OTP contract substitute. Never contacts an external service.
const rows = new Map();
const raw = globalThis.fetch;
globalThis.fetch = async (resource, opts = {}) => {
  const url = new URL(resource.url || resource);
  if (["localhost", "127.0.0.1"].includes(url.hostname)) return raw(resource, opts);
  if (url.hostname !== "tb-fixture.invalid") throw Error("Unexpected provider");
  const data = opts.body && JSON.parse(opts.body);
  if (url.pathname === "/auth/v1/otp") return Response.json({});
  if (url.pathname === "/auth/v1/verify")
    return data.token === "654321"
      ? Response.json({ user: { email: data.email, id: "uid-" + data.email } })
      : new Response(null, { status: 400 });
  if (url.pathname !== "/rest/v1/tb_records") throw Error("Incorrect path");
  const id = url.searchParams.get("id")?.slice(3) ?? data.id;
  const existing = rows.get(id);
  if (opts.method === "DELETE") {
    rows.delete(id);
    return Response.json({});
  }
  if (opts.method === "PATCH" && existing?.rev !== url.searchParams.get("rev").slice(3))
    return Response.json([]);
  if (opts.method === "POST" && existing) return new Response(null, { status: 409 });
  if (data) rows.set(id, data);
  return Response.json(rows.has(id) ? [rows.get(id)] : []);
};
