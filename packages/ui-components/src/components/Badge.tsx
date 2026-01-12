/**
 * SuperInstance.AI - Badge/Tag Component
 *
 * Small status indicators for agents, states, and categories.
 */

import { forwardRef, HTMLAttributes } from 'react';
import { colors, spacing, borderRadius, fontSize } from '@superinstance/design-tokens';

/* ============================================================================
   Types
   ============================================================================ */

export type BadgeVariant =
  | 'default'
  | 'cognitive'
  | 'learning'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'token'
  | 'agent';

export type BadgeSize = 'sm' | 'md' | 'lg';

export type AgentType = 'zooplankton' | 'herring' | 'deckhand' | 'captain' | 'whale' | 'fleet' | 'dog';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  /** Visual variant */
  variant?: BadgeVariant;
  /** Size preset */
  size?: BadgeSize;
  /** Dot indicator */
  dot?: boolean;
  /** Agent type (auto-selects variant and color) */
  agentType?: AgentType;
  /** Pill shape */
  pill?: boolean;
}

/* ============================================================================
   Agent Type Mapping
   ============================================================================ */

const agentColors: Record<AgentType, { bg: string; text: string; border: string }> = {
  zooplankton: {
    bg: colors.agents.zooplankton + '20',
    text: colors.agents.zooplankton,
    border: colors.agents.zooplankton,
  },
  herring: {
    bg: colors.agents.herring + '20',
    text: colors.agents.herring,
    border: colors.agents.herring,
  },
  deckhand: {
    bg: colors.agents.deckhand + '20',
    text: colors.agents.deckhand,
    border: colors.agents.deckhand,
  },
  captain: {
    bg: colors.agents.captain + '20',
    text: colors.agents.captain,
    border: colors.agents.captain,
  },
  whale: {
    bg: colors.agents.whale + '20',
    text: colors.agents.whale,
    border: colors.agents.whale,
  },
  fleet: {
    bg: colors.agents.fleet + '20',
    text: colors.agents.fleet,
    border: colors.agents.fleet,
  },
  dog: {
    bg: colors.agents.dog + '20',
    text: colors.agents.dog,
    border: colors.agents.dog,
  },
};

/* ============================================================================
   Variant Styles
   ============================================================================ */

const variantStyles: Record<
  BadgeVariant,
  { bg: string; text: string; border: string; glow?: string }
> = {
  default: {
    bg: colors.environment.surface,
    text: colors.environment.highlight,
    border: colors.environment.border,
  },
  cognitive: {
    bg: colors.cognitive.primary + '20',
    text: colors.cognitive.primary,
    border: colors.cognitive.primary,
    glow: '0 0 10px rgba(108, 92, 231, 0.3)',
  },
  learning: {
    bg: colors.learning.primary + '20',
    text: colors.learning.primary,
    border: colors.learning.primary,
  },
  success: {
    bg: colors.environment.success + '20',
    text: colors.environment.success,
    border: colors.environment.success,
    glow: '0 0 10px rgba(0, 184, 148, 0.3)',
  },
  warning: {
    bg: colors.environment.warning + '20',
    text: '#B8860B',
    border: colors.environment.warning,
  },
  danger: {
    bg: colors.environment.danger + '20',
    text: colors.environment.danger,
    border: colors.environment.danger,
    glow: '0 0 10px rgba(214, 48, 49, 0.3)',
  },
  info: {
    bg: colors.environment.info + '20',
    text: colors.environment.info,
    border: colors.environment.info,
  },
  token: {
    bg: colors.tokens.neutral + '20',
    text: colors.tokens.neutral,
    border: colors.tokens.neutral,
    glow: '0 0 8px rgba(116, 185, 255, 0.5)',
  },
  agent: {
    bg: colors.agents.whale + '20',
    text: colors.agents.whale,
    border: colors.agents.whale,
  },
};

/* ============================================================================
   Size Styles
   ============================================================================ */

const sizeStyles: Record<BadgeSize, { padding: string; fontSize: string; dotSize: number }> = {
  sm: {
    padding: `2px ${spacing[2]}px`,
    fontSize: `${fontSize.standard.xs}px`,
    dotSize: 6,
  },
  md: {
    padding: `4px ${spacing[3]}px`,
    fontSize: `${fontSize.standard.sm}px`,
    dotSize: 8,
  },
  lg: {
    padding: `${spacing[2]}px ${spacing[4]}px`,
    fontSize: `${fontSize.standard.md}px`,
    dotSize: 10,
  },
};

/* ============================================================================
   Component
   ============================================================================ */

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  (
    {
      variant = 'default',
      size = 'md',
      dot = false,
      agentType,
      pill = false,
      className = '',
      children,
      style,
      ...props
    },
    ref
  ) => {
    // Determine styles based on agent type or variant
    const colors = agentType ? agentColors[agentType] : variantStyles[variant];
    const styles = sizeStyles[size];

    const badgeStyle: React.CSSProperties = {
      display: 'inline-flex',
      alignItems: 'center',
      gap: dot ? spacing[2] : 0,
      padding: styles.padding,
      fontSize: styles.fontSize,
      fontWeight: 500,
      lineHeight: 1,
      borderRadius: pill ? '9999px' : `${borderRadius.md}px`,
      backgroundColor: colors.bg,
      color: colors.text,
      border: `1px solid ${colors.border}`,
      boxShadow: colors.glow,
      ...style,
    };

    return (
      <span
        ref={ref}
        className={`si-badge si-badge--${variant} si-badge--${size} ${pill ? 'si-badge--pill' : ''} ${className}`}
        style={badgeStyle}
        {...props}
      >
        {dot && (
          <span
            className="si-badge__dot"
            style={{
              width: styles.dotSize,
              height: styles.dotSize,
              borderRadius: '50%',
              backgroundColor: colors.text,
              animation: 'pulse 2s ease-in-out infinite',
            }}
          />
        )}
        {agentType && !children && (
          <span style={{ textTransform: 'capitalize' }}>{agentType}</span>
        )}
        {children && <span className="si-badge__content">{children}</span>}
      </span>
    );
  }
);

Badge.displayName = 'Badge';

/* ============================================================================
   Agent Badge Preset
   ============================================================================ */

export interface AgentBadgeProps extends Omit<BadgeProps, 'variant' | 'agentType'> {
  agentType: AgentType;
  status?: 'idle' | 'active' | 'busy' | 'offline';
  showLabel?: boolean;
}

export const AgentBadge = forwardRef<HTMLSpanElement, AgentBadgeProps>(
  ({ agentType, status = 'idle', showLabel = true, ...props }, ref) => {
    const statusColors = {
      idle: colors.environment.border,
      active: colors.environment.success,
      busy: colors.environment.warning,
      offline: colors.environment.danger,
    };

    return (
      <Badge
        ref={ref}
        agentType={agentType}
        dot
        {...props}
        style={{
          ...props.style,
          '--si-badge-dot-color': statusColors[status],
        } as React.CSSProperties}
      >
        {showLabel && (
          <span style={{ textTransform: 'capitalize' }}>
            {agentType} {status !== 'idle' && `(${status})`}
          </span>
        )}
      </Badge>
    );
  }
);

AgentBadge.displayName = 'AgentBadge';

/* ============================================================================
   Token Badge (for cognitive mill visualization)
   ============================================================================ */

export interface TokenBadgeProps extends Omit<BadgeProps, 'variant'> {
  tokenType: 'neutral' | 'attention' | 'output' | 'special' | 'suppressed';
  attention?: number; // 0-1
}

export const TokenBadge = forwardRef<HTMLSpanElement, TokenBadgeProps>(
  ({ tokenType, attention = 0, ...props }, ref) => {
    const tokenColors = {
      neutral: colors.tokens.neutral,
      attention: colors.tokens.attention,
      output: colors.tokens.output,
      special: colors.tokens.special,
      suppressed: colors.tokens.suppressed,
    };

    const baseColor = tokenColors[tokenType];
    const opacity = tokenType === 'suppressed' ? 0.4 : 1;
    const glowIntensity = tokenType === 'attention' ? attention : 0;

    return (
      <Badge
        ref={ref}
        variant="token"
        {...props}
        style={{
          ...props.style,
          backgroundColor: `${baseColor}20`,
          color: baseColor,
          borderColor: baseColor,
          opacity,
          boxShadow: glowIntensity > 0
            ? `0 0 ${10 + glowIntensity * 20}px rgba(${hexToRgb(baseColor)}, ${0.3 + glowIntensity * 0.5})`
            : undefined,
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: spacing[1] }}>
          {tokenType === 'attention' && (
            <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
              <circle cx="6" cy="6" r="4" />
            </svg>
          )}
          {tokenType}
          {attention > 0 && ` (${Math.round(attention * 100)}%)`}
        </span>
      </Badge>
    );
  }
);

TokenBadge.displayName = 'TokenBadge';

/* ============================================================================
   Utilities
   ============================================================================ */

function hexToRgb(hex: string): string {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}`
    : '0, 0, 0';
}
