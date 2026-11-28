import { randomInt } from "node:crypto";
import { createBackendClient } from "./backend-client.mjs";
import { createBackendTutor } from "./backend-tutor.mjs";
import { createGigaChatProvider } from "./gigachat.mjs";
import { createSocraticTutor } from "./socratic-tutor.mjs";

const cookieName = "aporia_session";
const maxAge = 30 * 24 * 60 * 60;

function json(data, status = 200, cookie) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", ...(cookie ? { "Set-Cookie": cookie } : {}) },
  });
}

function cookieValue(request) {
  const pair = request.headers.get("cookie")?.split(/;\s*/u)
    .find((item) => item.startsWith(`${cookieName}=`));
  const value = pair?.slice(cookieName.length + 1);
  return /^[A-Za-z0-9_-]{43}$/u.test(value ?? "") ? value : null;
}

async function body(request) {
  const type = request.headers.get("content-type")?.split(";")[0];
  if (type !== "application/json") throw { status: 415 };
  if (Number(request.headers.get("content-length")) > 24_000) throw { status: 413 };
  const raw = await request.text();
  if (raw.length > 24_000) throw { status: 413 };
  try {
    return JSON.parse(raw);
  } catch {
    throw { status: 400 };
  }
}

function errorText(status, action) {
  if (status === 401) return action === "login" ? "Проверь логин и пароль." : "Войди в аккаунт.";
  if (status === 409) {
    if (action === "signup") return "Этот логин уже занят.";
    if (action === "code") return "Telegram уже привязан.";
    return "Разбор изменился в другом окне. Обнови историю и отправь ответ снова.";
  }
  if (status === 429) return "Слишком много попыток. Подожди минуту.";
  if (status < 500) return "Проверь данные и попробуй снова.";
  return "Не удалось связаться с тьютором. Попробуй ещё раз.";
}

export function createWebGateway(env, backend = createBackendClient(env), turn) {
  const tutor = turn ?? createBackendTutor(backend.sessions, createSocraticTutor(createGigaChatProvider(env)));
  const bot = env.TELEGRAM_BOT_USERNAME?.trim() || "SBER_tutorbot";
  if (!/^[A-Za-z0-9_]{5,32}$/u.test(bot)) throw new Error("Укажи корректный TELEGRAM_BOT_USERNAME.");
  const origins = new Set(env.TELEGRAM_WEB_ORIGIN?.trim()
    ? [new URL(env.TELEGRAM_WEB_ORIGIN).origin]
    : ["http://127.0.0.1:3000", "http://localhost:3000"]);
  const attempts = new Map();

  function sessionCookie(token, lifetime, origin) {
    const secure = origin.startsWith("https:") ? "; Secure" : "";
    return `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${lifetime}${secure}`;
  }

  async function workspace(account) {
    const [{ state, revision }, { turns }] = await Promise.all([
      backend.store.readOwner(account.owner_key),
      backend.store.timeline(account.owner_key),
    ]);
    const shared = state?.sharedId ? await backend.sessions.get(state.sharedId) : null;
    return {
      username: account.username,
      linked: account.linked,
      revision,
      subject: state?.subject ?? null,
      phase: shared?.status === "completed" || state?.completed ? "completed"
        : state?.verification ? "verification" : state?.task || shared ? "active" : "idle",
      progress: shared?.progress ?? null,
      turns,
    };
  }

  return async function handle(request) {
    const url = new URL(request.url);
    const action = url.pathname.split("/").at(-1);
    const origin = request.headers.get("origin") ?? "";
    if (request.method === "POST" && !origins.has(origin)) return json({ error: "Запрос с другого сайта отклонён." }, 403);

    try {
      const token = cookieValue(request);
      if (request.method === "POST" && ["signup", "login"].includes(action)) {
        const data = await body(request);
        if (typeof data?.username !== "string" || typeof data?.password !== "string") throw { status: 422 };
        const username = data.username.trim().toLowerCase();
        const now = Date.now();
        for (const [name, attempt] of attempts) if (attempt.until <= now) attempts.delete(name);
        const attempt = attempts.get(username) ?? { count: 0, until: now + 60_000 };
        if (attempt.count >= 8 || attempts.size >= 1_000) throw { status: 429 };
        attempts.set(username, { ...attempt, count: attempt.count + 1 });
        const signed = await backend.accounts.signIn(action, { username, password: data.password });
        attempts.delete(username);
        return json({ username: signed.username }, 200, sessionCookie(signed.token, maxAge, origin));
      }
      if (request.method === "POST" && action === "logout") {
        await backend.accounts.logout(token);
        return json({ ok: true }, 200, sessionCookie("", 0, origin));
      }
      if (!token) throw { status: 401 };
      const account = await backend.accounts.me(token);
      if (request.method === "GET" && action === "workspace") return json(await workspace(account));
      if (request.method === "POST" && action === "code") {
        const { code } = await backend.accounts.code(token);
        return json({ url: `https://t.me/${bot}?start=link_${code}` });
      }
      if (request.method === "POST" && action === "turn") {
        const data = await body(request);
        if (typeof data?.text !== "string" || !data.text.trim() || Array.from(data.text).length > 4000) throw { status: 422 };
        const text = data.text.trim();
        const updateId = 2 ** 48 + randomInt(2 ** 47 - 1);
        const owner = account.owner_key;
        const { state, revision } = await backend.store.readOwner(owner, updateId);
        const result = await tutor(state ?? undefined, text, { chatId: owner, updateId });
        const receipt = await backend.store.saveOwner(owner, updateId, revision, text, result);
        return json({ reply: receipt.reply });
      }
      return json({ error: "Страница не найдена." }, 404);
    } catch (error) {
      const status = Number(error.status) || 503;
      return json({ error: errorText(status, action) }, status);
    }
  };
}
