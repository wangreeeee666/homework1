import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";

const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const cookieName = "campus_session";
export async function currentUser() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  const row = await db.session.findUnique({
    where: { digest: digest(token) },
    include: {
      user: { select: { id: true, name: true, role: true } },
    },
  });
  return row && row.expiresAt > new Date() ? row.user : null;
}
export async function endSession() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token) await db.session.deleteMany({ where: { digest: digest(token) } });
  jar.delete(cookieName);
}
export async function startSession(userId: number, secure: boolean) {
  await endSession();
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 8 * 3600000);
  await db.session.create({
    data: { userId, digest: digest(token), expiresAt: expires },
  });
  (await cookies()).set(cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    expires,
  });
}
