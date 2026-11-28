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

export function createBackendTutor(guestApi, localTurn, linkedSessions) {
  return async (session, input, event) => {
    const text = input.trim();
    const [command, subject] = text.split(/[@\s]+/u);
    if (["/start", "/topics"].includes(command) && (session?.task || session?.sharedId) && !session.completed) {
      return { session, text: "Выбери предмет или отправь /continue, чтобы продолжить текущую задачу." };
    }
    if (command === "/topics" || (command === "/start" && session)) {
      return localTurn(session, "/topics");
    }
    if (command === "/reset" || (command === "/subject" && subject !== "cs")) {
      return localTurn(session?.sharedId ? undefined : session, input);
    }
    if (command === "/practice") {
      const owned = Boolean(event?.nativeLinked && linkedSessions);
      const snapshot = await (owned ? linkedSessions(event.chatId) : guestApi).start();
      return {
        session: { subject: "cs", sharedId: snapshot.session_id, ...(owned ? { owned } : {}) },
        text: `${describeTask(snapshot)}\n\n${snapshot.first_message.reply}`,
      };
    }
    const resume = ["/continue", "/help", "/subject"].includes(command);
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

    const api = session.owned ? linkedSessions(event.chatId) : guestApi;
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
