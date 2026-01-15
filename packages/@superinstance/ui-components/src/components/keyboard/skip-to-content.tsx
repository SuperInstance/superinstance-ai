import * as React from 'react';
import { cn } from '@/lib/utils';
import { useAccessibility } from '@/contexts/accessibility-context';

interface SkipToContentProps extends React.HTMLAttributes<HTMLAnchorElement> {
  targetId?: string;
  children?: React.ReactNode;
}

export const SkipToContent = React.forwardRef<HTMLAnchorElement, SkipToContentProps>(
  ({ targetId = 'main-content', children = 'Skip to main content', className, ...props }, ref) => {
    const { announce, skipToContent } = useAccessibility();

    const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      const target = document.getElementById(targetId);

      if (target) {
        target.focus();
        target.scrollIntoView({ behavior: 'smooth' });
        announce(`Navigated to ${children}`);
      }
    };

    const handleKeyDown = (event: React.KeyboardEvent<HTMLAnchorElement>) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        handleClick(event);
      }
    };

    return (
      <a
        ref={ref}
        href={`#${targetId}`}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        className={cn(
          'absolute left-4 top-4 z-50 -translate-y-full bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium transition-transform hover:translate-y-0 focus:translate-y-0 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
          className
        )}
        {...props}
      >
        {children}
      </a>
    );
  }
);

SkipToContent.displayName = 'SkipToContent';