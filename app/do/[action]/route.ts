import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser, endSession, startSession } from "@/lib/auth";
import { matchesPassword } from "@/lib/password.mjs";
import { register, cancel, parseEvent } from "@/lib/events.mjs";

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ action: string }> },
) {
  const { action } = await ctx.params;
  const origin = req.headers.get("origin");
  const sender = origin && URL.canParse(origin) ? new URL(origin) : null;
  if (
    !sender ||
    !["http:", "https:"].includes(sender.protocol) ||
    sender.host !== req.headers.get("host")
  )
    return new Response("请求来源无效", { status: 403 });
  const form = await req.formData();
  const id = Number(form.get("id"));
  function go(path: string, message?: string) {
    const dest = new URL(path, sender!.origin);
    if (message) dest.searchParams.set("msg", message);
    return NextResponse.redirect(dest, 303);
  }
  if (action === "login") {
    const username = String(form.get("username") ?? "");
    const password = String(form.get("password") ?? "");
    const user =
      username.length <= 80 &&
      (await db.user.findUnique({ where: { username } }));
    if (
      !user ||
      password.length > 200 ||
      !matchesPassword(password, user.passwordHash)
    )
      return go("/login", "账号或密码不正确");
    await startSession(user.id, sender.protocol === "https:");
    return go("/");
  }
  if (action === "logout") {
    await endSession();
    return go("/");
  }
  const user = await currentUser();
  if (!user) return go("/login", "请先登录");
  if (action === "create") {
    if (user.role !== "ADMIN")
      return new Response("仅管理员可发布活动", { status: 403 });
    let data;
    try {
      data = parseEvent(form);
    } catch (e) {
      return go("/admin", (e as Error).message);
    }
    const event = await db.event.create({
      data: { ...data, ownerId: user.id },
    });
    return go("/events/" + event.id, "活动已发布");
  }
  if (action === "delete") {
    if (user.role !== "ADMIN")
      return new Response("仅管理员可删除活动", { status: 403 });
    if (!Number.isSafeInteger(id) || id < 1 || form.get("confirmed") !== "yes")
      return new Response("请先选择并确认要删除的活动", { status: 400 });
    const [, event] = await db.$transaction([
      db.registration.deleteMany({ where: { eventId: id } }),
      db.event.deleteMany({ where: { id } }),
    ]);
    return go("/admin", event.count ? "活动已删除" : "活动已不存在");
  }
  if (!["join", "cancel"].includes(action))
    return new Response("操作不存在", { status: 404 });
  if (user.role !== "STUDENT")
    return new Response("仅学生可报名", { status: 403 });
  if (!Number.isSafeInteger(id) || id < 1)
    return new Response("活动编号无效", { status: 400 });
  const message =
    action === "join"
      ? await register(db, user.id, id)
      : await cancel(db, user.id, id);
  return go(form.get("from") === "mine" ? "/mine" : "/events/" + id, message);
}
