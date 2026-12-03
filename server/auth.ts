// authインスタンスを作成している。これで認証に関わる関数を呼び出す。

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "./db";

if (
  !process.env.BETTER_AUTH_SECRET ||
  process.env.BETTER_AUTH_SECRET.length < 32
) {
  throw new Error(
    "BETTER_AUTH_SECRETには32文字以上のランダムな値を設定してください",
  );
}

export const clientOrigin =
  process.env.CLIENT_ORIGIN ?? "http://localhost:5173";

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg" }),
  trustedOrigins: [clientOrigin],
  emailAndPassword: { enabled: true },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    // DBのセッション削除をすぐ観察できるよう、Cookieキャッシュを使わない。
    cookieCache: { enabled: false },
  },
});
