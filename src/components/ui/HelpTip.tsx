import React, { useState } from 'react';
import { Icon } from '@iconify/react';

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
        onMouseEnter={() => setIsVisible(true)}
        onMouseLeave={() => setIsVisible(false)}
        onClick={() => setIsVisible(!isVisible)}
        onFocus={() => setIsVisible(true)}
        onBlur={() => setIsVisible(false)}
        className="text-gray-400 hover:text-[#21A038] dark:hover:text-[#4DD076] transition-colors p-0.5 rounded-full focus:outline-none cursor-help"
        aria-label="Подсказка"
      >
        <Icon icon="solar:question-circle-linear" className="w-3.5 h-3.5" />
      </button>

      {isVisible && (
        <span
          role="tooltip"
          className={`absolute z-50 w-56 sm:w-64 p-2.5 rounded-xl bg-gray-900/95 dark:bg-[#1E242E]/95 text-white text-[11px] leading-relaxed shadow-xl border border-white/10 backdrop-blur-md pointer-events-none transition-all duration-150 animate-in fade-in zoom-in-95 ${positionClasses[position]}`}
        >
          {text}
          {/* Subtle triangle arrow */}
          <span className="absolute w-2 h-2 bg-gray-900 dark:bg-[#1E242E] rotate-45 border-r border-b border-white/10 -bottom-1 left-1/2 -translate-x-1/2" />
        </span>
      )}
    </span>
  );
};
