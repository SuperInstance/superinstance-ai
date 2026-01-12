/**
 * SuperInstance.AI - Progress Component
 *
 * Skill mastery, loading states, and metric visualization.
 */

import { forwardRef, HTMLAttributes, useEffect, useState, useRef } from 'react';
import { colors, spacing, borderRadius, duration, easing } from '@superinstance/design-tokens';

/* ============================================================================
   Types
   ============================================================================ */

export type ProgressVariant = 'default' | 'cognitive' | 'learning' | 'success' | 'warning' | 'danger';
export type ProgressSize = 'sm' | 'md' | 'lg';

export interface ProgressProps extends HTMLAttributes<HTMLDivElement> {
  /** Current value (0-100) */
  value: number;
  /** Visual variant */
  variant?: ProgressVariant;
  /** Size preset */
  size?: ProgressSize;
  /** Show percentage label */
  showLabel?: boolean;
  /** Animated on mount */
  animate?: boolean;
  /** Stripe animation */
  striped?: boolean;
  /** Rounded ends */
  rounded?: boolean;
}

export interface CircularProgressProps extends HTMLAttributes<HTMLDivElement> {
  /** Current value (0-100) */
  value: number;
  /** Size in pixels */
  size?: number;
  /** Stroke width */
  strokeWidth?: number;
  /** Color */
  color?: string;
  /** Show label in center */
  showLabel?: boolean;
}

export interface SkillProgressProps extends HTMLAttributes<HTMLDivElement> {
  /** Skill name */
  skill: string;
  /** Current level (1-100) */
  level: number;
  /** Max level */
  maxLevel?: number;
  /** Mastery level */
  mastery?: 'novice' | 'apprentice' | 'adept' | 'expert' | 'master';
}

/* ============================================================================
   Linear Progress
   ============================================================================ */

const variantColors: Record<ProgressVariant, string> = {
  default: colors.cognitive.primary,
  cognitive: colors.cognitive.primary,
  learning: colors.learning.primary,
  success: colors.environment.success,
  warning: colors.environment.warning,
  danger: colors.environment.danger,
};

const sizeHeights: Record<ProgressSize, number> = {
  sm: 4,
  md: 8,
  lg: 12,
};

export const Progress = forwardRef<HTMLDivElement, ProgressProps>(
  (
    {
      value = 0,
      variant = 'default',
      size = 'md',
      showLabel = false,
      animate = true,
      striped = false,
      rounded = false,
      className = '',
      style,
      ...props
    },
    ref
  ) => {
    const [animatedValue, setAnimatedValue] = useState(animate ? 0 : value);
    const previousValue = useRef(value);

    useEffect(() => {
      if (animate) {
        const duration = 500;
        const startTime = performance.now();
        const startValue = previousValue.current;

        const animate = (currentTime: number) => {
          const elapsed = currentTime - startTime;
          const progress = Math.min(elapsed / duration, 1);
          const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic

          setAnimatedValue(startValue + (value - startValue) * eased);

          if (progress < 1) {
            requestAnimationFrame(animate);
          }
        };

        requestAnimationFrame(animate);
      } else {
        setAnimatedValue(value);
      }

      previousValue.current = value;
    }, [value, animate]);

    const color = variantColors[variant];
    const height = sizeHeights[size];

    const containerStyle: React.CSSProperties = {
      position: 'relative',
      width: '100%',
      height: `${height}px`,
      backgroundColor: colors.environment.background,
      borderRadius: rounded ? '9999px' : `${borderRadius.sm}px`,
      overflow: 'hidden',
      ...style,
    };

    const barStyle: React.CSSProperties = {
      position: 'absolute',
      top: 0,
      left: 0,
      height: '100%',
      width: `${Math.min(Math.max(animatedValue, 0), 100)}%`,
      backgroundColor: color,
      borderRadius: rounded ? '9999px' : `${borderRadius.sm}px`,
      transition: `width ${duration.normal}ms ${easing.smooth}`,
      ...(striped && {
        backgroundImage: `linear-gradient(
          45deg,
          rgba(255, 255, 255, 0.15) 25%,
          transparent 25%,
          transparent 50%,
          rgba(255, 255, 255, 0.15) 50%,
          rgba(255, 255, 255, 0.15) 75%,
          transparent 75%,
          transparent
        )`,
        backgroundSize: '1rem 1rem',
        animation: 'progress-stripes 1s linear infinite',
      }),
    };

    return (
      <div ref={ref} className={`si-progress si-progress--${variant} si-progress--${size} ${className}`} style={containerStyle} {...props}>
        <div className="si-progress__bar" style={barStyle}>
          {striped && (
            <style>{`
              @keyframes progress-stripes {
                from { background-position: 1rem 0; }
                to { background-position: 0 0; }
              }
            `}</style>
          )}
        </div>
        {showLabel && (
          <span
            className="si-progress__label"
            style={{
              position: 'absolute',
              right: spacing[2],
              top: '50%',
              transform: 'translateY(-50%)',
              fontSize: '12px',
              fontWeight: 600,
              color: colors.environment.highlight,
              textShadow: '0 0 4px rgba(0,0,0,0.5)',
            }}
          >
            {Math.round(value)}%
          </span>
        )}
      </div>
    );
  }
);

Progress.displayName = 'Progress';

/* ============================================================================
   Circular Progress
   ============================================================================ */

export const CircularProgress = forwardRef<HTMLDivElement, CircularProgressProps>(
  (
    {
      value = 0,
      size = 80,
      strokeWidth = 8,
      color = colors.cognitive.primary,
      showLabel = true,
      className = '',
      style,
      ...props
    },
    ref
  ) => {
    const [animatedValue, setAnimatedValue] = useState(0);

    useEffect(() => {
      const duration = 500;
      const startTime = performance.now();
      const startValue = 0;

      const animate = (currentTime: number) => {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);

        setAnimatedValue(startValue + (value - startValue) * eased);

        if (progress < 1) {
          requestAnimationFrame(animate);
        }
      };

      requestAnimationFrame(animate);
    }, [value]);

    const radius = (size - strokeWidth) / 2;
    const circumference = radius * 2 * Math.PI;
    const offset = circumference - (Math.min(Math.max(animatedValue, 0), 100) / 100) * circumference;

    return (
      <div
        ref={ref}
        className={`si-progress-circular ${className}`}
        style={{
          position: 'relative',
          width: size,
          height: size,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          ...style,
        }}
        {...props}
      >
        <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
          {/* Background circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={colors.environment.background}
            strokeWidth={strokeWidth}
          />
          {/* Progress circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{
              transition: 'stroke-dashoffset 0.3s ease-out',
            }}
          />
        </svg>
        {showLabel && (
          <span
            style={{
              position: 'absolute',
              fontSize: `${size * 0.2}px`,
              fontWeight: 700,
              color: colors.environment.highlight,
            }}
          >
            {Math.round(value)}%
          </span>
        )}
      </div>
    );
  }
);

CircularProgress.displayName = 'CircularProgress';

/* ============================================================================
   Skill Progress (for Intelligence Ranch)
   ============================================================================ */

const masteryColors: Record<SkillProgressProps['mastery'], string> = {
  novice: colors.environment.border,
  apprentice: colors.learning.secondary,
  adept: colors.learning.primary,
  expert: colors.learning.accent,
  master: colors.learning.mastery,
};

const masteryLabels: Record<SkillProgressProps['mastery'], string> = {
  novice: 'Novice',
  apprentice: 'Apprentice',
  adept: 'Adept',
  expert: 'Expert',
  master: 'Master',
};

export const SkillProgress = forwardRef<HTMLDivElement, SkillProgressProps>(
  ({ skill, level, maxLevel = 100, mastery = 'novice', className = '', style, ...props }, ref) => {
    const percentage = (level / maxLevel) * 100;
    const color = masteryColors[mastery];

    return (
      <div
        ref={ref}
        className={`si-skill-progress ${className}`}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: spacing[2],
          ...style,
        }}
        {...props}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span
            style={{
              fontSize: '14px',
              fontWeight: 600,
              color: colors.environment.highlight,
            }}
          >
            {skill}
          </span>
          <span
            style={{
              fontSize: '12px',
              color,
              fontWeight: 500,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
            }}
          >
            {masteryLabels[mastery]}
          </span>
        </div>
        <Progress value={percentage} variant="learning" showLabel />
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '12px',
            color: colors.environment.border,
          }}
        >
          <span>Level {level}</span>
          <span>Max Level {maxLevel}</span>
        </div>
      </div>
    );
  }
);

SkillProgress.displayName = 'SkillProgress';

/* ============================================================================
   Level Up Indicator
   ============================================================================ */

export interface LevelUpIndicatorProps extends HTMLAttributes<HTMLDivElement> {
  previousLevel: number;
  newLevel: number;
  mastery?: SkillProgressProps['mastery'];
}

export const LevelUpIndicator = forwardRef<HTMLDivElement, LevelUpIndicatorProps>(
  ({ previousLevel, newLevel, mastery = 'adept', className = '', style, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={`si-level-up ${className}`}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: spacing[3],
          padding: spacing[6],
          background: `radial-gradient(circle, ${masteryColors[mastery]}20 0%, transparent 70%)`,
          borderRadius: borderRadius.xl,
          ...style,
        }}
        {...props}
      >
        <div
          style={{
            fontSize: '48px',
            animation: 'bounce 0.6s ease-out',
          }}
        >
          ⬆️
        </div>
        <div
          style={{
            fontSize: '24px',
            fontWeight: 700,
            color: colors.learning.accent,
            textAlign: 'center',
          }}
        >
          LEVEL UP!
        </div>
        <div
          style={{
            fontSize: '18px',
            color: colors.environment.highlight,
          }}
        >
          {previousLevel} → {newLevel}
        </div>
        <style>{`
          @keyframes bounce {
            0%, 100% { transform: translateY(0); }
            50% { transform: translateY(-20px); }
          }
        `}</style>
      </div>
    );
  }
);

LevelUpIndicator.displayName = 'LevelUpIndicator';
