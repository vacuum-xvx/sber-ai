import { setTimeout as delay } from "node:timers/promises";
import { mockTurn } from "./mock-tutor.mjs";
import { subjects } from "./subjects.mjs";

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

const newTaskButton = "↻ Новая задача";
const subjectKeyboard = {
  keyboard: [
    [subjects.math.label, subjects.physics.label],
    [subjects.cs.label, newTaskButton],
  ],
  is_persistent: true,
  resize_keyboard: true,
};
const thoughts = [
  "💭 Хороший вопрос иногда начинается с паузы.",
  "💭 Поищем самый маленький шаг, с которого всё станет яснее.",
  "💭 Что меняется, если посмотреть на задачу под другим углом?",
  "💭 Даже сомнение может подсказать, куда смотреть дальше.",
  "💭 Иногда путь к пониманию начинается с одного «почему».",
];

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
    studentText: text,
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
  if (!prepared.delivered) {
    const refreshKeyboard = subjectMenu && prepared.progressId == null;
    await call("sendMessage", refreshKeyboard ? { ...response, reply_markup: subjectKeyboard } : response);
    prepared.delivered = true;
  }
  if (prepared.progressId != null) {
    try {
      await call("deleteMessage", { chat_id: response.chat_id, message_id: prepared.progressId });
    } catch (error) {
      if (error.status !== 400 && error.status !== 403) throw error;
    }
  }
}

function backendUnavailable() {
  return { text: "Не удалось сохранить этот ход. Отправь реплику ещё раз." };
}

async function saveTurn(store, event, updateId, context, result, progressId) {
  const { chatId, studentText, input } = event;
  try {
    return await store.save(chatId, updateId, context.revision, studentText ?? input, result, progressId);
  } catch (error) {
    const recovered = await store.read(chatId, updateId);
    if (recovered.receipt) return recovered.receipt;
    throw error;
  }
}

export async function pollTelegram(call, { retry = delay, turn = mockTurn, subjectMenu = false, store } = {}) {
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
          const updateId = update.update_id;
          if (prepared?.updateId !== update.update_id) {
            prepared = { updateId: update.update_id };
          }
          try {
            if (callbackId && !prepared.acknowledged) {
              await acknowledge(call, callbackId);
              prepared.acknowledged = true;
            }
            if (!prepared.result) {
              let context;
              try {
                context = store ? await store.read(chatId, updateId) : { state: sessions.get(chatId) };
              } catch {
                console.error("Не удалось прочитать сессию Telegram из бэкенда.");
                prepared.result = backendUnavailable();
              }
              if (context?.receipt) {
                prepared.progressId = context.receipt.progress_id;
                prepared.result = { text: context.receipt.reply };
              }
              if (!prepared.result && subjectMenu && !callbackId && input.trim() && !input.trimStart().startsWith("/")) {
                const progress = await call("sendMessage", {
                  chat_id: chatId,
                  text: thoughts[updateId % thoughts.length],
                  ...(incomingMessageId === undefined ? {} : {
                    reply_parameters: { message_id: incomingMessageId, allow_sending_without_reply: true },
                  }),
                });
                prepared.progressId = progress?.message_id;
              }
              if (!prepared.result) {
                try {
                  prepared.result = await turn(context.state ?? undefined, input, { chatId, updateId });
                  if (store) {
                    const receipt = await saveTurn(store, event, updateId, context, prepared.result, prepared.progressId);
                    prepared.result = { text: receipt.reply };
                    prepared.progressId = receipt.progress_id;
                  }
                } catch {
                  console.error("Не удалось обработать или сохранить учебную реплику.");
                  prepared.result = store ? backendUnavailable() : {
                    session: context.state,
                    text: "Не удалось подобрать вопрос. Попробуй отправить сообщение ещё раз.",
                  };
                }
              }
            }
            const result = prepared.result;
            const response = {
              chat_id: chatId,
              text: result.text,
              ...(prepared.progressId == null || incomingMessageId === undefined ? {} : {
                reply_parameters: { message_id: incomingMessageId, allow_sending_without_reply: true },
              }),
            };
            await deliver(call, prepared, response, subjectMenu);
            if (!store && result.session) {
              sessions.set(chatId, result.session);
            } else if (!store) {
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
