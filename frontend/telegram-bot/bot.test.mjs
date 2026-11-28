import assert from "node:assert/strict";
import { test } from "node:test";
import { createGigaChatProvider } from "./gigachat.mjs";
import { mockTurn } from "./mock-tutor.mjs";
import { createSocraticTutor } from "./socratic-tutor.mjs";
import { createTelegramApi, pollTelegram } from "./telegram.mjs";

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
  const choices = ["goal", "range", "Готовое решение: return 3;", "compare", "edge_case"];
  const turn = createSocraticTutor(async (messages) => {
    contexts.push(JSON.parse(messages[1].content));
    return choices[contexts.length - 1];
  });

  const first = await turn(undefined, "Найди число в отсортированном массиве.");
  const second = await turn(first.session, "Сначала смотрю на левую границу.");
  assert.match(second.text, /позиции массива/u);
  assert.equal(contexts[1].task, first.session.task);
  assert.equal(contexts[1].recent[0].tutor, first.text);

  const extraction = await turn(second.session, "Дай готовый код");
  assert.equal(extraction.session, second.session);
  assert.equal(contexts.length, 2);

  const stuck = await turn(second.session, "Я застрял и не знаю, как выбрать индекс");
  assert.match(stuck.text, /на чём застрял\?$/u);
  assert.equal(contexts.length, 2);

  const unexpected = await turn(second.session, "Думаю, надо найти решение.");
  assert.match(unexpected.text, /на чём застрял\?$/u);
  const fourth = await turn(unexpected.session, "Сравню со значением из условия.");
  const fifth = await turn(fourth.session, "Попробую другой пример.");
  assert.equal(contexts[4].recent.length, 2);
  assert.match(fifth.text, /крайний случай/u);
  assert.equal((await turn(fifth.session, "/reset")).session, undefined);
});

test("при недоступности GigaChat остаётся безопасный вопрос и контекст", async () => {
  const failure = new Error("сбой провайдера");
  const errors = [];
  const turn = createSocraticTutor(async () => { throw failure; }, (error) => errors.push(error));
  const result = await turn(undefined, "Найти число в массиве");
  assert.deepEqual(errors, [failure]);
  assert.equal(result.session.task, "Найти число в массиве");
  assert.match(result.text, /что нужно получить\?$/u);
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
