import { createInterface } from "node:readline";
import { mockTurn } from "./mock-tutor.mjs";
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
  const [mode, ...extraArgs] = process.argv.slice(2);
  if (extraArgs.length || (mode && mode !== "--telegram")) {
    throw new Error("Запуск: node frontend/telegram-bot/bot.mjs [--telegram]");
  }
  if (mode === "--telegram") {
    const call = createTelegramApi(process.env.TELEGRAM_BOT_TOKEN?.trim() ?? "");
    console.log("Запуск Telegram-бота в режиме мока.");
    await pollTelegram(call);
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
