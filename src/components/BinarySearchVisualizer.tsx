import React, { useState, useEffect } from 'react';
import { BarChart2, RotateCcw, Crosshair } from 'lucide-react';
import { SessionStatus } from '../api';

export interface BinarySearchVisualizerProps {
  array: number[];
  target: number;
  status?: SessionStatus;
}

export const BinarySearchVisualizer: React.FC<BinarySearchVisualizerProps> = ({
  array,
  target,
  status = 'active',
}) => {
  const maxIndex = Math.max(0, array.length - 1);
  const [left, setLeft] = useState<number>(0);
  const [right, setRight] = useState<number>(maxIndex);
  const [probedIndex, setProbedIndex] = useState<number | null>(null);

  // Reset exploration boundaries whenever task array or target changes
  useEffect(() => {
    setLeft(0);
    setRight(Math.max(0, array.length - 1));
    setProbedIndex(null);
  }, [array, target]);

  const handleReset = () => {
    setLeft(0);
    setRight(maxIndex);
    setProbedIndex(null);
  };

  const isCompact = array.length > 9;
  const isIntervalEmpty = array.length === 0 || left > right;

  return (
    <div className="bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] rounded-2xl p-3.5 sm:p-4 shadow-2xs transition-all">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-gray-100 dark:border-gray-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-[#EAF7EE] dark:bg-[#153422] text-[#21A038]">
            <BarChart2 className="w-4 h-4" />
          </div>
          <div>
            <span className="font-semibold text-xs sm:text-sm text-gray-900 dark:text-gray-100">
              Песочница массива
            </span>
            <span className="ml-2 text-[11px] px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 font-medium">
              {status === 'completed'
                ? 'Завершено'
                : status === 'paused'
                ? 'Пауза'
                : 'Исследование'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReset}
          disabled={array.length === 0 || (left === 0 && right === maxIndex && probedIndex === null)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-800 hover:bg-[#EAF7EE] hover:text-[#21A038] dark:hover:bg-[#183124] dark:hover:text-[#8FE0A5] border border-gray-200 dark:border-gray-700 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
          title="Сбросить границы исследования к полному массиву"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Сбросить [0..{maxIndex}]</span>
        </button>
      </div>

      {/* Target & Current student-controlled L..R readout */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
        <span>
          Искомая цель:{' '}
          <strong className="text-gray-900 dark:text-white font-mono bg-[#EAF7EE] dark:bg-[#153422] text-[#12461D] dark:text-[#8FE0A5] px-2 py-0.5 rounded-md border border-[#21A038]/30">
            {target}
          </strong>
        </span>
        <span className="font-mono text-[11px] text-gray-500 dark:text-gray-400">
          Границы: L = <strong className="text-gray-800 dark:text-gray-200">{left}</strong>, R ={' '}
          <strong className="text-gray-800 dark:text-gray-200">{right}</strong>
        </span>
      </div>

      {/* Interactive Array Cells */}
      {array.length === 0 ? (
        <div className="my-4 py-4 text-center text-xs text-gray-400 border border-dashed border-gray-200 dark:border-gray-800 rounded-xl">
          В этой задаче передан пустой массив []
        </div>
      ) : (
        <div className="mt-3 py-1.5 flex flex-wrap items-start justify-center gap-1.5 sm:gap-2">
          {array.map((val, idx) => {
            const inRange = !isIntervalEmpty && idx >= left && idx <= right;
            const isProbed = probedIndex === idx;
            const isLeft = idx === left;
            const isRight = idx === right;

            return (
              <div key={idx} className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => setProbedIndex((prev) => (prev === idx ? null : idx))}
                  aria-label={`Индекс ${idx}, значение ${val}`}
                  aria-pressed={isProbed}
                  className={`${
                    isCompact
                      ? 'min-w-[2rem] h-8 px-1.5 text-xs'
                      : 'min-w-[2.25rem] sm:min-w-[2.5rem] h-9 sm:h-10 px-2 text-xs sm:text-sm'
                  } flex items-center justify-center rounded-lg font-mono font-semibold transition-all duration-150 border cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#21A038]/40 ${
                    isProbed
                      ? 'bg-[#EAF7EE] dark:bg-[#153422] text-[#12461D] dark:text-[#8FE0A5] border-[#21A038] ring-2 ring-[#21A038]/30 scale-105 shadow-xs'
                      : inRange
                      ? 'bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 border-gray-200 dark:border-gray-700 hover:border-[#21A038]/60'
                      : 'bg-gray-50 dark:bg-gray-900/50 text-gray-400 dark:text-gray-600 border-dashed border-gray-200 dark:border-gray-800 opacity-45'
                  }`}
                >
                  {val}
                </button>
                <span className="text-[10px] text-gray-400 mt-1 font-mono leading-none">
                  {idx}
                </span>
                <span className="h-3.5 mt-0.5 text-[9px] font-mono font-bold text-[#21A038] leading-none">
                  {isLeft && isRight ? 'L·R' : isLeft ? 'L' : isRight ? 'R' : ''}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Student Manual Controls for L and R */}
      {array.length > 0 && (
        <div className="mt-2 pt-2.5 border-t border-gray-100 dark:border-gray-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 mr-0.5">
              Левая:
            </span>
            <button
              type="button"
              onClick={() => setLeft((prev) => Math.max(0, prev - 1))}
              disabled={left <= 0}
              className="px-2 py-1 rounded-md text-xs font-mono font-semibold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-[#EAF7EE] hover:text-[#21A038] dark:hover:bg-[#183124] dark:hover:text-[#8FE0A5] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
              title="Сдвинуть левую границу L влево"
            >
              L-
            </button>
            <button
              type="button"
              onClick={() => setLeft((prev) => Math.min(maxIndex + 1, prev + 1))}
              disabled={left > maxIndex}
              className="px-2 py-1 rounded-md text-xs font-mono font-semibold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-[#EAF7EE] hover:text-[#21A038] dark:hover:bg-[#183124] dark:hover:text-[#8FE0A5] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
              title="Сдвинуть левую границу L вправо"
            >
              L+
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 mr-0.5">
              Правая:
            </span>
            <button
              type="button"
              onClick={() => setRight((prev) => Math.max(-1, prev - 1))}
              disabled={right < 0}
              className="px-2 py-1 rounded-md text-xs font-mono font-semibold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-[#EAF7EE] hover:text-[#21A038] dark:hover:bg-[#183124] dark:hover:text-[#8FE0A5] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
              title="Сдвинуть правую границу R влево"
            >
              R-
            </button>
            <button
              type="button"
              onClick={() => setRight((prev) => Math.min(maxIndex, prev + 1))}
              disabled={right >= maxIndex}
              className="px-2 py-1 rounded-md text-xs font-mono font-semibold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-[#EAF7EE] hover:text-[#21A038] dark:hover:bg-[#183124] dark:hover:text-[#8FE0A5] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
              title="Сдвинуть правую границу R вправо"
            >
              R+
            </button>
          </div>
        </div>
      )}

      {/* Neutral Sandbox Observation Bar (Zero formulas, zero solution spoilers) */}
      <div className="mt-2.5 p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-100 dark:border-gray-800 text-[11px] text-gray-600 dark:text-gray-300 flex items-center gap-2">
        <Crosshair className="w-3.5 h-3.5 text-[#21A038] flex-shrink-0" />
        {isIntervalEmpty && array.length > 0 ? (
          <span>
            Выбранный интервал пуст (<span className="font-mono">L &gt; R</span>). Нажми «Сбросить», чтобы вернуться к полному диапазону.
          </span>
        ) : probedIndex !== null && probedIndex < array.length ? (
          <span>
            Выбран индекс <strong className="font-mono text-gray-900 dark:text-white">{probedIndex}</strong>: значение элемента равно{' '}
            <strong className="font-mono text-[#21A038]">{array[probedIndex]}</strong>.
          </span>
        ) : (
          <span>
            Кликни по любой ячейке, чтобы подсветить проверяемый индекс, и двигай границы <span className="font-mono">L</span> и <span className="font-mono">R</span> самостоятельно.
          </span>
        )}
      </div>
    </div>
  );
};
