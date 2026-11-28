import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, BarChart2, Info, CheckCircle2 } from 'lucide-react';

interface StepState {
  stepIndex: number;
  left: number;
  right: number;
  mid: number;
  comment: string;
  comparison: string;
  action: string;
  isFound?: boolean;
}

const arrayData = [2, 5, 8, 12, 17, 23, 31];
const targetValue = 17;

const steps: StepState[] = [
  {
    stepIndex: 1,
    left: 0,
    right: 6,
    mid: 3, // index 3 -> value 12
    comment: 'Ищем число 17 в диапазоне [2...31]. Вычисляем середину.',
    comparison: 'Середина массива = 12. Сравниваем: 17 > 12',
    action: 'Число 17 больше 12 → отбрасываем левую половину, сдвигаем левую границу: L = mid + 1',
  },
  {
    stepIndex: 2,
    left: 4, // index 4 -> 17
    right: 6, // index 6 -> 31
    mid: 5, // index 5 -> 23
    comment: 'Новый диапазон поиска: [17, 23, 31]. Вычисляем новую середину.',
    comparison: 'Середина массива = 23. Сравниваем: 17 < 23',
    action: 'Число 17 меньше 23 → отбрасываем правую половину, сдвигаем правую границу: R = mid - 1',
  },
  {
    stepIndex: 3,
    left: 4, // index 4 -> 17
    right: 4, // index 4 -> 17
    mid: 4, // index 4 -> 17
    comment: 'Диапазон сузился до одного элемента: [17].',
    comparison: 'Середина массива = 17. Сравниваем: 17 == 17',
    action: 'Элемент 17 успешно найден на позиции (индекс 4)!',
    isFound: true,
  },
];

export const BinarySearchVisualizer: React.FC = () => {
  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const current = steps[currentStepIdx];

  const handlePrev = () => {
    if (currentStepIdx > 0) setCurrentStepIdx((prev) => prev - 1);
  };

  const handleNext = () => {
    if (currentStepIdx < steps.length - 1) setCurrentStepIdx((prev) => prev + 1);
  };

  return (
    <div className="my-2 bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] rounded-2xl p-4 shadow-sm max-w-xl transition-all">
      {/* Header bar */}
      <div className="flex items-center justify-between pb-3 border-b border-gray-50 dark:border-gray-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-[#EAF7EE] dark:bg-[#153422] text-[#21A038]">
            <BarChart2 className="w-4 h-4" />
          </div>
          <span className="font-semibold text-sm text-gray-900 dark:text-gray-100">
            Визуализация
          </span>
          <span className="text-xs text-gray-400 font-medium ml-1">
            (Шаг {currentStepIdx + 1} из {steps.length})
          </span>
        </div>

        {/* Step controls */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={handlePrev}
            disabled={currentStepIdx === 0}
            className="p-1 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            title="Предыдущий шаг"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={handleNext}
            disabled={currentStepIdx === steps.length - 1}
            className="p-1 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            title="Следующий шаг"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Target indicator */}
      <div className="mt-3 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
        <span>Цель: ищем число <strong className="text-gray-900 dark:text-white font-mono bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded text-xs">{targetValue}</strong></span>
        <span className="font-mono text-[11px] text-gray-400">
          Диапазон: [{current.left}...{current.right}]
        </span>
      </div>

      {/* Array Display matching screenshot */}
      <div className="mt-3 py-2 flex items-center justify-center">
        <div className="flex items-center gap-1.5 sm:gap-2">
          {arrayData.map((val, idx) => {
            const isMid = idx === current.mid;
            const inRange = idx >= current.left && idx <= current.right;
            const isTargetFound = current.isFound && idx === current.mid;

            return (
              <div key={idx} className="flex flex-col items-center">
                <div
                  className={`w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-lg font-mono text-sm font-semibold transition-all duration-200 border ${
                    isTargetFound
                      ? 'bg-emerald-500 text-white border-emerald-600 shadow-sm scale-105'
                      : isMid
                      ? 'bg-[#EAF7EE] text-[#12461D] border-[#21A038] shadow-sm ring-2 ring-[#21A038]/20'
                      : inRange
                      ? 'bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 border-gray-200 dark:border-gray-700 hover:border-gray-300'
                      : 'bg-gray-50 dark:bg-gray-900/60 text-gray-300 dark:text-gray-600 border-dashed border-gray-200 dark:border-gray-800 opacity-40 line-through'
                  }`}
                >
                  {val}
                </div>
                <span className="text-[10px] text-gray-400 mt-1 font-mono">{idx}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Indicator Arrow & Label directly matching screenshot */}
      <div className="mt-1 flex flex-col items-center justify-center">
        <div className="text-[#21A038] font-bold text-sm leading-none animate-bounce">
          ↑
        </div>
        <div className="mt-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs font-medium text-gray-700 dark:text-gray-200 shadow-2xs">
          {current.isFound ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-[#21A038]" />
              <span>Число {targetValue} найдено!</span>
            </>
          ) : (
            <span>Середина массива ({arrayData[current.mid]})</span>
          )}
        </div>
      </div>

      {/* Explanation Footer */}
      <div className="mt-3 p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-100 dark:border-gray-800 text-xs space-y-1">
        <div className="flex items-start gap-1.5 text-gray-700 dark:text-gray-300 font-medium">
          <Info className="w-3.5 h-3.5 text-[#21A038] mt-0.5 flex-shrink-0" />
          <span>{current.comparison}</span>
        </div>
        <p className="text-gray-500 dark:text-gray-400 pl-5 text-[11px] leading-relaxed">
          {current.action}
        </p>
      </div>
    </div>
  );
};
