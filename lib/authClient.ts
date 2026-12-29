// Browser-side account calls. Each saves or clears the session it gets back.

import { api } from "./api";
import type { User } from "./apiTypes";
import { saveSession, type Session } from "./session";

async function start(path: string, body?: unknown) {
  const r = await api<Session>(path, { method: "POST", body: body ?? {} });
  if (r.ok) saveSession({ token: r.data.token, user: r.data.user });
  return r;
}

export const signIn = (email: string, password: string) => start("/api/auth/signin", { email, password });
export const signUp = (email: string, password: string, name: string) =>
  start("/api/auth/signup", { email, password, name });
export const signInDemo = () => start("/api/auth/demo");

export async function signOut(token: string) {
  saveSession(null);
  await api("/api/auth/signout", { method: "POST", token });
}

/** Checks the stored session with the server; clears it when the server says it has ended. */
export async function checkSession(s: Session) {
  const r = await api<{ user: User }>("/api/auth/me", { token: s.token });
  if (r.ok) saveSession({ token: s.token, user: r.data.user });
  else if (r.status === 401) saveSession(null);
  return r;
}
