import React, { useState } from 'react';
import { CheckCircle2, ChevronRight } from 'lucide-react';
import { UserProfile, TabType } from '../types';
import { SolarIcon } from './SolarIcon';
import { HelpTip } from './ui/HelpTip';

interface ProgressViewProps {
  user: UserProfile;
  onSelectTab: (tab: TabType) => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({ user, onSelectTab }) => {
  const [selectedDiscipline, setSelectedDiscipline] = useState<'cs' | 'math' | 'physics'>('cs');

  // Full Year GitHub-style Activity Heatmap (52 weeks x 7 days)
  const totalWeeks = 52;
  const daysPerWeek = 7;
  const months = [
    { name: 'Дек', week: 0 },
    { name: 'Янв', week: 4 },
    { name: 'Фев', week: 9 },
    { name: 'Мар', week: 13 },
    { name: 'Апр', week: 17 },
    { name: 'Май', week: 22 },
    { name: 'Июн', week: 26 },
    { name: 'Июл', week: 30 },
    { name: 'Авг', week: 35 },
    { name: 'Сен', week: 39 },
    { name: 'Окт', week: 43 },
    { name: 'Ноя', week: 48 },
  ];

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
      {/* Top Header — Clean, no verbose subtitle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <SolarIcon name="chart-square-bold" className="w-6 h-6 text-[#21A038]" />
          <h2 className="text-xl sm:text-2xl font-display font-bold text-gray-900 dark:text-white">
            Мой прогресс и дерево навыков
          </h2>
          <HelpTip text="Отображает структуру освоения тем и уровень понимания концептов." />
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

      {/* GitHub-style Full Year Activity Calendar (52 weeks, horizontally scrollable) */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs space-y-4">
        {/* Calendar Header with Solar Fire Icon */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <SolarIcon name="fire-bold" className="w-5 h-5 text-amber-500" />
            <h3 className="font-semibold text-sm text-gray-900 dark:text-white">
              Календарь активности: 384 задачи за последний год
            </h3>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-[#21A038] font-bold border border-[#21A038]/20">
              14 дней стрик
            </span>
          </div>
          <span className="text-xs text-gray-400 font-medium">
            Листай вправо для просмотра всей истории →
          </span>
        </div>

        {/* Full 52-Week Scrollable Heatmap with Month Headers and Day-of-week labels */}
        <div className="overflow-x-auto pb-3 pt-1">
          <div className="inline-block min-w-[780px]">
            {/* Months Row */}
            <div className="flex text-[10px] text-gray-400 font-medium mb-1 pl-6">
              {months.map((m, idx) => (
                <div key={idx} style={{ width: `${(totalWeeks / 12) * 14.5}px` }}>
                  {m.name}
                </div>
              ))}
            </div>

            {/* Grid with Day-of-week labels (Пн, Ср, Пт) */}
            <div className="flex items-start gap-2">
              <div className="flex flex-col justify-between text-[9px] text-gray-400 font-medium h-[88px] pr-1 select-none">
                <span>Пн</span>
                <span>Ср</span>
                <span>Пт</span>
              </div>

              {/* 52 Columns of 7 Days */}
              <div className="flex gap-[3px]">
                {Array.from({ length: totalWeeks }).map((_, wIdx) => (
                  <div key={wIdx} className="flex flex-col gap-[3px]">
                    {Array.from({ length: daysPerWeek }).map((_, dIdx) => {
                      // Generate realistic distribution with higher density in recent weeks
                      const dayNumber = wIdx * 7 + dIdx;
                      let intensity = 0;
                      if (wIdx > 46) {
                        intensity = (dayNumber % 3) + 2; // Active recently
                      } else if (wIdx > 35) {
                        intensity = dayNumber % 4;
                      } else {
                        intensity = dayNumber % 5 === 0 ? 3 : dayNumber % 3 === 0 ? 1 : 0;
                      }

                      const colors = [
                        'bg-gray-100 dark:bg-gray-800/80',
                        'bg-[#C7EDD2] dark:bg-[#153422]',
                        'bg-[#8FE0A5] dark:bg-[#19562e]',
                        'bg-[#4DD076] dark:bg-[#1b7e3b]',
                        'bg-[#21A038] dark:bg-[#21A038]',
                      ];

                      return (
                        <div
                          key={dIdx}
                          className={`w-[11px] h-[11px] rounded-[2.5px] ${colors[intensity]} hover:ring-1 hover:ring-black/40 dark:hover:ring-white transition-all cursor-pointer`}
                          title={`Неделя ${wIdx + 1}, день ${dIdx + 1}: ${intensity * 3} решенных задач`}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            {/* Heatmap Footer Legend */}
            <div className="mt-3 flex items-center justify-between text-[11px] text-gray-400 pt-2 border-t border-gray-50 dark:border-gray-800">
              <span>Данные синхронизированы со Сбер ID</span>
              <div className="flex items-center gap-1.5">
                <span>Меньше</span>
                <div className="w-2.5 h-2.5 rounded-xs bg-gray-100 dark:bg-gray-800" />
                <div className="w-2.5 h-2.5 rounded-xs bg-[#C7EDD2] dark:bg-[#153422]" />
                <div className="w-2.5 h-2.5 rounded-xs bg-[#8FE0A5] dark:bg-[#19562e]" />
                <div className="w-2.5 h-2.5 rounded-xs bg-[#4DD076] dark:bg-[#1b7e3b]" />
                <div className="w-2.5 h-2.5 rounded-xs bg-[#21A038]" />
                <span>Больше</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Skill Tree & Topic Mastery */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Skill Tree Nodes */}
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center gap-2">
            <SolarIcon name="layers-minimalistic-bold" className="w-4 h-4 text-[#21A038]" />
            <h3 className="font-display font-bold text-base text-gray-900 dark:text-white">
              Дерево тем и освоенные концепты
            </h3>
            <HelpTip text="Кликни по активной теме, чтобы перейти сразу к интерактивному уроку." />
          </div>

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
          <div className="flex items-center gap-2">
            <SolarIcon name="stars-minimalistic-bold" className="w-4 h-4 text-[#21A038]" />
            <h3 className="font-display font-bold text-base text-gray-900 dark:text-white">
              Анализ GigaChat Тьютора
            </h3>
            <HelpTip text="Автоматический анализ усвоения материала и рекомендации по ликвидации пробелов." />
          </div>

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
