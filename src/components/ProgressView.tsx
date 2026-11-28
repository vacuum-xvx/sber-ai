import React, { useState } from 'react';
import { CheckCircle2, ChevronRight, ChevronDown } from 'lucide-react';
import { UserProfile, TabType } from '../types';
import { SolarIcon } from './SolarIcon';
import { HelpTip } from './ui/HelpTip';

interface ProgressViewProps {
  user: UserProfile;
  onSelectTab: (tab: TabType) => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({ user, onSelectTab }) => {
  const [selectedDiscipline, setSelectedDiscipline] = useState<'cs' | 'math' | 'physics'>('cs');
  const [selectedYear, setSelectedYear] = useState('2026');

  // Exact 53 Weeks x 7 Days GitHub Contribution Matrix
  const totalWeeks = 53;
  const daysPerWeek = 7;
  const monthLabels = [
    { name: 'Ноя', col: 0 },
    { name: 'Дек', col: 4 },
    { name: 'Янв', col: 8 },
    { name: 'Фев', col: 13 },
    { name: 'Мар', col: 17 },
    { name: 'Апр', col: 21 },
    { name: 'Май', col: 26 },
    { name: 'Июн', col: 30 },
    { name: 'Июл', col: 35 },
    { name: 'Авг', col: 39 },
    { name: 'Сен', col: 43 },
    { name: 'Окт', col: 48 },
    { name: 'Ноя', col: 52 },
  ];

  const years = ['2026', '2025', '2024', '2023'];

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

      {/* GitHub-style Activity Section (Light Theme matching Sber Design System) */}
      <div className="space-y-2">
        {/* Row above card: Contributions title + Settings */}
        <div className="flex items-center justify-between px-1">
          <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">
            384 выполненных задания за последний год
          </span>
          <div className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 cursor-pointer">
            <span>Настройки отображения</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* Main Grid: Card on left + Year selector column on right */}
        <div className="flex flex-col lg:flex-row items-start gap-4">
          {/* GitHub-style Card Box */}
          <div className="flex-1 w-full rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#161B22] p-4 sm:p-5 shadow-xs">
            <div className="overflow-x-auto pb-1">
              <div className="min-w-[690px]">
                {/* Month labels row */}
                <div className="flex text-[10px] text-gray-400 font-sans mb-1 pl-7">
                  {monthLabels.map((m, idx) => (
                    <div key={idx} style={{ width: `${(100 / 13)}%` }} className="text-left">
                      {m.name}
                    </div>
                  ))}
                </div>

                {/* Grid with Day-of-week labels */}
                <div className="flex items-start gap-2">
                  <div className="flex flex-col justify-between text-[9px] text-gray-400 font-sans h-[82px] pr-1 select-none flex-shrink-0">
                    <span>Пн</span>
                    <span>Ср</span>
                    <span>Пт</span>
                  </div>

                  {/* 53 Columns of 7 Squares with Authentic GitHub Spacing */}
                  <div className="flex gap-[3px]">
                    {Array.from({ length: totalWeeks }).map((_, wIdx) => (
                      <div key={wIdx} className="flex flex-col gap-[3px]">
                        {Array.from({ length: daysPerWeek }).map((_, dIdx) => {
                          const dayNumber = wIdx * 7 + dIdx;
                          let intensity = 0;
                          if (wIdx > 46) {
                            intensity = (dayNumber % 3) + 2;
                          } else if (wIdx > 34) {
                            intensity = dayNumber % 4;
                          } else {
                            intensity = dayNumber % 5 === 0 ? 3 : dayNumber % 3 === 0 ? 1 : 0;
                          }

                          // Authentic Sber Green / GitHub Light Theme Scale
                          const colors = [
                            'bg-[#EBEDF0] dark:bg-gray-800',
                            'bg-[#C7EDD2] dark:bg-[#153422]',
                            'bg-[#8FE0A5] dark:bg-[#19562e]',
                            'bg-[#4DD076] dark:bg-[#1b7e3b]',
                            'bg-[#21A038] dark:bg-[#21A038]',
                          ];

                          return (
                            <div
                              key={dIdx}
                              className={`w-[10px] h-[10px] rounded-[2px] ${colors[intensity]} hover:ring-1 hover:ring-black/50 dark:hover:ring-white transition-all cursor-pointer`}
                              title={`Неделя ${wIdx + 1}, день ${dIdx + 1}: ${intensity * 3} выполненных заданий`}
                            />
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Footer inside card: Link on left, Less/More on right */}
                <div className="mt-4 flex items-center justify-between text-xs text-gray-500 pt-2 border-t border-gray-100 dark:border-gray-800">
                  <a
                    href="#count"
                    onClick={(e) => e.preventDefault()}
                    className="text-[#21A038] hover:underline text-[11px] font-medium"
                  >
                    Как рассчитывается прогресс обучения
                  </a>

                  <div className="flex items-center gap-1.5 text-[11px] text-gray-400">
                    <span>Меньше</span>
                    <div className="w-[10px] h-[10px] rounded-[2px] bg-[#EBEDF0] dark:bg-gray-800" />
                    <div className="w-[10px] h-[10px] rounded-[2px] bg-[#C7EDD2] dark:bg-[#153422]" />
                    <div className="w-[10px] h-[10px] rounded-[2px] bg-[#8FE0A5] dark:bg-[#19562e]" />
                    <div className="w-[10px] h-[10px] rounded-[2px] bg-[#4DD076] dark:bg-[#1b7e3b]" />
                    <div className="w-[10px] h-[10px] rounded-[2px] bg-[#21A038]" />
                    <span>Больше</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Year Pills (Just like GitHub!) */}
          <div className="flex lg:flex-col gap-1 w-full lg:w-24 flex-shrink-0">
            {years.map((year) => {
              const isSelected = selectedYear === year;
              return (
                <button
                  key={year}
                  type="button"
                  onClick={() => setSelectedYear(year)}
                  className={`w-full py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer text-center ${
                    isSelected
                      ? 'bg-[#21A038] text-white shadow-xs'
                      : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900'
                  }`}
                >
                  {year}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Skill Tree & Topic Mastery Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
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

        {/* Right Col: Tutor Insights — Button pulled up tight to the last card! */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <SolarIcon name="stars-minimalistic-bold" className="w-4 h-4 text-[#21A038]" />
            <h3 className="font-display font-bold text-base text-gray-900 dark:text-white">
              Анализ GigaChat Тьютора
            </h3>
            <HelpTip text="Автоматический анализ усвоения материала и рекомендации по ликвидации пробелов." />
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs space-y-4 text-xs leading-relaxed">
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-[#EAF7EE] dark:bg-[#153422] text-[#12461D] dark:text-[#8FE0A5]">
                <strong className="block font-semibold mb-1">Сильные стороны:</strong>
                Ты отлично ориентируешься в свойствах упорядоченности массивов и быстро находишь середину без подсказок.
              </div>

              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300">
                <strong className="block font-semibold mb-1">Зона роста:</strong>
                Обрати внимание на проверку крайних случаев (когда массив пуст или искомое число меньше минимального).
              </div>
            </div>

            {/* Pulled up right below the cards stack without huge gap */}
            <div className="pt-3 border-t border-gray-100 dark:border-gray-800 space-y-2">
              <span className="text-gray-400 block font-medium">След. рекомендованная тема:</span>
              <button
                onClick={() => onSelectTab('session')}
                className="w-full py-2.5 px-3 rounded-xl bg-[#21A038] text-white font-semibold hover:bg-[#1b852e] transition-all cursor-pointer shadow-xs active:scale-[0.98]"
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
