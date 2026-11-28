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

  async function request(path, { method = "GET", data, revision, internal = false, sessionToken } = {}) {
    const headers = { Accept: "application/json" };
    if (data !== undefined) headers["Content-Type"] = "application/json";
    if (revision !== undefined) headers["If-Match"] = `"${revision}"`;
    if (internal) headers.Authorization = `Bearer ${key}`;
    if (sessionToken) headers["X-Aporia-Session"] = sessionToken;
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

  function chatKey(chatId) {
    return identifier(`chat:${chatId}`).digest("hex");
  }

  function messageId(chatId, updateId) {
    const bytes = identifier(`turn:${chatId}:${updateId}`).digest().subarray(0, 16);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = bytes.toString("hex");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  function ownerPath(ownerKey) {
    return `/internal/telegram/chats/${encodeURIComponent(ownerKey)}`;
  }
  function readOwner(ownerKey, updateId = 0) {
    return request(`${ownerPath(ownerKey)}?update_id=${updateId}`, { internal: true });
  }
  function saveOwner(ownerKey, updateId, revision, input, result, progressId) {
    return request(`${ownerPath(ownerKey)}/turns/${updateId}`, {
      method: "PUT",
      internal: true,
      data: {
        revision,
        state: result.session ?? null,
        student_text: Array.from(input).slice(0, 4096).join(""),
        reply: result.text,
        progress_id: progressId ?? null,
      },
    });
  }
  function accountRequest(action, options) {
    return request(`/internal/telegram/accounts/${action}`, { ...options, internal: true });
  }
  function sessionApi(basePath, internal = false) {
    return {
      start: (topicId) => request(basePath, {
        method: "POST", internal, data: topicId ? { topic_id: topicId } : undefined,
      }),
      get: (id) => request(`${basePath}/${encodeURIComponent(id)}`, { internal }),
      history: (id, cursor) => {
        const params = new URLSearchParams({ limit: "100" });
        if (cursor !== null) params.set("cursor", cursor);
        return request(`${basePath}/${encodeURIComponent(id)}/messages?${params}`, { internal });
      },
      post: (id, text, revision, { chatId, updateId }) => request(`${basePath}/${encodeURIComponent(id)}/messages`, {
        method: "POST",
        revision,
        internal,
        data: { message: text, client_message_id: messageId(chatId, updateId) },
      }),
    };
  }

  function linkedLearning(chatId) {
    const basePath = `/internal/telegram/learning/${chatKey(chatId)}`;
    const dialogues = `${basePath}/topic-dialogues`;
    return {
      sessions: sessionApi(`${basePath}/sessions`, true),
      courses: (subject) => request(`${basePath}/courses?${new URLSearchParams({ subject })}`, { internal: true }),
      course: (id) => request(`${basePath}/courses/${encodeURIComponent(id)}`, { internal: true }),
      dialogue: (id) => request(`${dialogues}/${encodeURIComponent(id)}`, { internal: true }),
      startTopic: (course, index, revision, updateId) => request(dialogues, {
        method: "POST", internal: true,
        data: {
          subject: course.subject,
          course_topic: { course_id: course.id, index, revision },
          client_request_id: messageId(chatId, updateId),
        },
      }),
      sendTopic: (dialogue, text, updateId) => request(`${dialogues}/${encodeURIComponent(dialogue.id)}/messages`, {
        method: "POST", internal: true,
        data: { text, revision: dialogue.revision, client_request_id: messageId(chatId, updateId) },
      }),
    };
  }

  return {
    store: {
      read: (chatId, updateId) => readOwner(chatKey(chatId), updateId),
      save: (chatId, ...turn) => saveOwner(chatKey(chatId), ...turn),
      link: (chatId, code) => accountRequest("link", {
        method: "POST", data: { chat_key: chatKey(chatId), code },
      }),
      readOwner,
      saveOwner,
      timeline: (ownerKey) => request(`${ownerPath(ownerKey)}/history`, { internal: true }),
    },
    accounts: {
      signIn: (kind, data) => accountRequest(kind, { method: "POST", data }),
      me: (sessionToken) => accountRequest("me", { sessionToken }),
      code: (sessionToken) => accountRequest("code", { method: "POST", sessionToken }),
      logout: (sessionToken) => accountRequest("logout", { method: "POST", sessionToken }),
    },
    sessions: sessionApi("/api/sessions"),
    linkedLearning,
  };
}
