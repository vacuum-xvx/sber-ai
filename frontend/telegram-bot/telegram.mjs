import { setTimeout as delay } from "node:timers/promises";
import { mockTurn } from "./mock-tutor.mjs";
import { learningInput } from "./learning-menu.mjs";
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

  return async (method, params = {}, { timeoutMs = 10_000 + (params.timeout ?? 0) * 1000 } = {}) => {
    let response;
    let body;
    try {
      response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
        redirect: "error",
        signal: AbortSignal.timeout(timeoutMs),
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

export function readMiniAppUrl(value) {
  const input = value?.trim();
  if (!input) return undefined;
  const url = URL.canParse(input) ? new URL(input) : null;
  if (url?.protocol !== "https:" || url.username || url.password) {
    throw new Error("TELEGRAM_MINI_APP_URL должен быть HTTPS-адресом сайта без логина и пароля.");
  }
  return url.href;
}

const openMiniApp = "Открыть ИФИ";

export async function registerTelegramCommands(call, miniAppUrl) {
  const scope = { type: "all_private_chats" };
  const navigation = [
    ...(miniAppUrl ? [{ command: "app", description: openMiniApp }] : []),
    { command: "back", description: "Назад к выбору предмета" },
    { command: "tasks", description: "Задачи по предметам" },
    { command: "courses", description: "Мои курсы" },
    { command: "continue", description: "Продолжить текущую задачу" },
    { command: "reset", description: "Новая задача" },
  ];
  const commands = await call("getMyCommands", { scope });
  const otherCommands = commands.filter(({ command, description }) =>
    !navigation.some((item) => item.command === command) && !(command === "app" && description === openMiniApp));
  if (!navigation.every(({ command, description }, index) =>
    commands[index]?.command === command && commands[index].description === description)) {
    await call("setMyCommands", { scope, commands: [...navigation, ...otherCommands] });
  }
  if (miniAppUrl) {
    const current = await call("getChatMenuButton");
    if (current.type !== "web_app" || current.text !== openMiniApp || current.web_app?.url !== miniAppUrl) {
      const menu = { type: "web_app", text: openMiniApp, web_app: { url: miniAppUrl } };
      await call("setChatMenuButton", { menu_button: JSON.stringify(menu) });
    }
  }
}

const newTaskButton = "↻ Новая задача";
const backButton = "↩ Назад";
const tasksButton = "📝 Задачи";
const coursesButton = "📚 Мои курсы";
const subjectKeyboard = {
  keyboard: [
    [subjects.math.label, subjects.physics.label],
    [subjects.cs.label, newTaskButton],
    [tasksButton, coursesButton],
  ],
  is_persistent: true,
  resize_keyboard: true,
};
const backKeyboard = {
  keyboard: [[backButton]],
  one_time_keyboard: true,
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
    const input = learningInput(callback.data) ?? (Object.hasOwn(subjects, id) ? `/subject ${id}` : "/topics");
    return { chatId: message.chat.id, input, callbackId: callback.id };
  }
  const text = message.text ?? "";
  const trimmed = text.trim();
  const subject = subjectMenu && Object.keys(subjects).find((id) => subjects[id].label === trimmed);
  const reset = subjectMenu && trimmed === newTaskButton;
  const back = subjectMenu && (trimmed === backButton || /^\/back(?:@\w+)?$/iu.test(trimmed));
  const menuInput = subjectMenu && (trimmed === tasksButton ? "/tasks" : trimmed === coursesButton ? "/courses" : null);
  const linkCode = subjectMenu ? /^\/start(?:@\w+)?\s+link_([A-Za-z0-9_-]{32})$/u.exec(trimmed)?.[1] : undefined;
  const input = linkCode ? "/continue" : subject ? `/subject ${subject}` : reset ? "/reset" : back ? "/topics" : menuInput || text;
  return {
    chatId: message.chat.id,
    input,
    studentText: linkCode || back ? "" : text,
    linkCode,
    eraseId: subject || reset || back || menuInput || linkCode ? message.message_id : undefined,
    incomingMessageId: message.message_id,
  };
}

function keyboardFor(input, session) {
  const [command] = input.trim().toLowerCase().split(/[@\s]+/u);
  const opensMenu = command === "/start" || command === "/topics";
  const inDiscussion = !session?.completed && (session?.subject || session?.task || session?.sharedId);
  return opensMenu || !inDiscussion ? subjectKeyboard : backKeyboard;
}

async function acknowledge(call, callbackId) {
  try {
    await call("answerCallbackQuery", { callback_query_id: callbackId });
  } catch (error) {
    if (error.status !== 400) throw error;
  }
}

async function deleteMessage(call, chatId, messageId) {
  if (messageId == null) return;
  try {
    await call("deleteMessage", { chat_id: chatId, message_id: messageId });
  } catch (error) {
    if (error.status !== 400 && error.status !== 403) throw error;
  }
}

async function deliver(call, prepared, response, eraseId, answerId) {
  if (!prepared.delivered) {
    await call("sendMessage", response);
    prepared.delivered = true;
  }
  const chatId = response.chat_id;
  const cleanup = await Promise.allSettled([
    deleteMessage(call, chatId, answerId),
    Promise.resolve(prepared.thought).then(() => deleteMessage(call, chatId, prepared.progressId)),
    Promise.resolve(prepared.earlyErase).then((erased) => {
      if (!erased) return deleteMessage(call, chatId, eraseId);
    }),
  ]);
  const failed = cleanup.find(({ status }) => status === "rejected");
  if (failed) throw failed.reason;
}

async function eraseButtonEarly(call, event) {
  try {
    await call("deleteMessage", { chat_id: event.chatId, message_id: event.eraseId }, { timeoutMs: 4000 });
    return true;
  } catch (error) {
    return error.status === 400 || error.status === 403;
  }
}

async function workWithThought(call, prepared, run, event, updateId, waitMs) {
  const work = Promise.resolve().then(run).then(
    (result) => ({ result }),
    (error) => ({ error, failed: true }),
  );
  let timer;
  const threshold = new Promise((resolve) => { timer = setTimeout(resolve, waitMs, null); });
  const ready = await Promise.race([work, threshold]);
  clearTimeout(timer);
  if (ready) return ready;
  prepared.thought = call("sendMessage", {
    chat_id: event.chatId,
    text: thoughts[updateId % thoughts.length],
    ...(event.incomingMessageId === undefined ? {} : {
      reply_parameters: { message_id: event.incomingMessageId, allow_sending_without_reply: true },
    }),
  }, { timeoutMs: 1800 }).then(
    (progress) => { prepared.progressId = progress?.message_id; },
    () => {},
  );
  return work;
}

function backendUnavailable() {
  return { text: "Не удалось сохранить этот ход. Отправь реплику ещё раз.", keepKeyboard: true };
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

async function prepareTurn(call, options, event, updateId, prepared) {
  const { chatId, input, callbackId } = event;
  const { store, sessions, turn, subjectMenu, thoughtAfter } = options;
  if (event.linkCode) {
    try {
      await store.link(chatId, event.linkCode);
    } catch (error) {
      const text = error.status === 409
        ? "Этот чат или аккаунт уже привязан."
        : error.status === 410 ? "Ссылка истекла. Создай новую в аккаунте на сайте." : "Привязка сейчас недоступна. Попробуй ещё раз.";
      return { text, keepKeyboard: true };
    }
  }
  let context;
  try {
    context = store ? await store.read(chatId, updateId) : { state: sessions.get(chatId) };
    if (context.receipt) {
      prepared.progressId = context.receipt.progress_id;
      return { text: context.receipt.reply, session: context.state };
    }

    const run = () => turn(context.state ?? undefined, input, {
      chatId, updateId, ...(context.native_linked ? { nativeLinked: true } : {}),
    });
    const showThought = subjectMenu && (input.startsWith("/topic ") ||
      (!callbackId && input.trim() && !input.trimStart().startsWith("/")));
    let result;
    if (showThought) {
      const outcome = await workWithThought(call, prepared, run, event, updateId, thoughtAfter);
      if (outcome.failed) throw outcome.error;
      result = outcome.result;
    } else {
      result = await run();
    }
    if (event.linkCode) result.text = `🔗 Аккаунт на сайте привязан.\n\n${result.text}`;
    if (!store) return result;

    const receipt = await saveTurn(store, event, updateId, context, result, prepared.progressId);
    prepared.progressId ??= receipt.progress_id;
    return { ...result, text: receipt.reply };
  } catch {
    console.error("Не удалось обработать или сохранить учебную реплику.");
    return store ? backendUnavailable() : {
      session: context?.state,
      text: "Не удалось подобрать вопрос. Попробуй отправить сообщение ещё раз.",
      keepKeyboard: true,
    };
  }
}

async function processUpdate(call, options, event, updateId, prepared) {
  const { chatId, input, callbackId, incomingMessageId } = event;
  const trimmedInput = input.trim();
  try {
    if (callbackId && !prepared.acknowledged) {
      await acknowledge(call, callbackId);
      prepared.acknowledged = true;
    }
    if (options.subjectMenu && /^\/app(?:@\w+)?$/iu.test(trimmedInput)) {
      const url = options.miniAppUrl;
      await deliver(call, prepared, {
        chat_id: chatId,
        text: url ? "Войди в свой аккаунт, чтобы продолжить разбор." : "Мини-приложение пока не подключено.",
        ...(url ? { reply_markup: { inline_keyboard: [[{ text: openMiniApp, web_app: { url } }]] } } : {}),
      });
      return;
    }
    if (options.learningMenu) {
      if (!Object.hasOwn(prepared, "learningMenu")) {
        prepared.learningMenu = await options.learningMenu(input, chatId, options.miniAppUrl);
      }
      if (prepared.learningMenu) {
        await deliver(call, prepared, { chat_id: chatId, ...prepared.learningMenu }, event.eraseId);
        return;
      }
    }
    prepared.result ??= await prepareTurn(call, options, event, updateId, prepared);
    const { session, keepKeyboard, text } = prepared.result;
    const savedAnswer = options.subjectMenu && options.store && !keepKeyboard && trimmedInput &&
      !trimmedInput.startsWith("/") && (session?.sharedId || session?.topicDialogueId ||
        (session?.task && session.task !== trimmedInput.slice(0, 4000)));
    const answerId = savedAnswer ? incomingMessageId : undefined;
    const response = {
      chat_id: chatId,
      text,
      ...(options.subjectMenu && !keepKeyboard
        ? { reply_markup: keyboardFor(input, session) }
        : {}),
      ...(incomingMessageId === undefined || event.eraseId != null || savedAnswer || trimmedInput.startsWith("/") ? {} : {
        reply_parameters: { message_id: incomingMessageId, allow_sending_without_reply: true },
      }),
    };
    await deliver(call, prepared, response, event.eraseId, answerId);
    if (!options.store) {
      if (prepared.result.session) options.sessions.set(chatId, prepared.result.session);
      else options.sessions.delete(chatId);
    }
  } catch (error) {
    if (error.status !== 400 && error.status !== 403) throw error;
    console.error(`Telegram отклонил ответ (${error.status}).`);
  }
}

function updateEvent(update, subjectMenu) {
  return update.callback_query && !subjectMenu ? null : readUpdate(update, subjectMenu);
}

function retryDelay(error) {
  const { status, retryAfter = 2 } = error;
  if (status !== 429 && !(status >= 500)) throw error;
  console.error(`Telegram временно недоступен (${status}). Повтор через ${retryAfter} с.`);
  return retryAfter * 1000;
}

async function pollConcurrent(call, options) {
  const pending = new Map();
  let offset = 0;
  let active = 0;
  let fatal;

  function startWorkers() {
    const blocked = new Set();
    for (const [id, entry] of pending) {
      if (entry.done) continue;
      if (active >= options.concurrency) break;
      const { chatId } = entry.event;
      if (blocked.has(chatId)) continue;
      blocked.add(chatId);
      if (entry.running || entry.retryAt > Date.now()) continue;
      entry.running = true;
      active += 1;
      void processUpdate(call, options, entry.event, id, entry.prepared).then(
        () => { entry.done = true; },
        (error) => {
          try {
            entry.retryAt = Date.now() + retryDelay(error);
          } catch (unrecoverable) {
            fatal = unrecoverable;
          }
        },
      ).finally(() => {
        active -= 1;
        entry.running = false;
        if (!fatal) startWorkers();
      });
    }
  }

  while (!fatal) {
    // Acknowledge only the finished prefix. While a turn runs, repeated short polls
    // reveal new updates without acknowledging or losing the earlier ones.
    for (const [id, entry] of pending) {
      if (!entry.done) break;
      pending.delete(id);
      offset = id + 1;
    }
    let updates;
    try {
      updates = await call("getUpdates", { offset, timeout: pending.size ? 0 : 25, allowed_updates: options.allowedUpdates });
    } catch (error) {
      await options.retry(retryDelay(error));
      continue;
    }
    if (fatal) break;
    let added = false;
    for (const update of updates) {
      if (pending.has(update.update_id)) continue;
      const event = updateEvent(update, options.subjectMenu);
      const prepared = {};
      if (event?.eraseId != null) prepared.earlyErase = eraseButtonEarly(call, event);
      pending.set(update.update_id, { event, done: !event, prepared, retryAt: 0 });
      added = true;
    }
    startWorkers();
    if (pending.size && !added) await delay(options.busyPollMs);
  }
  throw fatal;
}

export async function pollTelegram(call, {
  retry = delay, turn = mockTurn, subjectMenu = false, store, thoughtAfter = 250,
  concurrency = 1, busyPollMs = 500, miniAppUrl, learningMenu,
} = {}) {
  const allowedUpdates = subjectMenu ? ["message", "callback_query"] : ["message"];
  const options = {
    retry, turn, subjectMenu, store, thoughtAfter, concurrency, busyPollMs, miniAppUrl, learningMenu,
    allowedUpdates, sessions: new Map(),
  };
  if (concurrency > 1) return pollConcurrent(call, options);

  let offset = 0;
  let prepared;
  while (true) {
    try {
      const updates = await call("getUpdates", { offset, timeout: 25, allowed_updates: allowedUpdates });
      for (const update of updates) {
        const event = updateEvent(update, subjectMenu);
        if (event) {
          prepared ??= {};
          await processUpdate(call, options, event, update.update_id, prepared);
          prepared = undefined;
        }
        offset = update.update_id + 1;
      }
    } catch (error) {
      await retry(retryDelay(error));
    }
  }
}
