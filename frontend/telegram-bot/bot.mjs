import { createInterface } from "node:readline";
import { createGigaChatProvider, GigaChatError } from "./gigachat.mjs";
import { mockTurn } from "./mock-tutor.mjs";
import { createSocraticTutor } from "./socratic-tutor.mjs";
import { createTelegramApi, pollTelegram } from "./telegram.mjs";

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
    const turn = mock ? mockTurn : createSocraticTutor(createGigaChatProvider(process.env), (error) => {
      console.error(error instanceof GigaChatError ? error.message : "Ошибка классификации GigaChat.");
    });
    console.log(mock ? "Запуск Telegram-бота в режиме мока." : "Запуск Telegram-бота с GigaChat.");
    await pollTelegram(call, { turn, subjectMenu: !mock });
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
