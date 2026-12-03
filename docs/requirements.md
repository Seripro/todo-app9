Better Authを勉強するなら、単にログイン機能を実装するだけではなく、**認証の裏側で何が起きているのかを理解しながら、段階的に機能を追加していく**のがおすすめ。

すでにHonoやReact、PostgreSQLを使った開発経験があるので、今回は認証部分に集中できるように、以下の構成がよさそう。

## **1. 技術スタック**

| 技術           | 役割                 |
| -------------- | -------------------- |
| React + Vite   | フロントエンド       |
| Hono           | バックエンド         |
| Better Auth    | 認証・セッション管理 |
| PostgreSQL     | ユーザー情報の保存   |
| Drizzle ORM    | DB操作・スキーマ管理 |
| Docker Compose | ローカルDB環境       |

Next.jsよりも、あえてReactとHonoを分離する構成がおすすめ。Cookie、CORS、HTTPリクエストなど、認証の仕組みを意識しやすくなるから。

題材はシンプルなログイン機能付きTodoアプリで十分です。

## **2. 学習ロードマップ**

### **学習チェックリスト**

0/8 完了

1\. 環境構築・Better Authの導入

1〜2時間

2\. メールアドレス・パスワード認証

2時間

3\. Cookie・セッション管理の理解

2〜3時間

4\. APIの保護・認可の実装

2時間

5\. GitHub・Googleログイン

2時間

6\. メール認証・パスワードリセット

2時間

7\. セキュリティ・テスト

3時間

8\. プラグイン・応用機能

3時間

合計17〜19時間程度を想定しています。

## **3. 各ステップでやること**

### **STEP 1. Better Authの導入**

まずはHonoとPostgreSQLにBetter Authを組み込みます。

Hono側への組み込み自体は非常にシンプルです。

```
app.all("/api/auth/*", (c) => {
  return auth.handler(c.req.raw);
});
```

これでBetter Authが認証用のルーティングを処理してくれます。

[image](https://www.google.com/s2/favicons?domain=https://better-auth.com&sz=32)

Better Auth

その後、CLIで認証に必要なスキーマを生成します。

```
npx auth@latest generate
```

生成される基本的な4つのテーブルを確認してください。

主要4テーブルの関係（カラムは一部省略）

| テーブル     | 役割                     |
| ------------ | ------------------------ |
| user         | ユーザー情報             |
| session      | ログイン状態             |
| account      | パスワードや外部認証情報 |
| verification | 認証・検証用の一時データ |

ここで「なぜuserとaccountを分けているのか？」など、DB設計の意図も考えてみるといいです。

公式ドキュメント：\
[Installation](https://better-auth.com/docs/installation?utm_source=chatgpt.com) / [Hono Integration](https://better-auth.com/docs/integrations/hono?utm_source=chatgpt.com) / [Database](https://better-auth.com/docs/concepts/database?utm_source=chatgpt.com) / [Drizzle Adapter](https://better-auth.com/docs/adapters/drizzle?utm_source=chatgpt.com)

### **STEP 2. メールアドレス・パスワード認証**

まずは以下の機能を実装します。

- ユーザー登録
- ログイン
- ログアウト
- ログイン中のユーザー情報取得

最初はReactを作らず、curlやPostmanでAPIを直接叩くのがおすすめです。その後、Reactからクライアントライブラリを使って呼び出します。

```
const { data, error } = await authClient.signIn.email({
  email,
  password,
});
```

DBを直接確認して、パスワードがどこに、どのような形式で保存されているかも調べましょう。

公式：[Basic Usage](https://better-auth.com/docs/basic-usage?utm_source=chatgpt.com)

### **STEP 3. Cookie・セッション管理**

**個人的には、このステップが一番重要だと思います。**

デフォルトのDBベースのセッション管理では、概ね次のような流れになります。

ChromeのDevToolsとDBを使って、以下を実験します。

- ログインするとCookieに何が保存されるか
- Cookieを削除するとどうなるか
- DBのsessionレコードを削除するとどうなるか（Cookieキャッシュ無効時）
- 有効期限が切れるとどうなるか
- 別ブラウザでログインするとどうなるか
- ログアウトするとDBとCookieはどう変化するか

その過程で、HttpOnly、Secure、SameSite、CORS、CSRFについても勉強します。

さらに、セッション方式とJWT方式の違いを理解できるとかなり強いです。

公式：[Session Management](https://better-auth.com/docs/concepts/session-management?utm_source=chatgpt.com)

### **STEP 4. APIの保護・認可**

Honoで認証済みユーザーだけがアクセスできるAPIを作ります。

```
app.get("/api/me", async (c) => {
  const session = await auth.api.getSession({
    headers: c.req.raw.headers,
  });

  if (!session) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  return c.json(session.user);
});
```

その後、認証処理をミドルウェアに切り出します。

Todoアプリでは、自分が作成したTodoしか取得・更新・削除できないようにします。

ここで理解したいのが認証と認可の違いです。

|                        | 意味                   |
| ---------------------- | ---------------------- |
| 認証（Authentication） | あなたは誰か           |
| 認可（Authorization）  | あなたは何をしてよいか |

ログインできるだけでは、安全なWebアプリケーションにはなりません。

### **STEP 5. OAuth・ソーシャルログイン**

GitHubログインとGoogleログインを実装します。

この段階では、OAuth 2.0、OpenID Connect、Authorization Code、Access Token、Refresh Token、PKCEなどを勉強します。

特に、メールアドレスで登録した場合とGitHubで登録した場合で、accountテーブルの中身がどう変わるのかを比較してみてください。

公式：[GitHub](https://better-auth.com/docs/authentication/github?utm_source=chatgpt.com) / [Google](https://better-auth.com/docs/authentication/google?utm_source=chatgpt.com)

### **STEP 6. メール関連機能**

メールアドレス認証、パスワードリセット、パスワード変更を実装します。

ローカル開発ではMailpitをDockerで起動すれば、実際にメールを外部へ送信せずにメール送信機能を検証できます。

公式：[Email](https://better-auth.com/docs/concepts/email?utm_source=chatgpt.com)

### **STEP 7. セキュリティ・テスト**

Vitestを使って認証・認可のテストを書きます。

| テストケース                 | 期待する結果             |
| ---------------------------- | ------------------------ |
| 未ログインでAPIにアクセス    | 401                      |
| 間違ったパスワード           | ログイン失敗             |
| 他人のTodoを更新             | 403または404             |
| 期限切れセッション           | 認証失敗                 |
| ログアウト後に旧Cookieを使用 | 認証失敗                 |
| ログインを大量に試行         | 設定したレート制限が働く |

正常系よりも異常系を重点的にテストしてみてください。

### **STEP 8. Better Authの応用機能**

基本を理解したら、プラグインや追加機能を試します。

| 機能              | 学べること                |
| ----------------- | ------------------------- |
| Admin             | ロール・権限管理          |
| Organization      | マルチテナント            |
| Two Factor        | 二要素認証                |
| Passkey           | WebAuthn・公開鍵認証      |
| Magic Link        | パスワードレス認証        |
| JWT               | トークンベースの認証      |
| Secondary Storage | Redisによるセッション管理 |

特に、業務管理システムの開発にも活かせるので、AdminとOrganizationは優先的に勉強してもよさそうです。

## **4. 最終的な学習目標**

Better Authの使い方を覚えることよりも、以下の疑問に自分で答えられるようになることを目標にするといいと思います。

- なぜCookieにユーザーIDを直接保存するだけではダメなのか？
- セッション方式とJWT方式はどちらを採用すべきか？
- なぜパスワードのハッシュ化が必要なのか？
- OAuthログインではパスワードを誰が管理しているのか？
- Firebase AuthやSupabase AuthとBetter Authは何が違うのか？
- 認証基盤を自分で管理するメリット・デメリットは何か？

Better Authは自分のバックエンドに組み込むタイプの認証ライブラリなので、マネージドな認証サービスと比べて、認証の内部構造を観察しやすいです。

まずは**STEP 1〜4を優先して、OAuthやプラグインにはまだ手を出さない**ことをおすすめします。これだけでもWeb認証についてかなり深く勉強できるはずです。
