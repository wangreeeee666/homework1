export const categories = ["文化", "讲座", "运动", "志愿"];
export function parseEvent(form, now = new Date()) {
  const field = (key) => String(form.get(key) ?? "").trim();
  const title = field("title"),
    venue = field("venue"),
    category = field("category");
  const description = field("description"),
    capacity = Number(field("capacity"));
  const time = (key) => {
    const raw = field(key);
    // Use UTC for a timezone-independent check of the entered calendar fields.
    // Date can roll February 30 into March, even when the input matches the pattern.
    const calendar = new Date(raw + ":00Z");
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw) ||
        !Number.isFinite(calendar.getTime()) ||
        calendar.toISOString().slice(0, 16) !== raw) {
      throw new Error("请填写有效的日期和时间（北京时间）");
    }
    return new Date(raw + ":00+08:00");
  };
  const startsAt = time("startsAt"),
    deadline = time("deadline");
  if (
    !title ||
    title.length > 80 ||
    !venue ||
    venue.length > 100 ||
    !description ||
    description.length > 2000 ||
    !categories.includes(category) ||
    !Number.isSafeInteger(capacity) ||
    capacity < 1 ||
    capacity > 10000
  )
    throw new Error("请检查活动名称、类别、地点、介绍和人数（1 至 10000）");
  if (!(deadline > now && startsAt >= deadline))
    throw new Error("截止时间须晚于现在，且不得晚于开始时间");
  return { title, category, venue, description, capacity, startsAt, deadline };
}

export async function register(db, userId, eventId, now = new Date()) {
  // SQLite serializes writes. Read capacity and insert inside the same write statement.
  const count = await db.$executeRaw`
    INSERT INTO Registration (userId, eventId, createdAt)
    SELECT ${userId}, id, ${now} FROM Event e
    WHERE e.id = ${eventId} AND e.deadline > ${now}
      AND (SELECT COUNT(*) FROM Registration WHERE eventId=e.id) < e.capacity
    ON CONFLICT(userId,eventId) DO NOTHING`;
  if (count === 1) return "报名成功";
  const event = await db.event.findUnique({ where: { id: eventId } });
  if (!event) return "活动不存在";
  if (
    await db.registration.findUnique({
      where: { userId_eventId: { userId, eventId } },
    })
  )
    return "你已经报名";
  return event.deadline <= now ? "报名已截止" : "名额已满";
}
export async function cancel(db, userId, eventId) {
  const result = await db.registration.deleteMany({
    where: { userId, eventId },
  });
  return result.count ? "已取消报名" : "没有可取消的报名";
}
