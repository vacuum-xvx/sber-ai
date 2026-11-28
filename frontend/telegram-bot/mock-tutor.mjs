const help = "Пришли условие задачи. /hint подскажет, с чего начать, а /reset начнёт новую сессию.";
const firstQuestion = "Что известно из условия и что нужно найти?";
const followUps = [
  "Какой первый шаг ты бы сделал и почему?",
  "Как можно проверить этот шаг на простом примере?",
  "В каком случае твой подход мог бы не сработать?",
  "Как бы ты объяснил свой ход мысли целиком?",
];

const requestForHelp = /(?:не знаю|не понимаю|застрял|подскажи|дай.{0,25}(?:ответ|решение|код)|(?:готовый|готовое)\s+(?:ответ|решение|код)|(?:напиши|скинь|покажи).{0,15}(?:решение|код)|реши за меня)/iu;

function reply(session, text) {
  return { session, text: `[Мок тьютора]\n${text}` };
}

export function mockTurn(session, input) {
  const text = input.trim();
  const command = text.split(/[@\s]/u, 1)[0].toLowerCase();

  switch (command) {
    case "/start":
    case "/help":
      return reply(session, help);
    case "/reset":
      return reply(undefined, "Сессия сброшена. Какую задачу разберём?");
    case "/hint":
      return reply(session, session ? firstQuestion : "Как звучит условие задачи?");
  }

  if (!text || text.startsWith("/")) {
    return reply(session, help);
  }
  if (!session) {
    if (requestForHelp.test(text)) {
      return reply(undefined, "Как звучит условие задачи, с которой нужна помощь?");
    }
    return reply({ attempts: 0 }, firstQuestion);
  }
  if (requestForHelp.test(text)) {
    return reply(session, "Какую часть задачи ты уже понимаешь и где возник вопрос?");
  }

  const question = followUps[session.attempts % followUps.length];
  return reply({ attempts: session.attempts + 1 }, question);
}
