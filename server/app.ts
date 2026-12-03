import { Hono } from "hono";
import { cors } from "hono/cors";
import { auth, clientOrigin } from "./auth";
import { requireAuth, type AuthEnv } from "./require-auth";
import { todos } from "./todos";

export const app = new Hono<AuthEnv>();

app.use("/api/*", cors({ origin: clientOrigin, credentials: true }));
app.use("/api/*", async (c, next) => {
  // CORSだけでは書き込みを防げないため、独自APIにもOrigin検証を行う。
  const origin = c.req.header("Origin");
  if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method) && origin && origin !== clientOrigin) {
    return c.json({ error: "許可されていないOriginです" }, 403);
  }
  await next();
});
app.all("/api/auth/*", (c) => auth.handler(c.req.raw));
app.get("/api/me", requireAuth, (c) => c.json(c.get("user")));
app.route("/api/todos", todos);

app.onError((error, c) => {
  console.error(error);
  return c.json({ error: "サーバーでエラーが発生しました" }, 500);
});
