import { ApiError, getSession } from '../api';
import { catalogSessionStorageKey, defaultCourses } from '../courseCatalog';
import { courseTopics } from '../courseTopics';
import React, { useEffect, useState } from 'react';
import { Play, ArrowRight, Clock, Flame, Target, Trophy } from 'lucide-react';
import { TabType, UserProfile } from '../types';
import { SolarIcon } from './SolarIcon';
import { HelpTip } from './ui/HelpTip';
import { learningApi, type Course, type Subject, type TopicSummary } from '../personalLearningApi';

const subjectLabels: Record<Subject, string> = {
  math: 'Математика',
  physics: 'Физика',
  cs: 'Информатика',
};

interface CourseProgress {
  steps: number;
  totalSteps: number;
}

function showProgress(progress: CourseProgress | null | undefined): string {
  if (progress === undefined) return 'Загружаем прогресс…';
  if (progress === null) return 'Прогресс недоступен';
  return `${progress.steps} из ${progress.totalSteps} шагов`;
}

function ProgressBar({ title, progress }: { title: string; progress: CourseProgress }) {
  const percent = Math.round((progress.steps / progress.totalSteps) * 100);
  return (
    <>
      <div className="mb-1 flex justify-end text-xs font-semibold text-[#21A038]">{percent}%</div>
      <div role="progressbar" aria-label={title} aria-valuenow={progress.steps} aria-valuemax={progress.totalSteps}
        className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
        <div className="h-full rounded-full bg-[#21A038]" style={{ width: `${percent}%` }} />
      </div>
    </>
  );
}

interface DashboardViewProps {
  user: UserProfile;
  personalCourses: Course[];
  onSelectCourse: (course: Course) => void;
  onSelectBuiltInCourse: (id: string) => void;
  onSelectTab: (tab: TabType) => void;
  onOpenSubject: (subject: Subject) => void;
  onSelectTask: (taskId: string) => void;
  onOpenNewSession: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  personalCourses,
  onSelectCourse,
  onSelectBuiltInCourse,
  onSelectTab,
  onOpenSubject,
  onSelectTask,
  onOpenNewSession,
}) => {
  const [catalogProgress, setCatalogProgress] = useState<Partial<Record<string, CourseProgress | null>>>({});

  useEffect(() => {
    const controller = new AbortController();
    for (const course of defaultCourses) {
      const topicIds = [course.id, ...(courseTopics[course.id] ?? []).map(({ id }) => id)];
      void Promise.all(topicIds.map(async (topicId) => {
        const empty = { steps: 0, totalSteps: topicId === 'task-binary-search' ? 7 : 2 };
        const sessionId = localStorage.getItem(catalogSessionStorageKey(topicId));
        if (!sessionId) return empty;
        try {
          const { data } = await getSession(sessionId, controller.signal);
          const belongsToTopic = topicId === 'task-binary-search'
            ? data.task.topic_id == null : data.task.topic_id === topicId;
          if (!belongsToTopic) return empty;
          const totalSteps = data.progress.total;
          const steps = data.status === 'completed' ? totalSteps : data.progress.completed;
          return { steps: Math.min(totalSteps, Math.max(0, steps)), totalSteps };
        } catch (cause) {
          if (cause instanceof ApiError && cause.status === 404) return empty;
          throw cause;
        }
      })).then((progress) => {
        if (!controller.signal.aborted) {
          const total = progress.reduce((sum, item) => ({
            steps: sum.steps + item.steps, totalSteps: sum.totalSteps + item.totalSteps,
          }), { steps: 0, totalSteps: 0 });
          setCatalogProgress((previous) => ({ ...previous, [course.id]: total }));
        }
      }).catch(() => {
        if (!controller.signal.aborted) setCatalogProgress((previous) => ({ ...previous, [course.id]: null }));
      });
    }
    return () => controller.abort();
  }, []);

  const [dialogues, setDialogues] = useState<Partial<Record<Subject, TopicSummary[] | null>>>({});

  useEffect(() => {
    const controller = new AbortController();
    const subjects: Subject[] = ['math', 'physics', 'cs'];
    for (const subject of subjects) {
      void learningApi.dialogues(subject, controller.signal)
        .then((items) => {
          if (!controller.signal.aborted) setDialogues((previous) => ({ ...previous, [subject]: items }));
        })
        .catch(() => {
          if (!controller.signal.aborted) setDialogues((previous) => ({ ...previous, [subject]: null }));
        });
    }
    return () => controller.abort();
  }, []);

  return (
    <div className="screen-scroll flex-1 overflow-y-auto min-h-0 space-y-5 sm:space-y-6 bg-[#F8FAF9] dark:bg-[#0C1014]">
      {/* Welcome Hero Banner with Sber Light Gradient + Luminous White Radial Wash under button */}
      <div 
        className="relative overflow-hidden rounded-3xl p-4 sm:p-8 shadow-sm border border-emerald-100/60 dark:border-white/10 transition-all"
        style={{
          backgroundImage: `radial-gradient(ellipse at 22% 70%, rgba(255, 255, 255, 0.96) 0%, rgba(255, 255, 255, 0.72) 48%, rgba(255, 255, 255, 0.15) 85%), url('/assets/sber-light-gradient.jpg')`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <div className="relative z-10 max-w-2xl">
          {/* Heading with high contrast */}
          <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-gray-950 mb-2">
            Привет, {user.name}!
          </h2>

          {/* Subtitle */}
          <p className="text-gray-800 text-sm leading-relaxed mb-4 sm:mb-6 font-medium max-w-xl">
            До завершения темы осталось 3 шага.
          </p>

          {/* Buttons — Green button on luminous white base stands out with 100% contrast! */}
          <div className="grid gap-2 min-[480px]:flex min-[480px]:flex-wrap min-[480px]:items-center sm:gap-3">
            <button
              onClick={() => onSelectTab('session')}
              className="inline-flex min-h-11 items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#21A038] hover:bg-[#1a852e] text-white font-medium text-sm transition-all shadow-sm active:scale-95 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>Продолжить «Бинарный поиск»</span>
            </button>

            <button
              onClick={onOpenNewSession}
              className="inline-flex min-h-11 items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white text-gray-900 font-semibold text-sm transition-all shadow-sm border border-gray-200 hover:bg-gray-50 cursor-pointer active:scale-95"
            >
              <span>Выбрать другую тему</span>
              <ArrowRight className="w-4 h-4 text-gray-600" />
            </button>
            <button
              type="button"
              onClick={() => onSelectTask('task-limit')}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-900 hover:border-[#21A038]"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              Решить задачу про предел
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid — Compact, Equal Height, NO bottom extra info */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-2 sm:gap-4">
        {/* Streak */}
        <div className="min-h-26 min-w-0 p-3 sm:p-5 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs flex flex-col justify-between">
          <div className="flex min-h-8 items-center justify-between gap-1">
            <div className="flex min-w-0 items-center gap-1 leading-tight text-gray-600 dark:text-gray-300 text-xs font-medium">
              <span>Учебный стрик</span>
              <HelpTip text="Количество дней подряд без пропуска занятий. Поддерживай регулярность для закрепления знаний." />
            </div>
            <div className="grid size-6 shrink-0 place-items-center rounded-lg sm:size-7 bg-amber-50 dark:bg-amber-950/40 text-amber-500">
              <Flame className="size-4" aria-hidden="true" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-bold font-display tracking-tight tabular-nums text-gray-900 dark:text-white">
              {user.streakDays}
            </span>
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">дней</span>
          </div>
        </div>

        {/* Solved Tasks */}
        <div className="min-h-26 min-w-0 p-3 sm:p-5 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs flex flex-col justify-between">
          <div className="flex min-h-8 items-center justify-between gap-1">
            <div className="flex min-w-0 items-center gap-1 leading-tight text-gray-600 dark:text-gray-300 text-xs font-medium">
              <span>Решено задач</span>
              <HelpTip text="Задачи, решенные самостоятельно или с минимальными наводящими подсказками тьютора." />
            </div>
            <div className="grid size-6 shrink-0 place-items-center rounded-lg sm:size-7 bg-[#EAF7EE] dark:bg-[#153422] text-[#21A038]">
              <Target className="size-4" aria-hidden="true" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-bold font-display tracking-tight tabular-nums text-gray-900 dark:text-white">
              42
            </span>
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">задачи</span>
          </div>
        </div>

        {/* Study Time */}
        <div className="min-h-26 min-w-0 p-3 sm:p-5 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs flex flex-col justify-between">
          <div className="flex min-h-8 items-center justify-between gap-1">
            <div className="flex min-w-0 items-center gap-1 leading-tight text-gray-600 dark:text-gray-300 text-xs font-medium">
              <span>Время с тьютором</span>
              <HelpTip text="Чистое время активного диалога и разбора практических заданий в этом месяце." />
            </div>
            <div className="grid size-6 shrink-0 place-items-center rounded-lg sm:size-7 bg-blue-50 dark:bg-blue-950/40 text-blue-500">
              <Clock className="size-4" aria-hidden="true" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-bold font-display tracking-tight tabular-nums text-gray-900 dark:text-white">
              18.5
            </span>
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">ч</span>
          </div>
        </div>

        {/* SberSpasibo Bonuses */}
        <div className="min-h-26 min-w-0 p-3 sm:p-5 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs flex flex-col justify-between">
          <div className="flex min-h-8 items-center justify-between gap-1">
            <div className="flex min-w-0 items-center gap-1 leading-tight text-gray-600 dark:text-gray-300 text-xs font-medium">
              <span>Бонусы</span>
              <HelpTip text="Накапливаются за успешные ответы и могут быть конвертированы в скидки сервисов экосистемы Сбера." />
            </div>
            <div className="grid size-6 shrink-0 place-items-center rounded-lg sm:size-7 bg-emerald-50 dark:bg-emerald-950/40 text-[#21A038]">
              <Trophy className="size-4" aria-hidden="true" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-bold font-display tracking-tight tabular-nums text-gray-900 dark:text-white">
              {user.sberSpasiboBonus}
            </span>
            <span className="text-xs font-medium text-[#21A038] font-semibold">бонусов</span>
          </div>
        </div>
      </div>

      {/* Main Grid: Recommended by AI + Discipline Progress (Balanced Heights, All White Cards) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {/* Left Column: Recommendations (2 cols) */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <SolarIcon name="lightbulb-bolt-bold" className="w-4 h-4 text-[#21A038]" />
              <h3 className="font-display font-bold text-base text-gray-900 dark:text-white">
                Рекомендации от GigaChat Тьютора
              </h3>
              <HelpTip text="Адаптивная подборка тем, сформированная ИИ на базе анализа пробелов в знаниях." />
            </div>
            <button
              onClick={() => onSelectTab('library')}
              className="text-xs text-[#21A038] hover:underline font-medium cursor-pointer"
            >
              Смотреть все задачи
            </button>
          </div>

          <div className="flex-1 flex flex-col gap-4">
            {/* Recommendation 1 */}
            <div
              onClick={() => onSelectTab('session')}
              className="flex-1 min-h-[112px] p-5 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] hover:border-[#21A038] transition-all shadow-2xs hover:shadow-sm cursor-pointer flex items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#EAF7EE] text-[#21A038]">
                    Информатика
                  </span>
                  <span className="text-xs text-gray-400 font-medium">15 мин</span>
                </div>
                <h4 className="font-semibold text-base text-gray-900 dark:text-gray-100">
                  Бинарный поиск по ответу
                </h4>
                <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 line-clamp-2">
                  Ты отлично усвоил классический поиск. Давай перейдем к монотонным предикатам и задачам оптимизации.
                </p>
              </div>
              <button className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-[#21A038] hover:text-white transition-colors flex-shrink-0">
                <Play className="w-4 h-4" />
              </button>
            </div>

            {/* Recommendation 2 */}
            <div
              onClick={() => onOpenSubject('physics')}
              className="flex-1 min-h-[112px] p-5 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] hover:border-[#21A038] transition-all shadow-2xs hover:shadow-sm cursor-pointer flex items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-600">
                    Физика
                  </span>
                  <span className="text-xs text-gray-400 font-medium">20 мин</span>
                </div>
                <h4 className="font-semibold text-base text-gray-900 dark:text-gray-100">
                  Сила упругости и закон Гука
                </h4>
                <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 line-clamp-2">
                  Деформация пружины и нахождение коэффициента жесткости k.
                </p>
              </div>
              <button className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-[#21A038] hover:text-white transition-colors flex-shrink-0">
                <Play className="w-4 h-4" />
              </button>
            </div>

            {/* Recommendation 3 */}
            <div
              onClick={() => onOpenSubject('math')}
              className="flex-1 min-h-[112px] p-5 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] hover:border-[#21A038] transition-all shadow-2xs hover:shadow-sm cursor-pointer flex items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/50 text-purple-600">
                    Математика
                  </span>
                  <span className="text-xs text-gray-400 font-medium">25 мин</span>
                </div>
                <h4 className="font-semibold text-base text-gray-900 dark:text-gray-100">
                  Геометрический смысл производной
                </h4>
                <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 line-clamp-2">
                  Угловой коэффициент касательной и мгновенная скорость изменения величин.
                </p>
              </div>
              <button className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-[#21A038] hover:text-white transition-colors flex-shrink-0">
                <Play className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Disciplines Progress Overview (Equal Height Container) */}
        <div className="flex flex-col justify-between space-y-4">
          <div className="flex items-center gap-2">
            <h3 className="font-display font-bold text-base text-gray-900 dark:text-white">
              Прогресс по предметам
            </h3>
            <HelpTip text="Прогресс предмета складывается из пройденных шагов во встроенных курсах. Для личных курсов показаны начатые темы." />
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs flex-1 flex flex-col justify-between space-y-4">
            {(Object.keys(subjectLabels) as Subject[]).map((subject) => {
              const courses = defaultCourses.filter((course) => course.discipline === subject);
              const values = courses.map((course) => catalogProgress[course.id]);
              const progress = values.some((value) => value === undefined) ? undefined :
                values.some((value) => value === null) ? null :
                  values.reduce<CourseProgress>((sum, value) => ({
                    steps: sum.steps + (value?.steps ?? 0),
                    totalSteps: sum.totalSteps + (value?.totalSteps ?? 0),
                  }), { steps: 0, totalSteps: 0 });
              return (
                <section key={subject} className="space-y-2">
                  <h4 className="text-sm font-bold">
                    <button type="button" onClick={() => onOpenSubject(subject)} className="hover:text-[#147C2B]">
                      {subjectLabels[subject]}
                    </button>
                  </h4>
                  {progress && <ProgressBar title={subjectLabels[subject]} progress={progress} />}
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">{showProgress(progress)}</p>
                  <ul className="space-y-2 border-l border-gray-200 pl-3 dark:border-gray-700">
                    {courses.map((course) => (
                      <li key={course.id} className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 text-xs">
                        <button type="button" onClick={() => onSelectBuiltInCourse(course.id)}
                          className="text-left font-medium text-gray-800 hover:text-[#147C2B] dark:text-gray-200">
                          {course.title}
                        </button>
                        <span className="text-[11px] text-gray-500 dark:text-gray-400">
                          {showProgress(catalogProgress[course.id])}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}

            {personalCourses.map((course) => {
              const history = dialogues[course.subject];
              const startedTitles = new Set(history?.filter((item) => item.course_id === course.id).map((item) => item.title));
              const started = new Set(course.topics.filter((title) => startedTitles.has(title))).size;
              const total = course.topics.length;
              const percent = total ? Math.round((started / total) * 100) : 0;

              return (
                <div key={course.id}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                    <button type="button" onClick={() => onSelectCourse(course)}
                      className="min-w-0 break-words text-left font-semibold text-gray-800 hover:text-[#147C2B] dark:text-gray-200">
                      {course.title}
                    </button>
                    {history && total > 0 && <span className="shrink-0 font-bold text-[#21A038]">{percent}%</span>}
                  </div>
                  {history && total > 0 && (
                    <div role="progressbar" aria-label={course.title} aria-valuenow={started} aria-valuemax={total}
                      className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                      <div className="h-full rounded-full bg-[#21A038]" style={{ width: `${percent}%` }} />
                    </div>
                  )}
                  <span className="mt-1 block text-[11px] text-gray-500 dark:text-gray-400">
                    {!total ? 'В курсе пока нет тем' : history === undefined ? 'Загружаем прогресс…' :
                      history === null ? 'Прогресс недоступен' : `${started} из ${total} тем начато`}
                  </span>
                </div>
              );
            })}

            <button
              onClick={() => onSelectTab('progress')}
              className="w-full mt-2 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-[#21A038] text-xs font-semibold text-gray-700 dark:text-gray-300 hover:text-[#21A038] transition-colors cursor-pointer"
            >
              Подробная аналитика навыков
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
