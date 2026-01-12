/**
 * SuperInstance.AI - Button Component
 *
 * Accessible, theme-aware button with all states and variants.
 */

import { forwardRef, ButtonHTMLAttributes } from 'react';
import { colors, spacing, borderRadius, duration, easing } from '@superinstance/design-tokens';

/* ============================================================================
   Types
   ============================================================================ */

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
export type ButtonSize = 'sm' | 'md' | 'lg';
export type ButtonState = 'default' | 'hover' | 'active' | 'disabled' | 'loading';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual variant */
  variant?: ButtonVariant;
  /** Size preset */
  size?: ButtonSize;
  /** Full width button */
  fullWidth?: boolean;
  /** Loading state */
  loading?: boolean;
  /** Icon element to render */
  icon?: React.ReactNode;
  /** Icon position */
  iconPosition?: 'left' | 'right';
}

/* ============================================================================
   Styles
   ============================================================================ */

const baseStyles: string = `
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${spacing[2]}px;
  font-weight: 600;
  border-radius: ${borderRadius.md}px;
  cursor: pointer;
  transition: all ${duration.fast}ms ${easing.easeOut};
  border: none;
  position: relative;
  overflow: hidden;
`;

const sizeStyles: Record<ButtonSize, string> = {
  sm: `
    padding: ${spacing[2]}px ${spacing[3]}px;
    font-size: 14px;
    min-height: 32px;
  `,
  md: `
    padding: ${spacing[3]}px ${spacing[4]}px;
    font-size: 16px;
    min-height: 40px;
  `,
  lg: `
    padding: ${spacing[4]}px ${spacing[6]}px;
    font-size: 18px;
    min-height: 48px;
  `,
};

const variantStyles: Record<ButtonVariant, { default: string; hover: string; active: string }> = {
  primary: {
    default: `
      background: ${colors.cognitive.primary};
      color: white;
      box-shadow: ${shadows.sm};
    `,
    hover: `
      background: ${colors.cognitive.dark};
      box-shadow: ${shadows.glow.primary};
      transform: translateY(-1px);
    `,
    active: `
      background: ${colors.cognitive.primary};
      transform: translateY(0);
      box-shadow: ${shadows.xs};
    `,
  },
  secondary: {
    default: `
      background: ${colors.environment.surface};
      color: ${colors.environment.highlight};
      border: 1px solid ${colors.environment.border};
    `,
    hover: `
      background: ${colors.environment.highlight};
      color: ${colors.environment.background};
      border-color: ${colors.cognitive.secondary};
    `,
    active: `
      background: ${colors.environment.surface};
      transform: scale(0.98);
    `,
  },
  ghost: {
    default: `
      background: transparent;
      color: ${colors.cognitive.primary};
    `,
    hover: `
      background: ${colors.cognitive.secondary}20;
    `,
    active: `
      background: ${colors.cognitive.secondary}40;
      transform: scale(0.98);
    `,
  },
  danger: {
    default: `
      background: ${colors.environment.danger};
      color: white;
    `,
    hover: `
      background: #B02520;
      box-shadow: ${shadows.glow.danger};
    `,
    active: `
      background: ${colors.environment.danger};
      transform: scale(0.98);
    `,
  },
  success: {
    default: `
      background: ${colors.environment.success};
      color: white;
    `,
    hover: `
      background: #00967A;
      box-shadow: ${shadows.glow.success};
    `,
    active: `
      background: ${colors.environment.success};
      transform: scale(0.98);
    `,
  },
};

const disabledStyles: string = `
  opacity: 0.5;
  cursor: not-allowed;
  pointer-events: none;
`;

const loadingStyles: string = `
  pointer-events: none;
`;

const fullWidthStyles: string = `
  width: 100%;
`;

/* ============================================================================
   Component
   ============================================================================ */

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      fullWidth = false,
      loading = false,
      disabled = false,
      icon,
      iconPosition = 'left',
      children,
      className = '',
      style,
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;

    const buttonStyle: string = [
      baseStyles,
      sizeStyles[size],
      variantStyles[variant].default,
      fullWidth && fullWidthStyles,
      isDisabled && disabledStyles,
      loading && loadingStyles,
      className,
    ]
      .filter(Boolean)
      .join('')
      .replace(/\s+/g, ' ');

    return (
      <button
        ref={ref}
        className={`si-btn si-btn--${variant} si-btn--${size} ${buttonStyle}`}
        disabled={isDisabled}
        style={style}
        onMouseEnter={(e) => {
          if (!isDisabled) {
            Object.assign(e.target.style, parseStyles(variantStyles[variant].hover));
          }
        }}
        onMouseLeave={(e) => {
          if (!isDisabled) {
            Object.assign(e.target.style, parseStyles(variantStyles[variant].default));
          }
        }}
        onMouseDown={(e) => {
          if (!isDisabled) {
            Object.assign(e.target.style, parseStyles(variantStyles[variant].active));
          }
        }}
        onMouseUp={(e) => {
          if (!isDisabled) {
            Object.assign(e.target.style, parseStyles(variantStyles[variant].hover));
          }
        }}
        {...props}
      >
        {loading && <LoadingSpinner />}
        {!loading && icon && iconPosition === 'left' && <span className="si-btn__icon">{icon}</span>}
        {children && <span className="si-btn__content">{children}</span>}
        {!loading && icon && iconPosition === 'right' && <span className="si-btn__icon">{icon}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';

/* ============================================================================
   Subcomponents
   ============================================================================ */

function LoadingSpinner() {
  return (
    <span
      className="si-btn__spinner"
      style={{
        display: 'inline-block',
        width: 16,
        height: 16,
        border: '2px solid currentColor',
        borderRadius: '50%',
        borderTopColor: 'transparent',
        animation: 'spin 0.6s linear infinite',
      }}
    >
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </span>
  );
}

/* ============================================================================
   Utilities
   ============================================================================ */

function parseStyles(cssString: string): React.CSSProperties {
  const styles: React.CSSProperties = {};
  const declarations = cssString.split(';').filter(Boolean);

  for (const declaration of declarations) {
    const [property, value] = declaration.split(':').map(s => s.trim());
    if (property && value) {
      const camelProperty = property.replace(/-([a-z])/g, (_, char) => char.toUpperCase());
      (styles as any)[camelProperty] = value;
    }
  }

  return styles;
}

/* ============================================================================
   Icon Presets
   ============================================================================ */

export const ButtonIcons = {
  Add: () => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M8 3v10M3 8h10" />
    </svg>
  ),
  Check: () => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 8l4 4 6-6" />
    </svg>
  ),
  Close: () => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  ),
  Delete: () => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 4h10M5 4V3h6v1M6 7v6M10 7v6" />
    </svg>
  ),
  Edit: () => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M11 4l4 4-8 8H3v-4l8-8z" />
    </svg>
  ),
  Search: () => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="7" cy="7" r="5" />
      <path d="M11 11l4 4" />
    </svg>
  ),
};
