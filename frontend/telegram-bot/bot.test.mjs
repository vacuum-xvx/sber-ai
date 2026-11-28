import assert from "node:assert/strict";
import { test } from "node:test";
import { mockTurn } from "./mock-tutor.mjs";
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
    retry: async (milliseconds) => {
      assert.equal(milliseconds, 3000);
      retried = true;
    },
  }), (error) => error === stop);

  assert.equal(retried, true);
  assert.deepEqual(offsets, [0, 2, 6]);
  assert.deepEqual(sends.map(({ chat_id }) => chat_id), [10, 10, 10, 20]);
  assert.deepEqual(sends[1], sends[2]);
  assert.equal(sends[0].text, sends[3].text);
  assert.match(sends[2].text, /первый шаг/);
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
