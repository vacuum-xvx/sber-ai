"use client";

import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, BookOpen, Link2, LogOut, Send, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

const subjects = [
  { id: "math", title: "Математика", icon: "📐" },
  { id: "physics", title: "Физика", icon: "⚙️" },
  { id: "cs", title: "Информатика", icon: "💻" },
];

type Workspace = {
  username: string;
  linked: boolean;
  subject: string | null;
  phase: "idle" | "active" | "verification" | "completed";
  progress: { completed: number; total: number } | null;
  turns: { update_id: number; student_text: string; reply: string; created_at: string }[];
};

class WorkspaceError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

async function request<T>(path: string, data?: object): Promise<T> {
  const response = await fetch(`/tutor-api/${path}`, {
    method: data ? "POST" : "GET",
    headers: data ? { "Content-Type": "application/json" } : undefined,
    body: data ? JSON.stringify(data) : undefined,
    cache: "no-store",
  });
  const result = await response.json();
  if (!response.ok) throw new WorkspaceError(result.error ?? "Не удалось выполнить запрос.", response.status);
  return result as T;
}

function AuthForm({ onSuccess }: { onSuccess: () => void }) {
  const [signup, setSignup] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function sign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await request(signup ? "signup" : "login", { username: form.get("username"), password: form.get("password") });
      onSuccess();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Попробуй ещё раз.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="account-layout">
      <section className="intro">
        <div className="brand"><BookOpen size={21} aria-hidden="true" /> Aporia AI</div>
        <h1>Один разбор<br />для веба и Telegram</h1>
        <p>Начни задачу здесь и продолжи в боте. Тьютор запомнит твои шаги и вернёт тебя к последнему вопросу.</p>
      </section>
      <section className="account-card" aria-labelledby="auth-heading">
        <h2 id="auth-heading">{signup ? "Создать аккаунт" : "Войти в Aporia"}</h2>
        <form onSubmit={sign}>
          <label htmlFor="username">Логин</label>
          <input id="username" name="username" autoComplete="username" required maxLength={32}
            pattern="[A-Za-z0-9_]{3,32}" title="От 3 до 32 латинских букв, цифр или знаков подчёркивания" />
          <label htmlFor="password">Пароль</label>
          <input id="password" name="password" type="password" required minLength={10} maxLength={128}
            autoComplete={signup ? "new-password" : "current-password"} />
          {error && <p className="error" role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy ? "Проверяем…" : signup ? "Создать аккаунт" : "Войти"} <ArrowRight size={17} aria-hidden="true" />
          </button>
        </form>
        <button type="button" className="text-button" disabled={busy} onClick={() => { setSignup(!signup); setError(""); }}>
          {signup ? "У меня есть аккаунт" : "Создать аккаунт"}
        </button>
      </section>
    </main>
  );
}

function LearningWorkspace({ data }: { data: Workspace }) {
  const cache = useQueryClient();
  const [draft, setDraft] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [hint, setHint] = useState("");
  const [link, setLink] = useState("");
  const [linking, setLinking] = useState(false);
  const transcript = useRef<HTMLDivElement>(null);
  const latest = data.turns.at(-1)?.update_id;
  const current = subjects.find((subject) => subject.id === data.subject);
  const progress = data.progress ? `${data.progress.completed} из ${data.progress.total} навыков`
    : data.phase === "completed" ? "Разбор завершён"
    : data.phase === "verification" ? "Проверка решения"
    : data.phase === "active" ? "Разбор идёт" : "Выбери предмет";

  useEffect(() => {
    const region = transcript.current;
    if (region) region.scrollTop = region.scrollHeight;
  }, [latest]);

  async function send(text: string) {
    if (!text.trim() || working) return;
    setWorking(true);
    setError("");
    setHint("");
    try {
      const { reply } = await request<{ reply: string }>("turn", { text });
      if (text.startsWith("/")) setHint(reply);
      else setDraft("");
      await cache.invalidateQueries({ queryKey: ["workspace"] });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Попробуй ещё раз.");
      await cache.invalidateQueries({ queryKey: ["workspace"] });
    } finally {
      setWorking(false);
    }
  }

  async function connect() {
    setLinking(true);
    setError("");
    try {
      setLink((await request<{ url: string }>("code", {})).url);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Попробуй ещё раз.");
    } finally {
      setLinking(false);
    }
  }

  async function logout() {
    try {
      await request("logout", {});
      await cache.invalidateQueries({ queryKey: ["workspace"] });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Попробуй ещё раз.");
    }
  }

  return (
    <>
      <header className="topbar">
        <div className="brand"><BookOpen size={21} aria-hidden="true" /> Aporia AI</div>
        <div className="user-actions">
          <span>{data.username}</span>
          <button type="button" className="plain" onClick={() => void logout()} aria-label="Выйти">
            <LogOut aria-hidden="true" size={17} />
          </button>
        </div>
      </header>
      <main className="workspace-layout">
        <div className="workspace-heading">
          <h1>Учебный разбор</h1>
          <button type="button" className="plain" disabled={working} onClick={() => void send("/reset")}>Новая задача</button>
        </div>
        <aside className="workspace-tools">
          <section className="tools-card" aria-labelledby="subjects-heading">
            <h2 id="subjects-heading">Предмет</h2>
            {subjects.map((subject) => (
              <button className="subject" type="button" aria-pressed={current?.id === subject.id}
                disabled={working} key={subject.id} onClick={() => void send(`/subject ${subject.id}`)}>
                <span aria-hidden="true">{subject.icon}</span> {subject.title}
              </button>
            ))}
            <p className="phase">{progress}</p>
          </section>
          <section className="tools-card" aria-labelledby="telegram-heading">
            <h2 id="telegram-heading"><Link2 aria-hidden="true" size={18} /> Telegram</h2>
            {data.linked ? <p className="linked" role="status">Аккаунт привязан</p> : (
              <>
                <p>Свяжи чат с аккаунтом, чтобы продолжить тот же разбор в боте.</p>
                {link && <a className="primary" href={link} rel="noreferrer" target="_blank">Открыть Telegram <ArrowRight size={16} aria-hidden="true" /></a>}
                <button type="button" className="plain" disabled={linking} onClick={() => void connect()}>
                  {linking ? "Создаём ссылку…" : link ? "Обновить ссылку" : "Привязать Telegram"}
                </button>
              </>
            )}
          </section>
        </aside>
        <section className="chat-card" aria-labelledby="chat-heading">
          <h2 id="chat-heading"><Sparkles size={18} aria-hidden="true" /> {current?.title ?? "Диалог с тьютором"}</h2>
          <div className="transcript" ref={transcript} role="log" aria-label="История разбора" tabIndex={0}>
            {!data.turns.length && <p className="empty-chat">Пришли условие задачи или назови тему, которую хочешь разобрать.</p>}
            {data.turns.map((turn) => (
              <div className="turn" key={turn.update_id}>
                <p className="student">{turn.student_text}</p>
                <p className="tutor">{turn.reply}</p>
              </div>
            ))}
            {hint && <p className="tutor">{hint}</p>}
          </div>
          <form className="composer" onSubmit={(event) => { event.preventDefault(); void send(draft); }}>
            <label className="sr-only" htmlFor="study-message">Твоя реплика</label>
            <textarea id="study-message" rows={3} placeholder="Напиши условие или свой следующий шаг"
              maxLength={4000} value={draft} readOnly={working} onChange={(event) => setDraft(event.target.value)} />
            {error && <p className="error" role="alert">{error}</p>}
            <div className="composer-actions">
              <span role="status">{working ? "Тьютор подбирает вопрос…" : ""}</span>
              <button className="primary" type="submit" disabled={working || !draft.trim()}>
                Отправить <Send aria-hidden="true" size={16} />
              </button>
            </div>
          </form>
        </section>
      </main>
    </>
  );
}

function HomeContent() {
  const workspace = useQuery({
    queryKey: ["workspace"],
    queryFn: () => request<Workspace>("workspace"),
    retry: false,
    refetchInterval: (query) => query.state.data && !query.state.error ? 2500 : false,
  });
  if (workspace.error instanceof WorkspaceError && workspace.error.status === 401) {
    return <AuthForm onSuccess={() => void workspace.refetch()} />;
  }
  if (workspace.data) return <LearningWorkspace key={workspace.data.username} data={workspace.data} />;
  return (
    <main className="account-layout">
      <p role="status">{workspace.isPending ? "Открываем учебное пространство…" : "Учебный сервер недоступен."}</p>
      {workspace.isError && <button className="plain" onClick={() => void workspace.refetch()}>Попробовать ещё раз</button>}
    </main>
  );
}

export default function Home() {
  const [client] = useState(() => new QueryClient());
  return <QueryClientProvider client={client}><HomeContent /></QueryClientProvider>;
}
