import React, { useId, useState } from 'react';
import { ChevronDown, CheckCircle2, Circle } from 'lucide-react';
import { PublicConcept } from '../api';
import { BrandClock } from './BrandClock';
import { SolarIcon } from './SolarIcon';

// Slot order follows the public binary-search progress projection.
const binarySearchQuestions = [
  'Что можно заметить в расположении элементов?',
  'Какие позиции ещё могут содержать искомое значение?',
  'С какой позиции ты начнёшь проверку и почему?',
  'Что результат сравнения говорит о возможном положении цели?',
  'Какие позиции после проверки ещё стоит рассмотреть и почему?',
  'По какому признаку ты поймёшь, что поиск можно закончить?',
  'Как бы ты проверил своё рассуждение на необычном примере?',
];

const exerciseSteps = [
  {
    question: 'Что уже известно из условия и как ты обоснуешь первый шаг?',
    learned: 'Обоснование решения исходной задачи',
  },
  {
    question: 'Как ты проверишь свой подход на похожей задаче с изменённым условием?',
    learned: 'Применение подхода в изменённом условии',
  },
];

interface HeaderProps {
  title: string;
  navigationToggle?: React.ReactNode;
  badgeNode?: React.ReactNode;
  totalSteps?: number;
  currentStep?: number;
  isSessionActive: boolean;
  concepts?: PublicConcept[];
  currentConcept?: string | null;
  taskTitle: string;
  onReturnToTask: () => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  navigationToggle,
  badgeNode,
  totalSteps = 7,
  currentStep = 0,
  isSessionActive,
  concepts,
  currentConcept,
  taskTitle,
  onReturnToTask,
  isDarkMode,
  onToggleDarkMode,
}) => {
  const [showProgressMenu, setShowProgressMenu] = useState(false);

  const progressMenuId = useId();
  const isCatalogSession = totalSteps === exerciseSteps.length;
  const steps = Array.from({ length: totalSteps }, (_, index) => {
    const slot = index + 1;
    const concept = concepts?.find((item) => item.slot === slot);
    const exercise = isCatalogSession ? exerciseSteps[index] : undefined;
    const isVerified = concept ? concept.status === 'verified' : slot <= currentStep;

    return {
      slot,
      isVerified,
      isCurrent: isCatalogSession
        ? isSessionActive && slot === currentStep + 1
        : concept?.concept_id != null && concept.concept_id === currentConcept,
      text: isVerified
        ? concept?.label ?? exercise?.learned ?? 'Шаг подтверждён'
        : exercise?.question ?? binarySearchQuestions[index] ?? 'Как ты обоснуешь следующий шаг?',
    };
  });

  const safePercent =
    totalSteps > 0 ? Math.round((Math.min(currentStep, totalSteps) / totalSteps) * 100) : 0;

  return (
    <header className="h-14 sm:h-16 shrink-0 border-b border-gray-100 dark:border-[#262C36] bg-white dark:bg-[#12161D] px-2 sm:px-6 flex items-center justify-between gap-1 sm:gap-3 relative select-none">
      {/* Left: Badge + Lesson Title */}
      <div className="flex items-center gap-1 sm:gap-3 min-w-0">
        {navigationToggle}
        <div className="hidden sm:flex w-8 h-8 rounded-lg bg-[#EAF7EE] dark:bg-[#183124] text-[#21A038] items-center justify-center font-mono font-bold text-sm flex-shrink-0">
          {badgeNode || '</>'}
        </div>
        <h1 className="font-display font-bold text-base sm:text-xl text-gray-900 dark:text-gray-100 truncate">
          {title}
        </h1>
      </div>

      {/* Right: Progress Segmented Bar & Controls */}
      <div className="flex shrink-0 items-center gap-1 sm:gap-3">
        {totalSteps > 0 && (
          <div className="sm:relative">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowProgressMenu((open) => !open)}
                aria-label={`Прогресс занятия: ${currentStep} из ${totalSteps} шагов`}
                aria-expanded={showProgressMenu}
                aria-controls={showProgressMenu ? progressMenuId : undefined}
                className="flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:text-[#21A038] transition-colors cursor-pointer"
              >
                <span className="lg:hidden tabular-nums">{currentStep}/{totalSteps}</span>
                <span className="hidden lg:inline">Прогресс занятия</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    showProgressMenu ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <div className="hidden lg:flex items-center gap-1">
                {steps.map(({ slot, isVerified }) => {
                  return (
                    <div
                      key={slot}
                      className={`h-2 w-6 lg:w-7 rounded-full transition-all duration-300 ${
                        isVerified
                          ? 'bg-[#21A038]'
                          : 'bg-gray-200 dark:bg-gray-800'
                      }`}
                    />
                  );
                })}
              </div>

              <span className="hidden xl:inline text-xs text-gray-500 dark:text-gray-400 font-medium whitespace-nowrap">
                {currentStep} из {totalSteps} шагов
              </span>
            </div>

            {showProgressMenu && (
              <div id={progressMenuId} className="absolute inset-x-2 top-full sm:inset-x-auto sm:right-0 sm:w-80 max-h-[75dvh] overflow-y-auto bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] rounded-2xl shadow-xl p-4 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800 mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    {isCatalogSession ? 'Этапы занятия' : 'Карта навыков сессии'}
                  </span>
                  <span className="text-xs font-semibold text-[#21A038]">
                    {safePercent}% {isCatalogSession ? 'выполнено' : 'освоено'}
                  </span>
                </div>

                <p className="mb-2 text-xs font-medium text-gray-600 dark:text-gray-300">{taskTitle}</p>
                <ol className="space-y-1">
                  {steps.map(({ slot, isVerified, isCurrent, text }) => (
                    <li
                      key={slot}
                      aria-current={isCurrent && !isVerified ? 'step' : undefined}
                      className={`flex items-start gap-2.5 p-2 rounded-xl text-xs transition-colors ${
                        isVerified
                          ? 'bg-[#EAF7EE] dark:bg-[#183124] text-[#12461D] dark:text-[#8FE0A5] font-semibold'
                          : isCurrent
                          ? 'bg-gray-50 dark:bg-gray-800/80 text-gray-900 dark:text-gray-100 font-medium border border-[#21A038]/30'
                          : 'text-gray-500 dark:text-gray-400'
                      }`}
                    >
                      <div className="mt-0.5">
                        {isVerified ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#21A038]" />
                        ) : (
                          <Circle className="w-3.5 h-3.5 text-gray-300 dark:text-gray-600" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="leading-relaxed [overflow-wrap:anywhere]">
                          <span className="font-semibold">{slot}. </span>
                          {isVerified ? `Освоено: ${text}` : text}
                        </div>
                        {isCurrent && !isVerified && (
                          <span className="inline-block mt-0.5 text-[10px] uppercase font-bold text-[#21A038]">
                            Текущий фокус
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>

                <div className="mt-3 border-t border-gray-100 pt-3 dark:border-gray-800">
                  <button
                    type="button"
                    onClick={() => {
                      setShowProgressMenu(false);
                      onReturnToTask();
                    }}
                    className="w-full rounded-xl bg-[#21A038] px-3 py-2 text-sm font-semibold text-white hover:bg-[#1a832d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#21A038]"
                  >
                    Вернуться к задаче
                  </button>
                </div>
              </div>
            )}
          </div>

        )}
        <div className="hidden min-[420px]:block"><BrandClock /></div>

        {/* Dark/Light mode switcher */}
        <button
          type="button"
          onClick={onToggleDarkMode}
          className="grid size-11 place-items-center rounded-xl text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
          title={isDarkMode ? 'Включить светлую тему' : 'Включить тёмную тему (Nova Dark)'}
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
