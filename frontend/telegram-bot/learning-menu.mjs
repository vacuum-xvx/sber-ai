import { subjects } from "./subjects.mjs";

export const catalog = {
  "task-binary-search": { subject: "cs", title: "Бинарный поиск" },
  "task-linked-list": { subject: "cs", title: "Связный список" },
  "task-quicksort": { subject: "cs", title: "Быстрая сортировка" },
  "task-graphs-dfs-bfs": { subject: "cs", title: "Обход графа: DFS и BFS" },
  "task-newton-second": { subject: "physics", title: "Второй закон Ньютона" },
  "task-momentum": { subject: "physics", title: "Закон сохранения импульса" },
  "task-limit": { subject: "math", title: "Предел функции" },
  "task-integration": { subject: "math", title: "Интеграл функции" },
};

const pageSize = 8;
const uuid = "[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}";
const fromButton = new RegExp(
  `^learn:(?:(tasks|courses)(?::(math|physics|cs)(?::(\\d{1,8}))?)?|(task):(task-[a-z-]+)|(course|dialogue):(${uuid})|(topic):(${uuid}):(\\d{1,2}):(\\d{1,10}))$`, "u",
);

export function learningInput(data) {
  const match = fromButton.exec(data ?? "");
  return match ? `/${match.slice(1).filter(Boolean).join(" ")}` : null;
}

function button(text, data) {
  const label = Array.from(text);
  return { text: label.length > 64 ? `${label.slice(0, 63).join("")}…` : text, callback_data: `learn:${data}` };
}

function menu(text, rows = []) {
  return { text, ...(rows.length ? { reply_markup: { inline_keyboard: rows } } : {}) };
}

export const linkAccountText = "Чтобы открыть личные курсы, привяжи Telegram в профиле основного сайта.";

export function createLearningMenu(linkedLearning) {
  return async (input, chatId, miniAppUrl) => {
    const [command, value, pageText] = input.trim().toLowerCase().split(/[@\s]+/u);
    const mode = command === "/tasks" ? "tasks" : command === "/courses" ? "courses" : null;
    if (mode && !Object.hasOwn(subjects, value)) {
      return menu(mode === "tasks" ? "Выбери предмет для задачи." : "Выбери предмет, чтобы увидеть свои курсы.",
        Object.entries(subjects).map(([id, { label }]) => [button(label, `${mode}:${id}`)]));
    }
    if (mode === "tasks") {
      const rows = Object.entries(catalog)
        .filter(([, task]) => task.subject === value)
        .map(([id, task]) => [button(task.title, `task:${id}`)]);
      return menu(`Задачи · ${subjects[value].label}`, [...rows, [button("↩ Предметы", "tasks")]]);
    }
    if (mode !== "courses" && command !== "/course") return null;
    const api = linkedLearning(chatId);
    try {
      if (mode === "courses") {
        const courses = await api.courses(value);
        const lastPage = Math.max(0, Math.ceil(courses.length / pageSize) - 1);
        const page = Math.min(Math.max(0, Number.parseInt(pageText, 10) || 0), lastPage);
        const rows = courses.slice(page * pageSize, (page + 1) * pageSize)
          .map((course) => [button(course.title, `course:${course.id}`)]);
        const paging = [
          ...(page > 0 ? [button("←", `courses:${value}:${page - 1}`)] : []),
          ...(page < lastPage ? [button("→", `courses:${value}:${page + 1}`)] : []),
        ];
        if (paging.length) rows.push(paging);
        rows.push([button("↩ Предметы", "courses")]);
        return menu(courses.length ? `Мои курсы · ${subjects[value].label}` : "По этому предмету курсов пока нет. Курс можно добавить на сайте.", rows);
      }
      const { course, dialogues } = await api.course(value);
      const rows = course.topics.map((title, index) => {
        const existing = dialogues.find((item) => item.title === title);
        return [existing ? button(`▶ ${title}`, `dialogue:${existing.id}`)
          : button(title, `topic:${course.id}:${index}:${course.revision}`)];
      });
      rows.push([button("↩ Курсы", `courses:${course.subject}`)]);
      return menu(course.topics.length ? course.title : `${course.title}\nДобавь темы в план курса на сайте.`, rows);
    } catch (error) {
      if (error.code === "telegram_not_linked") {
        return menu(linkAccountText, miniAppUrl ? [[{ text: "Открыть ИФИ", web_app: { url: miniAppUrl } }]] : []);
      }
      if (error.status === 404) return menu("Курс больше недоступен.", [[button("↩ Курсы", "courses")]]);
      return menu("Не удалось загрузить курсы. Попробуй открыть их ещё раз.");
    }
  };
}
