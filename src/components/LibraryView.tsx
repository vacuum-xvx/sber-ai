import React, { useState } from 'react';
import { 
  Search, 
  Play, 
  Clock, 
  Plus 
} from 'lucide-react';
import { TaskItem, TabType } from '../types';
import { tasksCatalog } from '../mockData';
import { MathDisplay } from './MathDisplay';

interface LibraryViewProps {
  onSelectTab: (tab: TabType) => void;
  onOpenNewSession: () => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({ onSelectTab, onOpenNewSession }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [disciplineFilter, setDisciplineFilter] = useState<'all' | 'cs' | 'math' | 'physics'>('all');

  const filteredTasks = tasksCatalog.filter((task) => {
    const matchesSearch =
      task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      task.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesDiscipline = disciplineFilter === 'all' || task.discipline === disciplineFilter;
    return matchesSearch && matchesDiscipline;
  });

  return (
    <div className="flex-1 overflow-y-auto h-[calc(100vh-4rem)] p-6 space-y-6 bg-[#F8FAF9] dark:bg-[#0C1014] select-none">
      {/* Search & Filters Bar with Action Button (No duplicate title above!) */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs flex flex-col md:flex-row items-center gap-3">
        {/* Search Input */}
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Поиск по теме, формуле или тегу (например: O(log N), Ньютон, Массивы)..."
            className="w-full bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 rounded-xl pl-10 pr-4 py-2.5 text-xs text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#21A038]/30 focus:border-[#21A038]"
          />
        </div>

        {/* Discipline Filters */}
        <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: 'Все предметы' },
            { id: 'cs', label: 'Информатика' },
            { id: 'math', label: 'Математика' },
            { id: 'physics', label: 'Физика' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setDisciplineFilter(item.id as any)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                disciplineFilter === item.id
                  ? 'bg-[#EAF7EE] dark:bg-[#183124] text-[#21A038]'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Action Button: Своя задача */}
        <button
          onClick={onOpenNewSession}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#21A038] hover:bg-[#1a852e] text-white text-xs font-semibold shadow-xs cursor-pointer active:scale-95 transition-all whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Своя задача</span>
        </button>
      </div>

      {/* Clean Task Cards Grid (De-cluttered, NO '#' on tags, NO background on level) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredTasks.map((task) => {
          const isBinarySearch = task.id === 'task-binary-search';

          return (
            <div
              key={task.id}
              className={`rounded-2xl bg-white dark:bg-[#161B22] border transition-all p-5 flex flex-col justify-between shadow-2xs hover:shadow-md ${
                isBinarySearch
                  ? 'border-[#21A038] ring-1 ring-[#21A038]/30'
                  : 'border-gray-100 dark:border-[#262C36] hover:border-gray-300 dark:hover:border-gray-700'
              }`}
            >
              <div>
                {/* Discipline Tag & Level Text ONLY (NO background on level!) */}
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                      task.discipline === 'cs'
                        ? 'bg-[#EAF7EE] text-[#21A038]'
                        : task.discipline === 'math'
                        ? 'bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400'
                        : 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400'
                    }`}
                  >
                    {task.disciplineName}
                  </span>

                  {/* Level — Pure colored text without any background pill! */}
                  <span
                    className={`text-xs font-semibold ${
                      task.complexity === 'Базовый'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : task.complexity === 'Средний'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {task.complexity}
                  </span>
                </div>

                {/* Title */}
                <h3 className="font-display font-bold text-base text-gray-900 dark:text-gray-100 mb-1.5">
                  {task.title}
                </h3>

                {/* Description */}
                <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed mb-3 line-clamp-2">
                  {task.description}
                </p>

                {/* Tags without '#' hashtag — Clean search tags & LaTeX */}
                <div className="flex flex-wrap items-center gap-1.5 mb-4">
                  {task.tags.map((tag, idx) => {
                    // Strip '#' if present
                    const cleanTag = tag.replace(/^#/, '');
                    const isMath = cleanTag.includes('\\') || cleanTag.includes('=') || cleanTag.includes('log') || cleanTag.includes('int');

                    return (
                      <span
                        key={idx}
                        className="text-[11px] px-2.5 py-0.5 rounded-md bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-100 dark:border-gray-700 inline-flex items-center font-medium"
                      >
                        {isMath ? (
                          <MathDisplay math={cleanTag} inline={true} />
                        ) : (
                          cleanTag
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Bottom Card Action */}
              <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs text-gray-400">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{task.timeEstimate}</span>
                </div>

                <button
                  onClick={() => onSelectTab('session')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    task.status === 'completed'
                      ? 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200'
                      : task.status === 'in_progress'
                      ? 'bg-[#21A038] text-white hover:bg-[#1a852e] shadow-xs'
                      : 'bg-white dark:bg-gray-800 text-[#21A038] border border-[#21A038] hover:bg-[#EAF7EE]'
                  }`}
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>
                    {task.status === 'completed'
                      ? 'Повторить'
                      : task.status === 'in_progress'
                      ? 'Продолжить'
                      : 'Начать занятие'}
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
