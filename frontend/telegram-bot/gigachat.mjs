import { randomUUID } from "node:crypto";

const oauthUrl = "https://ngw.devices.sberbank.ru:9443/api/v2/oauth";
const officialOrigins = new Set(["https://api.giga.chat", "https://gigachat.devices.sberbank.ru"]);
const scopes = new Set(["GIGACHAT_API_PERS", "GIGACHAT_API_B2B", "GIGACHAT_API_CORP"]);

export class GigaChatError extends Error {
  constructor(stage, status) {
    super(`GigaChat: ${stage}${status ? ` (HTTP ${status})` : ""}`);
    this.stage = stage;
    this.status = status;
  }
}

function completionUrl(env) {
  const base = new URL(env.GIGACHAT_BASE_URL?.trim() || "https://api.giga.chat/v1");
  if (!officialOrigins.has(base.origin) || base.username || base.password || base.search || base.hash) {
    throw new Error("GIGACHAT_BASE_URL должен указывать на официальный HTTPS API GigaChat.");
  }
  if (base.pathname === "/") {
    base.pathname = base.hostname === "api.giga.chat" ? "/v1" : "/api/v1";
  }
  base.pathname = base.pathname.replace(/\/$/, "") + "/chat/completions";
  return base;
}

export function createGigaChatProvider(env, fetcher = fetch) {
  const credentials = env.GIGACHAT_CREDENTIALS?.trim().replace(/^Basic\s+/i, "");
  if (!credentials || !/^[A-Za-z0-9+/]+={0,2}$/.test(credentials)) {
    throw new Error("Укажи ключ авторизации в GIGACHAT_CREDENTIALS.");
  }
  const scope = env.GIGACHAT_SCOPE?.trim() || "GIGACHAT_API_PERS";
  if (!scopes.has(scope)) throw new Error("Укажи поддерживаемый GIGACHAT_SCOPE.");

  const model = env.GIGACHAT_MODEL?.trim() || "GigaChat-2-Max";
  const timeoutMs = Number(env.GIGACHAT_TIMEOUT_SECONDS?.trim() || 2.75) * 1000;
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1 || timeoutMs > 2_147_483_647) {
    throw new Error("Укажи корректный GIGACHAT_TIMEOUT_SECONDS.");
  }
  const chatUrl = completionUrl(env);
  let access;
  let refreshing;

  async function request(stage, url, options, signal) {
    if (signal.aborted) throw new GigaChatError(`${stage}: превышено время ожидания`);
    let response;
    try {
      response = await fetcher(url, {
        ...options,
        method: "POST",
        redirect: "error",
        signal,
      });
    } catch {
      throw new GigaChatError(`${stage}: ${signal.aborted ? "превышено время ожидания" : "ошибка соединения"}`);
    }
    if (!response.ok) throw new GigaChatError(stage, response.status);
    try {
      return await response.json();
    } catch {
      throw new GigaChatError(`${stage}: ${signal.aborted ? "превышено время ожидания" : "некорректный JSON"}`);
    }
  }

  async function refreshToken(signal) {
    const data = await request("OAuth", oauthUrl, {
      headers: { Authorization: `Basic ${credentials}`, RqUID: randomUUID(), Accept: "application/json" },
      body: new URLSearchParams({ scope }),
    }, signal);
    const expiresAt = Number(data?.expires_at);
    const expiresMs = expiresAt < 1e12 ? expiresAt * 1000 : expiresAt;
    if (typeof data?.access_token !== "string" || !data.access_token || !Number.isFinite(expiresMs) || expiresMs <= Date.now()) {
      throw new GigaChatError("OAuth: отсутствует действующий токен");
    }
    return { token: data.access_token, expiresMs };
  }

  async function accessToken(signal) {
    if (access?.expiresMs > Date.now() + 30_000) return access;
    refreshing ??= refreshToken(signal).then((result) => {
      access = result;
      return result;
    }).finally(() => { refreshing = undefined; });
    return refreshing;
  }

  async function complete(messages, token, responseFormat, signal) {
    const payload = {
      model,
      messages,
      temperature: 0.1,
      max_tokens: responseFormat ? 80 : 24,
      ...(responseFormat ? { response_format: responseFormat } : {}),
    };
    const response = await request("chat/completions", chatUrl, {
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }, signal);
    const content = response?.choices?.[0]?.message?.content;
    if (typeof content !== "string") throw new GigaChatError("chat/completions: отсутствует текст");
    return content;
  }

  return async (messages, responseFormat) => {
    const signal = AbortSignal.timeout(Math.ceil(timeoutMs));
    const initialAccess = await accessToken(signal);
    try {
      return await complete(messages, initialAccess.token, responseFormat, signal);
    } catch (error) {
      if (error.status !== 401) throw error;
      if (access === initialAccess) access = undefined;
      return complete(messages, (await accessToken(signal)).token, responseFormat, signal);
    }
  };
}
