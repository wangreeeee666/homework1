import Link from "next/link";
import type { Event } from "@prisma/client";
import { availability, dateParts, dateText } from "@/lib/display";
export function Notice({ text }: { text?: string }) {
  return text ? (
    <p className="notice" role="status">
      {text}
    </p>
  ) : null;
}
export function Poster({ category, date }: { category: string; date: Date }) {
  const style =
    (
      { 文化: "film", 讲座: "sky", 运动: "sport", 志愿: "books" } as Record<
        string,
        string
      >
    )[category] || "film";
  const parts = dateParts(date);
  return (
    <div className={"poster " + style} aria-hidden="true">
      <div className="art">
        <i />
        <i />
        <i />
      </div>
      <span className="date-mark">
        {parts.find((p) => p.type === "month")?.value} /{" "}
        {parts.find((p) => p.type === "day")?.value}
      </span>
    </div>
  );
}
export type Listed = Event & { _count: { registrations: number } };
export function Card({ event }: { event: Listed }) {
  return (
    <Link href={"/events/" + event.id} className="card">
      <Poster category={event.category} date={event.startsAt} />
      <div className="card-body">
        <div className="meta">
          <span className="tag">{event.category}</span>
          <span>
            {availability(
              event.capacity,
              event._count.registrations,
              event.deadline,
            )}
          </span>
        </div>
        <h3>{event.title}</h3>
        <p>{dateText(event.startsAt)}</p>
        <p>{event.venue}</p>
      </div>
    </Link>
  );
}
export function Action({
  id,
  action,
  label,
  from,
}: {
  id: number;
  action: "join" | "cancel";
  label: string;
  from?: string;
}) {
  return (
    <form method="post" action={"/do/" + action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="from" value={from || ""} />
      <button>{label}</button>
    </form>
  );
}
