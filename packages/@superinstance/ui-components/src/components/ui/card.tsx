/**
 * Card Component
 *
 * Beautiful, accessible card component with theme support and smooth animations.
 * WCAG 2.1 AA compliant with proper focus states and ARIA attributes.
 */

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';
import { useAccessibility } from '../../contexts/accessibility-context';

const cardVariants = cva(
  'rounded-lg border transition-all duration-300',
  {
    variants: {
      variant: {
        default: 'bg-background text-foreground border-border',
        elevated: 'bg-background text-foreground border-border shadow-md hover:shadow-lg',
        outlined: 'bg-transparent text-foreground border-2 border-foreground',
        filled: 'bg-primary text-primary-foreground border-primary',
      },
      size: {
        sm: 'p-4',
        md: 'p-6',
        lg: 'p-8',
      },
      hover: {
        none: '',
        lift: 'hover:-translate-y-1',
        glow: 'hover:shadow-2xl hover:shadow-primary/20',
        scale: 'hover:scale-[1.02]',
      },
      interactive: {
        true: 'cursor-pointer',
        false: '',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
      hover: 'none',
      interactive: false,
    },
  }
);

export interface CardProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {
  asChild?: boolean;
  selected?: boolean;
  loading?: boolean;
}

export interface CardHeaderProps extends React.HTMLAttributes<HTMLDivElement> {}
export interface CardTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {}
export interface CardDescriptionProps extends React.HTMLAttributes<HTMLParagraphElement> {}
export interface CardContentProps extends React.HTMLAttributes<HTMLDivElement> {}
export interface CardFooterProps extends React.HTMLAttributes<HTMLDivElement> {}

// ============================================================================
// Main Card Component
// ============================================================================

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({
    className,
    variant,
    size,
    hover,
    interactive,
    selected,
    loading,
    children,
    asChild = false,
    ...props
  }, ref) => {
    const { reducedMotion } = useAccessibility();

    const animationStyle = reducedMotion ? {} : {
      transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
    };

    return (
      <div
        ref={ref}
        className={cn(
          cardVariants({ variant, size, hover, interactive }),
          selected && 'ring-2 ring-primary ring-offset-2',
          loading && 'opacity-70 pointer-events-none',
          interactive && 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
          className
        )}
        style={animationStyle}
        role={interactive ? 'button' : undefined}
        tabIndex={interactive ? 0 : undefined}
        aria-selected={selected}
        aria-busy={loading}
        {...props}
      >
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/50 backdrop-blur-sm rounded-lg">
            <div className="flex items-center gap-2">
              <div className="animate-spin h-5 w-5 border-2 border-primary border-t-transparent rounded-full" role="status">
                <span className="sr-only">Loading...</span>
              </div>
              <span className="text-sm font-medium">Loading...</span>
            </div>
          </div>
        )}
        {children}
      </div>
    );
  }
);

Card.displayName = 'Card';

// ============================================================================
// Card Components
// ============================================================================

const CardHeader = React.forwardRef<HTMLDivElement, CardHeaderProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn('flex flex-col space-y-1.5', className)}
      {...props}
    />
  )
);

CardHeader.displayName = 'CardHeader';

const CardTitle = React.forwardRef<HTMLParagraphElement, CardTitleProps>(
  ({ className, children, ...props }, ref) => (
    <h3
      ref={ref}
      className={cn(
        'text-2xl font-semibold leading-none tracking-tight',
        className
      )}
      {...props}
    >
      {children}
    </h3>
  )
);

CardTitle.displayName = 'CardTitle';

const CardDescription = React.forwardRef<HTMLParagraphElement, CardDescriptionProps>(
  ({ className, ...props }, ref) => (
    <p
      ref={ref}
      className={cn('text-sm text-muted-foreground', className)}
      {...props}
    />
  )
);

CardDescription.displayName = 'CardDescription';

const CardContent = React.forwardRef<HTMLDivElement, CardContentProps>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('pt-0', className)} {...props} />
  )
);

CardContent.displayName = 'CardContent';

const CardFooter = React.forwardRef<HTMLDivElement, CardFooterProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn('flex items-center pt-4', className)}
      {...props}
    />
  )
);

CardFooter.displayName = 'CardFooter';

// ============================================================================
// Specialized Card Variants
// ============================================================================

interface InteractiveCardProps extends CardProps {
  onClick?: () => void;
  onKeyDown?: (e: React.KeyboardEvent) => void;
}

export const InteractiveCard = React.forwardRef<HTMLDivElement, InteractiveCardProps>(
  ({ onClick, onKeyDown, children, ...props }, ref) => {
    const handleKeyDown = (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClick?.();
      }
      onKeyDown?.(e);
    };

    return (
      <Card
        ref={ref}
        interactive
        hover="lift"
        onClick={onClick}
        onKeyDown={handleKeyDown}
        {...props}
      >
        {children}
      </Card>
    );
  }
);

InteractiveCard.displayName = 'InteractiveCard';

// ============================================================================
// Stats Card Component
// ============================================================================

interface StatsCardProps {
  title: string;
  value: string | number;
  change?: number;
  icon?: React.ReactNode;
  trend?: 'up' | 'down' | 'neutral';
}

export const StatsCard = React.forwardRef<HTMLDivElement, StatsCardProps>(
  ({ title, value, change, icon, trend = 'neutral', ...props }, ref) => {
    const trendColors = {
      up: 'text-green-600',
      down: 'text-red-600',
      neutral: 'text-gray-600',
    };

    const trendIcons = {
      up: '↗',
      down: '↘',
      neutral: '→',
    };

    return (
      <Card ref={ref} variant="elevated" hover="glow" {...props}>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardDescription>{title}</CardDescription>
            {icon && <div className="text-muted-foreground">{icon}</div>}
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-baseline gap-2">
            <div className="text-3xl font-bold">{value}</div>
            {change !== undefined && (
              <div className={cn('text-sm font-medium', trendColors[trend])}>
                {trendIcons[trend]} {change > 0 ? '+' : ''}{change}%
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }
);

StatsCard.displayName = 'StatsCard';

// ============================================================================
// Feature Card Component
// ============================================================================

interface FeatureCardProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  variant?: 'default' | 'primary' | 'secondary';
}

export const FeatureCard = React.forwardRef<HTMLDivElement, FeatureCardProps>(
  ({ title, description, icon, variant = 'default', ...props }, ref) => {
    const variantStyles = {
      default: 'hover:border-primary/50',
      primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
      secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/90',
    };

    return (
      <InteractiveCard
        ref={ref}
        className={cn(variantStyles[variant])}
        {...props}
      >
        <CardHeader>
          <div className="mb-4 text-4xl">{icon}</div>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <CardDescription>{description}</CardDescription>
        </CardContent>
      </InteractiveCard>
    );
  }
);

FeatureCard.displayName = 'FeatureCard';

export { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter };
