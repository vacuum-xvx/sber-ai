import { personalLearningNavigationKey, readNavigation, saveNavigation } from '../navigationStorage';
import { CourseProgram, type TopicProgressStatus } from './CourseProgram';
import { RichMessageContent } from './RichMessageContent';
import React, { FormEvent, useEffect, useRef, useState } from 'react';
import { Folder, MessageCircle, Plus } from 'lucide-react';
import { ApiError, generateClientMessageId } from '../api';
import {
  Course, CourseTopic, Subject, TopicDialogue, TopicSummary, learningApi, materialAccept,
} from '../personalLearningApi';

const card = 'min-w-0 [overflow-wrap:anywhere] space-y-4 rounded-2xl border border-gray-200 bg-white p-4 dark:border-[#262C36] dark:bg-[#161B22] sm:p-5';
const field = 'min-w-0 w-full rounded-xl border border-gray-300 bg-transparent px-3 py-2 text-sm dark:border-gray-600';
const primary = 'inline-flex min-h-11 max-w-full items-center gap-2 rounded-xl bg-[#21A038] hover:bg-[#1a852e] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-all disabled:opacity-50 cursor-pointer';
const secondary = 'inline-flex min-h-11 max-w-full items-center gap-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#161B22] px-3.5 py-2 text-sm font-medium hover:border-[#21A038] text-gray-700 dark:text-gray-200 transition-all disabled:opacity-50 cursor-pointer';
const label = 'block space-y-1 text-sm font-medium';
const heading = 'text-base font-bold';

function RequestError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <div className="space-y-2">
      <p role="alert" className="text-sm text-red-700 dark:text-red-300">
        {error instanceof Error ? error.message : 'Не удалось выполнить запрос. Попробуй ещё раз.'}
      </p>
    </div>
  );
}

function FileInput({ onChange }: { onChange: (file: File | null) => void }) {
  return (
    <label className={label}>
      <span>Учебный материал</span>
      <input
        className={field}
        type="file"
        accept={materialAccept}
        onChange={(event) => onChange(event.target.files?.[0] ?? null)}
      />
      <span className="block text-xs font-normal text-gray-600 dark:text-gray-400">
        PDF, DOCX, TXT, JPEG или PNG до 10 МБ. Файл обрабатывает GigaChat.
      </span>
    </label>
  );
}

function CourseEditor({ initial, history, onSaved, onReload, onTopic, onClose }: {
  history: TopicSummary[];
  initial: Course;
  onSaved: (course: Course) => void;
  onReload: () => Promise<Course | undefined>;
  onTopic: (topic: CourseTopic) => Promise<void>;
  onClose: () => void;
}) {
  const [course, setCourse] = useState(initial);
  const [text, setText] = useState(initial.topics.join('\n'));
  const [goal, setGoal] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [status, setStatus] = useState('');
  const [pendingTopic, setPendingTopic] = useState<number | null>(null);
  const [conflict, setConflict] = useState(false);

  async function run(operation: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setStatus('');
    try {
      await operation();
    } catch (cause) {
      setError(cause);
      if (cause instanceof ApiError && cause.code === 'revision_conflict') setConflict(true);
    } finally {
      setBusy(false);
    }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      const topics = text.split('\n').map((value) => value.trim()).filter(Boolean);
      if (topics.length > 30 || topics.some((value) => value.length > 120)) {
        throw new Error('В плане должно быть до 30 тем, по 120 символов на тему.');
      }
      const updated = await learningApi.savePlan(course, topics);
      setCourse(updated);
      setText(updated.topics.join('\n'));
      onSaved(updated);
      setStatus('План сохранён.');
    });
  }

  const topicStatuses: TopicProgressStatus[] = course.topics.map(title => {
    const sessions = history.filter(item => item.course_id === course.id && item.title === title);
    if (sessions.some(item => item.status === 'completed')) return { status: 'completed' };
    return { status: sessions.length ? 'in_progress' : 'not_started' };
  });
  return (
    <CourseProgram topicStatuses={topicStatuses} title={course.title} topics={course.topics} onBack={onClose}
      pendingTopic={pendingTopic}
      onTopic={(index) => void run(async () => {
        setPendingTopic(index);
        try {
          await onTopic({ course_id: course.id, index, revision: course.revision });
        } finally {
          setPendingTopic(null);
        }
      })}>
      <details>
        <summary className="cursor-pointer text-sm font-medium">Редактировать план</summary>
        <fieldset disabled={busy} className="mt-3 min-w-0 space-y-4">
          <label className={label}>
            <span>Цель курса <span className="font-normal">(необязательно)</span></span>
            <input className={field} value={goal} maxLength={1000} onChange={(event) => setGoal(event.target.value)} />
          </label>
          <FileInput onChange={setFile} />
          <button type="button" className={secondary} onClick={() => void run(async () => {
            const draft = await learningApi.draftPlan(course, goal, file);
            setText(draft.topics.join('\n'));
            setStatus('Черновик готов. Проверь темы и сохрани план.');
          })}>
            {file ? 'Составить план по материалу' : 'Попросить ИИ предложить план'}
          </button>
          <form className="space-y-2" onSubmit={save}>
            <label className={label}>
              <span>План курса</span>
              <textarea
                className={field}
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder="По одной теме на строку"
                rows={5}
                maxLength={3999}
              />
            </label>
            <button className={primary} disabled={conflict}>Сохранить план</button>
            {conflict && (
              <button type="button" className={secondary} onClick={() => void run(async () => {
                const latest = await onReload();
                if (!latest) return;
                setCourse(latest);
                setConflict(false);
                setStatus('Актуальный план загружен. Твой черновик остался в редакторе.');
              })}>Загрузить актуальный план</button>
            )}
          </form>
        </fieldset>
      </details>
      <p role="status" className="text-sm">{busy ? 'Загрузка…' : status}</p>
      <RequestError error={error} />
    </CourseProgram>
  );
}

function StartTopic({ subject, topic, onStart, onClose }: {
  subject: Subject;
  topic: { link: CourseTopic; title: string } | null;
  onStart: (dialogue: TopicDialogue) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [key, setKey] = useState(generateClientMessageId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onStart(await learningApi.start(subject, title, file, topic?.link ?? null, key));
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={card} onSubmit={submit} aria-label="Объяснить тему">
      <h3 className={heading}>{topic?.title ?? 'Объяснить тему'}</h3>
      <fieldset disabled={busy} className="min-w-0 space-y-3">
        {!topic && <>
          <label className={label}>
            <span>Название темы</span>
            <input className={field} value={title} maxLength={120} onChange={(event) => {
              setTitle(event.target.value);
              setKey(generateClientMessageId());
            }} />
          </label>
          <FileInput onChange={(selected) => {
            setFile(selected);
            setKey(generateClientMessageId());
          }} />
        </>}
        <div className="flex flex-wrap gap-2">
          <button className={primary} disabled={!topic && !file && !title.trim()}>
            {busy ? 'Готовим первый вопрос…' : 'Начать разбор'}
          </button>
          <button className={secondary} type="button" onClick={onClose}>Отмена</button>
        </div>
      </fieldset>
      <RequestError error={error} />
    </form>
  );
}

function TopicChat({ initial, onClose, onUpdated }: { initial: TopicDialogue; onClose: () => void; onUpdated: (dialogue: TopicDialogue) => void }) {
  const [dialogue, setDialogue] = useState(initial);
  const [text, setText] = useState('');
  const [key, setKey] = useState(generateClientMessageId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [dialogue.messages]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const updated = await learningApi.send(dialogue, text.trim(), key);
      setDialogue(updated);
      onUpdated(updated);
      setText('');
      setKey(generateClientMessageId());
    } catch (cause) {
      setError(cause);
      if (cause instanceof ApiError && cause.code === 'revision_conflict') setNeedsRefresh(true);
    } finally {
      setBusy(false);
    }
  }

  async function refresh() {
    setBusy(true);
    try {
      setDialogue(await learningApi.dialogue(dialogue.id));
      setError(null);
      setNeedsRefresh(false);
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={card} aria-label={dialogue.title}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={heading}>{dialogue.title}</h3>
        <button className={secondary} type="button" onClick={onClose}>Закрыть разбор</button>
      </div>
      <div ref={log} role="log" aria-label="Ход разбора" tabIndex={0} className="max-h-[50dvh] space-y-2 overflow-y-auto">
        {dialogue.messages.map((message, index) => (
          <div
            className={`whitespace-pre-wrap break-words rounded-xl p-3 text-sm ${message.role === 'tutor'
              ? 'bg-emerald-50 dark:bg-emerald-950' : 'bg-gray-100 dark:bg-gray-800'}`}
            key={index}
          >
            <p className="font-semibold mb-1">{message.role === 'tutor' ? 'Тьютор' : 'Ты'}</p>
            <RichMessageContent text={message.text} />
          </div>
        ))}
      </div>
      {dialogue.status === 'completed' ? <p role="status">Занятие завершено</p> : <form className="space-y-2" onSubmit={submit}>
        <label className={label}>
          <span>Твой ответ</span>
          <textarea className={field} rows={2} value={text} maxLength={2000} disabled={busy} onChange={(event) => {
            setText(event.target.value);
            setKey(generateClientMessageId());
          }} />
        </label>
        <button className={primary} disabled={busy || needsRefresh || !text.trim()}>
          {busy ? 'Загрузка…' : 'Отправить'}
        </button>
        {needsRefresh && (
          <button type="button" className={secondary} disabled={busy} onClick={() => void refresh()}>
            Обновить диалог
          </button>
        )}
      </form>}
      <RequestError error={error} />
    </section>
  );
}

type Panel =
  | { type: 'create' }
  | { type: 'course'; course: Course }
  | { type: 'start'; topic: { link: CourseTopic; title: string } | null }
  | { type: 'chat'; dialogue: TopicDialogue; course?: Course }
  | null;

type SavedPanel =
  | { type: 'course'; id: string }
  | { type: 'chat'; id: string; courseId?: string }
  | { type: 'create' | 'start' };

export function PersonalLearning({ subject, initialCourse, onCoursesChanged, registerBack, onBackToCatalog }: {
  subject: Subject;
  initialCourse: Course | null;
  onBackToCatalog?: () => void;
  registerBack: (action: (() => void) | null) => void;
  onCoursesChanged: (subject: Subject, courses: Course[]) => void;
}) {
  const navigationKey = personalLearningNavigationKey(subject, initialCourse?.id);
  const [courses, setCourses] = useState<Course[]>(initialCourse ? [initialCourse] : []);
  const [coursesLoaded, setCoursesLoaded] = useState(false);
  const [history, setHistory] = useState<TopicSummary[]>([]);
  const [auth, setAuth] = useState<'loading' | 'guest' | 'account' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [panel, setPanel] = useState<Panel>(initialCourse ? { type: 'course', course: initialCourse } : null);
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setAuth('loading');
    setError(null);
    const { signal } = controller;
    void (async () => {
      try {
        const [account, saved, dialogues] = await Promise.all([
          learningApi.account(signal).catch((cause) => {
            if (cause instanceof ApiError && cause.status === 401) return null;
            throw cause;
          }),
          learningApi.courses(subject, signal),
          learningApi.dialogues(subject, signal),
        ]);
        if (signal.aborted) return;
        const savedPanel = readNavigation<SavedPanel>(navigationKey);
        let nextPanel: Panel = null;
        if (savedPanel?.type === 'course' || initialCourse) {
          const course = saved.find(({ id }) => id === (savedPanel?.type === 'course' ? savedPanel.id : initialCourse?.id));
          if (course) nextPanel = { type: 'course', course };
        }
        if (savedPanel?.type === 'chat' && dialogues.some(({ id }) => id === savedPanel.id)) {
          const dialogue = await learningApi.dialogue(savedPanel.id);
          const course = saved.find(({ id }) => id === savedPanel.courseId);
          nextPanel = { type: 'chat', dialogue, course };
        } else if (savedPanel?.type === 'create') {
          nextPanel = { type: 'create' };
        } else if (savedPanel?.type === 'start') {
          nextPanel = { type: 'start', topic: null };
        }
        if (signal.aborted) return;
        setPanel(nextPanel);
        setCourses(saved);
        setCoursesLoaded(true);
        setHistory(dialogues);
        setAuth(account ? 'account' : 'guest');
      } catch (cause) {
        if (signal.aborted) return;
        setError(cause);
        setAuth('failed');
      }
    })();
    return () => controller.abort();
  }, [subject, attempt, navigationKey, initialCourse?.id]);

  useEffect(() => {
    if (coursesLoaded) onCoursesChanged(subject, courses);
  }, [courses, coursesLoaded, subject, onCoursesChanged]);

  useEffect(() => {
    if (auth !== 'account' && auth !== 'guest') return;
    let saved: SavedPanel | null = null;
    if (panel?.type === 'course') saved = { type: 'course', id: panel.course.id };
    if (panel?.type === 'chat') saved = { type: 'chat', id: panel.dialogue.id, courseId: panel.course?.id };
    if (panel?.type === 'create' || panel?.type === 'start') saved = { type: panel.type };
    saveNavigation(navigationKey, saved);
  }, [auth, panel, navigationKey]);

  async function run(operation: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await operation();
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }

  function launch(next: Panel) {
    setError(null);
    setPanel(next);
  }

  useEffect(() => {
    // Sidebar courses are already tracked in the app's navigation history.
    if (!panel || (panel.type === 'course' && panel.course.id === initialCourse?.id)) return;
    registerBack(() => {
      setError(null);
      setPanel(panel.type === 'chat' && panel.course ? { type: 'course', course: panel.course } : null);
    });
    return () => registerBack(null);
  }, [panel, initialCourse?.id, registerBack]);

  if (panel?.type === 'course') {
    const course = courses.find(({ id }) => id === panel.course.id) ?? panel.course;
    return (
      <CourseEditor
        key={course.id}
        initial={course}
        history={history}
        onSaved={(updated) => setCourses((previous) => previous.map((item) => item.id === updated.id ? updated : item))}
        onReload={async () => {
          const latest = await learningApi.courses(subject);
          setCourses(latest);
          return latest.find(({ id }) => id === course.id);
        }}
        onTopic={async (link) => {
          const storageKey = `aporia.course-topic:${link.course_id}:${link.revision}:${link.index}`;
          const requestId = localStorage.getItem(storageKey) ?? generateClientMessageId();
          localStorage.setItem(storageKey, requestId);
          const dialogue = await learningApi.start(subject, '', null, link, requestId);
          setHistory((previous) => [dialogue, ...previous.filter(({ id }) => id !== dialogue.id)]);
          launch({ type: 'chat', dialogue, course });
        }}
        onClose={() => initialCourse?.id === course.id && onBackToCatalog ? onBackToCatalog() : launch(null)}
      />
    );
  }
  if (panel?.type === 'chat') {
    const course = panel.course;
    return (
      <TopicChat key={panel.dialogue.id} initial={panel.dialogue}
        onUpdated={updated => setHistory(previous => previous.map(item => item.id === updated.id ? updated : item))}
        onClose={() => launch(course ? { type: 'course', course } : null)} />
    );
  }

  return (
    <section className="space-y-4" aria-label="Личное обучение" data-learning-subject={subject}>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={primary}
          disabled={auth === 'loading' || auth === 'failed' || busy}
          onClick={() => { setFile(null); launch({ type: 'create' }); }}
        ><Plus size={17} aria-hidden="true" />Добавить курс</button>
        <button
          type="button"
          className={secondary}
          disabled={auth === 'loading' || auth === 'failed' || busy}
          onClick={() => launch({ type: 'start', topic: null })}
        ><MessageCircle size={17} aria-hidden="true" />Объяснить тему</button>
        {auth === 'account' && (
          <button type="button" className={secondary} disabled={busy || panel !== null} onClick={() => void run(async () => {
            await learningApi.logout();
            setCourses([]);
            setHistory([]);
            setAttempt((value) => value + 1);
          })}>Выйти из аккаунта</button>
        )}
      </div>

      {auth === 'loading' && <p role="status" className="text-sm">Загружаем курсы и разборы…</p>}
      {auth === 'failed' && <button type="button" className={secondary} onClick={() => setAttempt(attempt + 1)}>Повторить загрузку</button>}
      {(auth === 'account' || auth === 'guest') && (
        <>
          {panel?.type === 'create' && (
            <form className={card} onSubmit={(event) => {
              event.preventDefault();
              void run(async () => {
                const course = await learningApi.createCourse(subject, title.trim(), file);
                setCourses((previous) => [...previous, course]);
                setPanel({ type: 'course', course });
                setTitle('');
                setFile(null);
              });
            }}>
              <label className={label}>
                <span>Название курса</span>
                <input className={field} required maxLength={120} value={title} disabled={busy} onChange={(event) => setTitle(event.target.value)} />
              </label>
              <fieldset className="min-w-0" disabled={busy}>
                <FileInput onChange={setFile} />
              </fieldset>
              <div className="flex flex-wrap gap-2">
                <button className={primary} disabled={busy || !title.trim()}>{busy ? 'Создаём…' : file ? 'Создать курс из файла' : 'Создать курс'}</button>
                <button type="button" className={secondary} disabled={busy} onClick={() => launch(null)}>Отмена</button>
              </div>
            </form>
          )}
          {panel?.type === 'start' && (
            <StartTopic
              key={panel.topic ? `${panel.topic.link.course_id}-${panel.topic.link.index}` : subject}
              subject={subject}
              topic={panel.topic}
              onStart={(dialogue) => {
                setHistory((previous) => [dialogue, ...previous.filter((item) => item.id !== dialogue.id)]);
                setPanel({ type: 'chat', dialogue });
              }}
              onClose={() => launch(null)}
            />
          )}
          <div className="grid gap-4 md:grid-cols-2">
            <section className={card}>
              <h3 className={heading}>Мои курсы</h3>
              {courses.length ? (
                <ul className="space-y-2">
                  {courses.map((course) => (
                    <li key={course.id}>
                      <button className={`${secondary} w-full text-left`} type="button" disabled={busy} onClick={() => launch({ type: 'course', course })}>
                        <Folder size={16} className="shrink-0" aria-hidden="true" />{course.title}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-gray-600 dark:text-gray-400">Здесь появятся твои курсы по предмету.</p>}
            </section>
            <section className={card}>
              <h3 className={heading}>История разборов</h3>
              {history.length ? (
                <ul className="space-y-2">
                  {history.map(({ id, title: topicTitle }) => (
                    <li key={id}>
                      <button className={`${secondary} w-full text-left`} type="button" disabled={busy} onClick={() => void run(async () => {
                        setPanel({ type: 'chat', dialogue: await learningApi.dialogue(id) });
                      })}>{topicTitle}</button>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-gray-600 dark:text-gray-400">Здесь появятся начатые разборы.</p>}
            </section>
          </div>
        </>
      )}
      <RequestError error={error} />
    </section>
  );
}
