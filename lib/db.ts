import { PrismaClient } from "@prisma/client";
const cache = globalThis as typeof globalThis & { campusDb?: PrismaClient };
export const db = cache.campusDb ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") cache.campusDb = db;
