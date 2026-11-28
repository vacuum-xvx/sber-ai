import { catalog, linkAccountText } from "./learning-menu.mjs";

const complete = "✅ Разбор завершён. Чтобы открыть следующую задачу, нажми «Новая задача».";

function describeTask({ task }) {
  if (task.topic_id && task.topic_id !== "task-binary-search") return task.statement;
  return [task.statement, `Массив: [${task.array.join(", ")}]`, `Цель: ${task.target}`].join("\n");
}

function progressText({ progress }) {
  return `Подтверждено навыков: ${progress.completed} из ${progress.total}.`;
}

async function lastQuestion(api, snapshot) {
  let cursor = null;
  let question = snapshot.first_message.reply;
  const seen = new Set();
  do {
    const page = await api.history(snapshot.session_id, cursor);
    question = page.messages.findLast(({ role }) => role === "tutor")?.text ?? question;
    cursor = page.next_cursor;
    if (cursor !== null && seen.has(cursor)) break;
    seen.add(cursor);
  } while (cursor !== null);
  return question;
}

function dialogueQuestion(dialogue) {
  return dialogue.messages.findLast(({ role }) => role === "tutor")?.text ?? "Какой шаг ты бы сделал первым?";
}

export function createBackendTutor(guestApi, localTurn, linkedLearning) {
  return async (session, input, event) => {
    const text = input.trim();
    const [command, subject, index, revision] = text.split(/[@\s]+/u);
    const ownsLearning = Boolean(event?.nativeLinked && linkedLearning);
    const resume = ["/continue", "/help", "/subject"].includes(command);
    if (["/start", "/topics"].includes(command) && (session?.task || session?.sharedId || session?.topicDialogueId) && !session.completed) {
      return { session, text: "Выбери предмет или отправь /continue, чтобы продолжить текущую задачу." };
    }
    if (command === "/topics" || (command === "/start" && session)) {
      return localTurn(session, "/topics");
    }
    if (command === "/reset" || (command === "/subject" && subject !== "cs")) {
      return localTurn(session?.sharedId || session?.topicDialogueId ? undefined : session, input);
    }
    if (command === "/practice" || command === "/task") {
      const taskId = command === "/practice" ? "task-binary-search" : subject;
      if (!Object.hasOwn(catalog, taskId)) return { session, text: "Выбери задачу через /tasks." };
      const api = ownsLearning ? linkedLearning(event.chatId).sessions : guestApi;
      let snapshot;
      try {
        snapshot = await api.start(taskId);
      } catch (error) {
        if (error.status !== 401) throw error;
        return { session, text: "Чтобы открыть задачу, привяжи Telegram в профиле основного сайта." };
      }
      return {
        session: { subject: catalog[taskId].subject, sharedId: snapshot.session_id, ...(ownsLearning ? { owned: true } : {}) },
        text: `${describeTask(snapshot)}\n\n${snapshot.first_message.reply}`,
      };
    }
    if (command === "/topic" || command === "/dialogue" || session?.topicDialogueId) {
      if (!ownsLearning) return { session, text: linkAccountText };
      const api = linkedLearning(event.chatId);
      try {
        if (command === "/topic" || command === "/dialogue") {
          const dialogue = command === "/dialogue"
            ? await api.dialogue(subject)
            : await api.startTopic((await api.course(subject)).course, Number(index), Number(revision), event.updateId);
          return {
            session: { subject: dialogue.subject, topicDialogueId: dialogue.id },
            text: `${dialogue.title}\n\n${dialogueQuestion(dialogue)}`,
          };
        }
        const dialogue = await api.dialogue(session.topicDialogueId);
        if (command === "/progress") return { session, text: `Тема «${dialogue.title}». Ответов в разборе: ${dialogue.revision}.` };
        if (command !== "/hint" && (!text || text.startsWith("/"))) {
          return { session, text: dialogueQuestion(dialogue) };
        }
        const message = command === "/hint" ? "Мне нужна подсказка к текущему шагу." : text;
        if (Array.from(message).length > 2000) return { session, text: "Для разбора темы сократи ответ до 2000 символов.", keepKeyboard: true };
        const updated = await api.sendTopic(dialogue, message, event.updateId);
        return { session, text: dialogueQuestion(updated) };
      } catch (error) {
        if (error.code === "revision_conflict") {
          return { session, text: "Разбор или план изменился. Открой /courses ещё раз.", keepKeyboard: true };
        }
        if (error.status === 404) return { session, text: "Тема недоступна. Выбери другую через /courses.", keepKeyboard: true };
        if (error.status === 503) return { session, text: "Тьютор курса сейчас недоступен. Попробуй ещё раз.", keepKeyboard: true };
        throw error;
      }
    }
    if (!session?.sharedId) {
      if (session?.task && resume && command !== "/subject") {
        if (session.completed) return { session, text: complete };
        const last = session.verification?.question ?? session.recent?.at(-1)?.tutor;
        return { session, text: last ? `Продолжим с последнего вопроса.\n\n${last}` : "Продолжим текущую задачу." };
      }
      if (command === "/progress") {
        const phase = session?.completed ? complete : session?.verification
          ? "Проверяем твой способ на другом примере."
          : session?.task ? "Разбор задачи продолжается." : "Выбери предмет и пришли задачу.";
        return { session, text: phase };
      }
      const result = await localTurn(session, text);
      if (command === "/subject" && subject === "cs" && !result.session?.task) {
        return { ...result, text: `${result.text}\n\nОбщая задача с вебом: /practice` };
      }
      return result;
    }

    if (session.owned && !ownsLearning) {
      return { session, text: "Чтобы открыть задачу, привяжи Telegram в профиле основного сайта." };
    }
    const api = session.owned ? linkedLearning(event.chatId).sessions : guestApi;
    const snapshot = await api.get(session.sharedId);
    if (snapshot.status === "completed") return { session: { ...session, completed: true }, text: complete };
    if (command === "/progress") return { session, text: progressText(snapshot) };
    if (!text || resume || (text.startsWith("/") && command !== "/hint")) {
      const question = await lastQuestion(api, snapshot);
      return { session, text: `${describeTask(snapshot)}\n${progressText(snapshot)}\n\n${question}` };
    }

    const message = command === "/hint" ? "Мне нужна подсказка к текущему шагу." : Array.from(text).slice(0, 4000).join("");
    let result;
    try {
      result = await api.post(session.sharedId, message, snapshot.revision, event);
    } catch (error) {
      if (error.code !== "revision_conflict") throw error;
      const refreshed = await api.get(session.sharedId);
      result = await api.post(session.sharedId, message, refreshed.revision, event);
    }
    if (result.status === "completed") return { session: { ...session, completed: true }, text: complete };
    return { session, text: result.reply };
  };
}
