import React, { useState } from 'react';
import { 
  BarChart2, 
  CheckCircle2, 
  Clock, 
  Flame, 
  Sparkles, 
  Layers, 
  Code2, 
  Atom, 
  Compass, 
  ChevronRight 
} from 'lucide-react';
import { UserProfile, TabType } from '../types';

interface ProgressViewProps {
  user: UserProfile;
  onSelectTab: (tab: TabType) => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({ user, onSelectTab }) => {
  const [selectedDiscipline, setSelectedDiscipline] = useState<'cs' | 'math' | 'physics'>('cs');

  // Heatmap generation
  const weeks = 16;
  const daysPerWeek = 7;

  const skillsData = {
    cs: [
      { name: 'Базовый синтаксис и типы', status: 'completed', score: 100 },
      { name: 'Массивы и строки', status: 'completed', score: 98 },
      { name: 'Асимптотика O(log N)', status: 'completed', score: 95 },
      { name: 'Бинарный поиск', status: 'in_progress', score: 65, active: true },
      { name: 'Два указателя', status: 'completed', score: 90 },
      { name: 'Связные списки', status: 'in_progress', score: 50 },
      { name: 'Стек и очередь', status: 'completed', score: 92 },
      { name: 'Рекурсия и Divide & Conquer', status: 'not_started', score: 0 },
      { name: 'Бинарные деревья поиска', status: 'not_started', score: 0 },
      { name: 'Графы: DFS и BFS', status: 'not_started', score: 0 },
    ],
    math: [
      { name: 'Функции и графики', status: 'completed', score: 96 },
      { name: 'Тригонометрия', status: 'completed', score: 88 },
      { name: 'Предел функции', status: 'in_progress', score: 60, active: true },
      { name: 'Правило Лопиталя', status: 'not_started', score: 0 },
      { name: 'Геометрический смысл производной', status: 'completed', score: 90 },
      { name: 'Исследование функций на экстремум', status: 'not_started', score: 0 },
      { name: 'Интегралы по частям', status: 'not_started', score: 0 },
    ],
    physics: [
      { name: 'Равномерное и равноускоренное движение', status: 'completed', score: 94 },
      { name: 'Второй закон Ньютона', status: 'completed', score: 100 },
      { name: 'Силы трения и упругости', status: 'completed', score: 85 },
      { name: 'Закон сохранения импульса', status: 'in_progress', score: 40, active: true },
      { name: 'Работа и кинетическая энергия', status: 'not_started', score: 0 },
      { name: 'Колебания и маятники', status: 'not_started', score: 0 },
    ],
  };

  return (
    <div className="flex-1 overflow-y-auto h-[calc(100vh-4rem)] p-6 space-y-6 bg-[#F8FAF9] dark:bg-[#0C1014]">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-display font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <BarChart2 className="w-6 h-6 text-[#21A038]" />
            <span>Мой прогресс и дерево навыков</span>
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
            Комплексная оценка уровня владения концептами и динамика обучения
          </p>
        </div>

        {/* Discipline Filter Tabs */}
        <div className="inline-flex p-1 rounded-xl bg-gray-100 dark:bg-[#161B22] border border-gray-200 dark:border-[#262C36] text-xs">
          <button
            onClick={() => setSelectedDiscipline('cs')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
              selectedDiscipline === 'cs'
                ? 'bg-white dark:bg-[#212832] text-[#21A038] shadow-xs font-semibold'
                : 'text-gray-600 dark:text-gray-400'
            }`}
          >
            Информатика
          </button>
          <button
            onClick={() => setSelectedDiscipline('math')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
              selectedDiscipline === 'math'
                ? 'bg-white dark:bg-[#212832] text-[#21A038] shadow-xs font-semibold'
                : 'text-gray-600 dark:text-gray-400'
            }`}
          >
            Математика
          </button>
          <button
            onClick={() => setSelectedDiscipline('physics')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
              selectedDiscipline === 'physics'
                ? 'bg-white dark:bg-[#212832] text-[#21A038] shadow-xs font-semibold'
                : 'text-gray-600 dark:text-gray-400'
            }`}
          >
            Физика
          </button>
        </div>
      </div>

      {/* Activity Heatmap Grid */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-amber-500 fill-amber-500" />
            <span>Календарь активности (14 дней подряд)</span>
          </span>
          <span className="text-gray-400 text-[11px]">Меньше активности → Больше</span>
        </div>

        {/* Heatmap Matrix */}
        <div className="overflow-x-auto pb-1">
          <div className="flex gap-1.5">
            {Array.from({ length: weeks }).map((_, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-1.5">
                {Array.from({ length: daysPerWeek }).map((_, dIdx) => {
                  // Simulate realistic heat activity
                  const intensity = (wIdx * 7 + dIdx) % 5;
                  const colors = [
                    'bg-gray-100 dark:bg-gray-800',
                    'bg-[#C7EDD2] dark:bg-[#153422]',
                    'bg-[#8FE0A5] dark:bg-[#19562e]',
                    'bg-[#4DD076] dark:bg-[#1b7e3b]',
                    'bg-[#21A038] dark:bg-[#21A038]',
                  ];
                  return (
                    <div
                      key={dIdx}
                      className={`w-3.5 h-3.5 rounded-xs ${colors[intensity]} transition-colors`}
                      title={`День ${wIdx * 7 + dIdx + 1}: ${intensity * 2} решенных задач`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Skill Tree & Topic Mastery */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Skill Tree Nodes */}
        <div className="lg:col-span-2 space-y-3">
          <h3 className="font-display font-bold text-base text-gray-900 dark:text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#21A038]" />
            <span>Дерево тем и освоенные концепты</span>
          </h3>

          <div className="space-y-2.5">
            {skillsData[selectedDiscipline].map((skill, index) => {
              const isCompleted = skill.status === 'completed';
              const isInProgress = skill.status === 'in_progress';

              return (
                <div
                  key={index}
                  onClick={() => skill.name.includes('Бинарный поиск') && onSelectTab('session')}
                  className={`p-3.5 rounded-xl border transition-all flex items-center justify-between ${
                    skill.active
                      ? 'bg-[#EAF7EE] dark:bg-[#183124] border-[#21A038] shadow-xs cursor-pointer ring-1 ring-[#21A038]/30'
                      : isCompleted
                      ? 'bg-white dark:bg-[#161B22] border-gray-100 dark:border-[#262C36] text-gray-800 dark:text-gray-200'
                      : 'bg-gray-50/70 dark:bg-gray-900/40 border-dashed border-gray-200 dark:border-gray-800 text-gray-400 dark:text-gray-500'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full flex items-center justify-center font-mono text-xs">
                      {isCompleted ? (
                        <CheckCircle2 className="w-4 h-4 text-[#21A038]" />
                      ) : isInProgress ? (
                        <div className="w-3 h-3 rounded-full bg-[#21A038] animate-pulse" />
                      ) : (
                        <div className="w-2.5 h-2.5 rounded-full bg-gray-300 dark:bg-gray-700" />
                      )}
                    </div>

                    <div>
                      <span className="font-medium text-sm block">{skill.name}</span>
                      {skill.active && (
                        <span className="text-[10px] font-bold text-[#21A038] uppercase">
                          Текущее активное занятие →
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="text-xs font-bold font-mono">
                        {skill.score > 0 ? `${skill.score}%` : '—'}
                      </span>
                      <span className="block text-[10px] text-gray-400">
                        {isCompleted ? 'Освоено' : isInProgress ? 'В процессе' : 'Закрыто'}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-400" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Col: Tutor Insights */}
        <div className="space-y-4">
          <h3 className="font-display font-bold text-base text-gray-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#21A038]" />
            <span>Анализ GigaChat Тьютора</span>
          </h3>

          <div className="p-5 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs space-y-4 text-xs leading-relaxed">
            <div className="p-3 rounded-xl bg-[#EAF7EE] dark:bg-[#153422] text-[#12461D] dark:text-[#8FE0A5]">
              <strong className="block font-semibold mb-1">Сильные стороны:</strong>
              Ты отлично ориентируешься в свойствах упорядоченности массивов и быстро находишь середину без подсказок.
            </div>

            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300">
              <strong className="block font-semibold mb-1">Зона роста:</strong>
              Обрати внимание на проверку крайних случаев (когда массив пуст или искомое число меньше минимального).
            </div>

            <div className="pt-2 border-t border-gray-100 dark:border-gray-800">
              <span className="text-gray-400 block mb-2 font-medium">След. рекомендованная тема:</span>
              <button
                onClick={() => onSelectTab('session')}
                className="w-full py-2.5 px-3 rounded-xl bg-[#21A038] text-white font-medium hover:bg-[#1b852e] transition-all cursor-pointer shadow-xs"
              >
                Завершить «Бинарный поиск»
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
