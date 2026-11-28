import { createHmac } from "node:crypto";

class BackendError extends Error {
  constructor(status, code) {
    super("Не удалось обратиться к общему бэкенду.");
    this.status = status;
    this.code = code;
  }
}

export function createBackendClient(env, fetcher = fetch) {
  const base = new URL(env.TELEGRAM_BACKEND_URL?.trim() || "http://127.0.0.1:8000");
  const key = env.TELEGRAM_BACKEND_KEY?.trim();
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname);
  if (!key || key.length < 32) throw new Error("Укажи TELEGRAM_BACKEND_KEY для хранилища Telegram.");
  if (base.username || base.password || (base.protocol !== "https:" && !(local && base.protocol === "http:"))) {
    throw new Error("Укажи безопасный адрес TELEGRAM_BACKEND_URL.");
  }

  async function request(path, { method = "GET", data, revision, internal = false } = {}) {
    const headers = { Accept: "application/json" };
    if (data !== undefined) headers["Content-Type"] = "application/json";
    if (revision !== undefined) headers["If-Match"] = `"${revision}"`;
    if (internal) headers.Authorization = `Bearer ${key}`;
    let response;
    try {
      response = await fetcher(new URL(path, base), {
        method,
        headers,
        body: data === undefined ? undefined : JSON.stringify(data),
        signal: AbortSignal.timeout(20_000),
        redirect: "error",
      });
    } catch {
      throw new BackendError(503);
    }
    const body = await response.json().catch(() => null);
    if (!response.ok || !body) {
      throw new BackendError(response.ok ? 502 : response.status, body?.error?.code);
    }
    return body;
  }

  function identifier(value) {
    return createHmac("sha256", key).update(value);
  }

  function chatPath(chatId) {
    return `/internal/telegram/chats/${identifier(`chat:${chatId}`).digest("hex")}`;
  }

  function messageId(chatId, updateId) {
    const bytes = identifier(`turn:${chatId}:${updateId}`).digest().subarray(0, 16);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = bytes.toString("hex");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  return {
    store: {
      read: (chatId, updateId) => request(`${chatPath(chatId)}?update_id=${updateId}`, { internal: true }),
      save: (chatId, updateId, revision, input, result, progressId) => request(`${chatPath(chatId)}/turns/${updateId}`, {
        method: "PUT",
        internal: true,
        data: {
          revision,
          state: result.session ?? null,
          student_text: Array.from(input).slice(0, 4096).join(""),
          reply: result.text,
          progress_id: progressId ?? null,
        },
      }),
    },
    sessions: {
      start: () => request("/api/sessions", { method: "POST" }),
      get: (id) => request(`/api/sessions/${encodeURIComponent(id)}`),
      history: (id, cursor) => {
        const params = new URLSearchParams({ limit: "100" });
        if (cursor !== null) params.set("cursor", cursor);
        return request(`/api/sessions/${encodeURIComponent(id)}/messages?${params}`);
      },
      post: (id, text, revision, { chatId, updateId }) => request(`/api/sessions/${encodeURIComponent(id)}/messages`, {
        method: "POST",
        revision,
        data: { message: text, client_message_id: messageId(chatId, updateId) },
      }),
    },
  };
}
