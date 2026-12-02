import Link from "next/link";
import { currentUser } from "@/lib/auth";
import "./style.css";

export const metadata = {
  title: "校集 · 校园活动",
  description: "发现校园活动，管理你的报名。",
};
export const dynamic = "force-dynamic";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await currentUser();
  return (
    <html lang="zh-CN">
      <body>
        <header>
          <div className="nav">
            <Link href="/" className="brand">
              <b aria-hidden="true">✳</b>校集
            </Link>
            <nav>
              <Link href="/">活动广场</Link>
              <Link href="/mine">我的报名</Link>
              {user?.role === "ADMIN" && <Link href="/admin">活动管理</Link>}
            </nav>
            <div className="account">
              {user ? (
                <>
                  <span>{user.name}</span>
                  <form action="/do/logout" method="post">
                    <button className="quiet">退出</button>
                  </form>
                </>
              ) : (
                <Link href="/login" className="pill">
                  登录
                </Link>
              )}
            </div>
          </div>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
