import { libraryViewNavigationKey, personalLearningNavigationKey, readNavigation, saveNavigation } from '../navigationStorage';
import { catalogSessionStorageKey, defaultCourses } from '../courseCatalog';
import { courseTopics, expandCourseTask } from '../courseTopics';
import { CourseProgram, type TopicProgressStatus } from './CourseProgram';
import React, { useEffect, useState } from 'react';
import { Search, Heart, Plus } from 'lucide-react';
import { TaskItem, TabType } from '../types';
import { demoTasks, tasksCatalog } from '../mockData';
import type { CatalogProgress } from '../catalogProgress';
import { PersonalLearning } from './PersonalLearning';
import { learningApi, type Course, type Subject, type TopicSummary } from '../personalLearningApi';

interface LibraryViewProps {
  progressCache: CatalogProgress;
  selectedCourse: Course | null;
  personalCourses: Course[];
  onOpenPersonalCourse: (course: Course) => void;
  initialBuiltInCourseId: string | null;
  onOpenBuiltInCourse: (id: string) => void;
  onBackToCatalog: () => void;
  registerBack: (action: (() => void) | null) => void;
  onCoursesChanged: (subject: Subject, courses: Course[]) => void;
  tasks?: TaskItem[];
  subjectFilter?: string;
  onFilterChange: (tag: string) => void;
  onSelectTask?: (task: TaskItem) => void;
  onSelectTab: (tab: TabType) => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({ 
  progressCache, selectedCourse,
  personalCourses,
  onOpenPersonalCourse,
  initialBuiltInCourseId,
  onOpenBuiltInCourse,
  onBackToCatalog,
  registerBack,
  onCoursesChanged,
  tasks = tasksCatalog, 
  subjectFilter,
  onFilterChange,
  onSelectTask,
  onSelectTab, 
}) => {
  const savedView = readNavigation<{ tab: 'all' | 'completed' | 'custom' | 'certificates'; subject: Subject; search: string; tag: string }>(libraryViewNavigationKey);
  const [activeTab, setActiveTab] = useState<'all' | 'completed' | 'custom' | 'certificates'>(selectedCourse ? 'custom' : subjectFilter && subjectFilter !== savedView?.tag ? 'all' : savedView?.tab ?? 'all');
  const [searchQuery, setSearchQuery] = useState(subjectFilter && subjectFilter !== savedView?.tag ? '' : savedView?.search ?? '');
  const selectedTag = subjectFilter ?? savedView?.tag ?? 'all';
  const [favorites, setFavorites] = useState<Record<string, boolean>>({
    'task-binary-search': true,
  });
  const [retry, setRetry] = useState(0);
  const [personalFailures, setPersonalFailures] = useState<Subject[]>([]);
  const [failed, setFailed] = useState<string[]>([]);
  const [liveProgress, setLiveProgress] = useState<Record<string, { steps: number; totalSteps: number; percent: number; completed: boolean }>>({});
  const [topicStatusesById, setTopicStatusesById] = useState<Record<string, TopicProgressStatus>>({});
  const [personalDialogues, setPersonalDialogues] = useState<Partial<Record<Subject, TopicSummary[]>>>({});
  const [subject, setSubject] = useState<Subject>(selectedCourse?.subject ?? (subjectFilter === 'math' || subjectFilter === 'physics' || subjectFilter === 'cs' ? subjectFilter : savedView?.subject) ?? 'math');

  useEffect(() => {
    const controller = new AbortController();
    setFailed([]);
    const failure = (id: string) => {
      if (!controller.signal.aborted) setFailed((prev) => [...prev, id]);
    };
    for (const course of defaultCourses) {
      if (selectedCourse || (initialBuiltInCourseId && initialBuiltInCourseId !== course.id)) continue;
      const topicIds = [course.id, ...(courseTopics[course.id] ?? []).map(({ id }) => id)];
      void Promise.allSettled(topicIds.map(async (topicId) => {
        const empty = { topicId, steps: 0, totalSteps: topicId === 'task-binary-search' ? 7 : 2, completed: false, started: false };
        const sessionId = localStorage.getItem(catalogSessionStorageKey(topicId));
        if (!sessionId) return empty;
        const data = await progressCache.read(sessionId);
        if (!data || (data.task.topic_id ?? 'task-binary-search') !== topicId) return empty;
        const totalSteps = data.progress.total;
        const completed = data.status === 'completed';
        const steps = completed ? totalSteps : data.progress.completed;
        return { topicId, steps, totalSteps, completed, started: true };
      })).then((results) => {
        if (controller.signal.aborted) return;
        const items = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
        const nextStatuses: Record<string, TopicProgressStatus> = {};
        for (const item of items) {
          nextStatuses[item.topicId] = item.completed
            ? { status: 'completed' }
            : item.started
            ? { status: 'in_progress', label: `${item.steps}/${item.totalSteps}` }
            : { status: 'not_started' };
        }
        setTopicStatusesById((prev) => ({ ...prev, ...nextStatuses }));
        if (items.length !== topicIds.length) {
          failure(course.id);
          return;
        }
        const total = items.reduce((sum, item) => ({
          steps: sum.steps + item.steps,
          totalSteps: sum.totalSteps + item.totalSteps,
        }), { steps: 0, totalSteps: 0 });
        const percent = total.totalSteps > 0 ? Math.round((total.steps / total.totalSteps) * 100) : 0;
        setLiveProgress((prev) => ({ ...prev, [course.id]: { ...total, percent, completed: items.every((item) => item.completed) } }));
      }).catch(() => failure(course.id));
    }
    return () => controller.abort();
  }, [progressCache, initialBuiltInCourseId, selectedCourse, retry]);

  useEffect(() => {
    if (initialBuiltInCourseId || selectedCourse || (activeTab !== 'all' && activeTab !== 'completed')) return;
    const controller = new AbortController();
    setPersonalFailures([]);
    const visible = personalCourses.filter(course =>
      (selectedTag === 'all' || selectedTag === course.subject) &&
      course.title.toLocaleLowerCase('ru').includes(searchQuery.trim().toLocaleLowerCase('ru')));
    for (const subj of new Set(visible.map(course => course.subject))) {
      void learningApi.dialogues(subj, controller.signal)
        .then((items) => {
          if (!controller.signal.aborted) {
            setPersonalDialogues((prev) => ({ ...prev, [subj]: items }));
          }
        })
        .catch(() => { if (!controller.signal.aborted) setPersonalFailures(prev => [...prev, subj]); });
    }
    return () => controller.abort();
  }, [initialBuiltInCourseId, selectedCourse, personalCourses, selectedTag, searchQuery, activeTab, retry]);
  useEffect(() => {
    if (!selectedCourse && !initialBuiltInCourseId) {
      saveNavigation(libraryViewNavigationKey, { tab: activeTab, subject, search: searchQuery, tag: selectedTag });
    }
  }, [activeTab, subject, searchQuery, selectedTag, selectedCourse, initialBuiltInCourseId]);

  const toggleFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavorites((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Filter courses by tab, search, and tag
  const displayedCourses = defaultCourses.filter((course) => {

    const matchesTab =
      activeTab !== 'completed' || liveProgress[course.id]?.completed;

    const matchesSearch =
      course.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      course.subtopic.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesTag =
      selectedTag === 'all'
        ? true
        : selectedTag === 'cs'
        ? course.discipline === 'cs'
        : selectedTag === 'math'
        ? course.discipline === 'math'
        : selectedTag === 'physics'
        ? course.discipline === 'physics'
        : selectedTag === 'olympiad'
        ? course.isOlympiad
        : selectedTag === 'self-paced'
        ? course.pace.includes('В своем темпе')
        : true;

    return matchesTab && matchesSearch && matchesTag;
  });

  function completedTopics(course: Course) {
    const history = personalDialogues[course.subject] ?? [];
    const completed = new Set(history.filter(item =>
      item.course_id === course.id && item.status === 'completed').map(item => item.title));
    return new Set(course.topics.filter(title => completed.has(title))).size;
  }
  const displayedPersonalCourses = personalCourses.filter(course =>
    (activeTab === 'all' || (activeTab === 'completed' && course.topics.length > 0 &&
      completedTopics(course) === course.topics.length)) &&
    (selectedTag === 'all' || selectedTag === course.subject) &&
    course.title.toLocaleLowerCase('ru').includes(searchQuery.trim().toLocaleLowerCase('ru')));
  const displayedDemos = activeTab === 'all' && onSelectTask ? demoTasks.filter((task) =>
    (selectedTag === 'all' || selectedTag === task.discipline) &&
    task.title.toLocaleLowerCase('ru').includes(searchQuery.trim().toLocaleLowerCase('ru')),
  ) : [];
  const disciplines = [
    { id: 'math', title: 'Математика' },
    { id: 'physics', title: 'Физика' },
    { id: 'cs', title: 'Информатика' },
  ] as const;

  const retryProgress = (failed.length > 0 || personalFailures.length > 0) && (
    <p role="status">Прогресс недоступен. <button type="button" onClick={() => setRetry(n => n + 1)}>Повторить</button></p>
  );
  const openCourse = defaultCourses.find((course) => course.id === initialBuiltInCourseId);
  if (openCourse) {
    const mainTask = tasks.find((task) => task.id === openCourse.id);
    const courseTasks = mainTask ? expandCourseTask(mainTask) : [];
    return (
      <div className="screen-scroll flex-1 min-h-0 overflow-y-auto">
        {retryProgress}
        <CourseProgram
          title={openCourse.title}
          topics={courseTasks.map((task) => task.title)}
          topicStatuses={courseTasks.map((task) => topicStatusesById[task.id] ?? { status: 'not_started' })}
          onBack={onBackToCatalog}
          onTopic={(index) => onSelectTask ? onSelectTask(courseTasks[index]) : onSelectTab('session')}
        />
      </div>
    );
  }

  return (
    <div className="screen-scroll flex-1 overflow-y-auto min-h-0 space-y-5 sm:space-y-6 bg-[#F8FAF9] dark:bg-[#0C1014] select-none">
      {retryProgress}
      {/* Top Main Navigation Tabs inspired by reference (Прохожу, Завершено, Мои курсы) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200/80 pb-2 dark:border-gray-800">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 sm:gap-x-8">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`min-h-11 text-sm sm:text-xl font-display font-bold transition-colors cursor-pointer relative pb-2 ${
              activeTab === 'all'
                ? 'text-gray-900 dark:text-white'
                : 'text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <span>Внешние курсы</span>
            {activeTab === 'all' && (
              <span className="absolute bottom-0 left-0 w-full h-0.5 bg-[#21A038] rounded-full" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('completed')}
            className={`min-h-11 text-sm sm:text-xl font-display font-bold transition-colors cursor-pointer relative pb-2 ${
              activeTab === 'completed'
                ? 'text-gray-900 dark:text-white'
                : 'text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <span>Завершено</span>
            {activeTab === 'completed' && (
              <span className="absolute bottom-0 left-0 w-full h-0.5 bg-[#21A038] rounded-full" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('certificates')}
            className={`min-h-11 text-sm sm:text-xl font-display font-bold transition-colors cursor-pointer relative pb-2 ${
              activeTab === 'certificates'
                ? 'text-gray-900 dark:text-white'
                : 'text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <span>Мои сертификаты</span>
            {activeTab === 'certificates' && (
              <span className="absolute bottom-0 left-0 w-full h-0.5 bg-[#21A038] rounded-full" />
            )}
          </button>
        </div>

        {activeTab === 'all' && (
          <button type="button" onClick={() => {
            const courseId = selectedCourse?.subject === subject ? selectedCourse.id : undefined;
            saveNavigation(personalLearningNavigationKey(subject, courseId), { type: 'create' });
            setActiveTab('custom');
          }} className="inline-flex items-center gap-2 rounded-xl bg-[#147C2B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#116823]">
            <Plus size={16} aria-hidden="true" />Добавить курс
          </button>
        )}
      </div>

      {activeTab === 'certificates' ? (
        <p className="rounded-2xl border border-gray-200 p-6 text-center text-sm text-gray-600 dark:border-gray-800 dark:text-gray-300">
          У вас пока нет сертификатов
        </p>
      ) : activeTab === 'custom' ? (
        <div className="space-y-4">
          <label className="block text-sm font-medium">
            Предмет
            <select className="ml-3 rounded-xl border border-gray-300 bg-transparent px-3 py-2 dark:border-gray-600"
              value={subject} onChange={(event) => setSubject(event.target.value as Subject)}>
              <option value="math">Математика</option>
              <option value="physics">Физика</option>
              <option value="cs">Информатика</option>
            </select>
          </label>
          <PersonalLearning key={subject} subject={subject}
            initialCourse={selectedCourse?.subject === subject ? selectedCourse : null}
            onCoursesChanged={onCoursesChanged} registerBack={registerBack} onBackToCatalog={onBackToCatalog} />
        </div>
      ) : (<>
      {/* Search Input Bar (matching reference) */}
      <div className="relative w-full">
        <Search className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Поиск по названию..."
          className="w-full bg-white dark:bg-[#161B22] border border-gray-200/80 dark:border-gray-800 rounded-2xl pl-11 pr-4 py-3 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#21A038]/30 focus:border-[#21A038] shadow-2xs"
        />
      </div>

      {/* Filter Pills Row (matching reference) */}
      <div className="flex items-center gap-2 flex-wrap pb-1">
        {[
          { id: 'all', label: 'Все' },
          { id: 'cs', label: 'Информатика' },
          { id: 'math', label: 'Математика' },
          { id: 'physics', label: 'Физика' },
          { id: 'self-paced', label: 'В своем темпе' },
          { id: 'olympiad', label: 'Олимпиадные' },
        ].map((item) => {
          const isSelected = selectedTag === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onFilterChange(item.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[#21A038] text-white shadow-xs'
                  : 'bg-white dark:bg-[#161B22] text-gray-600 dark:text-gray-400 border border-gray-200/80 dark:border-gray-800 hover:bg-gray-50'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {displayedDemos.length > 0 && (
        <section aria-labelledby="demo-tasks-title" className="space-y-3">
          <h3 id="demo-tasks-title" className="font-display text-xl font-bold">Демонстрационные задания</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {displayedDemos.map((task) => (
              <button key={task.id} type="button" onClick={() => onSelectTask?.(task)}
                className="min-h-11 rounded-xl border border-gray-200 bg-white px-3 py-2 text-left text-sm font-medium hover:border-[#21A038] dark:border-gray-700 dark:bg-[#161B22]">
                {task.title}
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-display font-bold text-gray-900 dark:text-white">
            {activeTab === 'completed' ? 'Завершённые курсы' : 'Внешние курсы'}
          </h3>
          <span className="text-xs text-gray-400 font-medium">
            Найдено: {displayedCourses.length + displayedPersonalCourses.length}
          </span>
        </div>

        {disciplines.map(({ id, title }) => {
          const builtIn = displayedCourses.filter((course) => course.discipline === id);
          const personal = displayedPersonalCourses.filter((course) => course.subject === id);
          if (!builtIn.length && !personal.length) return null;

          return (
            <section key={id} aria-label={title} className="space-y-3">
              <h4 className="font-display text-lg font-bold">{title}</h4>
              <div className="grid grid-cols-1 min-[520px]:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
                {builtIn.map((course) => {
                  const isFav = !!favorites[course.id];
                  const progress = liveProgress[course.id];
                  const percent = progress?.percent ?? 0;

                  return (
                    <div
                      key={course.id}
                      className="p-5 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-200/80 dark:border-gray-800 hover:border-[#21A038] dark:hover:border-[#21A038] shadow-2xs transition-all flex flex-col justify-between min-h-[148px]"
                    >
                      {/* Top Row: Title & Favorite Heart */}
                      <div className="flex items-start justify-between gap-3">
                        <button type="button" className="min-h-11 min-w-0 flex-1 text-left [overflow-wrap:anywhere]"
                          onClick={() => onOpenBuiltInCourse(course.id)}>
                          <h5 className="font-display font-bold text-sm sm:text-[15px] text-gray-900 dark:text-white leading-snug group-hover:text-[#21A038] transition-colors">
                            {course.title}
                          </h5>
                          <p className="text-xs text-gray-400 mt-1 line-clamp-1">
                            {course.subtopic}
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => toggleFavorite(course.id, e)}
                          aria-pressed={isFav}
                          className="grid size-11 place-items-center rounded-full text-gray-400 hover:text-rose-500 transition-colors flex-shrink-0 cursor-pointer"
                          title={isFav ? 'Удалить из избранного' : 'Добавить в избранное'}
                        >
                          <Heart
                            className={`w-4 h-4 transition-transform active:scale-125 ${
                              isFav ? 'fill-rose-500 text-rose-500' : 'text-gray-300'
                            }`}
                          />
                        </button>
                      </div>

                      {/* Bottom Row: Sber Green Progress Bar + Pace Subtext */}
                      <div className="space-y-2 pt-4">
                        <div className="w-full h-1.5 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                          <div
                            className="h-full bg-[#21A038] rounded-full transition-all duration-500"
                            style={{ width: `${percent}%` }}
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-gray-500 dark:text-gray-400">
                          <span>{progress ? `${progress.steps} из ${progress.totalSteps} шагов` : course.pace}</span>
                          <span className="font-mono text-[11px] text-gray-400">
                            {progress ? `${percent}%` : "—"}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {personal.map((course) => {
                  const subjHistory = personalDialogues[course.subject];
                  const completed = completedTopics(course);
                  const totalTopics = course.topics.length;
                  const personalPercent = totalTopics > 0 ? Math.round((completed / totalTopics) * 100) : 0;

                  return (
                    <button key={course.id} type="button" onClick={() => onOpenPersonalCourse(course)}
                      className="flex min-h-[148px] flex-col items-stretch justify-between rounded-2xl border border-gray-200 bg-white p-5 text-left hover:border-[#21A038] dark:border-gray-800 dark:bg-[#161B22]">
                      <div className="space-y-1">
                        <span className="font-display text-sm font-bold text-gray-900 dark:text-white">{course.title}</span>
                        <span className="block text-xs text-gray-500 dark:text-gray-400">Тем в плане: {totalTopics}</span>
                      </div>
                      <div className="w-full space-y-2 pt-4">
                        <div className="w-full h-1.5 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                          <div
                            className="h-full bg-[#21A038] rounded-full transition-all duration-500"
                            style={{ width: `${personalPercent}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                          <span>{!subjHistory ? '—' : totalTopics ? `${completed} из ${totalTopics} тем пройдено` : 'Нет тем'}</span>
                          <span className="font-mono text-[11px] text-gray-400">{subjHistory ? `${personalPercent}%` : '—'}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      </>)}
    </div>
  );
};
