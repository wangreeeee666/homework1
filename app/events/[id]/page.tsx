import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { dateText, availability } from "@/lib/display";
import { Poster, Notice, Action } from "../../ui";
export default async function Detail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ msg?: string }>;
}) {
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) notFound();
  const event = await db.event.findUnique({
    where: { id },
    include: {
      owner: { select: { name: true } },
      _count: { select: { registrations: true } },
    },
  });
  if (!event) notFound();
  const user = await currentUser();
  const joined =
    user &&
    (await db.registration.findUnique({
      where: { userId_eventId: { userId: user.id, eventId: id } },
    }));
  const available =
    event.deadline > new Date() && event.capacity > event._count.registrations;
  return (
    <>
      <Link className="back" href="/">
        返回活动广场
      </Link>
      <Notice text={(await searchParams).msg} />
      <div className="detail">
        <article>
          <Poster category={event.category} date={event.startsAt} />
          <span className="tag">{event.category}</span>
          <h1>{event.title}</h1>
          <h2>活动介绍</h2>
          <p className="description">{event.description}</p>
        </article>
        <aside className="box">
          <h2>报名信息</h2>
          <dl>
            <dt>开始时间</dt>
            <dd>{dateText(event.startsAt)}</dd>
            <dt>报名截止</dt>
            <dd>{dateText(event.deadline)}</dd>
            <dt>集合地点</dt>
            <dd>{event.venue}</dd>
            <dt>组织者</dt>
            <dd>{event.owner.name}</dd>
            <dt>名额</dt>
            <dd>
              {availability(
                event.capacity,
                event._count.registrations,
                event.deadline,
              )}{" "}
              · 共 {event.capacity} 席
            </dd>
          </dl>
          {joined ? (
            <Action id={id} action="cancel" label="取消报名" />
          ) : user?.role === "ADMIN" ? (
            <Link href={"/admin?event=" + id}>查看报名名单</Link>
          ) : !available ? (
            <button disabled>暂不可报名</button>
          ) : user ? (
            <Action id={id} action="join" label="立即报名" />
          ) : (
            <Link className="pill" href="/login">
              登录后报名
            </Link>
          )}
        </aside>
      </div>
    </>
  );
}
