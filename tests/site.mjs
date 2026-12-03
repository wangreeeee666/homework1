// Run after npm run build. All requests use a temporary, seeded SQLite database.
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { freshDatabase } from "./fixtures.mjs";
const fixture = freshDatabase();
const env = {
  ...process.env,
  DATABASE_URL: fixture.url,
  NEXT_TELEMETRY_DISABLED: "1",
};
let server;
try {
  const seed = spawnSync(process.execPath, ["scripts/seed.mjs"], {
    env,
    stdio: "inherit",
  });
  assert.equal(seed.status, 0);
  const probe = createServer();
  probe.listen(0, "127.0.0.1");
  await once(probe, "listening");
  const port = probe.address().port;
  await new Promise((r) => probe.close(r));
  const base = "http://127.0.0.1:" + port;
  server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      String(port),
    ],
    { env, stdio: "inherit" },
  );
  let ready = false;
  for (let i = 0; i < 100 && server.exitCode === null; i++) {
    try {
      if ((await fetch(base)).ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  assert.ok(ready, "生产服务器启动");
  const post = (action, body, cookie = "", origin = base) =>
    fetch(base + "/do/" + action, {
      method: "POST",
      redirect: "manual",
      headers: { cookie, origin },
      body: new URLSearchParams(body),
    });
  const login = async (username) => {
    const r = await post("login", { username, password: "Campus-Demo-2026" });
    assert.equal(r.status, 303);
    const cookie = r.headers
      .getSetCookie()
      .findLast(
        (c) =>
          c.startsWith("campus_session=") && !c.startsWith("campus_session=;"),
      );
    assert.ok(cookie, "登录后收到会话");
    return cookie.split(";")[0];
  };
  const page = async (path, cookie = "") =>
    (await fetch(base + path, { headers: { cookie } })).text();
  const responseMessage = (r) =>
    new URL(r.headers.get("location")).searchParams.get("msg");
  const student = await login("lin"),
    peer = await login("zhou"),
    admin = await login("organizer");
  const search = (q, category = "", open = "") =>
    page("/?" + new URLSearchParams({ q, category, open }));
  const photo = /暮色里的校园摄影漫步/;
  assert.match(await search("图书馆南门", "文化", "1"), photo);
  assert.match(await search("手机或相机"), photo);
  assert.match(await search("图书馆南门", "志愿"), /没有符合条件的活动/);
  assert.match(await page("/"), /暮色里的校园摄影漫步/);
  assert.doesNotMatch(
    await page("/?category=" + encodeURIComponent("志愿")),
    /暮色里的校园摄影漫步/,
  );
  assert.equal(
    (await post("join", { id: "1" }, student, "https://unrelated.invalid"))
      .status,
    403,
  );
  assert.equal((await post("create", {}, student)).status, 403);
  assert.equal(
    new URL((await post("join", { id: "1" })).headers.get("location")).pathname,
    "/login",
  );
  assert.equal(
    responseMessage(await post("join", { id: "1" }, student)),
    "报名成功",
  );
  assert.match(await page("/mine", student), /暮色里的校园摄影漫步/);
  assert.doesNotMatch(await search("图书馆", "文化", "1"), photo);
  assert.match(await search("图书馆", "文化"), photo);
  assert.equal(
    responseMessage(await post("join", { id: "1" }, peer)),
    "名额已满",
  );
  assert.match(await page("/admin?event=1", admin), /林同学/);
  assert.equal(
    responseMessage(await post("cancel", { id: "1" }, student)),
    "已取消报名",
  );
  assert.match(await search("图书馆", "文化", "1"), photo);
  assert.equal(
    responseMessage(await post("join", { id: "1" }, peer)),
    "报名成功",
  );
  const year = new Date().getFullYear() + 1;
  const created = await post(
    "create",
    {
      title: "测试讲座",
      category: "讲座",
      venue: "A101",
      capacity: "8",
      description: "来自生产环境回归测试",
      startsAt: year + "-01-01T20:00",
      deadline: year + "-01-01T18:00",
    },
    admin,
  );
  assert.match(
    await page(new URL(created.headers.get("location")).pathname),
    /测试讲座/,
  );
  const emptyId = new URL(created.headers.get("location")).pathname.split("/").pop();
  const deletion = { id: "1", confirmed: "yes" };
  assert.equal(new URL((await post("delete", deletion)).headers.get("location")).pathname, "/login");
  assert.equal((await post("delete", deletion, student)).status, 403);
  assert.equal((await post("delete", { id: "1" }, admin)).status, 400);
  const confirmation = await page("/admin?event=1&confirm=delete", admin);
  assert.match(confirmation, /确认删除/);
  assert.match(confirmation, /href="\/admin\?event=1">取消</);
  assert.match(await page("/admin?event=1", admin), /周同学/);
  assert.equal(responseMessage(await post("delete", { ...deletion, id: emptyId }, admin)), "活动已删除");
  assert.match(await page("/mine", peer), photo);
  assert.equal(responseMessage(await post("delete", deletion, admin)), "活动已删除");
  assert.doesNotMatch(await page("/mine", peer), photo);
  assert.doesNotMatch(await page("/"), photo);
  assert.equal(responseMessage(await post("delete", deletion, admin)), "活动已不存在");
  await post("logout", {}, student);
  assert.equal(
    new URL((await post("join", { id: "1" }, student)).headers.get("location"))
      .pathname,
    "/login",
  );
  console.log(
    "通过：生产首页、筛选、登录、来源校验、权限、报名、满员、释放名额、名单、发布与退出",
  );
} finally {
  if (server && server.exitCode === null && server.signalCode === null) {
    const closed = once(server, "exit");
    server.kill();
    await closed;
  }
  fixture.cleanup();
}
