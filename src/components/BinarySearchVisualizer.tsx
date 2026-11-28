import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, CheckCircle2, Info } from 'lucide-react';
import { MathDisplay } from './MathDisplay';
import { SolarIcon } from './SolarIcon';

interface StepState {
  stepIndex: number;
  title: string;
  left: number;
  right: number;
  mid: number;
  formula: string;
  comparisonLatex: string;
  explanation: string;
  actionLatex: string;
  isFound?: boolean;
}

const arrayData = [2, 5, 8, 12, 17, 23, 31];
const targetValue = 17;

const steps: StepState[] = [
  {
    stepIndex: 1,
    title: 'Начало поиска: вычисляем середину всего массива',
    left: 0,
    right: 6,
    mid: 3, // index 3 -> value 12
    formula: 'mid = \\left\\lfloor \\frac{0 + 6}{2} \\right\\rfloor = 3',
    comparisonLatex: '17 > 12',
    explanation: 'Ищем 17 в диапазоне индексов [0...6]. Значение в середине: arr[3] = 12.',
    actionLatex: '17 > 12 \\implies \\text{число гарантированно справа. Сдвигаем левую границу: } L = mid + 1 = 4',
  },
  {
    stepIndex: 2,
    title: 'Сужение диапазона: поиск в правой половине',
    left: 4, // index 4 -> 17
    right: 6, // index 6 -> 31
    mid: 5, // index 5 -> 23
    formula: 'mid = \\left\\lfloor \\frac{4 + 6}{2} \\right\\rfloor = 5',
    comparisonLatex: '17 < 23',
    explanation: 'Новый диапазон индексов [4...6]: элементы [17, 23, 31]. Новая середина: arr[5] = 23.',
    actionLatex: '17 < 23 \\implies \\text{число левее середины. Сдвигаем правую границу: } R = mid - 1 = 4',
  },
  {
    stepIndex: 3,
    title: 'Финал: границы сошлись на искомом элементе',
    left: 4, // index 4 -> 17
    right: 4, // index 4 -> 17
    mid: 4, // index 4 -> 17
    formula: 'mid = \\left\\lfloor \\frac{4 + 4}{2} \\right\\rfloor = 4',
    comparisonLatex: '17 = 17',
    explanation: 'Диапазон сузился до одного элемента: arr[4] = 17. Элемент совпал с искомым!',
    actionLatex: '17 = arr[4] \\implies \\text{Элемент успешно найден на позиции 4!}',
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
    <div className="my-2 bg-white dark:bg-[#161B22] border border-gray-200 dark:border-[#262C36] rounded-2xl p-4 sm:p-5 shadow-sm max-w-xl transition-all select-none">
      {/* Header bar with Solar icon and Step Controls */}
      <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-[#EAF7EE] dark:bg-[#153422] text-[#21A038]">
            <SolarIcon name="chart-square-bold" className="w-4 h-4" />
          </div>
          <div>
            <span className="font-semibold text-sm text-gray-900 dark:text-gray-100">
              Пошаговая визуализация
            </span>
            <span className="text-xs text-gray-400 font-medium ml-2">
              (Шаг {currentStepIdx + 1} из {steps.length})
            </span>
          </div>
        </div>

        {/* Controls: Reset, Prev, Next */}
        <div className="flex items-center gap-1">
          <button
            onClick={handleReset}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            title="Сбросить к началу (Шаг 1)"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handlePrev}
            disabled={currentStepIdx === 0}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            title="Предыдущий шаг"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={handleNext}
            disabled={currentStepIdx === steps.length - 1}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            title="Следующий шаг"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Target & Current Search Window Indicators */}
      <div className="mt-3 flex items-center justify-between text-xs text-gray-600 dark:text-gray-300">
        <span className="flex items-center gap-1.5 font-medium">
          <span>Цель: ищем число</span>
          <span className="font-mono font-bold text-gray-900 dark:text-white bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-md text-xs border border-gray-200 dark:border-gray-700">
            {targetValue}
          </span>
        </span>
        <span className="font-mono text-xs text-gray-500 bg-gray-50 dark:bg-gray-800/60 px-2 py-0.5 rounded-md border border-gray-100 dark:border-gray-700">
          Активный диапазон: [{current.left}...{current.right}]
        </span>
      </div>

      {/* Array Elements Grid with Clean High-Contrast States (NO confusing strike-throughs) */}
      <div className="mt-4 pt-1 pb-2 flex flex-col items-center justify-center">
        <div className="flex items-center gap-1.5 sm:gap-2">
          {arrayData.map((val, idx) => {
            const isMid = idx === current.mid;
            const isLeft = idx === current.left;
            const isRight = idx === current.right;
            const inRange = idx >= current.left && idx <= current.right;
            const isFound = current.isFound && idx === current.mid;

            return (
              <div key={idx} className="flex flex-col items-center">
                {/* Element Box */}
                <div
                  className={`w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl font-mono text-sm font-semibold transition-all duration-300 border ${
                    isFound
                      ? 'bg-[#21A038] text-white border-[#1b852e] shadow-md shadow-[#21A038]/30 scale-105'
                      : isMid
                      ? 'bg-[#EAF7EE] text-[#12461D] dark:text-[#8FE0A5] border-[#21A038] shadow-sm ring-2 ring-[#21A038]/30 scale-105'
                      : inRange
                      ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 border-gray-300 dark:border-gray-600 shadow-2xs'
                      : 'bg-gray-100/60 dark:bg-gray-900/40 text-gray-400 dark:text-gray-600 border-gray-200/60 dark:border-gray-800/60 opacity-35'
                  }`}
                >
                  {val}
                </div>

                {/* Index label */}
                <span className="text-[10px] text-gray-400 mt-1 font-mono">
                  {idx}
                </span>

                {/* Boundary & Mid Tag Flags */}
                <div className="h-4 mt-0.5 flex items-center justify-center">
                  {isFound ? (
                    <span className="text-[9px] font-bold text-[#21A038] bg-emerald-50 dark:bg-emerald-950/60 px-1 rounded">
                      Цель!
                    </span>
                  ) : isMid ? (
                    <span className="text-[9px] font-bold text-[#21A038] bg-[#EAF7EE] dark:bg-[#153422] px-1 rounded">
                      Mid
                    </span>
                  ) : isLeft && isRight ? (
                    <span className="text-[9px] font-bold text-blue-600 px-1 rounded">
                      L=R
                    </span>
                  ) : isLeft ? (
                    <span className="text-[9px] font-bold text-blue-500 px-1 rounded">
                      L
                    </span>
                  ) : isRight ? (
                    <span className="text-[9px] font-bold text-amber-500 px-1 rounded">
                      R
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mid Indicator Tag */}
      <div className="flex flex-col items-center justify-center">
        <div className="text-[#21A038] font-bold text-sm leading-none animate-bounce">
          ↑
        </div>
        <div className="mt-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-800 dark:text-gray-200 shadow-2xs">
          {current.isFound ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-[#21A038]" />
              <span>Элемент {targetValue} успешно найден на индексе {current.mid}!</span>
            </>
          ) : (
            <span>Середина массива: arr[{current.mid}] = {arrayData[current.mid]}</span>
          )}
        </div>
      </div>

      {/* Mathematical Calculation Breakdown (Using KaTeX LaTeX) */}
      <div className="mt-3.5 p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/70 dark:border-gray-800 text-xs space-y-2">
        {/* Step description */}
        <div className="font-semibold text-gray-900 dark:text-white flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-[#21A038] flex-shrink-0" />
          <span>{current.title}</span>
        </div>

        {/* Formula calculation */}
        <div className="flex items-center gap-2 text-xs bg-white dark:bg-gray-900 p-2 rounded-lg border border-gray-200/60 dark:border-gray-700">
          <span className="text-gray-500 font-medium">Расчет индекса:</span>
          <MathDisplay math={current.formula} inline={true} />
        </div>

        {/* Comparison and Result */}
        <div className="flex flex-col gap-1 text-[11px] text-gray-600 dark:text-gray-300 pl-1">
          <div className="flex items-center gap-2">
            <span className="font-medium text-gray-700 dark:text-gray-200">Сравнение:</span>
            <MathDisplay math={current.comparisonLatex} inline={true} />
          </div>
          <div className="text-gray-700 dark:text-gray-300 mt-0.5 leading-relaxed">
            <MathDisplay math={current.actionLatex} inline={true} />
          </div>
        </div>
      </div>
    </div>
  );
};
