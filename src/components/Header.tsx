import React, { useState } from 'react';
import { ChevronDown, CheckCircle2, Circle } from 'lucide-react';
import { PublicConcept } from '../api';
import { BrandClock } from './BrandClock';
import { SolarIcon } from './SolarIcon';

const CATALOG_STEPS = ['Решение задачи', 'Применение навыка в новой задаче'];

interface HeaderProps {
  title: string;
  navigationToggle?: React.ReactNode;
  badgeNode?: React.ReactNode;
  totalSteps?: number;
  currentStep?: number;
  isSessionActive: boolean;
  concepts?: PublicConcept[];
  currentConcept?: string | null;
  hintLevel?: number;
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
  hintLevel = 0,
  isDarkMode,
  onToggleDarkMode,
}) => {
  const [showProgressMenu, setShowProgressMenu] = useState(false);

  const isCatalogSession = totalSteps === CATALOG_STEPS.length;
  const normalizedConcepts: PublicConcept[] =
    !isCatalogSession && concepts && concepts.length > 0
      ? [...concepts].sort((a, b) => a.slot - b.slot)
      : Array.from({ length: totalSteps }, (_, idx) => ({
          slot: idx + 1,
          concept_id: null,
          label: isCatalogSession ? CATALOG_STEPS[idx] : `Навык ${idx + 1}`,
          status: isCatalogSession && idx < currentStep ? 'verified' : 'unknown',
        }));

  const safePercent =
    totalSteps > 0 ? Math.round((Math.min(currentStep, totalSteps) / totalSteps) * 100) : 0;

  return (
    <header className="h-14 sm:h-16 shrink-0 border-b border-gray-100 dark:border-[#262C36] bg-white dark:bg-[#12161D] px-2 sm:px-6 flex items-center justify-between gap-1 sm:gap-3 relative select-none">
      {/* Left: Badge + Lesson Title */}
      <div className="flex items-center gap-1 sm:gap-3 min-w-0">
        {navigationToggle}
        <div className="w-8 h-8 rounded-lg bg-[#EAF7EE] dark:bg-[#183124] text-[#21A038] hidden sm:flex items-center justify-center font-mono font-bold text-sm flex-shrink-0">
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
                aria-expanded={showProgressMenu}
                aria-controls="session-progress"
                aria-label={`Прогресс занятия: ${currentStep} из ${totalSteps} шагов`}
                onClick={() => setShowProgressMenu(!showProgressMenu)}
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

              {/* Segmented capsules (7 skills) */}
              <div className="hidden lg:flex items-center gap-1">
                {Array.from({ length: totalSteps }).map((_, index) => {
                  const isCompleted = index < currentStep;
                  return (
                    <div
                      key={index}
                      className={`h-2 w-6 lg:w-7 rounded-full transition-all duration-300 ${
                        isCompleted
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
              <div id="session-progress" className="absolute inset-x-2 top-full sm:inset-x-auto sm:right-0 sm:w-80 max-h-[65dvh] overflow-y-auto bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] rounded-2xl shadow-xl p-4 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800 mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    {isCatalogSession ? 'Этапы занятия' : 'Карта навыков сессии'}
                  </span>
                  <span className="text-xs font-semibold text-[#21A038]">
                    {safePercent}% {isCatalogSession ? 'выполнено' : 'освоено'}
                  </span>
                </div>

                <div className="space-y-2">
                  {normalizedConcepts.map((item) => {
                    const isVerified = item.status === 'verified';
                    const isCurrent = isCatalogSession
                      ? isSessionActive && item.slot === currentStep + 1
                      : currentConcept != null && item.concept_id === currentConcept;

                    return (
                      <div
                        key={item.slot}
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
                          <div className="[overflow-wrap:anywhere]">
                            {item.slot}. {item.label}
                          </div>
                          {isCatalogSession && isVerified && (
                            <span className="text-[10px] text-[#21A038]">Подтверждено</span>
                          )}
                          {isCurrent && !isVerified && (
                            <span className="inline-block mt-0.5 text-[10px] uppercase font-bold text-[#21A038]">
                              Текущий фокус
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-[11px] text-gray-400">
                  {!isCatalogSession && <span>Уровень подсказки: H{hintLevel}</span>}
                  <span className="text-[#21A038] font-medium">
                    {currentStep} из {totalSteps}
                  </span>
                </div>
              </div>
            )}
          </div>

        )}
        <div className="hidden min-[360px]:block"><BrandClock /></div>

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
