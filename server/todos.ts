import { and, desc, eq } from "drizzle-orm";
import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "./db";
import { requireAuth, type AuthEnv } from "./require-auth";
import { todo } from "./schema";

const createInput = z.object({ title: z.string().trim().min(1).max(200) }).strict();
const updateInput = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  completed: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0);

export const todos = new Hono<AuthEnv>();
todos.use("*", requireAuth);

todos.get("/", async (c) => {
  return c.json(await db.select().from(todo)
    .where(eq(todo.userId, c.get("user").id)).orderBy(desc(todo.createdAt)));
});

todos.post("/", zValidator("json", createInput, (result, c) => {
  if (!result.success) return c.json({ error: "Todoは1〜200文字で入力してください" }, 400);
}), async (c) => {
  const input = c.req.valid("json");

  // 所有者はリクエスト本文ではなく、検証済みのセッションから決める。
  const [created] = await db.insert(todo).values({
    ...input, userId: c.get("user").id,
  }).returning();
  return c.json(created, 201);
});

todos.patch("/:id", zValidator("json", updateInput, (result, c) => {
  if (!result.success) return c.json({ error: "更新内容が正しくありません" }, 400);
}), async (c) => {
  const input = c.req.valid("json");

  // IDと所有者を同時に絞ることで、他人のTodoの更新を防ぐ。
  const [updated] = await db.update(todo).set(input).where(and(
    eq(todo.id, c.req.param("id")), eq(todo.userId, c.get("user").id),
  )).returning();
  if (!updated) return c.json({ error: "Todoが見つかりません" }, 404);
  return c.json(updated);
});

todos.delete("/:id", async (c) => {
  const [deleted] = await db.delete(todo).where(and(
    eq(todo.id, c.req.param("id")), eq(todo.userId, c.get("user").id),
  )).returning({ id: todo.id });
  if (!deleted) return c.json({ error: "Todoが見つかりません" }, 404);
  return c.body(null, 204);
});
