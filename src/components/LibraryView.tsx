import { CourseProgram } from './CourseProgram';
import React, { useState } from 'react';
import { Search, Heart } from 'lucide-react';
import { TaskItem, TabType } from '../types';
import { tasksCatalog } from '../mockData';
import { PersonalLearning } from './PersonalLearning';
import type { Subject } from '../personalLearningApi';

interface LibraryViewProps {
  tasks?: TaskItem[];
  subjectFilter?: TaskItem['discipline'];
  onSelectTask?: (task: TaskItem) => void;
  onSelectTab: (tab: TabType) => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({ 
  tasks = tasksCatalog, 
  subjectFilter,
  onSelectTask,
  onSelectTab, 
}) => {
  const [activeTab, setActiveTab] = useState<'in_progress' | 'completed' | 'custom'>('in_progress');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState('all');
  const [favorites, setFavorites] = useState<Record<string, boolean>>({
    'task-binary-search': true,
  });
  const [subject, setSubject] = useState<Subject>('math');
  const [openCourseId, setOpenCourseId] = useState<string | null>(null);

  if (subjectFilter) {
    const subjectTasks = tasks.filter((task) => task.discipline === subjectFilter);
    return (
      <div className="screen-scroll flex-1 min-h-0 overflow-y-auto">
        <CourseProgram
          title={subjectTasks[0]?.disciplineName ?? 'Задачи раздела'}
          description="Все задачи раздела"
          topics={subjectTasks.map((task) => task.title)}
          backLabel="К общей библиотеке"
          onBack={() => onSelectTab('library')}
          onTopic={(index) => onSelectTask?.(subjectTasks[index])}
        />
      </div>
    );
  }

  // Courses data adapted to the clean reference format (T-Academy style)
  const defaultCourses = [
    {
      id: 'task-binary-search',
      title: 'Алгоритмы и структуры данных 2026',
      subtopic: 'Бинарный поиск и деление пополам',
      discipline: 'cs',
      disciplineName: 'Информатика',
      progressPercent: 65,
      pace: 'В своем темпе',
      status: 'in_progress',
      isOlympiad: true,
    },
    {
      id: 'task-limit',
      title: 'Высшая математика: Пределы и производные',
      subtopic: 'Раскрытие неопределенностей [0/0]',
      discipline: 'math',
      disciplineName: 'Математика',
      progressPercent: 40,
      pace: 'До 30 июня в 23:59',
      status: 'in_progress',
      isOlympiad: false,
    },
    {
      id: 'task-newton-second',
      title: 'Классическая механика: Законы Ньютона',
      subtopic: 'Второй закон Ньютона и силы трения',
      discipline: 'physics',
      disciplineName: 'Физика',
      progressPercent: 100,
      pace: 'В своем темпе',
      status: 'completed',
      isOlympiad: false,
    },
    {
      id: 'task-quicksort',
      title: 'AI и алгоритмы сортировки (2026)',
      subtopic: 'Быстрая сортировка Хоара O(N log N)',
      discipline: 'cs',
      disciplineName: 'Информатика',
      progressPercent: 100,
      pace: 'В своем темпе',
      status: 'completed',
      isOlympiad: false,
    },
    {
      id: 'task-linked-list',
      title: 'Основы системного программирования',
      subtopic: 'Связные списки и управление памятью',
      discipline: 'cs',
      disciplineName: 'Информатика',
      progressPercent: 50,
      pace: 'До 1 января в 00:00',
      status: 'in_progress',
      isOlympiad: false,
    },
    {
      id: 'task-integration',
      title: 'Олимпиадная математика и анализ',
      subtopic: 'Интегрирование по частям',
      discipline: 'math',
      disciplineName: 'Математика',
      progressPercent: 20,
      pace: 'В своем темпе',
      status: 'in_progress',
      isOlympiad: true,
    },
  ];

  const toggleFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavorites((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Filter courses by tab, search, and tag
  const displayedCourses = defaultCourses.filter((course) => {
    const matchesTab =
      activeTab === 'in_progress'
        ? course.status === 'in_progress'
        : activeTab === 'completed'
        ? course.status === 'completed'
        : true;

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

  const openCourse = defaultCourses.find((course) => course.id === openCourseId);
  if (openCourse) {
    const courseTasks = tasks.filter((task) => task.id === openCourse.id);
    return (
      <div className="screen-scroll flex-1 min-h-0 overflow-y-auto">
        <CourseProgram
          title={openCourse.title}
          topics={courseTasks.map((task) => task.title)}
          onBack={() => setOpenCourseId(null)}
          onTopic={(index) => onSelectTask ? onSelectTask(courseTasks[index]) : onSelectTab('session')}
        />
      </div>
    );
  }

  return (
    <div className="screen-scroll flex-1 overflow-y-auto min-h-0 space-y-5 sm:space-y-6 bg-[#F8FAF9] dark:bg-[#0C1014] select-none">
      {/* Top Main Navigation Tabs inspired by reference (Прохожу, Завершено, Мои курсы) */}
      <div className="flex items-center justify-between border-b border-gray-200/80 dark:border-gray-800 pb-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 sm:gap-x-8">
          <button
            type="button"
            onClick={() => setActiveTab('in_progress')}
            className={`min-h-11 text-sm sm:text-xl font-display font-bold transition-colors cursor-pointer relative pb-2 ${
              activeTab === 'in_progress'
                ? 'text-gray-900 dark:text-white'
                : 'text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <span>Прохожу</span>
            {activeTab === 'in_progress' && (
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
            onClick={() => setActiveTab('custom')}
            className={`min-h-11 text-sm sm:text-xl font-display font-bold transition-colors cursor-pointer relative pb-2 ${
              activeTab === 'custom'
                ? 'text-gray-900 dark:text-white'
                : 'text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <span>Мои курсы</span>
            {activeTab === 'custom' && (
              <span className="absolute bottom-0 left-0 w-full h-0.5 bg-[#21A038] rounded-full" />
            )}
          </button>
        </div>

      </div>

      {activeTab === 'custom' ? (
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
          <PersonalLearning key={subject} subject={subject} />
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
              onClick={() => setSelectedTag(item.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                isSelected
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white dark:bg-[#161B22] text-gray-600 dark:text-gray-400 border border-gray-200/80 dark:border-gray-800 hover:bg-gray-50'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Section: Курсы и планы */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-display font-bold text-gray-900 dark:text-white">
            Курсы и планы
          </h3>
          <span className="text-xs text-gray-400 font-medium">
            Найдено: {displayedCourses.length}
          </span>
        </div>

        {/* 3-Column Clean Cards Grid (Matching reference pixel-perfect) */}
        <div className="grid grid-cols-1 min-[520px]:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {displayedCourses.map((course) => {
            const isFav = !!favorites[course.id];

            return (
              <div
                key={course.id}
                className="p-5 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-200/80 dark:border-gray-800 hover:border-[#21A038] dark:hover:border-[#21A038] shadow-2xs transition-all flex flex-col justify-between min-h-[148px]"
              >
                {/* Top Row: Title & Favorite Heart */}
                <div className="flex items-start justify-between gap-3">
                  <button type="button" className="min-h-11 min-w-0 flex-1 text-left [overflow-wrap:anywhere]"
                    onClick={() => setOpenCourseId(course.id)}>
                    <h4 className="font-display font-bold text-sm sm:text-[15px] text-gray-900 dark:text-white leading-snug group-hover:text-[#21A038] transition-colors">
                      {course.title}
                    </h4>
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

                {/* Bottom Row: Warm Amber/Yellow Progress Bar + Pace Subtext */}
                <div className="space-y-2 pt-4">
                  {/* Progress Line in Sber Green (as requested: не желтым а зеленым) */}
                  <div className="w-full h-1.5 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                    <div
                      className="h-full bg-[#21A038] rounded-full transition-all duration-500"
                      style={{ width: `${course.progressPercent}%` }}
                    />
                  </div>

                  {/* Subtext below progress bar: Pace / Deadline */}
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-gray-500 dark:text-gray-400">
                    <span>{course.pace}</span>
                    <span className="font-mono text-[11px] text-gray-400">
                      {course.progressPercent}%
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      </>)}
    </div>
  );
};
