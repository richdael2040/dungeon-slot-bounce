import React from 'react';
import { HERO_CLASSES } from '../data/classes';
import { HeroClassId } from '../types/game';

interface HeroIconProps {
  classId: HeroClassId;
  size?: number;
  level?: number;
  showBadge?: boolean;
}

export const HeroIcon: React.FC<HeroIconProps> = ({
  classId,
  size = 42,
  level,
  showBadge = false,
}) => {
  const def = HERO_CLASSES[classId];
  const rim =
    level && level >= 4
      ? '#ff6b4a'
      : level === 3
        ? '#ffd700'
        : level === 2
          ? '#c084fc'
          : def.accentColor;

  return (
    <div
      className="hero-icon-wrap"
      style={{
        width: size,
        height: size,
        borderColor: rim,
        background: `radial-gradient(circle at 30% 25%, ${def.accentColor}, ${def.color} 52%, #130c1a 100%)`,
        boxShadow:
          classId === 'dragon'
            ? '0 0 14px rgba(255, 165, 0, 0.75)'
            : `0 0 10px ${def.glowColor}`,
      }}
    >
      <svg viewBox="-20 -20 40 40" width={size * 0.74} height={size * 0.74}>
        {classId === 'fighter' && (
          <g stroke="#fff" strokeWidth="2.4" fill="rgba(255,255,255,0.22)" strokeLinejoin="round">
            <path d="M0 -14 L12 -8 L9 5 L0 15 L-9 5 L-12 -8 Z" />
            <line x1="0" y1="-10" x2="0" y2="11" />
            <line x1="-6" y1="-2" x2="6" y2="-2" />
          </g>
        )}
        {classId === 'ranger' && (
          <g stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M-2 -13 A14 14 0 0 1 -2 13" />
            <line x1="-2" y1="-13" x2="-2" y2="13" strokeWidth="1.3" opacity="0.65" />
            <line x1="-11" y1="0" x2="14" y2="0" />
            <polyline points="8,-5 14,0 8,5" />
          </g>
        )}
        {classId === 'wizard' && (
          <g stroke="#fff" strokeWidth="2.3" strokeLinejoin="round">
            <polygon points="0,-15 10,7 -10,7" fill="rgba(255,255,255,0.24)" />
            <ellipse cx="0" cy="8" rx="14" ry="4" fill="rgba(255,255,255,0.16)" />
            <circle cx="0" cy="-2" r="2.8" fill="#fef08a" stroke="none" />
          </g>
        )}
        {classId === 'rogue' && (
          <g stroke="#fff" strokeWidth="2.2" strokeLinecap="round">
            <g transform="rotate(-38)">
              <polygon points="0,-14 3,4 -3,4" fill="#fff" stroke="none" />
              <line x1="-6" y1="4" x2="6" y2="4" />
              <line x1="0" y1="4" x2="0" y2="13" />
            </g>
            <g transform="rotate(38)">
              <polygon points="0,-14 3,4 -3,4" fill="#fff" stroke="none" />
              <line x1="-6" y1="4" x2="6" y2="4" />
              <line x1="0" y1="4" x2="0" y2="13" />
            </g>
          </g>
        )}
        {classId === 'cleric' && (
          <g stroke="#fff" strokeWidth="2.3" strokeLinecap="round">
            <circle cx="0" cy="0" r="6" fill="rgba(254,249,195,0.35)" />
            <line x1="0" y1="-14" x2="0" y2="-7" />
            <line x1="0" y1="7" x2="0" y2="14" />
            <line x1="-14" y1="0" x2="-7" y2="0" />
            <line x1="7" y1="0" x2="14" y2="0" />
            <line x1="-10" y1="-10" x2="-5" y2="-5" />
            <line x1="10" y1="-10" x2="5" y2="-5" />
            <line x1="-10" y1="10" x2="-5" y2="5" />
            <line x1="10" y1="10" x2="5" y2="5" />
          </g>
        )}
        {classId === 'barbarian' && (
          <g stroke="#fff" strokeWidth="2.4" strokeLinecap="round">
            <line x1="0" y1="-14" x2="0" y2="15" />
            <path d="M0 -6 Q14 -11 13 -1 Q13 7 0 3 Z" fill="#fff" stroke="none" />
            <path d="M0 -6 Q-14 -11 -13 -1 Q-13 7 0 3 Z" fill="#fff" stroke="none" />
          </g>
        )}
        {classId === 'bard' && (
          <g stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <ellipse cx="-4" cy="7" rx="6" ry="4.5" transform="rotate(-20 -4 7)" fill="#fff" />
            <polyline points="1,6 1,-12 12,-7 12,-1" fill="none" />
          </g>
        )}
        {classId === 'dragon' && (
          <g stroke="#fff" strokeWidth="1.8" strokeLinejoin="round">
            <polygon points="0,14 9,2 14,-13 5,-5 0,-11 -5,-5 -14,-13 -9,2" fill="#fef08a" />
            <circle cx="-4" cy="1" r="2.1" fill="#dc2626" stroke="none" />
            <circle cx="4" cy="1" r="2.1" fill="#dc2626" stroke="none" />
          </g>
        )}
      </svg>
      {showBadge && level !== undefined && (
        <span className="hero-icon-lvl">Lv.{level}</span>
      )}
    </div>
  );
};
