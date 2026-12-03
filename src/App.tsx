import { useState } from "react";
import { authClient } from "./api";
import { AuthForm } from "./AuthForm";
import { TodoList } from "./TodoList";

export function App() {
  const { data: session, isPending, error, refetch } = authClient.useSession();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");

  async function signOut() {
    setSigningOut(true);
    setSignOutError("");
    try {
      const result = await authClient.signOut();
      if (result.error) setSignOutError("ログアウトに失敗しました");
    } catch { setSignOutError("サーバーに接続できませんでした"); }
    finally { setSigningOut(false); }
  }

  return <main>
    <header>
      <h1>Todo<span>自分のやることを、ひとつずつ。</span></h1>
      {session && <div className="account">
        <span>{session.user.name}</span>
        <button disabled={signingOut} onClick={() => void signOut()}>{signingOut ? "処理中…" : "ログアウト"}</button>
      </div>}
    </header>
    {signOutError && <p role="alert" className="error">{signOutError}</p>}
    {isPending ? <p role="status">ログイン状態を確認中…</p>
      : error ? <section><p role="alert" className="error">ログイン状態を確認できませんでした。</p><button onClick={() => void refetch()}>再試行</button></section>
      : session ? <TodoList key={session.user.id} onUnauthorized={refetch} /> : <AuthForm />}
  </main>;
}
