import { test } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { hashPassword, matchesPassword } from "../lib/password.mjs";
import { register, cancel, parseEvent } from "../lib/events.mjs";
import { freshDatabase } from "./fixtures.mjs";

test("同一个密码使用不同盐值，错误密码校验失败", () => {
  const hash = hashPassword("sample");
  assert.notEqual(hash, hashPassword("sample"));
  assert.ok(matchesPassword("sample", hash));
  assert.equal(matchesPassword("bad", hash), false);
});

const form = () =>
  new URLSearchParams({
    title: " 星空夜谈 ",
    category: "讲座",
    venue: "礼堂",
    description: "观星",
    capacity: "1",
    startsAt: "2030-01-01T20:00",
    deadline: "2030-01-01T18:00",
  });
const now = new Date("2026-01-01");
test("发布表单清理空白并将北京时间转换为 UTC", () => {
  const event = parseEvent(form(), now);
  assert.equal(event.title, "星空夜谈");
  assert.equal(event.startsAt.toISOString(), "2030-01-01T12:00:00.000Z");
});
for (const [field, value] of [
  ["title", " "],
  ["category", "未知"],
  ["capacity", "0"],
  ["capacity", "1.5"],
  ["deadline", "2025-02-01T12:00"],
  ["deadline", "2030-01-01T22:00"],
  ["startsAt", "无时间"],
  ["startsAt", "2030-02-30T18:00"],
  ["deadline", "2027-02-29T12:00"],
  ["startsAt", "2030-01-01T24:00"],
]) {
  test("拒绝 " + field + "=" + value, () => {
    const input = form();
    input.set(field, value);
    assert.throws(() => parseEvent(input, now));
  });
}

test("两条独立数据库连接报名最后一席，取消后释放名额", async () => {
  const fixture = freshDatabase();
  const a = new PrismaClient({ datasourceUrl: fixture.url });
  const b = new PrismaClient({ datasourceUrl: fixture.url });
  try {
    for (const username of ["a", "b"])
      await a.user.create({
        data: { username, name: username, passwordHash: "fixture" },
      });
    const event = await a.event.create({
      data: { ...parseEvent(form(), now), ownerId: 1 },
    });
    const later = new Date("2026-01-02");
    const result = await Promise.all([
      register(a, 1, event.id, later),
      register(b, 2, event.id, later),
    ]);
    assert.deepEqual(result.sort(), ["名额已满", "报名成功"].sort());
    const rows = await b.registration.findMany();
    assert.equal(rows.length, 1);
    const user = rows[0].userId,
      other = user === 1 ? 2 : 1;
    assert.equal(await register(b, user, event.id, later), "你已经报名");
    assert.equal(await cancel(b, other, event.id), "没有可取消的报名");
    assert.equal(await cancel(b, user, event.id), "已取消报名");
    assert.equal(await register(a, other, event.id, later), "报名成功");
    assert.equal(await cancel(b, other, event.id), "已取消报名");
    assert.equal(
      await register(b, user, event.id, new Date("2031-01-01")),
      "报名已截止",
    );
    assert.equal(await register(a, user, 999, later), "活动不存在");
  } finally {
    await Promise.all([a.$disconnect(), b.$disconnect()]);
    fixture.cleanup();
  }
});

test("接受闰年二月二十九日，跨 UTC 日期仍按北京时间解释", () => {
  const input = form();
  input.set("startsAt", "2028-02-29T00:15");
  input.set("deadline", "2028-02-28T23:45");
  const event = parseEvent(input, now);
  assert.equal(event.startsAt.toISOString(), "2028-02-28T16:15:00.000Z");
});
