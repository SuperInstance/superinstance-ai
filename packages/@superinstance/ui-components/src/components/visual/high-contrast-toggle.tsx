import * as React from 'react';
import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAccessibility } from '@/contexts/accessibility-context';

interface HighContrastToggleProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: 'sm' | 'default' | 'lg';
  variant?: 'default' | 'ghost';
  className?: string;
}

export const HighContrastToggle = React.forwardRef<HTMLDivElement, HighContrastToggleProps>(
  ({ size = 'default', variant = 'ghost', className, ...props }, ref) => {
    const { highContrast, toggleHighContrast, announce } = useAccessibility();

    const handleToggle = () => {
      toggleHighContrast();
      const message = highContrast ? 'High contrast mode disabled' : 'High contrast mode enabled';
      announce(message, 'polite');
    };

    const iconSize = size === 'sm' ? 16 : size === 'lg' ? 20 : 18;

    return (
      <div
        ref={ref}
        className={cn('flex items-center gap-2', className)}
        {...props}
      >
        <Button
          variant={variant}
          size={size}
          onClick={handleToggle}
          aria-pressed={highContrast}
          aria-label={highContrast ? 'Disable high contrast mode' : 'Enable high contrast mode'}
        >
          {highContrast ? (
            <Sun size={iconSize} className="rotate-0 scale-100 transition-all" />
          ) : (
            <Moon size={iconSize} className="rotate-0 scale-100 transition-all" />
          )}
          <span className="sr-only">
            {highContrast ? 'Disable high contrast mode' : 'Enable high contrast mode'}
          </span>
        </Button>
        <span className="text-sm" aria-live="polite">
          {highContrast ? 'High contrast on' : 'High contrast off'}
        </span>
      </div>
    );
  }
);

HighContrastToggle.displayName = 'HighContrastToggle';