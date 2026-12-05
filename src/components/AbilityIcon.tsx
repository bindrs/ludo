import React from 'react';
import type { AbilityId } from '../types/game';

interface AbilityIconProps {
  abilityId: AbilityId;
  className?: string;
}

export const AbilityIcon: React.FC<AbilityIconProps> = ({ abilityId, className = 'w-5 h-5' }) => {
  switch (abilityId) {
    case 'royal_shield':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
          <path d="M12 3l7 3v5c0 4.5-3 8.4-7 10-4-1.6-7-5.5-7-10V6l7-3z" />
          <path d="M12 7v9M8.5 11h7" strokeLinecap="round" />
        </svg>
      );
    case 'magic_teleport':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
          <circle cx="12" cy="12" r="7.5" strokeDasharray="3 2" />
          <path d="M12 4v4M12 16v4M4 12h4M16 12h4" strokeLinecap="round" />
          <circle cx="12" cy="12" r="2.2" fill="currentColor" />
        </svg>
      );
    case 'target_mark':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
          <circle cx="12" cy="12" r="7" />
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3" strokeLinecap="round" />
        </svg>
      );
    case 'ground_smash':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
          <path d="M12 3v9M9 9l3 3 3-3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4 17c2.5-1.5 5.2-2 8-2s5.5.5 8 2" strokeLinecap="round" />
          <path d="M6 20c2-.8 4-1.2 6-1.2s4 .4 6 1.2" strokeLinecap="round" />
        </svg>
      );
    case 'shadow_escape':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
          <path d="M6 17c0-5 3.5-9 8-10-1 3 1 5 4 5-1 4-4.5 7-9 7-1.2 0-2.2-.4-3-2z" />
          <path d="M4 11c1.5-2 3.5-3.5 6-4" strokeLinecap="round" opacity="0.6" />
        </svg>
      );
    case 'dice_trick':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
          <rect x="4.5" y="4.5" width="15" height="15" rx="3" />
          <circle cx="9" cy="9" r="1.2" fill="currentColor" />
          <circle cx="15" cy="9" r="1.2" fill="currentColor" />
          <circle cx="12" cy="12" r="1.2" fill="currentColor" />
          <circle cx="9" cy="15" r="1.2" fill="currentColor" />
          <circle cx="15" cy="15" r="1.2" fill="currentColor" />
        </svg>
      );
  }
};
