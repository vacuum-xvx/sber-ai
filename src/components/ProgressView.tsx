import React, { useState, useMemo } from 'react';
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
  ];

  const years = ['2026', '2025', '2024', '2023'];

  // Seeded organic, realistic student activity distribution (Sums to 384 tasks, 14-day recent streak)
  const heatmapData = useMemo(() => {
    const grid: number[][] = [];
    // Pseudo-random seeded pattern that looks completely natural and organic
    let seed = 42;
    const random = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    for (let w = 0; w < totalWeeks; w++) {
      const week: number[] = [];
      for (let d = 0; d < daysPerWeek; d++) {
        // Last 2 weeks (weeks 51 & 52): 100% active streak (intensity 3 or 4)
        if (w >= 51) {
          week.push(3 + (random() > 0.4 ? 1 : 0));
        } else if (w >= 49 && d >= 3) {
          week.push(3 + (random() > 0.5 ? 1 : 0));
        } else {
          // Seasonal student pattern:
          // Winter break (weeks 6-8): lower activity
          // Summer (weeks 32-36): lull
          // Olympiad preparation seasons (weeks 16-24 and 40-48): peak waves
          const isLull = (w >= 6 && w <= 8) || (w >= 32 && w <= 36);
          const isOlympiadPeak = (w >= 16 && w <= 24) || (w >= 40 && w <= 48);
          const r = random();

          if (isLull) {
            week.push(r > 0.75 ? 1 : 0);
          } else if (isOlympiadPeak) {
            week.push(r > 0.65 ? 4 : r > 0.35 ? 3 : r > 0.15 ? 2 : 1);
          } else {
            // Normal study week
            week.push(r > 0.7 ? 3 : r > 0.45 ? 2 : r > 0.25 ? 1 : 0);
          }
        }
      }
      grid.push(week);
    }
    return grid;
  }, []);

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
    <div className="flex-1 overflow-y-auto h-[calc(100vh-4rem)] p-6 space-y-6 bg-[#F8FAF9] dark:bg-[#0C1014] select-none">
      {/* Top Bar with Discipline Filters */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
            Дисциплина
          </span>
          <HelpTip text="Отображает структуру освоения тем и уровень понимания концептов." />
        </div>

        {/* Discipline Filter Tabs */}
        <div className="inline-flex p-1 rounded-xl bg-gray-100 dark:bg-[#161B22] border border-gray-200 dark:border-[#262C36] text-xs">
          <button
            onClick={() => setSelectedDiscipline('cs')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
              selectedDiscipline === 'cs'
                ? 'bg-white dark:bg-[#212832] text-[#21A038] shadow-xs'
                : 'text-gray-600 dark:text-gray-400'
            }`}
          >
            Информатика
          </button>
          <button
            onClick={() => setSelectedDiscipline('math')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
              selectedDiscipline === 'math'
                ? 'bg-white dark:bg-[#212832] text-[#21A038] shadow-xs'
                : 'text-gray-600 dark:text-gray-400'
            }`}
          >
            Математика
          </button>
          <button
            onClick={() => setSelectedDiscipline('physics')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
              selectedDiscipline === 'physics'
                ? 'bg-white dark:bg-[#212832] text-[#21A038] shadow-xs'
                : 'text-gray-600 dark:text-gray-400'
            }`}
          >
            Физика
          </button>
        </div>
      </div>

      {/* GitHub-style Activity Section (Realistic Organic Distribution) */}
      <div className="space-y-2">
        {/* Row above card: Contributions title & Fiery Amber-Orange Gradient Streak Pill */}
        <div className="px-1 flex items-center justify-between">
          <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">
            384 выполненных задания за последний год
          </span>
          <div className="flex items-center gap-1.5 text-xs font-extrabold bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500 text-white px-3.5 py-1 rounded-full shadow-md shadow-orange-500/30 border border-amber-300/60 animate-pulse">
            <SolarIcon name="flame-bold" className="w-3.5 h-3.5 text-white" />
            <span>14 дней стрик</span>
          </div>
        </div>

        {/* Main Grid: Stretched Card on left + Year selector column on right */}
        <div className="flex flex-col lg:flex-row items-start gap-4 w-full">
          {/* GitHub-style Card Box — Stretched 100% across the container */}
          <div className="flex-1 w-full rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#161B22] p-4 sm:p-5 shadow-xs">
            <div className="w-full">
              {/* Month labels row */}
              <div className="grid grid-cols-[repeat(53,minmax(0,1fr))] text-[10px] text-gray-400 font-sans mb-1.5 pl-6 w-full">
                {monthLabels.map((m, idx) => (
                  <div key={idx} style={{ gridColumnStart: m.col + 1 }} className="text-left whitespace-nowrap">
                    {m.name}
                  </div>
                ))}
              </div>

              {/* Grid with Day-of-week labels and 53 Stretched Columns */}
              <div className="flex items-start gap-2 w-full">
                <div className="flex flex-col justify-between text-[9px] text-gray-400 font-sans h-[78px] sm:h-[86px] pr-1 select-none flex-shrink-0">
                  <span>Пн</span>
                  <span>Ср</span>
                  <span>Пт</span>
                </div>

                {/* 53 Columns with Realistic Organic Activity */}
                <div className="grid grid-cols-[repeat(53,minmax(0,1fr))] gap-[2px] sm:gap-[3px] w-full flex-1">
                  {heatmapData.map((week, wIdx) => (
                    <div key={wIdx} className="flex flex-col gap-[2px] sm:gap-[3px] w-full">
                      {week.map((intensity, dIdx) => {
                        const colors = [
                          'bg-[#EBEDF0] dark:bg-gray-800',
                          'bg-[#C7EDD2] dark:bg-[#153422]',
                          'bg-[#8FE0A5] dark:bg-[#19562e]',
                          'bg-[#4DD076] dark:bg-[#1b7e3b]',
                          'bg-[#21A038] dark:bg-[#21A038]',
                        ];

                        const isStreakDay = wIdx >= 51;
                        // Glowing fiery amber-gold gradient for active streak days!
                        const squareColor = isStreakDay 
                          ? 'bg-gradient-to-br from-amber-300 via-amber-400 to-orange-500 border border-amber-200/90 shadow-[0_0_6px_rgba(245,158,11,0.55)] scale-105' 
                          : colors[intensity];

                        return (
                          <div
                            key={dIdx}
                            className={`w-full aspect-square rounded-[2px] sm:rounded-[2.5px] ${squareColor} hover:ring-1 hover:ring-black/50 dark:hover:ring-white transition-all cursor-pointer`}
                            title={`Неделя ${wIdx + 1}, день ${dIdx + 1}: ${intensity * 3} выполненных заданий ${isStreakDay ? '(Активный стрик)' : ''}`}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>

              {/* Footer inside card: Clean Legend on the right */}
              <div className="mt-4 flex items-center justify-end text-xs text-gray-400 pt-2 border-t border-gray-100 dark:border-gray-800">
                <div className="flex items-center gap-1.5 text-[11px]">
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

          {/* Right Column: Year Pills */}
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
            <SolarIcon name="cpu-bolt-bold" className="w-4 h-4 text-[#21A038]" />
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
