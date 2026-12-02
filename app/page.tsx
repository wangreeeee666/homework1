import Link from "next/link";
import { db } from "@/lib/db";
import { categories } from "@/lib/events.mjs";
import { Card, Poster } from "./ui";
import { dateText } from "@/lib/display";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const filter = typeof params.category === "string" && categories.includes(params.category) ? params.category : "";
  const keyword = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const openOnly = params.open === "1";
  const now = new Date();
  const matches = await db.event.findMany({
    where: {
      category: filter || undefined,
      deadline: openOnly ? { gt: now } : undefined,
      OR: keyword ? [
        { title: { contains: keyword } },
        { venue: { contains: keyword } },
        { description: { contains: keyword } },
      ] : undefined,
    },
    orderBy: { startsAt: "asc" },
    include: { _count: { select: { registrations: true } } },
  });
  const events = openOnly ? matches.filter(e => e._count.registrations < e.capacity) : matches;
  const feature =
    !filter && !keyword && !openOnly &&
    events.find(
      (e) => e.deadline > now && e.capacity > e._count.registrations,
    );
  return (
    <>
      <h1>校园活动广场</h1>
      {feature && (
        <section className="feature">
          <div className="feature-text">
            <span className="eyebrow">近期活动 · {feature.category}</span>
            <h2>{feature.title}</h2>
            <p>
              {dateText(feature.startsAt)}　/　{feature.venue}
            </p>
            <Link className="feature-link" href={"/events/" + feature.id}>
              查看活动
            </Link>
          </div>
          <Poster category={feature.category} date={feature.startsAt} />
        </section>
      )}
      <section>
        <div className="section-head">
          <h2>活动日历</h2>
          <span>{events.length} 项活动</span>
        </div>
        <form action="/" method="get" role="search" aria-label="检索活动" className="event-search"
          key={JSON.stringify([keyword, filter, openOnly])}>
          <label>关键词<input name="q" type="search" defaultValue={keyword} maxLength={80} placeholder="活动名称、地点或介绍" /></label>
          <label>类别<select aria-label="类别" name="category" defaultValue={filter}><option value="">全部类别</option>
            {categories.map(c => <option key={c}>{c}</option>)}</select></label>
          <label className="open-only"><input type="checkbox" name="open" value="1" defaultChecked={openOnly} />仅看可报名</label>
          <button>查找活动</button>
          {(keyword || filter || openOnly) && <Link href="/">清除筛选</Link>}
        </form>
        <div className="grid">
          {events.map((e) => (
            <Card key={e.id} event={e} />
          ))}
        </div>
        {!events.length && <p>没有符合条件的活动。可以更换关键词或清除筛选。</p>}
      </section>
    </>
  );
}
