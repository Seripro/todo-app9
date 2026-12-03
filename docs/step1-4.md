# STEP 1〜4をコードと実験で確認する

## 1. DBと認証の土台

`server/auth.ts`がBetter AuthをDBに接続し、`server/app.ts`が`/api/auth/*`をそのハンドラに渡します。
`server/auth-schema.ts`はBetter Auth CLIで生成した認証用テーブルです。

| テーブル | 役割 |
| --- | --- |
| user | 名前・メールなどのユーザー情報 |
| account | ログイン方法とパスワードのハッシュなど |
| session | トークン・ユーザーID・有効期限 |
| verification | メール認証などの一時データ。STEP 1〜4では通常は空 |

DBを開くコマンド:

```sh
docker compose exec db psql -U todo -d todo
```

登録後、以下を実行して`user.id`と`account.user_id`の対応を確認します。
`password`は元のパスワードではありません。ハッシュ化・検証はBetter Authが担当します。

```sql
SELECT id, name, email FROM "user";
SELECT user_id, provider_id, password FROM account;
SELECT id, user_id, expires_at FROM session;
```

## 2. まず画面を使わずAPIを呼ぶ

`npm run dev`の起動後、別ターミナルで実行します。同じメールでの登録は一度だけです。
Cookieファイルにはログイン情報が含まれるので、共有しないでください。

```sh
cookie_dir=$(mktemp -d)
curl -i -c "$cookie_dir/cookies.txt" http://localhost:3000/api/auth/sign-up/email \
  -H 'Content-Type: application/json' \
  -H 'Origin: http://localhost:5173' \
  -d '{"name":"Alice","email":"alice@example.com","password":"learning-password-123"}'

curl -i -b "$cookie_dir/cookies.txt" http://localhost:3000/api/me

curl -i -b "$cookie_dir/cookies.txt" http://localhost:3000/api/todos \
  -H 'Content-Type: application/json' \
  -H 'Origin: http://localhost:5173' \
  -d '{"title":"セッションを確認する"}'

curl -i -b "$cookie_dir/cookies.txt" -c "$cookie_dir/cookies.txt" \
  http://localhost:3000/api/auth/sign-out \
  -H 'Content-Type: application/json' \
  -H 'Origin: http://localhost:5173' -d '{}'

curl -i -b "$cookie_dir/cookies.txt" http://localhost:3000/api/me
```

登録時にもログイン状態になります。最後の`/api/me`は401になります。
再ログインは`/api/auth/sign-in/email`に`email`と`password`をJSONでPOSTし、`-c`でCookieを保存します。
Reactも`src/api.ts`の認証クライアントを通して同じAPIを呼びます。

## 3. Cookieとセッションを観察する

ブラウザでログインし、DevToolsのApplication → CookiesとNetworkを開きます。

1. ログイン応答の`Set-Cookie`と、以降のAPIリクエストの`Cookie`を確認する。
2. `better-auth.session_token`を削除して、画面を再読み込みする。ログイン画面に戻る。
3. 再ログインし、DBからそのセッションだけを削除する。Todoの「再読み込み」を押すと401になり、ログイン画面に戻る。
4. 別ブラウザやシークレットウィンドウでログインし、別セッションが作られることを確認する。
5. ログアウト時のCookie失効と、DBのセッション削除を確認する。

セッションを選んで削除・期限切れにするSQL（`対象ID`を最初のSELECTで確認した値に置き換える）:

```sql
SELECT id, user_id, expires_at FROM session;
DELETE FROM session WHERE id = '対象ID';
-- 別の実験として、再ログイン後に期限切れにする:
UPDATE session SET expires_at = now() - interval '1 minute' WHERE id = '対象ID';
```

この実装ではCookieキャッシュを無効にし、DBのセッションを毎回確認します。
有効期間は7日で、利用時の更新間隔は1日です。Cookieには署名付きのトークンが入り、パスワードは入りません。

- **HttpOnly**: JavaScriptからCookieの値を読めなくする。ブラウザはHTTPリクエストには送る。
- **Secure**: HTTPSでのみCookieを送る。今回のローカルHTTP開発では付かない。
- **SameSite=Lax**: 異なるサイトからのCookie送信を制限する。ポートが異なるだけのlocalhostは同一サイト。
- **CORS**: ポートの異なる画面からAPIの応答を読めるようにする。`credentials: include`も必要。
- **CSRF対策**: Cookieが自動送信される性質に備える。Better Authの検証に加え、独自APIの書き込みでもOriginを検証する。

CORSとCSRF対策は別です。CORSの許可だけでは、別サイトからの書き込み自体を防げません。

## 4. 認証と認可を分けて確認する

`server/require-auth.ts`は「誰か」をセッションから確認し、未認証なら401を返します。
`server/todos.ts`は「そのTodoを操作してよいか」を確認します。

更新・削除の条件は`todo.id = 指定ID AND todo.userId = ログイン中のユーザーID`です。
本文の`userId`は受け付けません。他人のTodoと存在しないTodoはどちらも404を返します。

ブラウザを2つ使って別アカウントで登録すると、一覧が分かれることを確認できます。
他人のTodoのIDで更新・削除を直接試すケースは`server/app.test.ts`にあります。

## 参照

- [Hono Integration](https://better-auth.com/docs/integrations/hono)
- [Drizzle Adapter](https://better-auth.com/docs/adapters/drizzle)
- [Session Management](https://better-auth.com/docs/concepts/session-management)
