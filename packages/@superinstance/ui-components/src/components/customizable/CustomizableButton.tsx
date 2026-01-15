/**
 * Customizable UI Components - Button Component
 *
 * Adapts to user's visual preferences and accessibility settings
 */

import React from 'react';
import { useCustomizationStore } from '@superinstance/customization';

export interface CustomizableButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'small' | 'medium' | 'large';
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  loading?: boolean;
  fullWidth?: boolean;
  children?: React.ReactNode;
}

export const CustomizableButton: React.FC<CustomizableButtonProps> = ({
  variant = 'primary',
  size = 'medium',
  icon,
  iconPosition = 'left',
  loading = false,
  fullWidth = false,
  children,
  className = '',
  disabled,
  ...props
}) => {
  // Get customization settings
  const visual = useCustomizationStore((state) => state.activeProfile?.visual);
  const accessibility = visual?.accessibility;

  const animationLevel = visual?.animationLevel;
  const textScale = visual?.textScale || 1;
  const highContrast = accessibility?.highContrast;
  const reduceMotion = accessibility?.reduceMotion;

  // Calculate sizes based on user preferences
  const sizeMap = {
    small: { padding: '0.375rem 0.75rem', fontSize: 0.875 * textScale },
    medium: { padding: '0.625rem 1.25rem', fontSize: 1 * textScale },
    large: { padding: '0.875rem 1.75rem', fontSize: 1.125 * textScale },
  };

  const currentSize = sizeMap[size];

  const buttonStyle: React.CSSProperties = {
    padding: currentSize.padding,
    fontSize: `${currentSize.fontSize}rem`,
    width: fullWidth ? '100%' : 'auto',
    transition: reduceMotion ? 'none' : undefined,
  };

  const variantClasses = {
    primary: highContrast ? 'btn-primary-high-contrast' : 'btn-primary',
    secondary: highContrast ? 'btn-secondary-high-contrast' : 'btn-secondary',
    ghost: highContrast ? 'btn-ghost-high-contrast' : 'btn-ghost',
    danger: highContrast ? 'btn-danger-high-contrast' : 'btn-danger',
  };

  return (
    <button
      className={`customizable-button ${variantClasses[variant]} size-${size} ${
        loading ? 'loading' : ''
      } ${className}`}
      style={buttonStyle}
      disabled={disabled || loading}
      {...props}
    >
      {loading && (
        <span className="button-spinner" aria-hidden="true">
          ⏳
        </span>
      )}
      {!loading && icon && iconPosition === 'left' && (
        <span className="button-icon button-icon-left">{icon}</span>
      )}
      {children && <span className="button-text">{children}</span>}
      {!loading && icon && iconPosition === 'right' && (
        <span className="button-icon button-icon-right">{icon}</span>
      )}
    </button>
  );
};

export default CustomizableButton;
