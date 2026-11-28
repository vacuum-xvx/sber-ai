import React, { useState } from 'react';
import { CircleHelp } from 'lucide-react';

interface HelpTipProps {
  text: string;
  className?: string;
  position?: 'top' | 'bottom' | 'left' | 'right';
}

export const HelpTip: React.FC<HelpTipProps> = ({
  text,
  className = '',
  position = 'top',
}) => {
  const [isVisible, setIsVisible] = useState(false);

  const positionClasses = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2',
  };

  return (
    <span className={`relative inline-flex items-center align-middle ${className}`}>
      <button
        type="button"
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse') setIsVisible(true);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === 'mouse') setIsVisible(false);
        }}
        onClick={(event) => {
          if (event.detail === 0 || !window.matchMedia('(hover: hover)').matches) {
            setIsVisible((visible) => !visible);
          }
        }}
        onFocus={(event) => {
          if (event.currentTarget.matches(':focus-visible')) setIsVisible(true);
        }}
        onBlur={() => setIsVisible(false)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setIsVisible(false);
        }}
        className="grid size-6 shrink-0 place-items-center rounded-full text-gray-500 transition-colors hover:text-[#21A038] dark:text-gray-400 dark:hover:text-[#4DD076] cursor-help"
        aria-label="Подсказка"
        aria-expanded={isVisible}
      >
        <CircleHelp className="size-4" aria-hidden="true" />
      </button>

      {isVisible && (
        <span
          role="tooltip"
          className={`help-tip absolute z-50 w-56 sm:w-64 p-3 rounded-xl bg-gray-900 dark:bg-[#1E242E] text-white text-xs leading-relaxed shadow-xl border border-white/10 pointer-events-none ${positionClasses[position]}`}
        >
          {text}
        </span>
      )}
    </span>
  );
};
