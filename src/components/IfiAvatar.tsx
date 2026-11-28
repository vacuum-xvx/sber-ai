import React, { useState } from 'react';

interface IfiAvatarProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const IfiAvatar: React.FC<IfiAvatarProps> = ({
  className = '',
  size = 'md',
}) => {
  const [isBlushing, setIsBlushing] = useState(false);
  const [hearts, setHearts] = useState<{ id: number; x: number }[]>([]);

  const sizeClasses = {
    sm: 'w-8 h-8',
    md: 'w-11 h-11',
    lg: 'w-14 h-14',
  };

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsBlushing(true);

    // Spawn cute floating heart/sparkle
    const newId = Date.now();
    setHearts((prev) => [...prev, { id: newId, x: Math.random() * 20 - 10 }]);

    setTimeout(() => {
      setIsBlushing(false);
    }, 1400);

    setTimeout(() => {
      setHearts((prev) => prev.filter((h) => h.id !== newId));
    }, 1600);
  };

  return (
    <div className="relative inline-block select-none">
      {/* Floating Blush Heart on Click */}
      {hearts.map((h) => (
        <span
          key={h.id}
          className="absolute -top-4 left-1/2 -translate-x-1/2 text-rose-500 font-bold text-xs pointer-events-none animate-float-up z-20"
          style={{ transform: `translateX(${h.x}px)` }}
        >
          ♥
        </span>
      ))}

      {/* Main Avatar Button */}
      <button
        type="button"
        onClick={handleClick}
        title="Погладить ИФИ :3"
        className={`relative ${sizeClasses[size]} rounded-full overflow-hidden flex-shrink-0 shadow-sm ring-2 ${
          isBlushing ? 'ring-rose-400/80 shadow-rose-200' : 'ring-[#21A038]/30'
        } bg-[#E2F7E7] dark:bg-[#161B22] cursor-pointer transition-all duration-200 group hover:scale-105 active:scale-95 ${className}`}
      >
        {/* Mascot Photo with Ear Wiggle Keyframe Animation */}
        <img
          src="/assets/ifi-avatar.png"
          alt="Маскот ИФИ"
          className={`w-full h-full object-cover scale-110 pointer-events-none transition-transform duration-200 ${
            isBlushing ? 'animate-ear-wiggle' : 'group-hover:scale-115'
          }`}
        />

        {/* Cute Blushing Cheeks Overlay (Смущение при клике!) */}
        {isBlushing && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-between px-2 pt-3 z-10 transition-opacity duration-300">
            {/* Left cheek blush */}
            <div className="w-2.5 h-1.5 rounded-full bg-rose-400/70 blur-[1px] animate-pulse" />
            {/* Right cheek blush */}
            <div className="w-2.5 h-1.5 rounded-full bg-rose-400/70 blur-[1px] animate-pulse" />
          </div>
        )}
      </button>
    </div>
  );
};
