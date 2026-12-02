import { redirect } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { dateText } from "@/lib/display";
import { Action, Notice } from "../ui";
export default async function Mine({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const rows = await db.registration.findMany({
    where: { userId: user.id },
    include: { event: true },
    orderBy: { createdAt: "desc" },
  });
  return (
    <>
      <h1>
        我的报名<span className="count">共 {rows.length} 项</span>
      </h1>
      <Notice text={(await searchParams).msg} />
      {!rows.length && (
        <div className="box">
          还没有报名记录。<Link href="/">浏览活动</Link>
        </div>
      )}
      {rows.map(({ event }) => (
        <article className="row" key={event.id}>
          <div>
            <Link href={"/events/" + event.id}>
              <h3>{event.title}</h3>
            </Link>
            <p>
              {dateText(event.startsAt)} · {event.venue}
            </p>
          </div>
          <Action id={event.id} action="cancel" from="mine" label="取消报名" />
        </article>
      ))}
    </>
  );
}
