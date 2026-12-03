// dbインスタンスの作成。authとtodoのスキーマを渡している。

import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as authSchema from "./auth-schema";
import { todo } from "./schema";

if (!process.env.DATABASE_URL)
  throw new Error("DATABASE_URLを.envに設定してください");

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
export const db = drizzle(pool, { schema: { ...authSchema, todo } });
