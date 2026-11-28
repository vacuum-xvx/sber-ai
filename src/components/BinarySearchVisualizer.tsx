import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, CheckCircle2, Info } from 'lucide-react';
import { SolarIcon } from './SolarIcon';

interface StepState {
  stepIndex: number;
  left: number;
  right: number;
  mid: number;
  actionText: string;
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
    actionText: '17 > 12 → число больше середины, отбрасываем левую часть и сдвигаем границу: L = 4',
  },
  {
    stepIndex: 2,
    left: 4, // index 4 -> 17
    right: 6, // index 6 -> 31
    mid: 5, // index 5 -> 23
    actionText: '17 < 23 → число меньше середины, отбрасываем правую часть и сдвигаем границу: R = 4',
  },
  {
    stepIndex: 3,
    left: 4, // index 4 -> 17
    right: 4, // index 4 -> 17
    mid: 4, // index 4 -> 17
    actionText: 'arr[4] = 17 совпало с целью. Элемент успешно найден за 3 шага!',
    isFound: true,
  },
];

interface BinarySearchVisualizerProps {
  externalStep?: number;
}

export const BinarySearchVisualizer: React.FC<BinarySearchVisualizerProps> = ({ externalStep }) => {
  const [currentStepIdx, setCurrentStepIdx] = useState(0);

  useEffect(() => {
    if (typeof externalStep === 'number' && externalStep >= 0 && externalStep < steps.length) {
      setCurrentStepIdx(externalStep);
    }
  }, [externalStep]);

  const current = steps[currentStepIdx];

  const handlePrev = () => {
    if (currentStepIdx > 0) setCurrentStepIdx((prev) => prev - 1);
  };

  const handleNext = () => {
    if (currentStepIdx < steps.length - 1) setCurrentStepIdx((prev) => prev + 1);
  };

  const handleReset = () => {
    setCurrentStepIdx(0);
  };

  return (
    <div className="my-2 bg-white dark:bg-[#161B22] border border-gray-200 dark:border-[#262C36] rounded-2xl p-4 sm:p-5 shadow-xs w-full max-w-xl transition-all select-none">
      {/* Header Bar */}
      <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-[#EAF7EE] dark:bg-[#153422] text-[#21A038]">
            <SolarIcon name="chart-square-bold" className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-semibold text-xs sm:text-sm text-gray-900 dark:text-gray-100">
              Визуализация
            </h4>
          </div>
          <span className="text-xs text-gray-400 font-medium">
            (Шаг {currentStepIdx + 1} из {steps.length})
          </span>
        </div>

        {/* Step Controls */}
        <div className="flex items-center gap-1">
          <button
            onClick={handleReset}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
            title="Сбросить к началу"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handlePrev}
            disabled={currentStepIdx === 0}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
            title="Назад"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={handleNext}
            disabled={currentStepIdx === steps.length - 1}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
            title="Вперед"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Target & Active Range */}
      <div className="mt-3 flex items-center justify-between text-xs text-gray-600 dark:text-gray-300">
        <span className="flex items-center gap-1.5 font-medium">
          <span>Цель:</span>
          <span className="font-mono font-bold text-gray-900 dark:text-white bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded text-xs border border-gray-200 dark:border-gray-700">
            {targetValue}
          </span>
        </span>
        <span className="font-mono text-xs text-gray-400">
          Диапазон: [{current.left}...{current.right}]
        </span>
      </div>

      {/* Array Elements Grid — Clean, ZERO overlap */}
      <div className="mt-4 pb-12 relative flex justify-center">
        <div className="flex items-start gap-1.5 sm:gap-2">
          {arrayData.map((val, idx) => {
            const isMid = idx === current.mid;
            const inRange = idx >= current.left && idx <= current.right;
            const isFound = current.isFound && idx === current.mid;

            return (
              <div key={idx} className="flex flex-col items-center relative">
                {/* Element Box */}
                <div
                  className={`w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl font-mono text-sm font-semibold transition-all duration-200 border ${
                    isFound
                      ? 'bg-[#21A038] text-white border-[#1b852e] shadow-md shadow-[#21A038]/30 scale-105'
                      : isMid
                      ? 'bg-[#EAF7EE] text-[#12461D] dark:text-[#8FE0A5] border-[#21A038] shadow-sm ring-2 ring-[#21A038]/30 scale-105'
                      : inRange
                      ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 border-gray-300 dark:border-gray-600'
                      : 'bg-gray-100/60 dark:bg-gray-900/40 text-gray-400 dark:text-gray-600 border-gray-200/50 dark:border-gray-800/50 opacity-35'
                  }`}
                >
                  {val}
                </div>

                {/* Index Number */}
                <span className="text-[10px] text-gray-400 mt-1 font-mono">
                  {idx}
                </span>

                {/* Arrow and Indicator Pill strictly under this specific mid column! */}
                {isMid && (
                  <div className="absolute top-[46px] left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none z-10 w-max pt-1">
                    <span className="text-[#21A038] font-bold text-sm leading-none animate-bounce">
                      ↑
                    </span>
                    <span className="mt-1 px-2.5 py-0.5 rounded-full bg-[#EAF7EE] dark:bg-[#153422] text-[#12461D] dark:text-[#8FE0A5] text-[10px] font-bold border border-[#21A038]/30 shadow-xs whitespace-nowrap">
                      {isFound ? `Найдено: ${val}` : `Середина (${val})`}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Clean Single-Sentence Explanation (NO verbose overload) */}
      <div className="mt-2 p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-100 dark:border-gray-800 flex items-start gap-2 text-xs text-gray-700 dark:text-gray-300">
        <Info className="w-3.5 h-3.5 text-[#21A038] mt-0.5 flex-shrink-0" />
        <span className="leading-relaxed">
          {current.actionText}
        </span>
      </div>
    </div>
  );
};
