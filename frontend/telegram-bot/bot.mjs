import { createInterface } from "node:readline";
import { createBackendClient } from "./backend-client.mjs";
import { createBackendTutor } from "./backend-tutor.mjs";
import { createGigaChatProvider, GigaChatError } from "./gigachat.mjs";
import { createLearningMenu } from "./learning-menu.mjs";
import { mockTurn } from "./mock-tutor.mjs";
import { createSocraticTutor } from "./socratic-tutor.mjs";
import { createTelegramApi, pollTelegram, readMiniAppUrl, registerTelegramCommands } from "./telegram.mjs";

async function runConsole() {
  const lines = createInterface({ input: process.stdin });
  let turn = mockTurn(undefined, "/start");
  console.log(turn.text);

  for await (const line of lines) {
    turn = mockTurn(turn.session, line);
    console.log(turn.text);
  }
}

async function main() {
  const [mode, option, ...extraArgs] = process.argv.slice(2);
  if (extraArgs.length || (mode && mode !== "--telegram") || (option && option !== "--mock")) {
    throw new Error("Запуск: node frontend/telegram-bot/bot.mjs [--telegram [--mock]]");
  }
  if (mode === "--telegram") {
    const call = createTelegramApi(process.env.TELEGRAM_BOT_TOKEN?.trim() ?? "");
    const mock = option === "--mock";
    if (mock) {
      console.log("Запуск Telegram-бота в режиме мока.");
      await pollTelegram(call, { turn: mockTurn });
      return;
    }
    const backend = createBackendClient(process.env);
    const tutor = createSocraticTutor(createGigaChatProvider(process.env), (error) => {
      console.error(error instanceof GigaChatError ? error.message : "Ошибка классификации GigaChat.");
    });
    let miniAppUrl;
    try {
      miniAppUrl = readMiniAppUrl(process.env.TELEGRAM_MINI_APP_URL);
    } catch (error) {
      console.error(error.message);
    }
    console.log("Запуск Telegram-бота с общим бэкендом.");
    void registerTelegramCommands(call, miniAppUrl).catch(() => {
      console.error("Не удалось обновить меню команд Telegram.");
    });
    await pollTelegram(call, {
      turn: createBackendTutor(backend.sessions, tutor, backend.linkedLearning),
      learningMenu: createLearningMenu(backend.linkedLearning),
      store: backend.store,
      subjectMenu: true,
      concurrency: 4,
      miniAppUrl,
    });
    return;
  }
  await runConsole();
}

try {
  await main();
} catch (error) {
  console.error(error.message);
  if (error.status === 409) {
    console.error("Проверь, запущен ли другой экземпляр бота или настроен webhook.");
  }
  process.exitCode = 1;
}
