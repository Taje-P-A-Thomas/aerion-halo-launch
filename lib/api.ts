// The page's client for this site's own API (same origin). Every call has a timeout, and a
// network failure or a 503 comes back as `offline`, so the page can keep working on the device.

export type ApiFail = {
  ok: false;
  status: number;
  error: string;
  code?: string;
  offline: boolean;
  body: Record<string, unknown>;
};
export type ApiResult<T> = { ok: true; data: T } | ApiFail;

type Options = { method?: "GET" | "POST"; body?: unknown; token?: string | null; timeoutMs?: number };

export const OFFLINE_MESSAGE = "Offline: saved on this device.";

export async function api<T>(
  path: string,
  { method = "GET", body, token, timeoutMs = 8000 }: Options = {},
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  if (token) headers.authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  } catch {
    return { ok: false, status: 0, error: OFFLINE_MESSAGE, offline: true, body: {} };
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (res.ok) return { ok: true, data: data as T };
  const error = typeof data.error === "string" ? data.error : "Something went wrong. Please try again.";
  const code = typeof data.code === "string" ? data.code : undefined;
  return { ok: false, status: res.status, error, code, offline: res.status === 503, body: data };
}

/** Downloads a file from the API with the session token (a plain link can't send the header). */
export async function download(path: string, token: string, filename: string) {
  const res = await fetch(path, {
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(20000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
