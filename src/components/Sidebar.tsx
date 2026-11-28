import { defaultCourses } from '../courseCatalog';
import type { Course } from '../personalLearningApi';
import { Folder } from 'lucide-react';
import React from 'react';
import {
  Plus,
  Home,
  BarChart2,
  Bookmark,
  Code2,
  Atom,
  Play,
  Settings,
  MessageSquareCode,
  CheckCircle2,
} from 'lucide-react';
import { TabType, UserProfile } from '../types';
import { SessionResponse } from '../api';
import { recentSessions } from '../mockData';

interface SidebarProps {
  currentTab: TabType;
  personalCourses: Course[];
  onSelectCourse: (course: Course) => void;
  onSelectBuiltInCourse: (id: string) => void;
  onSelectTab: (tab: TabType) => void;
  onOpenNewSession: () => void;
  onOpenSettings: () => void;
  user: UserProfile;
  activeTopicId: string;
  onSelectRecentTask: (taskId: string) => void;
  activeSession?: SessionResponse | null;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  personalCourses,
  onSelectCourse,
  onSelectBuiltInCourse,
  onSelectTab,
  onOpenNewSession,
  onOpenSettings,
  user,
  activeSession,
  activeTopicId,
  onSelectRecentTask,
}) => {
  return (
    <aside className="w-64 flex-shrink-0 h-screen bg-white dark:bg-[#12161D] border-r border-gray-100 dark:border-[#262C36] flex flex-col justify-between select-none">
      {/* Top Section */}
      <div className="p-4 flex flex-col flex-1 overflow-y-auto">
        {/* Brand Header with Official Sber SVG Logo */}
        <div className="flex items-center gap-2.5 px-2 py-1 mb-4">
          <img
            src="/assets/sber.svg"
            alt="Сбер"
            className="w-8 h-8 rounded-full shadow-xs object-contain"
          />
          <span className="font-display font-bold text-lg tracking-tight text-gray-900 dark:text-white">
            Сбер.Тьютор
          </span>
        </div>

        {/* Primary Action Button: + Новое занятие */}
        <button
          type="button"
          onClick={onOpenNewSession}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#21A038] hover:bg-[#1a832d] active:scale-[0.98] text-white font-medium text-sm transition-all shadow-xs hover:shadow-md cursor-pointer mb-5"
        >
          <Plus className="w-4 h-4" />
          <span>Новое занятие</span>
        </button>

        {/* Main Navigation */}
        <nav className="space-y-1 mb-5">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
              currentTab === 'home'
                ? 'bg-[#EAF7EE] dark:bg-[#183124] text-[#21A038] font-semibold'
                : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/60'
            }`}
          >
            <Home className="w-4 h-4 flex-shrink-0" />
            <span>Главная</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('progress')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
              currentTab === 'progress'
                ? 'bg-[#EAF7EE] dark:bg-[#183124] text-[#21A038] font-semibold'
                : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/60'
            }`}
          >
            <BarChart2 className="w-4 h-4 flex-shrink-0" />
            <span>Мой прогресс</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('library')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
              currentTab === 'library'
                ? 'bg-[#EAF7EE] dark:bg-[#183124] text-[#21A038] font-semibold'
                : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/60'
            }`}
          >
            <Bookmark className="w-4 h-4 flex-shrink-0" />
            <span>Курсы и планы</span>
          </button>

          {/* AI Interactive Chat Hub */}
          <button
            type="button"
            onClick={() => onSelectTab('session')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
              currentTab === 'session'
                ? 'bg-[#EAF7EE] dark:bg-[#183124] text-[#21A038] font-semibold'
                : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/60'
            }`}
          >
            <MessageSquareCode className="w-4 h-4 flex-shrink-0" />
            <span>Диалог с тьютором</span>
          </button>
        </nav>

        {/* Дисциплины */}
        <div className="mb-5">
          <div className="px-3 mb-2 text-xs font-semibold text-gray-400 dark:text-gray-500 tracking-wide uppercase">
            Дисциплины
          </div>
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => onSelectTab('discipline_math')}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                currentTab === 'discipline_math'
                  ? 'bg-[#EAF7EE] dark:bg-[#183124] text-[#21A038] font-semibold'
                  : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/60'
              }`}
            >
              <span className="font-mono text-base font-bold leading-none w-4 text-center">
                Σ
              </span>
              <span>Математика</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('discipline_physics')}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                currentTab === 'discipline_physics'
                  ? 'bg-[#EAF7EE] dark:bg-[#183124] text-[#21A038] font-semibold'
                  : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/60'
              }`}
            >
              <Atom className="w-4 h-4 flex-shrink-0" />
              <span>Физика</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('discipline_cs')}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                currentTab === 'discipline_cs'
                  ? 'bg-[#EAF7EE] dark:bg-[#183124] text-[#21A038] font-semibold'
                  : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/60'
              }`}
            >
              <Code2 className="w-4 h-4 flex-shrink-0" />
              <span>Информатика</span>
            </button>
            {defaultCourses.map((course) => (
              <button key={course.id} type="button" onClick={() => onSelectBuiltInCourse(course.id)}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-gray-700 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-gray-800/60">
                <Folder size={16} className="shrink-0 text-[#21A038]" aria-hidden="true" />
                <span className="truncate" title={course.title}>{course.title}</span>
              </button>
            ))}
            {personalCourses.filter((course) => !['линал', 'бд'].includes(course.title.trim().toLocaleLowerCase('ru'))).map((course) => (
              <button key={course.id} type="button" onClick={() => onSelectCourse(course)}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-gray-700 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-gray-800/60">
                <Folder size={16} className="shrink-0 text-[#21A038]" aria-hidden="true" />
                <span className="truncate" title={course.title}>{course.title}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Последние занятия */}
        <div>
          <div className="px-3 mb-2 text-xs font-semibold text-gray-400 dark:text-gray-500 tracking-wide uppercase">
            Последние занятия
          </div>
          <div className="space-y-1">
            {recentSessions.map((item) => {
              const session = item.taskId === activeTopicId ? activeSession : null;
              // Highlight the last started dialog in green always!
              const isLastStarted = item.taskId === activeTopicId;
              const liveSubtitle = session
                ? `${session.status === 'completed' ? 'Завершено' : 'Активно'} · ${session.progress.completed}/${session.progress.total}`
                : item.time;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectRecentTask(item.taskId)}
                  aria-current={isLastStarted ? 'page' : undefined}
                  className={`w-full text-left px-3 py-2 rounded-xl text-sm transition-all cursor-pointer flex items-start gap-2.5 ${
                    isLastStarted
                      ? 'bg-[#EAF7EE] dark:bg-[#183124] text-[#12461D] dark:text-[#8FE0A5] font-semibold border-l-2 border-[#21A038] shadow-2xs'
                      : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/60'
                  }`}
                >
                  <div className="mt-0.5">
                    {session?.status === 'completed' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#21A038]" />
                    ) : isLastStarted ? (
                      <Play className="w-3.5 h-3.5 text-[#21A038] fill-[#21A038]" />
                    ) : (
                      <div className="w-3.5 h-3.5 rounded-sm border border-gray-300 dark:border-gray-600" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-xs truncate leading-snug">
                      {item.title}
                    </div>
                    <div className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5 truncate flex items-center gap-1">
                      <span>{liveSubtitle}</span>
                      {isLastStarted && (
                        <span className="text-[#21A038] font-bold text-[9px] uppercase tracking-wider ml-auto">
                          Активный
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* User Profile Footer */}
      <div className="p-3 border-t border-gray-100 dark:border-[#262C36] bg-gray-50/50 dark:bg-[#161B22]/60">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#D1F2D9] dark:bg-[#154622] text-[#12461D] dark:text-[#8FE0A5] flex items-center justify-center font-bold text-xs flex-shrink-0 border border-[#21A038]/30">
              {user.initials}
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-xs text-gray-900 dark:text-gray-100 truncate">
                {user.name}
              </div>
              <div className="text-[11px] text-gray-400 truncate flex items-center gap-1.5">
                <span>{user.role}</span>
                <span className="w-1 h-1 rounded-full bg-[#21A038]" />
                <span className="text-[#21A038] font-semibold text-[11px]">
                  {user.sberSpasiboBonus} XP
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
            title="Настройки профиля"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
