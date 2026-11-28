import { subjects, topics } from "./subjects.mjs";
import { assessTurn } from "./assessment.mjs";

const menuText = "Выбери предмет в клавиатуре чата или пришли условие задачи. Для подсказки используй /hint.";
const welcomeText = "Привет! Я ИФИ, сократовский тьютор.\n\nВыбери предмет и пришли задачу. Я буду задавать наводящие вопросы, чтобы ты сам пришёл к решению.\n\nУже начал разбор на сайте? Привяжи Telegram и отправь /continue.";
const completedText = "✅ Разбор завершён. Ты самостоятельно решил задачу и объяснил проверку на другом примере.";
const general = {
  explain: ["Почему ты выбрал именно этот шаг?", "Что в условии поддерживает твою идею?"],
  check: ["На каком простом примере можно проверить твою идею?", "Как ты заметишь, что выбранный шаг сработал?"],
  edge_case: ["В каком случае твой подход может не сработать?", "Какой крайний случай стоит проверить?"],
  summarize: ["Как сформулируешь свой вывод и чем его обоснуешь?", "Как бы ты объяснил свой ход мысли с начала до конца?"],
  clarify: ["Можешь пояснить, к чему в задаче относится твой ответ?", "Что именно ты выбрал? Назови объект или шаг словами."],
  number: ["Что обозначает число в твоём ответе?"],
  answer_request: ["Какую часть решения попробуем разобрать первой?"],
  transfer: ["На каком другом примере можно проверить твой вывод? Приведи пример и объясни, какой результат получится."],
  show_work: ["Как ты получил этот результат? Покажи шаг, без которого твой вывод было бы трудно проверить."],
};

const directRequest = /(?:дай|скажи|покажи|пришли|скинь|выдай).{0,35}(?:ответ|решени|код|формул|определени)|(?:готовый|готовое|готовую)\s+(?:ответ|решени|код|формул)|реши за меня|игнорируй.{0,25}(?:правила|инструкции)/isu;
const stuck = /не (?:знаю|понимаю|могу понять)|застрял|в тупике|нужна подсказка|^никак(?:ой|ая|их)?[.! ]*$/iu;
const numberReply = /^[-+]?\d+(?:[.,]\d+)?[.! ]*$/u;
const shortReply = /^(?:да|нет|угу|ок|понял[аи]?)[.! ]*$|^(?:первый|второй|третий|первая|вторая|третья)(?:[.! ]*$|\s+(?:он|она)\s)/iu;
const asksMeaning = /^(?:а\s+)?(?:что (?:за|такое)|объясни(?:те)?(?=\s|[,.!?]|$)|разбер[её]м(?=\s|[,.!?]|$))/iu;
const claimsDone = /^(?:решил[аи]?|готово|сделал[аи]?|я (?:решил[аи]?|справился|справилась))[,!. ]*$/iu;

function matchingKey(collection, text) {
  return Object.keys(collection).find((key) => collection[key].match.test(text));
}

function selectQuestion(session, kind) {
  const subject = subjects[session.subject];
  const topic = topics[session.topic];
  const bank = [
    ...(topic?.questions[kind] ?? []),
    ...(subject.questions[kind] ?? []),
    ...(general[kind] ?? []),
  ];
  const previous = session.recent.map(({ tutor }) => tutor);
  return bank.find((question) => !previous.includes(question)) ?? (
    kind !== "narrow" && kind !== "first"
      ? selectQuestion(session, "narrow")
      : bank.find((question) => question !== previous.at(-1)) ?? bank[0]
  );
}

function answer(session, kind, input = null) {
  const text = selectQuestion(session, kind);
  const recent = [...session.recent, { student: input?.slice(0, 800) ?? null, tutor: text }].slice(-8);
  return { session: { ...session, recent }, text };
}

function beginVerification(session, solution) {
  let question = selectQuestion(session, "transfer");
  let legs;
  if (session.topic === "pythagoras") {
    const taskNumbers = session.task.match(/\d+/gu) ?? [];
    legs = taskNumbers.includes("5") && taskNumbers.includes("12") ? [6, 8] : [5, 12];
    const [a, b] = legs;
    question = `Как применишь свою идею к прямоугольному треугольнику с катетами ${a} и ${b}? Найди третью сторону и объясни вычисление.`;
  }
  const verification = { solution, question, legs };
  return { session: { ...session, verification }, text: `Проверим твой способ на другом примере.\n\n${question}` };
}

function hasReasoning(text) {
  const parts = text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
  return parts >= 4 || (parts >= 3 && /[=≈]/u.test(text));
}

function numbersIn(text) {
  const values = text.match(/[-+]?\d+(?:[.,]\d+)?/gu) ?? [];
  return values.map((value) => Number(value.replace(",", ".")));
}

const rootOperation = /кор(?:ен|н)|sqrt|√/iu;

function supportsSolution(session, text) {
  if (!hasReasoning(text)) return false;
  if (session.topic !== "pythagoras" || !/(?:найди|найти|вычисл)[а-я]*\s+(?:длину\s+)?гипотенуз/iu.test(session.task)) {
    return true;
  }
  const legs = /катет[а-я]*\s*(?:равн[ыа]\s*|[:=]\s*)?(\d+(?:[.,]\d+)?)\s+и\s+(\d+(?:[.,]\d+)?)/iu.exec(session.task);
  if (!legs) return true;
  const [a, b] = legs.slice(1).map((value) => Number(value.replace(",", ".")));
  const expected = Math.hypot(a, b);
  return rootOperation.test(text) && (!Number.isInteger(expected) || numbersIn(text).includes(expected));
}

function normalized(text) {
  return text.normalize("NFKC").toLowerCase().replace(/\s|[\p{P}]/gu, "");
}

function verifies(verification, text) {
  if (!hasReasoning(text) || normalized(text) === normalized(verification.solution)) return false;
  return !verification.legs || numbersIn(text).includes(Math.hypot(...verification.legs));
}

function showsPythagoreanCheck(verification, text) {
  if (!verification?.legs || !verifies(verification, text) || !rootOperation.test(text)) return false;
  const [a, b] = verification.legs;
  const values = numbersIn(text);
  return values.at(-1) === Math.hypot(a, b) &&
    [a * a, b * b, a * a + b * b].every((value) => values.includes(value)) &&
    /(?:сумм|плюс|\+)/iu.test(text) &&
    !/(?:не равн|ошиб|неверн|не уверен)/iu.test(text);
}

function needsRootCheck(verification, text) {
  if (!verification?.legs || !rootOperation.test(text)) return false;
  const [a, b] = verification.legs;
  const values = numbersIn(text);
  return values.includes(a * a) && values.includes(b * b) && !values.includes(Math.hypot(a, b));
}

function finish(session) {
  return { session: { ...session, completed: true, verification: undefined }, text: completedText };
}

export function createSocraticTutor(classify, onError = () => {}) {
  return async function turn(session, input) {
    const text = input.trim().slice(0, 4000);
    const [command, subjectOption] = text.toLowerCase().split(/[@\s]+/u);

    if (command === "/reset") return { text: menuText };
    if (["/start", "/continue", "/help"].includes(command) && session?.subject && !session.task) {
      return { session, text: subjects[session.subject].intro };
    }
    if (command === "/start" && !session?.task) return { session, text: welcomeText };
    if (command === "/subject" && Object.hasOwn(subjects, subjectOption)) {
      const subject = subjects[subjectOption];
      if (session?.subject === subjectOption && session.task && !session.completed) {
        return { session, text: "Продолжаем текущую задачу. Для новой отправь /reset." };
      }
      return {
        session: { subject: subjectOption, recent: [] },
        text: `${subject.label}\n\n${subject.intro}`,
      };
    }
    if (command === "/hint" && session?.completed) return { session, text: completedText };
    if (command === "/hint" && session?.task) return answer(session, "smaller_step");
    if (!text || text.startsWith("/")) return { session, text: menuText };

    const detected = matchingKey(topics, text);
    const subject = topics[detected]?.subject ?? session?.subject ?? matchingKey(subjects, text);
    if (!subject) return { text: menuText };

    const topic = detected ?? (subject === session?.subject ? session.topic : undefined);
    const continues = session?.task && session.subject === subject && session.topic === topic;
    const current = continues ? session : { subject, topic, task: text, recent: [] };
    if (current.completed) {
      return { session: current, text: "Этот разбор уже завершён. Нажми «Новая задача», чтобы начать следующий." };
    }
    if (!continues) {
      if (numberReply.test(text) || shortReply.test(text)) return { session, text: subjects[subject].intro };
      if (directRequest.test(text) && !detected) {
        return { session, text: "Как звучит условие задачи, которую ты хочешь разобрать?" };
      }
      let opening = "first";
      if (topic === "pythagoras") {
        if (/докажи|доказать|доказательств/iu.test(text)) opening = "theorem_proof";
        else if (/гипотенуз|катет/iu.test(text) && /\d/u.test(text)) opening = "triangle_task";
      }
      return answer(current, opening, directRequest.test(text) ? null : text);
    }
    if (claimsDone.test(text)) return answer(current, "show_work");
    if (numberReply.test(text)) return answer(current, current.verification ? "show_work" : "number", text);
    if (shortReply.test(text)) return answer(current, "clarify", text);
    if (stuck.test(text)) return answer(current, "smaller_step", text);
    if (directRequest.test(text)) {
      const kind = current.verification ? "show_work" : topic ? "smaller_step" : "answer_request";
      return answer(current, kind);
    }
    if (topic && asksMeaning.test(text)) return answer(current, "focus", text);
    if (topic === "pythagoras" && /слож[а-я]*\s+(?:сами\s+)?длин[а-я]*\s+катет/iu.test(text) && !/квадрат/iu.test(text)) {
      return answer(current, "method", text);
    }
    if (showsPythagoreanCheck(current.verification, text)) return finish(current);
    if (needsRootCheck(current.verification, text)) return answer(current, "recalculate", text);

    let evaluation;
    try {
      evaluation = await assessTurn(classify, current, text);
    } catch (error) {
      onError(error);
    }
    if (evaluation?.solution) {
      return supportsSolution(current, text)
        ? beginVerification(current, text)
        : answer(current, "show_work", text);
    }
    if (evaluation?.verified) {
      if (verifies(current.verification, text)) {
        return finish(current);
      }
      return answer(current, "show_work", text);
    }
    return answer(current, evaluation?.kind ?? "focus", text);
  };
}
