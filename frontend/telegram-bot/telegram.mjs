import { setTimeout as delay } from "node:timers/promises";
import { mockTurn } from "./mock-tutor.mjs";
import { subjects } from "./subjects.mjs";

class TelegramError extends Error {
  constructor(status, retryAfter, notModified = false) {
    super(`Telegram Bot API вернул ошибку ${status}.`);
    this.status = status;
    this.retryAfter = retryAfter;
    this.notModified = notModified;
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
      const notModified = method === "editMessageText" &&
        typeof body?.description === "string" &&
        body.description.startsWith("Bad Request: message is not modified");
      throw new TelegramError(body?.error_code ?? response.status, body?.parameters?.retry_after, notModified);
    }
    return body.result;
  };
}

const newTaskButton = "↻ Новая задача";
const subjectKeyboard = {
  keyboard: [
    [subjects.math.label, subjects.physics.label],
    [subjects.cs.label, newTaskButton],
  ],
  is_persistent: true,
  resize_keyboard: true,
};

function readUpdate(update, subjectMenu) {
  const callback = update.callback_query;
  const message = callback?.message ?? update.message;
  if (message?.chat?.type !== "private") return null;
  if (callback) {
    if (callback.from?.id !== message.chat.id) return null;
    const id = callback.data?.startsWith("subject:") ? callback.data.slice(8) : null;
    const input = Object.hasOwn(subjects, id) ? `/subject ${id}` : "/topics";
    return { chatId: message.chat.id, input, callbackId: callback.id };
  }
  const text = message.text ?? "";
  const subject = subjectMenu && Object.keys(subjects).find((id) => subjects[id].label === text.trim());
  const input = subject ? `/subject ${subject}` : subjectMenu && text === newTaskButton ? "/reset" : text;
  return {
    chatId: message.chat.id,
    input,
    incomingMessageId: message.message_id,
  };
}

async function acknowledge(call, callbackId) {
  try {
    await call("answerCallbackQuery", { callback_query_id: callbackId });
  } catch (error) {
    if (error.status !== 400) throw error;
  }
}

async function deliver(call, prepared, response, subjectMenu) {
  if (prepared.progressId !== undefined) {
    try {
      await call("editMessageText", { ...response, message_id: prepared.progressId });
      return;
    } catch (error) {
      if (error.notModified) return;
      if (error.status !== 400) throw error;
      prepared.progressId = undefined;
    }
  }
  await call("sendMessage", subjectMenu ? { ...response, reply_markup: subjectKeyboard } : response);
}

export async function pollTelegram(call, { retry = delay, turn = mockTurn, subjectMenu = false } = {}) {
  const sessions = new Map();
  let offset = 0;
  let prepared;

  while (true) {
    try {
      const allowed_updates = subjectMenu ? ["message", "callback_query"] : ["message"];
      const updates = await call("getUpdates", { offset, timeout: 25, allowed_updates });
      for (const update of updates) {
        const event = update.callback_query && !subjectMenu ? null : readUpdate(update, subjectMenu);
        if (event) {
          const { chatId, input, callbackId, incomingMessageId } = event;
          if (prepared?.updateId !== update.update_id) {
            prepared = { updateId: update.update_id };
          }
          try {
            if (callbackId && !prepared.acknowledged) {
              await acknowledge(call, callbackId);
              prepared.acknowledged = true;
            }
            if (!prepared.result) {
              if (subjectMenu && !callbackId && input.trim() && !input.trimStart().startsWith("/")) {
                const progress = await call("sendMessage", {
                  chat_id: chatId,
                  text: "⏳ Подбираю вопрос…",
                  ...(incomingMessageId === undefined ? {} : {
                    reply_parameters: { message_id: incomingMessageId, allow_sending_without_reply: true },
                  }),
                });
                prepared.progressId = progress?.message_id;
              }
              try {
                prepared.result = await turn(sessions.get(chatId), input);
              } catch {
                console.error("Не удалось обработать учебную реплику.");
                prepared.result = {
                  session: sessions.get(chatId),
                  text: "Не удалось подобрать вопрос. Попробуй отправить сообщение ещё раз.",
                };
              }
            }
            const result = prepared.result;
            const response = {
              chat_id: chatId,
              text: result.text,
            };
            await deliver(call, prepared, response, subjectMenu);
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
