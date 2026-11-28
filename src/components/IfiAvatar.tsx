import React, { useState, useEffect } from 'react';

interface IfiAvatarProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  isHappyTrigger?: boolean;
}

export const IfiAvatar: React.FC<IfiAvatarProps> = ({
  className = '',
  size = 'md',
  isHappyTrigger = false,
}) => {
  const [isBlushing, setIsBlushing] = useState(false);
  const [particles, setParticles] = useState<{ id: number; symbol: string; x: number }[]>([]);

  const sizeClasses = {
    sm: 'w-8 h-8',
    md: 'w-11 h-11',
    lg: 'w-14 h-14',
    xl: 'w-16 h-16',
  };

  const triggerReaction = () => {
    setIsBlushing(true);

    // Spawn cute floating hearts and sparkles
    const newId = Date.now();
    const symbols = ['♥', '✨', '♥', '★'];
    const newParticles = [
      { id: newId + 1, symbol: '♥', x: -12 },
      { id: newId + 2, symbol: '✨', x: 12 },
    ];
    setParticles((prev) => [...prev, ...newParticles]);

    setTimeout(() => {
      setIsBlushing(false);
    }, 1500);

    setTimeout(() => {
      setParticles((prev) => prev.filter((p) => p.id !== newId + 1 && p.id !== newId + 2));
    }, 1700);
  };

  useEffect(() => {
    if (isHappyTrigger) {
      triggerReaction();
    }
  }, [isHappyTrigger]);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    triggerReaction();
  };

  return (
    <div className="relative inline-block select-none">
      {/* Floating Blush Particles on Click / Trigger */}
      {particles.map((p) => (
        <span
          key={p.id}
          className="absolute -top-4 left-1/2 text-rose-500 font-bold text-xs pointer-events-none animate-float-up z-20"
          style={{ transform: `translateX(${p.x}px)` }}
        >
          {p.symbol}
        </span>
      ))}

      {/* Main Avatar Button */}
      <button
        type="button"
        onClick={handleClick}
        title="Погладить ИФИ :3 (нажми, чтобы порадовать!)"
        className={`relative ${sizeClasses[size]} rounded-full overflow-hidden flex-shrink-0 shadow-sm ring-2 ${
          isBlushing ? 'ring-rose-400 shadow-rose-300/50 scale-105' : 'ring-[#21A038]/30'
        } bg-[#E2F7E7] dark:bg-[#161B22] cursor-pointer transition-all duration-300 group hover:scale-105 active:scale-95 ${className}`}
      >
        {/* Mascot Photo with Dynamic Ear Wiggle Animation */}
        <img
          src="/assets/ifi-avatar.png"
          alt="Маскот ИФИ"
          className={`w-full h-full object-cover scale-110 pointer-events-none transition-transform duration-200 ${
            isBlushing ? 'animate-ear-wiggle-pro' : 'group-hover:scale-115'
          }`}
        />

        {/* Cute Blushing Cheeks Overlay — Strictly Positioned Right Under the Eyes */}
        {isBlushing && (
          <div className="absolute inset-0 pointer-events-none z-10 transition-opacity duration-300">
            {/* Left cheek blush — exactly below left eye (y: 56%, x: 30%) */}
            <div 
              className="absolute w-3 h-1.5 rounded-full bg-rose-400/85 blur-[0.8px] animate-pulse"
              style={{ top: '56%', left: '26%', transform: 'rotate(-6deg)' }}
            />
            {/* Right cheek blush — exactly below right eye (y: 56%, x: 70%) */}
            <div 
              className="absolute w-3 h-1.5 rounded-full bg-rose-400/85 blur-[0.8px] animate-pulse"
              style={{ top: '56%', right: '26%', transform: 'rotate(6deg)' }}
            />
          </div>
        )}
      </button>
    </div>
  );
};
