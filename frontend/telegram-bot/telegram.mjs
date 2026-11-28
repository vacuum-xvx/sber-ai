import { setTimeout as delay } from "node:timers/promises";
import { mockTurn } from "./mock-tutor.mjs";

class TelegramError extends Error {
  constructor(status, retryAfter) {
    super(`Telegram Bot API вернул ошибку ${status}.`);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

export function createTelegramApi(token) {
  if (!/^\d+:[A-Za-z0-9_-]+$/.test(token)) {
    throw new Error("Укажи токен BotFather в переменной TELEGRAM_BOT_TOKEN.");
  }

  return async (method, params = {}) => {
    let response;
    let body;
    try {
      response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
        redirect: "error",
        signal: AbortSignal.timeout(10_000 + (params.timeout ?? 0) * 1000),
      });
      body = await response.json();
    } catch {
      // Исходная ошибка fetch может содержать URL с токеном.
      if (response && !response.ok) {
        throw new TelegramError(response.status);
      }
      throw new TelegramError(503);
    }
    if (!response.ok || !body?.ok) {
      throw new TelegramError(body?.error_code ?? response.status, body?.parameters?.retry_after);
    }
    return body.result;
  };
}

export async function pollTelegram(call, { retry = delay, turn = mockTurn } = {}) {
  const sessions = new Map();
  let offset = 0;
  let prepared;

  while (true) {
    try {
      const updates = await call("getUpdates", { offset, timeout: 25, allowed_updates: ["message"] });
      for (const update of updates) {
        const message = update.message;
        if (message?.chat.type === "private") {
          const chatId = message.chat.id;
          if (prepared?.updateId !== update.update_id) {
            const result = await turn(sessions.get(chatId), message.text ?? "");
            prepared = { updateId: update.update_id, result };
          }
          const result = prepared.result;
          try {
            await call("sendMessage", { chat_id: chatId, text: result.text });
            if (result.session) {
              sessions.set(chatId, result.session);
            } else {
              sessions.delete(chatId);
            }
          } catch (error) {
            if (error.status !== 400 && error.status !== 403) {
              throw error;
            }
            console.error(`Telegram отклонил ответ (${error.status}).`);
          }
          prepared = undefined;
        }
        offset = update.update_id + 1;
      }
    } catch (error) {
      const { status, retryAfter = 2 } = error;
      if (status !== 429 && !(status >= 500)) {
        throw error;
      }
      console.error(`Telegram временно недоступен (${status}). Повтор через ${retryAfter} с.`);
      await retry(retryAfter * 1000);
    }
  }
}
