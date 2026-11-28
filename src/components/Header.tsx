import React, { useState } from 'react';
import { ChevronDown, CheckCircle2, Circle } from 'lucide-react';
import { SolarIcon } from './SolarIcon';

interface HeaderProps {
  title: string;
  badgeNode?: React.ReactNode;
  totalSteps?: number;
  currentStep?: number;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
}

const sessionStepsDetails = [
  { step: 1, title: 'Анализ условия и свойство отсортированности', done: true },
  { step: 2, title: 'Нахождение середины массива и сравнение', done: true, current: true },
  { step: 3, title: 'Сдвиг границ (L = mid + 1 или R = mid - 1)', done: false },
  { step: 4, title: 'Базовый случай выхода из цикла (L > R)', done: false },
  { step: 5, title: 'Реализация на Python и сложность O(log N)', done: false },
];

export const Header: React.FC<HeaderProps> = ({
  title,
  badgeNode,
  totalSteps = 5,
  currentStep = 2,
  isDarkMode,
  onToggleDarkMode,
}) => {
  const [showProgressMenu, setShowProgressMenu] = useState(false);

  return (
    <header className="h-16 border-b border-gray-100 dark:border-[#262C36] bg-white dark:bg-[#12161D] px-6 flex items-center justify-between relative select-none">
      {/* Left: Badge + Lesson Title — Made more compact as requested */}
      <div className="flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-lg bg-[#EAF7EE] dark:bg-[#183124] text-[#21A038] flex items-center justify-center font-mono font-bold text-xs">
          {badgeNode || '</>'}
        </div>
        <h1 className="font-display font-semibold text-base sm:text-lg text-gray-900 dark:text-gray-100 tracking-tight">
          {title}
        </h1>
      </div>

      {/* Right: Progress Segmented Bar & Controls — Made LARGER as requested */}
      <div className="flex items-center gap-5">
        {/* Step Progress Container */}
        <div className="relative">
          <div className="flex items-center gap-3">
            {/* Clickable Progress Label */}
            <button
              onClick={() => setShowProgressMenu(!showProgressMenu)}
              className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-gray-800 dark:text-gray-200 hover:text-[#21A038] transition-colors cursor-pointer"
            >
              <span>Прогресс занятия</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${showProgressMenu ? 'rotate-180' : ''}`} />
            </button>

            {/* Segmented capsules — Enlarged to h-2.5 w-14/16 as requested */}
            <div className="flex items-center gap-1.5">
              {Array.from({ length: totalSteps }).map((_, index) => {
                const isCompleted = index < currentStep;
                return (
                  <div
                    key={index}
                    className={`h-2.5 w-12 sm:w-16 rounded-full transition-all duration-300 ${
                      isCompleted
                        ? 'bg-[#21A038]'
                        : 'bg-gray-200 dark:bg-gray-800'
                    }`}
                  />
                );
              })}
            </div>

            {/* Text Indicator */}
            <span className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 font-medium whitespace-nowrap">
              {currentStep} из {totalSteps} шагов
            </span>
          </div>

          {/* Progress Breakdown Dropdown */}
          {showProgressMenu && (
            <div className="absolute right-0 top-11 w-80 bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] rounded-2xl shadow-xl p-4 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800 mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                  План занятия
                </span>
                <span className="text-xs font-semibold text-[#21A038]">
                  {Math.round((currentStep / totalSteps) * 100)}% пройдено
                </span>
              </div>

              <div className="space-y-2.5">
                {sessionStepsDetails.map((item) => (
                  <div
                    key={item.step}
                    className={`flex items-start gap-2.5 p-2 rounded-xl text-xs transition-colors ${
                      item.current
                        ? 'bg-[#EAF7EE] dark:bg-[#183124] text-[#12461D] dark:text-[#8FE0A5] font-semibold'
                        : item.done
                        ? 'text-gray-800 dark:text-gray-300'
                        : 'text-gray-400 dark:text-gray-500 opacity-75'
                    }`}
                  >
                    <div className="mt-0.5">
                      {item.done ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#21A038]" />
                      ) : (
                        <Circle className="w-3.5 h-3.5 text-gray-300 dark:border-gray-600" />
                      )}
                    </div>
                    <div className="flex-1">
                      <div>Шаг {item.step}: {item.title}</div>
                      {item.current && (
                        <span className="inline-block mt-0.5 text-[10px] uppercase font-bold text-[#21A038]">
                          Текущий этап
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-[11px] text-gray-400">
                <span>Индивидуальный темп</span>
                <span className="text-[#21A038] font-medium">Шаг 2 из 5</span>
              </div>
            </div>
          )}
        </div>

        {/* Dark/Light mode switcher with Solar Icons */}
        <button
          onClick={onToggleDarkMode}
          className="p-2 rounded-xl text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
          title={isDarkMode ? 'Включить светлую тему' : 'Включить тёмную тему'}
        >
          {isDarkMode ? (
            <SolarIcon name="sun-2-bold" className="w-4 h-4 text-amber-400" />
          ) : (
            <SolarIcon name="moon-bold" className="w-4 h-4 text-gray-600" />
          )}
        </button>
      </div>
    </header>
  );
};
