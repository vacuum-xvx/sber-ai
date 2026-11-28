import assert from "node:assert/strict";
import { test } from "node:test";
import { createGigaChatProvider } from "./gigachat.mjs";
import { mockTurn } from "./mock-tutor.mjs";
import { createSocraticTutor } from "./socratic-tutor.mjs";
import { createTelegramApi, pollTelegram } from "./telegram.mjs";

const assessment = (decision) => JSON.stringify({ decision });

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
      return Response.json({ access_token: `fake-${issued}`, expires_at: Date.now() + 60_000 });
    }
    assert.equal(path, "/v1/chat/completions");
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

test("Telegram показывает клавиатуру чата и редактирует то же сообщение после ожидания", async (t) => {
  t.mock.method(console, "error", () => {});
  const methods = [];
  const privateChat = { id: 10, type: "private" };
  const updates = [
    { update_id: 1, message: { chat: privateChat, message_id: 40, text: "/start" } },
    { update_id: 2, message: { chat: privateChat, message_id: 41, text: "📐 Математика" } },
    { update_id: 3, message: { chat: privateChat, message_id: 42, text: "Что за пифагоровы штаны" } },
    { update_id: 4, message: { chat: privateChat, message_id: 43, text: "↻ Новая задача" } },
  ];
  const stop = new Error("Конец имитации");
  let edits = 0;
  const call = async (method, params) => {
    if (method === "getUpdates") {
      assert.deepEqual(params.allowed_updates, ["message", "callback_query"]);
      if (params.offset === 5) throw stop;
      return updates.filter(({ update_id }) => update_id >= params.offset);
    }
    methods.push([method, params]);
    if (method === "sendMessage") return { message_id: 90 + methods.length };
    if (method === "editMessageText") {
      if (++edits === 1) throw Object.assign(new Error("Временная ошибка"), { status: 503 });
      throw Object.assign(new Error("Ответ уже показан"), { status: 400, notModified: true });
    }
  };
  const tutor = createSocraticTutor(async () => assessment("step focus"));
  await assert.rejects(pollTelegram(call, {
    subjectMenu: true,
    retry: async () => {},
    turn: (session, text) => {
      if (text.startsWith("Что за")) assert.match(methods.at(-1)[1].text, /Подбираю вопрос/u);
      return tutor(session, text);
    },
  }), (error) => error === stop);

  assert.deepEqual(methods.map(([method]) => method), [
    "sendMessage", "sendMessage", "sendMessage", "editMessageText", "editMessageText", "sendMessage",
  ]);
  assert.deepEqual(methods[0][1].reply_markup.keyboard.flat(), [
    "📐 Математика", "⚙️ Физика", "💻 Информатика", "↻ Новая задача",
  ]);
  assert.equal(methods[0][1].reply_markup.is_persistent, true);
  assert.match(methods[1][1].text, /Математика/u);
  assert.equal(methods[2][1].reply_parameters.message_id, 42);
  assert.equal(methods[2][1].reply_markup, undefined);
  assert.equal(methods[3][1].message_id, 93);
  assert.equal(methods[3][1].chat_id, 10);
  assert.equal(methods[3][1].reply_markup, undefined);
  assert.match(methods[3][1].text, /теореме Пифагора/u);
  assert.deepEqual(methods[3][1], methods[4][1]);
  assert.match(methods[5][1].text, /Выбери предмет/u);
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
  fetchMock.mock.mockImplementation(async () => Response.json({
    ok: false, error_code: 400, description: "Bad Request: message is not modified",
  }, { status: 400 }));
  await assert.rejects(call("editMessageText"), { status: 400, notModified: true });
  fetchMock.mock.mockImplementation(async (url) => {
    throw new Error(`Failed to fetch ${url}`);
  });
  await assert.rejects(call("getUpdates"), { message: "Telegram Bot API вернул ошибку 503." });
});
