import React, { useState, useEffect } from 'react';
import { SolarIcon } from './SolarIcon';

interface IfiAvatarProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  isHappyTrigger?: boolean;
}

interface Particle {
  id: number;
  icon: 'heart' | 'star';
  direction: 'far-left' | 'mid-left' | 'mid-right' | 'far-right';
}

export const IfiAvatar: React.FC<IfiAvatarProps> = ({
  className = '',
  size = 'md',
  isHappyTrigger = false,
}) => {
  const [isBlushing, setIsBlushing] = useState(false);
  const [particles, setParticles] = useState<Particle[]>([]);

  const sizeClasses = {
    sm: 'w-8 h-8',
    md: 'w-11 h-11',
    lg: 'w-14 h-14',
    xl: 'w-16 h-16',
  };

  const triggerReaction = () => {
    setIsBlushing(true);

    const newId = Date.now();
    // 4 distinct particles distributed along the circular arc of the head (symmetric, shifted leftwards)
    const newParticles: Particle[] = [
      { id: newId + 1, icon: 'heart', direction: 'far-left' },
      { id: newId + 2, icon: 'star', direction: 'mid-left' },
      { id: newId + 3, icon: 'star', direction: 'mid-right' },
      { id: newId + 4, icon: 'heart', direction: 'far-right' },
    ];
    setParticles((prev) => [...prev, ...newParticles]);

    setTimeout(() => {
      setIsBlushing(false);
    }, 1500);

    setTimeout(() => {
      setParticles((prev) => prev.filter((p) => p.id < newId));
    }, 1800);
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
      {/* 
        Particles Distributed Evenly Along the Circular Arc of the Head:
        Symmetrically fanning out left and right
      */}
      {particles.map((p) => {
        const animClass =
          p.direction === 'far-left'
            ? 'animate-burst-far-left'
            : p.direction === 'mid-left'
            ? 'animate-burst-mid-left'
            : p.direction === 'mid-right'
            ? 'animate-burst-mid-right'
            : 'animate-burst-far-right';

        return (
          <span
            key={p.id}
            className={`absolute -top-2 left-1/2 pointer-events-none z-20 ${animClass}`}
          >
            {p.icon === 'heart' ? (
              <SolarIcon
                name="heart-bold"
                className="w-3.5 h-3.5 text-rose-500 drop-shadow-[0_2px_4px_rgba(244,63,94,0.4)]"
              />
            ) : (
              <SolarIcon
                name="star-bold"
                className="w-3.5 h-3.5 text-amber-400 drop-shadow-[0_2px_4px_rgba(251,191,36,0.5)]"
              />
            )}
          </span>
        );
      })}

      {/* Main Avatar Button with Sber Green Ring */}
      <button
        type="button"
        onClick={handleClick}
        title="Погладить ИФИ :3 (нажми, чтобы порадовать!)"
        className={`relative ${sizeClasses[size]} rounded-full overflow-hidden flex-shrink-0 shadow-sm ring-2 ${
          isBlushing ? 'ring-[#21A038] shadow-[#21A038]/30 scale-105' : 'ring-[#21A038]/30'
        } bg-[#E2F7E7] dark:bg-[#161B22] cursor-pointer transition-all duration-300 group hover:scale-105 active:scale-95 ${className}`}
      >
        {/* Mascot Photo with Ear Wiggle Keyframe Animation */}
        <img
          src="/assets/ifi-avatar.png"
          alt="Маскот ИФИ"
          className={`w-full h-full object-cover scale-110 pointer-events-none transition-transform duration-200 ${
            isBlushing ? 'animate-ear-wiggle-pro' : 'group-hover:scale-115'
          }`}
        />

        {/* 
          Two Separate, Delicate Blush Spots Under the Eyes (Shifted slightly left to center under eyes):
          - Left cheek blush: X=27%, Y=75%
          - Right cheek blush: X=65%, Y=75%
          - Center (mouth and nose) is completely clear!
        */}
        {isBlushing && (
          <div className="absolute inset-0 pointer-events-none z-10">
            {/* Left cheek blush */}
            <div 
              className="absolute w-2 h-1 rounded-full bg-rose-400/50 blur-[0.4px] animate-pulse"
              style={{ top: '75%', left: '27%' }}
            />
            {/* Right cheek blush */}
            <div 
              className="absolute w-2 h-1 rounded-full bg-rose-400/50 blur-[0.4px] animate-pulse"
              style={{ top: '75%', left: '65%' }}
            />
          </div>
        )}
      </button>
    </div>
  );
};
