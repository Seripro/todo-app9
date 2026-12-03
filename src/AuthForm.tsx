import { useState, type FormEvent } from "react";
import { authClient } from "./api";

export function AuthForm() {
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    setBusy(true);
    setError("");
    try {
      const result = register
        ? await authClient.signUp.email({ email, password, name: String(form.get("name")).trim() })
        : await authClient.signIn.email({ email, password });
      if (result.error) setError(result.error.message ?? "認証に失敗しました");
    } catch {
      setError("サーバーに接続できませんでした");
    } finally {
      setBusy(false);
    }
  }

  return <section className="auth">
    <h2>{register ? "アカウントを作成" : "ログイン"}</h2>
    <p className="muted">ログインして、自分のTodoを管理しましょう。</p>
    <form onSubmit={submit}>
      <fieldset disabled={busy}>
        {register && <label>名前<input name="name" autoComplete="name" required maxLength={100} pattern=".*\S.*" /></label>}
        <label>メールアドレス<input name="email" type="email" autoComplete="email" required /></label>
        <label>パスワード<input name="password" type="password" autoComplete={register ? "new-password" : "current-password"} minLength={8} maxLength={128} required /></label>
        {register && <p className="muted">パスワードは8文字以上で設定してください。</p>}
        <button className="primary" type="submit">{busy ? "処理中…" : register ? "登録する" : "ログインする"}</button>
      </fieldset>
    </form>
    {error && <p role="alert" className="error">{error}</p>}
    <button className="text-button" disabled={busy} onClick={() => { setRegister(!register); setError(""); }}>
      {register ? "アカウントをお持ちの方はこちら" : "アカウントを作成する"}
    </button>
  </section>;
}
