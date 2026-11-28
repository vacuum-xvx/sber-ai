import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { createBackendClient } from "./backend-client.mjs";
import { createBackendTutor } from "./backend-tutor.mjs";
import { createGigaChatProvider } from "./gigachat.mjs";
import { createLearningMenu, learningInput } from "./learning-menu.mjs";
import { mockTurn } from "./mock-tutor.mjs";
import { createSocraticTutor } from "./socratic-tutor.mjs";
import { createTelegramApi, pollTelegram, readMiniAppUrl, registerTelegramCommands } from "./telegram.mjs";

const assessment = (decision) => JSON.stringify({ decision });
const backKeyboard = { keyboard: [["↩ Назад"]], one_time_keyboard: true, resize_keyboard: true };

test("запрос готового ответа и подсказка оставляют ход диалога на текущем шаге", () => {
  const start = mockTurn(undefined, "/start");
  assert.match(start.text, /^\[Мок тьютора\]/);
  assert.equal(start.session, undefined);
  assert.equal(mockTurn(undefined, "Дай готовое решение").session, undefined);

  const task = mockTurn(start.session, "Найти число в отсортированном массиве");
  const attempt = mockTurn(task.session, "Массив отсортирован");
  const request = mockTurn(attempt.session, "Дай готовый код");
  assert.match(request.text, /где возник вопрос\?$/);
  assert.deepEqual(request.session, attempt.session);
  assert.deepEqual(mockTurn(request.session, "/hint").session, attempt.session);

  const next = mockTurn(request.session, "Начну с середины");
  assert.match(next.text, /проверить этот шаг/);
  assert.equal(mockTurn(next.session, "/reset").session, undefined);
});

test("Telegram polling изолирует чаты и сохраняет ход только после отправки ответа", async (t) => {
  t.mock.method(console, "error", () => {});
  const message = (updateId, chatId, text, type = "private") => ({
    update_id: updateId,
    message: { chat: { id: chatId, type }, text },
  });
  const updates = [
    message(1, 10, "Условие задачи"),
    message(2, 10, "Первая попытка"),
    message(3, 20, "Другое условие"),
    message(4, 30, "Сообщение из группы", "group"),
    { update_id: 5 },
  ];
  const offsets = [];
  const sends = [];
  const classified = [];
  const stop = new Error("Конец имитации");
  let retried = false;

  const call = async (method, params) => {
    if (method === "getUpdates") {
      offsets.push(params.offset);
      assert.deepEqual(params.allowed_updates, ["message"]);
      if (params.offset === 6) {
        throw stop;
      }
      return updates.filter((update) => update.update_id >= params.offset);
    }
    assert.equal(method, "sendMessage");
    sends.push(params);
    if (sends.length === 2) {
      throw Object.assign(new Error("Rate limit"), { status: 429, retryAfter: 3 });
    }
  };

  await assert.rejects(pollTelegram(call, {
    turn: async (session, text) => {
      classified.push(text);
      return mockTurn(session, text);
    },
    retry: async (milliseconds) => {
      assert.equal(milliseconds, 3000);
      retried = true;
    },
  }), (error) => error === stop);

  assert.equal(retried, true);
  assert.deepEqual(classified, ["Условие задачи", "Первая попытка", "Другое условие"]);
  assert.deepEqual(offsets, [0, 2, 6]);
  assert.deepEqual(sends.map(({ chat_id }) => chat_id), [10, 10, 10, 20]);
  assert.deepEqual(sends[1], sends[2]);
  assert.equal(sends[0].text, sends[3].text);
  assert.match(sends[2].text, /первый шаг/);
});

test("GigaChat использует OAuth, кэширует токен и обновляет его при 401", async () => {
  const authorizations = [];
  let issued = 0;
  let oauthSignal;
  const config = { GIGACHAT_CREDENTIALS: "dGVzdA==", GIGACHAT_MODEL: "test-model" };
  const provider = createGigaChatProvider(config, async (url, request) => {
    const path = new URL(url).pathname;
    assert.equal(request.method, "POST");
    assert.equal(request.redirect, "error");
    assert.ok(request.signal instanceof AbortSignal);
    if (path.endsWith("/oauth")) {
      assert.equal(request.headers.Authorization, "Basic dGVzdA==");
      assert.match(request.headers.RqUID, /^[a-f0-9-]{36}$/);
      assert.equal(request.body.get("scope"), "GIGACHAT_API_PERS");
      issued += 1;
      oauthSignal = request.signal;
      return Response.json({ access_token: `fake-${issued}`, expires_at: Date.now() + 60_000 });
    }
    assert.equal(path, "/v1/chat/completions");
    if ([0, 2].includes(authorizations.length)) assert.equal(request.signal, oauthSignal);
    assert.equal(JSON.parse(request.body).model, "test-model");
    authorizations.push(request.headers.Authorization);
    if (authorizations.length === 2) return new Response(null, { status: 401 });
    return Response.json({ choices: [{ message: { content: "check" } }] });
  });

  const messages = [{ role: "user", content: "Учебная реплика" }];
  assert.equal(await provider(messages), "check");
  assert.equal(await provider(messages), "check");
  assert.equal(await provider(messages), "check");
  assert.equal(issued, 2);
  assert.deepEqual(authorizations, ["Bearer fake-1", "Bearer fake-1", "Bearer fake-2", "Bearer fake-2"]);
  assert.throws(() => createGigaChatProvider({ ...config, GIGACHAT_BASE_URL: "https://example.net" }));
});

test("тьютор использует контекст и выдаёт только вопросы из банка", async () => {
  const contexts = [];
  const choices = [assessment("step focus"), "Готовое решение: return 3;", assessment("step check"), assessment("step edge_case")];
  const turn = createSocraticTutor(async (messages, format) => {
    assert.ok(format.schema.properties.decision.enum.includes("step bounds"));
    assert.ok(!format.schema.properties.decision.enum.includes("step squares"));
    contexts.push(JSON.parse(messages[1].content));
    return choices[contexts.length - 1];
  });

  const first = await turn(undefined, "Найди число в отсортированном массиве.");
  const second = await turn(first.session, "Сначала смотрю на левую границу.");
  assert.match(second.text, /индекс/u);
  assert.equal(contexts[0].task, first.session.task);
  assert.equal(contexts[0].recent[0].tutor, first.text);
  assert.equal(contexts[0].topic, "Бинарный поиск");

  const extraction = await turn(second.session, "Дай готовый код");
  assert.equal(extraction.session.task, second.session.task);
  assert.equal(extraction.session.recent.at(-1).student, null);
  assert.equal(contexts.length, 1);

  const stuck = await turn(second.session, "Я застрял и не знаю, как выбрать индекс");
  assert.match(stuck.text, /маленьком массиве\?$/u);
  assert.equal(contexts.length, 1);

  const unexpected = await turn(second.session, "Думаю, надо найти решение.");
  assert.match(unexpected.text, /границах поиска\?$/u);
  const fourth = await turn(unexpected.session, "Сравню со значением из условия.");
  const fifth = await turn(fourth.session, "Попробую другой пример.");
  assert.equal(contexts[3].recent.length, 2);
  assert.match(fifth.text, /крайний случай/u);
  assert.equal((await turn(fifth.session, "/reset")).session, undefined);
});

test("при недоступности GigaChat остаётся безопасный вопрос и контекст", async () => {
  const failure = new Error("сбой провайдера");
  const errors = [];
  const turn = createSocraticTutor(async () => { throw failure; }, (error) => errors.push(error));
  const first = await turn(undefined, "Найти число в массиве");
  const result = await turn(first.session, "Для начала хочу взять несколько чисел.");
  assert.deepEqual(errors, [failure]);
  assert.equal(result.session.task, "Найти число в массиве");
  assert.match(result.text, /нужны программе/u);
});

test("реплики про Пифагора сохраняют тему, уточняют числа и не повторяются подряд", async () => {
  const turn = createSocraticTutor(async () => "index");
  const inputs = [
    "Что за пифагоровы штаны", "объясни что такое пифагоровы штаны", "никакой",
    "1", "2", "12", "пифагор", "второй он хорош",
  ];
  let result = await turn(undefined, "/start");
  assert.match(result.text, /Выбери предмет/u);
  result = await turn(result.session, "/subject math");
  assert.match(result.text, /Математика/u);
  const replies = [];
  for (const input of inputs) {
    result = await turn(result.session, input);
    assert.equal(result.session.subject, "math");
    assert.equal(result.session.topic, "pythagoras");
    assert.doesNotMatch(result.text, /индекс|массив|Какой шаг ты уже можешь объяснить/u);
    assert.ok(!replies.includes(result.text));
    replies.push(result.text);
  }
  assert.match(replies[0], /теореме Пифагора.*углом 90°/u);
  assert.match(replies[1], /квадрат/u);
  assert.match(replies[2], /прямой угол/u);
  assert.match(replies[3], /число.*площади/u);
  assert.match(replies[7], /сторону.*квадрат/u);
});

test("смена предмета сбрасывает задачу и включает вопросы по новому предмету", async () => {
  const turn = createSocraticTutor(async () => assessment("step axis"));
  const math = await turn(undefined, "Пифагоровы штаны");
  const physics = await turn(math.session, "/subject physics");
  assert.equal(physics.session.task, undefined);
  const problem = await turn(physics.session, "Брусок движется по наклонной плоскости.");
  assert.match(problem.text, /силы/u);
  const step = await turn(problem.session, "Хочу нарисовать направление движения.");
  assert.match(step.text, /положительным.*проекцию/u);
  assert.equal(step.session.subject, "physics");
});

test("Telegram регистрирует навигацию в меню личных чатов и сохраняет существующие команды", async () => {
  const scope = { type: "all_private_chats" };
  const hint = { command: "hint", description: "Подсказка" };
  const back = { command: "back", description: "Назад к выбору предмета" };
  let commands = [hint];
  let writes = 0;
  const call = async (method, params) => {
    assert.deepEqual(params.scope, scope);
    if (method === "getMyCommands") return commands;
    assert.equal(method, "setMyCommands");
    commands = params.commands;
    writes += 1;
  };
  await registerTelegramCommands(call);
  await registerTelegramCommands(call);
  assert.deepEqual(commands.map(({ command }) => command), ["back", "tasks", "courses", "continue", "reset", "hint"]);
  assert.deepEqual(commands[0], back);
  assert.equal(writes, 1);
});

test("Telegram регистрирует HTTPS Mini App в меню и не переустанавливает тот же адрес", async () => {
  assert.equal(readMiniAppUrl(" "), undefined);
  assert.throws(() => readMiniAppUrl("http://workspace.example/"), /HTTPS/u);
  assert.throws(() => readMiniAppUrl("https://user@workspace.example/"), /HTTPS/u);
  const url = readMiniAppUrl("  https://workspace.example/tutor  ");
  const updates = [];
  let commands = [];
  let menu = { type: "commands" };
  const call = async (method, params) => {
    if (method === "getMyCommands") return commands;
    if (method === "getChatMenuButton") return menu;
    updates.push(method);
    if (method === "setMyCommands") commands = params.commands;
    else if (method === "setChatMenuButton") menu = JSON.parse(params.menu_button);
    else assert.fail(method);
  };
  await registerTelegramCommands(call, url);
  await registerTelegramCommands(call, url);
  assert.deepEqual(updates, ["setMyCommands", "setChatMenuButton"]);
  assert.deepEqual(commands.map(({ command }) => command), ["app", "back", "tasks", "courses", "continue", "reset"]);
  assert.deepEqual(menu, { type: "web_app", text: "Открыть ИФИ", web_app: { url: "https://workspace.example/tutor" } });
});

test("команда /app открывает сайт внутри Telegram без хода в учебном разборе", async () => {
  const stop = new Error("Конец имитации");
  const url = "https://workspace.example/tutor";
  const calls = [];
  await assert.rejects(pollTelegram(async (method, params) => {
    if (method === "getUpdates") {
      if (params.offset) throw stop;
      return [{ update_id: 1, message: { chat: { id: 10, type: "private" }, message_id: 20, text: "/app@SBER_tutorbot" } }];
    }
    calls.push([method, params]);
  }, {
    subjectMenu: true,
    miniAppUrl: url,
    store: { read: () => assert.fail("Запуск приложения не должен читать разбор") },
    turn: () => assert.fail("Запуск приложения не должен передаваться тьютору"),
  }), (error) => error === stop);
  assert.deepEqual(calls.map(([method]) => method), ["sendMessage"]);
  assert.deepEqual(calls[0][1].reply_markup, {
    inline_keyboard: [[{ text: "Открыть ИФИ", web_app: { url } }]],
  });
});

test("Telegram подтверждает кнопки, удаляет их сообщения и убирает временную фразу без дублирования ответа", async (t) => {
  t.mock.method(console, "error", () => {});
  const methods = [];
  const privateChat = { id: 10, type: "private" };
  const updates = [
    { update_id: 1, message: { chat: privateChat, message_id: 40, text: "/start" } },
    { update_id: 2, message: { chat: privateChat, message_id: 41, text: "📐 Математика" } },
    { update_id: 3, message: { chat: privateChat, message_id: 42, text: "Что за пифагоровы штаны" } },
    { update_id: 4, message: { chat: privateChat, message_id: 43, text: "↩ Назад" } },
    { update_id: 5, message: { chat: privateChat, message_id: 44, text: "/continue" } },
    { update_id: 6, message: { chat: privateChat, message_id: 45, text: "/start" } },
    { update_id: 7, message: { chat: privateChat, message_id: 46, text: "/continue" } },
    { update_id: 8, message: { chat: privateChat, message_id: 47, text: "↻ Новая задача" } },
  ];
  const stop = new Error("Конец имитации");
  let deletions = 0;
  const call = async (method, params) => {
    if (method === "getUpdates") {
      assert.deepEqual(params.allowed_updates, ["message", "callback_query"]);
      if (params.offset === 9) throw stop;
      return updates.filter(({ update_id }) => update_id >= params.offset);
    }
    methods.push([method, params]);
    if (method === "sendMessage") return { message_id: 90 + methods.length };
    if (method === "deleteMessage" && params.message_id > 90 && ++deletions === 1) {
      throw Object.assign(new Error("Временная ошибка"), { status: 503 });
    }
  };
  const tutor = createBackendTutor({}, createSocraticTutor(async () => assessment("step focus")));
  await assert.rejects(pollTelegram(call, {
    subjectMenu: true,
    thoughtAfter: 0,
    retry: async () => {},
    turn: async (session, text) => {
      if (text.startsWith("Что за")) {
        await wait(20);
        assert.match(methods.at(-1)[1].text, /^💭/u);
      }
      return tutor(session, text);
    },
  }), (error) => error === stop);

  assert.deepEqual(methods.map(([method]) => method), [
    "sendMessage", "sendMessage", "deleteMessage", "sendMessage", "sendMessage", "deleteMessage", "deleteMessage",
    "sendMessage", "deleteMessage", "sendMessage", "sendMessage", "sendMessage", "sendMessage", "deleteMessage",
  ]);
  assert.deepEqual(methods[0][1].reply_markup.keyboard.flat(), [
    "📐 Математика", "⚙️ Физика", "💻 Информатика", "↻ Новая задача", "📝 Задачи", "📚 Мои курсы",
  ]);
  assert.equal(methods[0][1].reply_markup.is_persistent, true);
  assert.match(methods[1][1].text, /Математика/u);
  assert.deepEqual(methods[1][1].reply_markup, backKeyboard);
  assert.deepEqual(methods[2][1], { chat_id: 10, message_id: 41 });
  assert.equal(methods[3][1].reply_parameters.message_id, 42);
  assert.deepEqual(methods[4][1].reply_markup, backKeyboard);
  assert.equal(methods[4][1].reply_parameters.message_id, 42);
  assert.match(methods[4][1].text, /теореме Пифагора/u);
  assert.deepEqual(methods[5][1], { chat_id: 10, message_id: 94 });
  assert.deepEqual(methods[5][1], methods[6][1]);
  assert.match(methods[7][1].text, /Выбери предмет.*\/continue/u);
  assert.deepEqual(methods[7][1].reply_markup, methods[0][1].reply_markup);
  assert.deepEqual(methods[8][1], { chat_id: 10, message_id: 43 });
  assert.match(methods[9][1].text, /Продолжим.*[\s\S]+теореме Пифагора/u);
  assert.deepEqual(methods[9][1].reply_markup, backKeyboard);
  assert.deepEqual(methods[10][1], methods[7][1]);
  assert.deepEqual(methods[11][1], methods[9][1]);
  assert.deepEqual(methods[12][1].reply_markup, methods[0][1].reply_markup);
  assert.deepEqual(methods[13][1], { chat_id: 10, message_id: 47 });
});

test("короткий ход использует один вызов отправки и сохраняет исходную реплику", async () => {
  const stop = new Error("Конец имитации");
  const calls = [];
  await assert.rejects(pollTelegram(async (method, params) => {
    if (method === "getUpdates") {
      if (params.offset) throw stop;
      return [{ update_id: 1, message: { chat: { id: 10, type: "private" }, message_id: 20, text: "Мой первый шаг" } }];
    }
    calls.push([method, params]);
    return { message_id: 21 };
  }, {
    turn: async () => ({ session: { subject: "math", task: "Предел" }, text: "Почему ты выбрал этот шаг?" }),
    subjectMenu: true,
  }), (error) => error === stop);
  assert.deepEqual(calls.map(([method]) => method), ["sendMessage"]);
  assert.deepEqual(calls[0][1].reply_markup, backKeyboard);
  assert.equal(calls[0][1].reply_parameters.message_id, 20);
});

test("живой polling удаляет кнопку и отвечает другому чату, пока идёт предыдущая оценка", async () => {
  const stop = new Error("Конец имитации");
  const calls = [];
  const offsets = [];
  const chats = [];
  let releaseSlow;
  const slow = new Promise((resolve) => { releaseSlow = resolve; });
  const update = (id, chatId, text) => ({
    update_id: id,
    message: { chat: { id: chatId, type: "private" }, message_id: id + 20, text },
  });
  const events = [
    update(1, 10, "Долгий ответ"),
    update(2, 10, "📐 Математика"),
    update(3, 20, "Быстрый ответ"),
  ];
  await assert.rejects(pollTelegram(async (method, params) => {
    if (method === "getUpdates") {
      offsets.push(params.offset);
      if (params.offset === 4) throw stop;
      if (offsets.length === 1) return [events[0]];
      return events.filter(({ update_id }) => update_id >= params.offset);
    }
    calls.push([method, params]);
    if (method === "sendMessage" && params.chat_id === 20) releaseSlow();
    return { message_id: 90 };
  }, {
    concurrency: 2,
    busyPollMs: 1,
    thoughtAfter: 10_000,
    subjectMenu: true,
    turn: async (session, text) => {
      chats.push([text, session]);
      if (text === "Долгий ответ") {
        await slow;
        return { session: { finished: true }, text: "Первый разбор готов." };
      }
      return { session, text: "Следующий шаг?" };
    },
  }), (error) => error === stop);

  assert.deepEqual(chats, [
    ["Долгий ответ", undefined], ["Быстрый ответ", undefined], ["/subject math", { finished: true }],
  ]);
  assert.deepEqual(calls[0], ["deleteMessage", { chat_id: 10, message_id: 22 }]);
  assert.equal(calls.filter(([method]) => method === "deleteMessage").length, 1);
  assert.equal(offsets[0], 0);
  assert.equal(offsets[1], 0);
  assert.equal(offsets.at(-1), 4);
});

test("готовый вопрос отправляется до удаления сохранённой реплики и временного сообщения", async () => {
  const stop = new Error("Конец имитации");
  const calls = [];
  let releaseWork;
  let releaseThought;
  const work = new Promise((resolve) => { releaseWork = resolve; });
  const thought = new Promise((resolve) => { releaseThought = resolve; });
  const session = { subject: "math", task: "Разобрать предел" };
  let saved = false;
  const event = { update_id: 1, message: { chat: { id: 10, type: "private" }, message_id: 20, text: "Мой ответ" } };
  await assert.rejects(pollTelegram(async (method, params) => {
    if (method === "getUpdates") {
      if (params.offset) throw stop;
      return [event];
    }
    calls.push([method, params]);
    if (method === "sendMessage" && params.text.startsWith("💭")) {
      releaseWork({ session, text: "Какие данные подтверждают твой вывод?" });
      return thought;
    }
    if (method === "sendMessage") assert.equal(saved, true);
    if (method === "deleteMessage" && params.message_id === 20) releaseThought({ message_id: 91 });
  }, {
    subjectMenu: true,
    thoughtAfter: 0,
    turn: () => work,
    store: {
      read: async () => ({ revision: 3, state: session }),
      save: async (_chat, _update, _revision, input, result) => {
        assert.equal(input, "Мой ответ");
        saved = true;
        return { reply: result.text };
      },
    },
  }), (error) => error === stop);
  assert.deepEqual(calls.map(([method]) => method), ["sendMessage", "sendMessage", "deleteMessage", "deleteMessage"]);
  assert.equal(calls[1][1].text, "Какие данные подтверждают твой вывод?");
  assert.equal(calls[1][1].reply_parameters, undefined);
  assert.equal(calls[2][1].message_id, 20);
  assert.equal(calls[3][1].message_id, 91);
});

test("бот сохраняет сообщение в чате, если это условие или запись ответа не удалась", async (t) => {
  t.mock.method(console, "error", () => {});
  const stop = new Error("Конец имитации");
  const session = { subject: "math", task: "Разобрать предел" };
  for (const { input, failSave } of [
    { input: session.task, failSave: false },
    { input: "Мой ответ", failSave: true },
  ]) {
    const calls = [];
    await assert.rejects(pollTelegram(async (method, params) => {
      if (method === "getUpdates") {
        if (params.offset) throw stop;
        return [{ update_id: 1, message: { chat: { id: 10, type: "private" }, message_id: 20, text: input } }];
      }
      calls.push([method, params]);
    }, {
      subjectMenu: true,
      turn: async () => ({ session, text: "Что дано в условии?" }),
      store: {
        read: async () => ({ revision: 3, state: failSave ? session : undefined }),
        save: async () => {
          if (failSave) throw new Error("Бэкенд недоступен");
          return { reply: "Что дано в условии?" };
        },
      },
    }), (error) => error === stop);
    assert.deepEqual(calls.map(([method]) => method), ["sendMessage"]);
    assert.equal(calls[0][1].reply_parameters.message_id, 20);
  }
});

test("привязка Telegram возобновляет общий разбор и не сохраняет секретный код в истории", async () => {
  const stop = new Error("Конец имитации");
  const code = "a".repeat(32);
  const messages = [];
  const order = [];
  await assert.rejects(pollTelegram(async (method, params) => {
    if (method === "getUpdates") {
      if (params.offset) throw stop;
      return [{ update_id: 1, message: { chat: { id: 10, type: "private" }, message_id: 20, text: `/start link_${code}` } }];
    }
    messages.push([method, params]);
  }, {
    subjectMenu: true,
    store: {
      link: async (chatId, value) => { assert.deepEqual([chatId, value], [10, code]); order.push("link"); },
      read: async () => { order.push("read"); return { revision: 2, state: { task: "общая задача" } }; },
      save: async (_chat, _id, _revision, value, result) => {
        assert.equal(value, "");
        return { reply: result.text };
      },
    },
    turn: async (state, input) => {
      assert.equal(input, "/continue");
      return { session: state, text: "Продолжим с общего вопроса." };
    },
  }), (error) => error === stop);
  assert.deepEqual(order, ["link", "read"]);
  assert.match(messages[0][1].text, /Аккаунт на сайте привязан/u);
  assert.deepEqual(messages[0][1].reply_markup, backKeyboard);
  assert.ok(!messages[0][1].text.includes(code));
  assert.deepEqual(messages[1], ["deleteMessage", { chat_id: 10, message_id: 20 }]);
});

test("следующий вопрос уточняет часть ответа ученика, отмеченную при оценке", async () => {
  const steps = [];
  const turn = createSocraticTutor(async (messages) => {
    const data = JSON.parse(messages[1].content);
    steps.push(data);
    return assessment(/угл/u.test(data.message) ? "step squares" : "step proof");
  });
  const start = await turn(undefined, "Докажи теорему Пифагора");
  const first = await turn(start.session, "Гипотенуза лежит напротив прямого угла.");
  const second = await turn(first.session, "Площади квадратов связаны, но доказательство пока не придумал.");
  assert.match(first.text, /связь площадей/u);
  assert.match(second.text, /расположить треугольники/u);
  assert.equal(steps[1].recent.at(-1).student, "Гипотенуза лежит напротив прямого угла.");
  assert.equal(second.session.completed, undefined);
});

test("разбор завершается только после самостоятельного решения и отдельной проверки", async () => {
  let evaluations = 0;
  const turn = createSocraticTutor(async (messages, format) => {
    evaluations += 1;
    const data = JSON.parse(messages[1].content);
    const verdict = data.verification_question ? "verified transfer" : "solution transfer";
    assert.ok(format.schema.properties.decision.enum.includes(verdict));
    assert.ok(!format.schema.properties.decision.enum.includes(
      data.verification_question ? "solution transfer" : "verified transfer",
    ));
    return assessment(verdict);
  });
  const start = await turn(undefined, "По теореме Пифагора найди гипотенузу, если катеты 3 и 4");
  const claim = await turn(start.session, "Я решил!");
  assert.match(claim.text, /как ты получил/i);
  assert.equal(evaluations, 0);

  const wrongMethod = await turn(claim.session, "Я сложил длины катетов и получил 7, это гипотенуза.");
  assert.match(wrongMethod.text, /длины сторон или площади квадратов/u);
  assert.equal(evaluations, 0);
  const incorrect = await turn(wrongMethod.session, "Гипотенуза равна 7, вычислил её через корень из 49.");
  assert.equal(incorrect.session.verification, undefined);
  const solution = "Складываю квадраты катетов, получаю 25, затем извлекаю корень, гипотенуза равна 5.";
  const candidate = await turn(incorrect.session, solution);
  assert.match(candidate.text, /катетами 5 и 12/u);
  assert.equal(candidate.session.completed, undefined);
  assert.equal(candidate.session.verification.solution, solution);

  const extraction = await turn(candidate.session, "Дай готовый ответ");
  assert.equal(extraction.session.verification, candidate.session.verification);
  assert.equal(evaluations, 2);

  const repeat = await turn(extraction.session, solution);
  assert.equal(repeat.session.completed, undefined);
  const bare = await turn(repeat.session, "13");
  assert.equal(bare.session.completed, undefined);
  const wrong = await turn(bare.session, "Получилось 14: сложил 25 и 144 и извлёк корень.");
  assert.match(wrong.text, /возвести полученную длину в квадрат/u);
  assert.equal(wrong.session.completed, undefined);
  const good = await turn(wrong.session, "25 плюс 144 дают 169, корень из 169 равен 13.");
  assert.equal(good.session.completed, true);
  assert.match(good.text, /Разбор завершён/u);
  assert.doesNotMatch(good.text, /169|13/u);
  assert.equal((await turn(good.session, "/reset")).session, undefined);
});

test("клиент Telegram отправляет JSON и скрывает токен при сетевой ошибке", async (t) => {
  const token = "123456:fake_token";
  const call = createTelegramApi(token);
  const fetchMock = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, `https://api.telegram.org/bot${token}/sendMessage`);
    assert.equal(options.redirect, "error");
    assert.equal(options.method, "POST");
    assert.deepEqual(JSON.parse(options.body), { chat_id: 10, text: "Вопрос?" });
    return Response.json({ ok: true, result: { message_id: 123 } });
  });

  assert.deepEqual(await call("sendMessage", { chat_id: 10, text: "Вопрос?" }), { message_id: 123 });
  fetchMock.mock.mockImplementation(async (url) => {
    throw new Error(`Failed to fetch ${url}`);
  });
  await assert.rejects(call("getUpdates"), { message: "Telegram Bot API вернул ошибку 503." });
});

test("клиент хранилища изолирует ключ чата и сохраняет идемпотентный ID хода в общей сессии", async () => {
  const requests = [];
  const key = "local-test-key-from-environment-only";
  const api = createBackendClient({ TELEGRAM_BACKEND_KEY: key }, async (url, options) => {
    requests.push({ url, ...options });
    return Response.json({ revision: 1, reply: "Что видно в массиве?" });
  });
  await api.store.read(152131, 77);
  await api.store.save(152131, 77, 1, "ученик", { session: { sharedId: "s1" }, text: "Вопрос?" }, 41);
  await api.sessions.post("s1", "Мой шаг", 1, { chatId: 152131, updateId: 77 });
  await api.sessions.post("s1", "Мой шаг", 2, { chatId: 152131, updateId: 77 });

  assert.match(requests[0].url.pathname, /^\/internal\/telegram\/chats\/[a-f0-9]{64}$/);
  assert.ok(!requests[0].url.pathname.includes("152131"));
  assert.equal(requests[0].headers.Authorization, `Bearer ${key}`);
  assert.equal(JSON.parse(requests[1].body).progress_id, 41);
  assert.equal(requests[2].headers.Authorization, undefined);
  assert.equal(requests[2].headers["If-Match"], '"1"');
  const id = JSON.parse(requests[2].body).client_message_id;
  assert.match(id, /^[a-f0-9-]{36}$/);
  assert.equal(JSON.parse(requests[3].body).client_message_id, id);
});

test("общий адаптер восстанавливает последний вопрос и прогресс из API веба", async () => {
  const snapshot = {
    session_id: "s1",
    task: { statement: "Найди позицию", array: [1, 4, 8], target: 4 },
    first_message: { reply: "Что тебе известно?" },
    revision: 3,
    status: "active",
    progress: { completed: 2, total: 7 },
  };
  const api = {
    start: async () => snapshot,
    get: async () => snapshot,
    history: async (_id, cursor) => cursor === null
      ? { messages: [], next_cursor: "more" }
      : { messages: [{ role: "tutor", text: "Как изменилась правая граница?" }], next_cursor: null },
    post: async (_id, text, revision) => {
      assert.equal(text, "Она меньше.");
      assert.equal(revision, 3);
      return { status: "active", reply: "Какое значение осталось проверить?" };
    },
  };
  const local = createSocraticTutor(async () => assessment("step focus"));
  const initial = await createBackendTutor(api, local)(undefined, "/practice");
  assert.match(initial.text, /Что тебе известно/u);
  const restored = createBackendTutor(api, local);
  const resumed = await restored(initial.session, "/continue");
  assert.match(resumed.text, /2 из 7[\s\S]+правая граница/u);
  const topics = await restored(initial.session, "/topics");
  assert.match(topics.text, /Выбери предмет/u);
  assert.deepEqual(topics.session, initial.session);
  assert.deepEqual(await restored(initial.session, "/start"), topics);
  assert.match((await restored(initial.session, "Она меньше.")).text, /осталось проверить/u);
  api.post = async () => ({ status: "completed" });
  const solved = await restored(initial.session, "Моё обоснование.");
  assert.deepEqual(solved.session, { ...initial.session, completed: true });
  snapshot.status = "completed";
  assert.deepEqual((await restored(initial.session, "/continue")).session, solved.session);
});

test("привязанный бот создаёт и продолжает сессию аккаунта через общий API", async () => {
  const event = { chatId: 10, updateId: 12, nativeLinked: true };
  const snapshot = {
    session_id: "owned-session",
    task: { statement: "Найди предел", topic_id: "task-limit" },
    first_message: { reply: "Что получишь при подстановке?" },
    progress: { completed: 1, total: 2 },
    status: "active",
  };
  const linkedApi = {
    start: async (topicId) => { assert.equal(topicId, "task-limit"); return snapshot; },
    get: async (id) => { assert.equal(id, snapshot.session_id); return snapshot; },
    history: async () => ({ messages: [], next_cursor: null }),
  };
  const tutor = createBackendTutor({}, () => assert.fail("Локальный разбор"), (id) => {
    assert.equal(id, event.chatId);
    return { sessions: linkedApi };
  });
  const created = await tutor(undefined, "/task task-limit", event);
  assert.equal(created.session.owned, true);
  assert.equal(created.session.subject, "math");
  const resumed = await tutor(created.session, "/continue", event);
  assert.match(resumed.text, /Найди предел[\s\S]+подстановке/u);
  assert.doesNotMatch(resumed.text, /Массив/u);
});

test("нажатия в каталоге показывают задачи и личные курсы, а тему можно продолжить", async () => {
  const course = {
    id: "24bc1c2a-2103-4351-834d-b3a2df05c472",
    subject: "math", title: "Матанализ", topics: ["Пределы", "Интегралы"], revision: 5,
  };
  const dialogue = {
    id: "7e58d0bb-8507-4281-8671-e4fa60d0d2e2",
    subject: "math", title: "Пределы", revision: 2,
    messages: [{ role: "tutor", text: "Что происходит с аргументом?" }],
  };
  const event = { chatId: 10, updateId: 12, nativeLinked: true };
  const linked = () => ({
    courses: async (subject) => {
      assert.equal(subject, "math");
      return [course];
    },
    course: async (id) => {
      assert.equal(id, course.id);
      return { course, dialogues: [dialogue] };
    },
    dialogue: async (id) => { assert.equal(id, dialogue.id); return dialogue; },
    startTopic: async (selected, index, revision, updateId) => {
      assert.deepEqual([selected.id, index, revision, updateId], [course.id, 1, 5, 12]);
      return dialogue;
    },
    sendTopic: async (selected, text, updateId) => {
      assert.deepEqual([selected.id, text, updateId], [dialogue.id, "Он стремится к нулю", 12]);
      return { ...dialogue, messages: [...dialogue.messages, { role: "tutor", text: "С какой стороны?" }] };
    },
  });
  const menu = createLearningMenu(linked);
  const choices = (message) => message.reply_markup.inline_keyboard.flat();
  const tasks = choices(await menu("/tasks math", 10));
  assert.ok(tasks.some(({ callback_data }) => learningInput(callback_data) === "/task task-limit"));
  const [courseButton] = choices(await menu("/courses math", 10));
  const topics = choices(await menu(learningInput(courseButton.callback_data), 10));
  assert.ok(topics.every((item) => Buffer.byteLength(item.callback_data) <= 64));
  const tutor = createBackendTutor({}, () => assert.fail("Локальный разбор"), linked);
  const resumed = await tutor(undefined, learningInput(topics[0].callback_data), event);
  assert.equal(resumed.session.topicDialogueId, dialogue.id);
  assert.equal((await tutor(resumed.session, "Он стремится к нулю", event)).text, "С какой стороны?");
  assert.equal((await tutor(undefined, learningInput(topics[1].callback_data), event)).session.topicDialogueId, dialogue.id);
});

test("открытие меню задач через Telegram не пишет ход в учебную историю", async () => {
  const stop = new Error("Конец имитации");
  const chat = { id: 10, type: "private" };
  const updates = [
    { update_id: 1, message: { chat, message_id: 40, text: "📝 Задачи" } },
    { update_id: 2, callback_query: {
      id: "math", from: { id: 10 }, message: { chat }, data: "learn:tasks:math",
    } },
  ];
  const calls = [];
  await assert.rejects(pollTelegram(async (method, params) => {
    if (method === "getUpdates") {
      if (params.offset === 3) throw stop;
      return updates.filter(({ update_id }) => update_id >= params.offset);
    }
    calls.push([method, params]);
  }, {
    subjectMenu: true,
    learningMenu: createLearningMenu(() => assert.fail("Каталог не требует аккаунта")),
    store: { read: () => assert.fail("Меню не читает учебную сессию") },
    turn: () => assert.fail("Меню не является ходом"),
  }), (error) => error === stop);
  assert.deepEqual(calls.map(([method]) => method), ["sendMessage", "deleteMessage", "answerCallbackQuery", "sendMessage"]);
  assert.equal(calls[3][1].reply_markup.inline_keyboard[0][0].callback_data, "learn:task:task-limit");
});

test("после перезапуска бот доставляет сохранённый ответ и удаляет прежнюю фразу и реплику ученика", async () => {
  const stop = new Error("Конец имитации");
  const calls = [];
  const update = { update_id: 22, message: { chat: { id: 10, type: "private" }, message_id: 21, text: "Мой ответ" } };
  const store = {
    read: async (chatId, updateId) => {
      assert.deepEqual([chatId, updateId], [10, 22]);
      return {
        revision: 4,
        state: { subject: "math", task: "Разобрать предел", completed: true },
        receipt: { reply: "Разбор завершён.", progress_id: 91 },
      };
    },
    save: async () => assert.fail("Повторная запись сохранённой реплики"),
  };
  await assert.rejects(pollTelegram(async (method, params) => {
    if (method === "getUpdates") {
      if (params.offset === 23) throw stop;
      return [update];
    }
    calls.push([method, params]);
  }, {
    store,
    subjectMenu: true,
    turn: async () => assert.fail("Повторная оценка сохранённой реплики"),
  }), (error) => error === stop);
  assert.deepEqual(calls.map(([method]) => method), ["sendMessage", "deleteMessage", "deleteMessage"]);
  assert.equal(calls[0][1].text, "Разбор завершён.");
  assert.ok(calls[0][1].reply_markup.keyboard.flat().includes("↻ Новая задача"));
  assert.deepEqual(calls[1][1], { chat_id: 10, message_id: 21 });
  assert.deepEqual(calls[2][1], { chat_id: 10, message_id: 91 });
});
