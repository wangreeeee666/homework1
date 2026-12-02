import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../lib/password.mjs";

const db = new PrismaClient();
try {
  const users = [
    ["lin", "林同学", "STUDENT"],
    ["zhou", "周同学", "STUDENT"],
    ["organizer", "活动中心", "ADMIN"],
  ];
  for (const [username, name, role] of users) {
    await db.user.upsert({
      where: { username },
      update: {},
      create: {
        username,
        name,
        role,
        passwordHash: hashPassword("Campus-Demo-2026"),
      },
    });
  }
  const owner = await db.user.findUniqueOrThrow({
    where: { username: "organizer" },
  });
  const events = [
    [
      "暮色里的校园摄影漫步",
      "文化",
      "图书馆南门",
      1,
      3,
      "在日落前集合，沿校园步道寻找三种不同的光线。带上手机或相机，结束时分享一张最喜欢的作品。",
    ],
    [
      "从一张星图认识夜空",
      "讲座",
      "理科楼 302",
      32,
      5,
      "用一张星图辨认冬季星座，在模拟观测中练习定位天体。无需天文基础。",
    ],
    [
      "周末飞盘入门局",
      "运动",
      "东区草坪",
      18,
      7,
      "热身后分组练习正反手传盘，以一场友谊赛结束。适合第一次接触飞盘的同学。",
    ],
    [
      "为旧书寻找新读者",
      "志愿",
      "学生中心一楼",
      12,
      10,
      "一起整理捐赠图书、制作分类卡片，完成一场面向全校的旧书交换活动。",
    ],
  ];
  for (const [title, category, venue, capacity, days, description] of events) {
    if (await db.event.findFirst({ where: { title, ownerId: owner.id } }))
      continue;
    // 按北京时间（UTC+8）生成 days 天后 16:00，避免受电脑时区影响
    const beijingNow = new Date(Date.now() + 8 * 3600000);
    const startsAt = new Date(
      Date.UTC(
        beijingNow.getUTCFullYear(),
        beijingNow.getUTCMonth(),
        beijingNow.getUTCDate() + days,
        8, // 北京时间 16:00 = UTC 08:00
      ),
    );
    await db.event.create({
      data: {
        title,
        category,
        venue,
        capacity,
        description,
        startsAt,
        deadline: new Date(startsAt.getTime() - 3600000),
        ownerId: owner.id,
      },
    });
  }
} finally {
  await db.$disconnect();
}
