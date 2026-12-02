import { Notice } from "../ui";
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  return (
    <section className="login box">
      <h1>登录校集</h1>
      <Notice text={(await searchParams).msg} />
      <form method="post" action="/do/login" className="fields">
        <label>
          账号
          <input
            name="username"
            autoComplete="username"
            required
            maxLength={80}
          />
        </label>
        <label>
          密码
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            maxLength={200}
          />
        </label>
        <button>登录</button>
      </form>
      <details>
        <summary>课程演示账号</summary>
        <p>
          学生：lin、zhou
          <br />
          管理员：organizer
          <br />
          演示密码：Campus-Demo-2026
        </p>
      </details>
    </section>
  );
}
