import { Hono } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { auth, clientOrigin } from "./auth";
import { requireAuth, type AuthEnv } from "./require-auth";
import { todos } from "./todos";

export const app = new Hono<AuthEnv>();

// originの検証
app.use("/api/*", cors({ origin: clientOrigin, credentials: true }));
app.use("/api/*", async (c, next) => {
  // CORSだけでは書き込みを防げないため、独自APIにもOrigin検証を行う。
  const origin = c.req.header("Origin");
  if (
    !["GET", "HEAD", "OPTIONS"].includes(c.req.method) &&
    origin &&
    origin !== clientOrigin
  ) {
    return c.json({ error: "許可されていないOriginです" }, 403);
  }
  await next();
});

// /api/auth/*のエンドポイントの処理はauth.handlerに任せる。
// routeと同じような概念。routeはHonoインスタンス限定。
app.all("/api/auth/*", (c) => auth.handler(c.req.raw));

app.get("/api/me", requireAuth, (c) => c.json(c.get("user")));

// /api/todos以下の処理をtodosに任せる。todosはHonoインスタンス。
app.route("/api/todos", todos);

app.onError((error, c) => {
  if (error instanceof HTTPException) return c.json({ error: error.message }, error.status);
  console.error(error);
  return c.json({ error: "サーバーでエラーが発生しました" }, 500);
});
