import { createAuthClient } from "better-auth/react";

const baseURL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";
export const authClient = createAuthClient({ baseURL });

export type Todo = { id: string; title: string; completed: boolean };

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${baseURL}/api${path}`, {
    ...options,
    headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers },
    // ポートの異なるHonoにもセッションCookieを送る。
    credentials: "include",
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new ApiError(body?.error ?? "通信に失敗しました", response.status);
  }
  return response.status === 204 ? undefined as T : response.json();
}
