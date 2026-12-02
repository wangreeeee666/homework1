// Open SQLite once so the first migration sees a database file on Windows.
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
try {
  await db.$queryRaw`SELECT 1`;
} finally {
  await db.$disconnect();
}
