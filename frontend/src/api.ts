export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public fields?: { field: string; message: string }[],
  ) {
    super(message);
  }
  fieldError(name: string) {
    return this.fields?.find((f) => f.field === name)?.message;
  }
}
let csrf = "",
  onUnauthorized = () => {};
export const setOnUnauthorized = (fn: () => void) => {
  onUnauthorized = fn;
};
export const clearSession = () => {
  csrf = "";
  try {
    localStorage.removeItem("postplan_token");
  } catch {}
};
export async function api<T = any>(
  path: string,
  opts: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const method = opts.method || "GET";
  if (method !== "GET" && !csrf) {
    const session = await fetch("/api/auth/session", {
      credentials: "same-origin",
      cache: "no-store",
    });
    const data = await session.json();
    csrf = data.csrfToken || "";
  }
  const response = await fetch("/api" + path, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    signal: opts.signal,
    headers: {
      ...(opts.body !== undefined
        ? { "Content-Type": "application/json" }
        : {}),
      ...(method !== "GET" ? { "X-CSRF-Token": csrf } : {}),
    },
    ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
  });
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (data?.csrfToken) csrf = data.csrfToken;
  if (!response.ok) {
    if (
      response.status === 401 &&
      ![
        "/auth/login",
        "/auth/register",
        "/auth/recover",
        "/auth/password",
        "/auth/recovery-key",
      ].includes(path)
    )
      onUnauthorized();
    throw new ApiError(
      response.status,
      data?.error?.message || "Please try again.",
      data?.error?.code,
      data?.error?.fields,
    );
  }
  return data;
}
export async function uploadImage(file: File) {
  if (!csrf) await api("/auth/session");
  const r = await fetch("/api/media", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": file.type,
      "X-CSRF-Token": csrf,
      "X-File-Name": file.name.replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 100),
    },
    body: file,
  });
  const data = await r.json();
  if (!r.ok)
    throw new ApiError(
      r.status,
      data?.error?.message || "Image upload failed.",
    );
  return data;
}
