import React from 'react';
import { Icon } from '@iconify/react';

interface SolarIconProps {
  name: string;
  className?: string;
  style?: React.CSSProperties;
}

export const SolarIcon: React.FC<SolarIconProps> = ({
  name,
  className = 'w-4 h-4',
  style,
}) => {
  // If icon doesn't have prefix, prepend solar:
  const iconId = name.startsWith('solar:') ? name : `solar:${name}`;
  return <Icon icon={iconId} className={className} style={style} />;
};
