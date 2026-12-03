import { redirect } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { categories } from "@/lib/events.mjs";
import { Notice } from "../ui";
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<{ event?: string; msg?: string; confirm?: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/");
  const query = await searchParams;
  const events = await db.event.findMany({
    orderBy: { startsAt: "asc" },
    include: { _count: { select: { registrations: true } } },
  });
  const selected =
    events.find((e) => String(e.id) === query.event) || events[0];
  const roster = selected
    ? await db.registration.findMany({
        where: { eventId: selected.id },
        include: { user: { select: { name: true, username: true } } },
      })
    : [];
  return (
    <>
      <h1>活动管理</h1>
      <Notice text={query.msg} />
      <div className="admin">
        <section className="box">
          <h2>发布活动</h2>
          <form className="fields" method="post" action="/do/create">
            <label>
              活动名称
              <input name="title" required maxLength={80} />
            </label>
            <label>
              类别
              <select name="category">
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              集合地点
              <input name="venue" required maxLength={100} />
            </label>
            <label>
              人数上限
              <input
                type="number"
                name="capacity"
                min="1"
                max="10000"
                required
              />
            </label>
            <label>
              开始时间（北京时间）
              <input type="datetime-local" name="startsAt" required />
            </label>
            <label>
              报名截止（北京时间）
              <input type="datetime-local" name="deadline" required />
            </label>
            <label>
              活动介绍
              <textarea name="description" required maxLength={2000} />
            </label>
            <button>发布活动</button>
          </form>
        </section>
        <aside className="box">
          <h2>报名名单</h2>
          <div className="event-list">
            {events.map((e) => (
              <Link
                className={selected?.id === e.id ? "chosen" : ""}
                href={"/admin?event=" + e.id}
                key={e.id}
              >
                {e.title} · {e._count.registrations} 人
              </Link>
            ))}
          </div>
          <h3>{selected?.title}</h3>
          {roster.length ? (
            <ul>
              {roster.map((r) => (
                <li key={r.id}>
                  {r.user.name}（{r.user.username}）
                </li>
              ))}
            </ul>
          ) : (
            <p>暂无报名</p>
          )}
          {selected && (
            query.confirm === "delete" && query.event === String(selected.id) ? (
              <form method="post" action="/do/delete" className="fields">
                <input type="hidden" name="id" value={selected.id} />
                <p>确定删除「{selected.title}」吗？活动及其报名记录将一并删除。当前报名人数：{roster.length}。</p>
                <Link href={"/admin?event=" + selected.id}>取消</Link>
                <button name="confirmed" value="yes">确认删除</button>
              </form>
            ) : (
              <Link href={"/admin?event=" + selected.id + "&confirm=delete"}>删除活动</Link>
            )
          )}
        </aside>
      </div>
    </>
  );
}
