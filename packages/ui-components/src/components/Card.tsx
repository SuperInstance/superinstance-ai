/**
 * SuperInstance.AI - Card Component
 *
 * Container component with elevation levels and variants.
 */

import { forwardRef, HTMLAttributes } from 'react';
import { colors, spacing, borderRadius, shadows, duration, easing } from '@superinstance/design-tokens';

/* ============================================================================
   Types
   ============================================================================ */

export type CardVariant = 'default' | 'interactive' | 'elevated' | 'bordered';
export type CardElevation = 'none' | 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Visual variant */
  variant?: CardVariant;
  /** Shadow elevation level */
  elevation?: CardElevation;
  /** Full width/height */
  fill?: boolean;
  /** Hoverable state */
  hoverable?: boolean;
  /** Padding level */
  padding?: keyof typeof spacing;
}

/* ============================================================================
   Styles
   ============================================================================ */

const baseStyles: string = `
  background: ${colors.environment.surface};
  border-radius: ${borderRadius.lg}px;
  transition: all ${duration.normal}ms ${easing.smooth};
`;

const elevationStyles: Record<CardElevation, string> = {
  none: 'box-shadow: none;',
  xs: `box-shadow: ${shadows.xs};`,
  sm: `box-shadow: ${shadows.sm};`,
  md: `box-shadow: ${shadows.md};`,
  lg: `box-shadow: ${shadows.lg};`,
  xl: `box-shadow: ${shadows.xl};`,
};

const variantStyles: Record<CardVariant, string> = {
  default: `
    ${baseStyles}
    ${elevationStyles.sm}
  `,
  interactive: `
    ${baseStyles}
    ${elevationStyles.md}
    cursor: pointer;
  `,
  elevated: `
    ${baseStyles}
    ${elevationStyles.lg}
  `,
  bordered: `
    ${baseStyles}
    ${elevationStyles.xs}
    border: 1px solid ${colors.environment.border};
  `,
};

const hoverStyles: string = `
  box-shadow: ${shadows.glow.primary};
  transform: translateY(-2px);
`;

/* ============================================================================
   Component
   ============================================================================ */

export const Card = forwardRef<HTMLDivElement, CardProps>(
  (
    {
      variant = 'default',
      elevation,
      fill = false,
      hoverable = false,
      padding = 4,
      className = '',
      children,
      style,
      onMouseEnter,
      onMouseLeave,
      ...props
    },
    ref
  ) => {
    const cardStyle = {
      ...parseStyles(variantStyles[variant]),
      ...(fill && { width: '100%', height: '100%' }),
      padding: typeof padding === 'number' ? `${spacing[padding]}px` : undefined,
      ...style,
    };

    const handleMouseEnter = (e: React.MouseEvent<HTMLDivElement>) => {
      if (hoverable) {
        Object.assign((e.target as HTMLDivElement).style, parseStyles(hoverStyles));
      }
      onMouseEnter?.(e);
    };

    const handleMouseLeave = (e: React.MouseEvent<HTMLDivElement>) => {
      if (hoverable) {
        Object.assign((e.target as HTMLDivElement).style, parseStyles(variantStyles[variant]));
      }
      onMouseLeave?.(e);
    };

    return (
      <div
        ref={ref}
        className={`si-card si-card--${variant} ${className}`}
        style={cardStyle}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = 'Card';

/* ============================================================================
   Subcomponents
   ============================================================================ */

export interface CardHeaderProps extends HTMLAttributes<HTMLDivElement> {
  title?: string;
  subtitle?: string;
}

export const CardHeader = forwardRef<HTMLDivElement, CardHeaderProps>(
  ({ title, subtitle, className = '', children, style, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={`si-card__header ${className}`}
        style={{
          padding: `${spacing[4]}px ${spacing[4]}px ${spacing[3]}px`,
          borderBottom: title || subtitle ? `1px solid ${colors.environment.border}` : undefined,
          ...style,
        }}
        {...props}
      >
        {title && (
          <h3
            className="si-card__title"
            style={{
              margin: 0,
              fontSize: '18px',
              fontWeight: 600,
              color: colors.environment.highlight,
            }}
          >
            {title}
          </h3>
        )}
        {subtitle && (
          <p
            className="si-card__subtitle"
            style={{
              margin: `${spacing[1]}px 0 0`,
              fontSize: '14px',
              color: colors.environment.border,
            }}
          >
            {subtitle}
          </p>
        )}
        {!title && !subtitle && children}
      </div>
    );
  }
);

CardHeader.displayName = 'CardHeader';

export interface CardBodyProps extends HTMLAttributes<HTMLDivElement> {}

export const CardBody = forwardRef<HTMLDivElement, CardBodyProps>(
  ({ className = '', children, style, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={`si-card__body ${className}`}
        style={{
          padding: `${spacing[4]}px`,
          ...style,
        }}
        {...props}
      >
        {children}
      </div>
    );
  }
);

CardBody.displayName = 'CardBody';

export interface CardFooterProps extends HTMLAttributes<HTMLDivElement> {
  /** Align content */
  align?: 'left' | 'center' | 'right' | 'space-between';
}

export const CardFooter = forwardRef<HTMLDivElement, CardFooterProps>(
  ({ align = 'left', className = '', children, style, ...props }, ref) => {
    const alignStyles: Record<typeof align, React.CSSProperties> = {
      left: { justifyContent: 'flex-start' },
      center: { justifyContent: 'center' },
      right: { justifyContent: 'flex-end' },
      'space-between': { justifyContent: 'space-between' },
    };

    return (
      <div
        ref={ref}
        className={`si-card__footer ${className}`}
        style={{
          display: 'flex',
          gap: spacing[2],
          padding: `${spacing[3]}px ${spacing[4]}px`,
          borderTop: `1px solid ${colors.environment.border}`,
          ...alignStyles[align],
          ...style,
        }}
        {...props}
      >
        {children}
      </div>
    );
  }
);

CardFooter.displayName = 'CardFooter';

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
