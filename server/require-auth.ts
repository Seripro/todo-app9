import { createMiddleware } from "hono/factory";
import { auth } from "./auth";

export type AuthEnv = {
  Variables: { user: typeof auth.$Infer.Session.user };
};

export const requireAuth = createMiddleware<AuthEnv>(async (c, next) => {
  // ブラウザが送ったCookieをBetter Authに検証してもらう。
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "ログインが必要です" }, 401);

  c.set("user", session.user);
  await next();
});
