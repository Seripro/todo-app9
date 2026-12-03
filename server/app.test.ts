import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { app } from "./app";
import { account, session, user } from "./auth-schema";
import { clientOrigin } from "./auth";
import { db, pool } from "./db";

const password = "test-password-123";
const userIds: string[] = [];
type Identity = { id: string; email: string; cookie: string; token: string };
let alice: Identity;
let bob: Identity;

function request(
  path: string,
  method = "GET",
  cookie = "",
  body?: unknown,
  origin = clientOrigin,
) {
  return app.request(`http://localhost:3000/api${path}`, {
    method,
    headers: {
      Origin: origin,
      Cookie: cookie,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function register(): Promise<Identity> {
  const email = `${randomUUID()}@example.com`;
  const response = await request("/auth/sign-up/email", "POST", "", {
    name: "Test",
    email,
    password,
  });
  expect(response.status).toBe(200);
  const body = await response.json();
  userIds.push(body.user.id);
  const setCookie = response.headers
    .getSetCookie()
    .find((value) => value.startsWith("better-auth.session_token="));
  expect(setCookie).toBeTruthy();
  expect(setCookie).toMatch(/HttpOnly/i);
  expect(setCookie).toMatch(/SameSite=Lax/i);
  return {
    id: body.user.id,
    email,
    token: body.token,
    cookie: setCookie!.split(";")[0],
  };
}

beforeAll(async () => {
  alice = await register();
  bob = await register();
});
afterAll(async () => {
  // 全テーブルの初期化はせず、この実行で作ったユーザーだけを削除する。
  try {
    if (userIds.length) await db.delete(user).where(inArray(user.id, userIds));
  } finally {
    await pool.end();
  }
});

describe("認証とセッション", () => {
  it("未ログインのユーザー情報・Todo操作を401にする", async () => {
    for (const [path, method] of [
      ["/me", "GET"],
      ["/todos", "GET"],
      ["/todos", "POST"],
      ["/todos/unknown", "PATCH"],
      ["/todos/unknown", "DELETE"],
    ]) {
      expect((await request(path, method)).status).toBe(401);
    }
  });

  it("現在のユーザーを返し、パスワードを平文で保存しない", async () => {
    const response = await request("/me", "GET", alice.cookie);
    expect(response.status).toBe(200);
    expect((await response.json()).id).toBe(alice.id);
    const [saved] = await db
      .select()
      .from(account)
      .where(eq(account.userId, alice.id));
    expect(saved.providerId).toBe("credential");
    expect(saved.password).toBeTruthy();
    expect(saved.password).not.toBe(password);
  });

  it("正しいパスワードでログインできる", async () => {
    const response = await request("/auth/sign-in/email", "POST", "", {
      email: alice.email,
      password,
    });
    expect(response.status).toBe(200);
    expect((await response.json()).user.id).toBe(alice.id);
  });

  it("間違ったパスワードを拒否する", async () => {
    expect(
      (
        await request("/auth/sign-in/email", "POST", "", {
          email: alice.email,
          password: "wrong-password",
        })
      ).status,
    ).toBe(401);
  });

  it("改ざんしたCookieを拒否する", async () => {
    expect(
      (await request("/me", "GET", `${alice.cookie}tampered`)).status,
    ).toBe(401);
  });

  it("DBから削除されたセッションを拒否する", async () => {
    const identity = await register();
    await db.delete(session).where(eq(session.token, identity.token));
    expect((await request("/me", "GET", identity.cookie)).status).toBe(401);
  });

  it("期限切れセッションを拒否する", async () => {
    const identity = await register();
    await db
      .update(session)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(session.token, identity.token));
    expect((await request("/me", "GET", identity.cookie)).status).toBe(401);
  });

  it("ログアウトでDBとCookieを無効にし、旧Cookieを拒否する", async () => {
    const identity = await register();
    const response = await request(
      "/auth/sign-out",
      "POST",
      identity.cookie,
      {},
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toMatch(/Max-Age=0/i);
    expect(
      await db.select().from(session).where(eq(session.token, identity.token)),
    ).toHaveLength(0);
    expect((await request("/me", "GET", identity.cookie)).status).toBe(401);
  });
});

describe("Todoの認可", () => {
  it("所有者は追加・取得・編集・完了・削除でき、他人は取得・更新・削除できない", async () => {
    const created = await request("/todos", "POST", alice.cookie, {
      title: "最初のTodo",
    });
    expect(created.status).toBe(201);
    const todo = await created.json();
    expect(todo.userId).toBe(alice.id);
    expect(
      (await (await request("/todos", "GET", alice.cookie)).json()).map(
        (item: { id: string }) => item.id,
      ),
    ).toContain(todo.id);
    expect(await (await request("/todos", "GET", bob.cookie)).json()).toEqual(
      [],
    );
    expect(
      (
        await request(`/todos/${todo.id}`, "PATCH", bob.cookie, {
          title: "他人の更新",
        })
      ).status,
    ).toBe(404);
    expect(
      (await request(`/todos/${todo.id}`, "DELETE", bob.cookie)).status,
    ).toBe(404);
    const updated = await request(`/todos/${todo.id}`, "PATCH", alice.cookie, {
      title: "更新済み",
      completed: true,
    });
    expect(updated.status).toBe(200);
    expect(await updated.json()).toMatchObject({
      title: "更新済み",
      completed: true,
    });
    expect(
      (await request(`/todos/${todo.id}`, "DELETE", alice.cookie)).status,
    ).toBe(204);
    expect(
      (
        await request(`/todos/${todo.id}`, "PATCH", alice.cookie, {
          completed: false,
        })
      ).status,
    ).toBe(404);
  });

  it("空白・長すぎるタイトル・所有者の指定を拒否する", async () => {
    for (const body of [
      { title: "  " },
      { title: "a".repeat(201) },
      { title: "なりすまし", userId: bob.id },
    ]) {
      const response = await request("/todos", "POST", alice.cookie, body);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: "Todoは1〜200文字で入力してください",
      });
    }
    for (const body of [{}, { completed: "true" }, { userId: bob.id }]) {
      const response = await request(
        "/todos/unknown",
        "PATCH",
        alice.cookie,
        body,
      );
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: "更新内容が正しくありません",
      });
    }
  });

  it("不正なJSONを400にする", async () => {
    for (const [method, path] of [
      ["POST", "/todos"],
      ["PATCH", "/todos/unknown"],
    ]) {
      const response = await app.request(`http://localhost:3000/api${path}`, {
        method,
        headers: { Cookie: alice.cookie, "Content-Type": "application/json" },
        body: "{",
      });
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: "Malformed JSON in request body",
      });
    }
  });

  it("別Originからの書き込みを拒否し、許可Originには資格情報付きCORSを返す", async () => {
    expect(
      (
        await request(
          "/todos",
          "POST",
          alice.cookie,
          { title: "拒否" },
          "https://untrusted.example",
        )
      ).status,
    ).toBe(403);
    const response = await request("/todos", "OPTIONS");
    expect(response.headers.get("access-control-allow-origin")).toBe(
      clientOrigin,
    );
    expect(response.headers.get("access-control-allow-credentials")).toBe(
      "true",
    );
  });
});
