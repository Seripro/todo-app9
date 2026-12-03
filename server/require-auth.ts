// 認証に関するミドルウェアを作成している。

// Todo取得のリクエスト
//   ↓
// requireAuth：ログイン確認
//   ↓ 確認できた場合だけ進む
// Todo取得処理
//   ↓
// レスポンス

import { createMiddleware } from "hono/factory";
import { auth } from "./auth";

// リクエスト内で共有する値をVariablesに定義する。これでuser情報をリクエスト内で利用できる。
export type AuthEnv = {
  Variables: { user: typeof auth.$Infer.Session.user };
};

export const requireAuth = createMiddleware<AuthEnv>(async (c, next) => {
  // ブラウザが送ったCookieをBetter Authに検証してもらう。
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "ログインが必要です" }, 401);

  // そのエンドポイントの後続の処理がc.getでuser情報を扱えるようになる。
  c.set("user", session.user);
  // 後続の処理へ進む。
  await next();
});
