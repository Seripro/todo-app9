// サーバーの起動

import { serve } from "@hono/node-server";
import { app } from "./app";
import { pool } from "./db";

const server = serve(
  { fetch: app.fetch, hostname: "127.0.0.1", port: 3000 },
  () => {
    console.log("API: http://localhost:3000");
  },
);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => server.close(() => void pool.end()));
}
