# Better Auth Todo

React + Vite / Hono / Better Auth / PostgreSQL / Drizzleで、要件のSTEP 1〜4を学ぶアプリです。
メール・パスワードでの登録、ログイン、ログアウトと、自分のTodoの追加・一覧・編集・完了切替・削除を実装しています。

## 起動

Node.js 22.12以上とDocker Composeが必要です。Docker Desktopを起動してください。

```sh
npm ci
cp .env.example .env
openssl rand -base64 32
```

生成した値を`.env`の`BETTER_AUTH_SECRET`に設定します（`.env`はGit管理対象外）。
この作業環境では生成済みの`.env`を用意しています。既存の`.env`がある場合、コピーと再生成は不要です。

```sh
docker compose up -d --wait
npm run db:push
npm run dev
```

- 画面: http://localhost:5173
- API: http://localhost:3000
- PostgreSQL: localhost:5439

ブラウザでは`localhost`で開いてください。`127.0.0.1`と混ぜるとCookieとOriginが一致しません。
`db:push`はDrizzleの定義をローカルDBに反映します。認証用スキーマは生成済みなので、初回の再生成は不要です。
DB定義を変更する場合は内容を確認してから実行してください。今回は学習用にマイグレーション履歴は作っていません。

## 読む順番

| STEP | ファイル | 確認すること |
| --- | --- | --- |
| 1 | `server/auth-schema.ts` → `server/db.ts` → `server/auth.ts` | 4テーブル、DB接続、Better Authの設定 |
| 2 | `server/app.ts` → `src/api.ts` → `src/AuthForm.tsx` | 認証リクエストをBetter Authに渡す流れ |
| 3 | `server/auth.ts` → `server/require-auth.ts` | Cookieからセッションを検証する流れ |
| 4 | `server/schema.ts` → `server/todos.ts` → `src/TodoList.tsx` | セッションのユーザーIDでTodoを絞る処理 |

認証テーブルの再生成は`npm run auth:generate`です。生成ファイルはアプリのTodo定義から分けています。
画面は認証クライアントの`useSession()`で切り替えますが、操作の可否は必ずサーバー側で検証します。

## 動作確認

DB起動・`db:push`の後で実行します。APIサーバーの起動は不要です。

```sh
npm test
npm run build
```

テストは実際のPostgreSQLを使い、実行ごとに作ったユーザーだけを終了時に削除します。
未認証、パスワード不一致、Cookie改ざん、セッション削除・期限切れ、ログアウト後の旧Cookie、Todoの所有者チェック、入力検証、Origin検証を確認します。

Cookie・DB・curlで観察する手順は[STEP 1〜4の学習メモ](docs/step1-4.md)にまとめています。
