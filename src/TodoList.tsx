import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError, type Todo } from "./api";

export function TodoList({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [title, setTitle] = useState("");
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError("");
    api<Todo[]>("/todos").then((data) => {
      if (!ignore) setTodos(data);
    }).catch((cause) => {
      if (!ignore) {
        setError(cause instanceof Error ? cause.message : "取得に失敗しました");
        if (cause instanceof ApiError && cause.status === 401) onUnauthorized();
      }
    }).finally(() => { if (!ignore) setLoading(false); });
    return () => { ignore = true; };
  }, [revision, onUnauthorized]);

  async function mutate(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await action(); }
    catch (cause) {
      setError(cause instanceof Error ? cause.message : "保存に失敗しました");
      if (cause instanceof ApiError && cause.status === 401) onUnauthorized();
    }
    finally { setBusy(false); }
  }

  function add(event: FormEvent) {
    event.preventDefault();
    void mutate(async () => {
      const created = await api<Todo>("/todos", { method: "POST", body: JSON.stringify({ title }) });
      setTodos((items) => [created, ...items]);
      setTitle("");
    });
  }

  async function update(id: string, changes: { title?: string; completed?: boolean }) {
    const updated = await api<Todo>(`/todos/${id}`, { method: "PATCH", body: JSON.stringify(changes) });
    setTodos((items) => items.map((item) => item.id === id ? updated : item));
    setEditing(null);
  }

  return <section>
    <div className="section-heading">
      <h2>自分のTodo</h2>
      <button disabled={busy || loading} onClick={() => setRevision((value) => value + 1)}>再読み込み</button>
    </div>
    <fieldset disabled={busy || loading}>
      <form className="inline-form" onSubmit={add}>
        <input aria-label="新しいTodo" placeholder="やることを追加" value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={200} />
        <button className="primary" disabled={!title.trim()} type="submit">追加</button>
      </form>
      {loading ? <p role="status">読み込み中…</p> : <>
        <p className="muted">{todos.filter((todo) => !todo.completed).length}件の未完了 / 全{todos.length}件</p>
        {todos.length === 0 && !error && <p className="empty">Todoはまだありません。</p>}
        <ul className="todo-list">
          {todos.map((todo) => <li key={todo.id}>
            {editing?.id === todo.id ? <form className="inline-form edit-form" onSubmit={(event) => {
              event.preventDefault();
              void mutate(() => update(todo.id, { title: editing.title }));
            }}>
              <input aria-label="Todoのタイトル" autoFocus required maxLength={200} value={editing.title} onChange={(event) => setEditing({ id: todo.id, title: event.target.value })} />
              <button type="submit" disabled={!editing.title.trim()}>保存</button>
              <button type="button" onClick={() => setEditing(null)}>取消</button>
            </form> : <>
              <label className="todo-label">
                <input type="checkbox" checked={todo.completed} onChange={() => void mutate(() => update(todo.id, { completed: !todo.completed }))} />
                <span className={todo.completed ? "completed" : ""}>{todo.title}</span>
              </label>
              <button onClick={() => setEditing({ id: todo.id, title: todo.title })} aria-label={`${todo.title}を編集`}>編集</button>
              <button onClick={() => void mutate(async () => {
                await api<void>(`/todos/${todo.id}`, { method: "DELETE" });
                setTodos((items) => items.filter((item) => item.id !== todo.id));
              })} aria-label={`${todo.title}を削除`}>削除</button>
            </>}
          </li>)}
        </ul>
      </>}
    </fieldset>
    {error && <p role="alert" className="error">{error}</p>}
  </section>;
}
