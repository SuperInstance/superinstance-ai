/**
 * Button Component
 *
 * Reusable button component with multiple variants and sizes.
 * Supports loading states, icons, and full-width mode.
 */

import React, { useMemo } from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ViewStyle,
  TextStyle,
  ActivityIndicator,
  View,
} from 'react-native';
import { lightTheme, useTheme } from '../../styles/theme';

// Button variants
export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

// Button props interface
export interface ButtonProps {
  // Content
  children: React.ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;

  // Behavior
  onPress?: () => void | Promise<void>;
  onLongPress?: () => void;
  disabled?: boolean;
  loading?: boolean;

  // Styling
  fullWidth?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  style?: ViewStyle;
  textStyle?: TextStyle;

  // Accessibility
  accessibilityLabel?: string;
  testID?: string;

  // Theme override (for testing purposes)
  isDark?: boolean;
}

// Size configurations
const SIZE_CONFIGS = {
  xs: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    fontSize: 10,
    iconSize: 12,
    minHeight: 24,
  },
  sm: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    fontSize: 12,
    iconSize: 14,
    minHeight: 28,
  },
  md: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    fontSize: 14,
    iconSize: 16,
    minHeight: 40,
  },
  lg: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    fontSize: 16,
    iconSize: 18,
    minHeight: 48,
  },
  xl: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    fontSize: 18,
    iconSize: 20,
    minHeight: 56,
  },
};

// Create styles based on variant and size
const createStyles = (
  variant: ButtonVariant,
  size: ButtonSize,
  disabled: boolean,
  loading: boolean,
  theme: typeof lightTheme
) => {
  const sizeConfig = SIZE_CONFIGS[size];
  const colors = theme.colors;

  // Background color based on variant
  let backgroundColor: string;
  let borderColor: string;
  let textColor: string;

  if (disabled || loading) {
    backgroundColor = colors.gray[200];
    borderColor = 'transparent';
    textColor = colors.gray[500];
  } else {
    switch (variant) {
      case 'primary':
        backgroundColor = colors.primary[500];
        borderColor = 'transparent';
        textColor = '#FFFFFF';
        break;
      case 'secondary':
        backgroundColor = colors.secondary[500];
        borderColor = 'transparent';
        textColor = '#FFFFFF';
        break;
      case 'outline':
        backgroundColor = 'transparent';
        borderColor = colors.primary[500];
        textColor = colors.primary[500];
        break;
      case 'ghost':
        backgroundColor = 'transparent';
        borderColor = 'transparent';
        textColor = colors.primary[500];
        break;
      case 'danger':
        backgroundColor = colors.semantic.error;
        borderColor = 'transparent';
        textColor = '#FFFFFF';
        break;
      default:
        backgroundColor = colors.primary[500];
        borderColor = 'transparent';
        textColor = '#FFFFFF';
    }
  }

  return StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor,
      borderWidth: variant === 'outline' ? 1 : 0,
      borderColor,
      borderRadius: theme.borderRadius.md,
      paddingVertical: sizeConfig.paddingVertical,
      paddingHorizontal: sizeConfig.paddingHorizontal,
      minHeight: sizeConfig.minHeight,
    },
    text: {
      fontSize: sizeConfig.fontSize,
      fontWeight: '600' as const,
      color: textColor,
      textAlign: 'center',
    },
    iconContainer: {
      marginHorizontal: 4,
    },
    loadingSpinner: {
      marginHorizontal: 8,
    },
  });
};

/**
 * Button Component
 */
export const Button: React.FC<ButtonProps> = React.memo((props) => {
  const {
    children,
    variant = 'primary',
    size = 'md',
    onPress,
    onLongPress,
    disabled = false,
    loading = false,
    fullWidth = false,
    icon,
    iconPosition = 'left',
    style,
    textStyle,
    accessibilityLabel,
    testID = 'button',
    isDark: isDarkOverride,
  } = props;

  const theme = useTheme();

  const isDisabled = disabled || loading;
  const styles = useMemo(
    () => createStyles(variant, size, isDisabled, loading, theme),
    [variant, size, isDisabled, loading, theme]
  );

  const handlePress = async () => {
    if (isDisabled || loading || !onPress) {
      return;
    }
    await onPress();
  };

  // Render content with icon
  const renderContent = () => {
    if (loading) {
      return (
        <>
          <ActivityIndicator
            size="small"
            color={variant === 'outline' || variant === 'ghost' ? theme.colors.primary[500] : '#FFFFFF'}
            style={styles.loadingSpinner}
          />
          <Text style={StyleSheet.compose(styles.text, textStyle)}>
            {typeof children === 'string' ? children : 'Loading...'}
          </Text>
        </>
      );
    }

    const iconElement = icon ? (
      <View style={styles.iconContainer}>{icon}</View>
    ) : null;

    return (
      <>
        {iconPosition === 'left' && iconElement}
        <Text style={StyleSheet.compose(styles.text, textStyle)}>
          {children}
        </Text>
        {iconPosition === 'right' && iconElement}
      </>
    );
  };

  return (
    <TouchableOpacity
      testID={testID}
      accessibilityLabel={accessibilityLabel || (typeof children === 'string' ? children : undefined)}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      onPress={handlePress}
      onLongPress={onLongPress}
      disabled={isDisabled}
      activeOpacity={0.7}
      style={StyleSheet.compose(
        styles.container,
        fullWidth && { width: '100%' } as ViewStyle,
        style
      )}
    >
      {renderContent()}
    </TouchableOpacity>
  );
});

Button.displayName = 'Button';

// Export preset buttons for convenience
export const PrimaryButton: React.FC<Omit<ButtonProps, 'variant'>> = (props) => (
  <Button {...props} variant="primary" />
);

export const SecondaryButton: React.FC<Omit<ButtonProps, 'variant'>> = (props) => (
  <Button {...props} variant="secondary" />
);

export const OutlineButton: React.FC<Omit<ButtonProps, 'variant'>> = (props) => (
  <Button {...props} variant="outline" />
);

export const GhostButton: React.FC<Omit<ButtonProps, 'variant'>> = (props) => (
  <Button {...props} variant="ghost" />
);

export const DangerButton: React.FC<Omit<ButtonProps, 'variant'>> = (props) => (
  <Button {...props} variant="danger" />
);

// Icon button component
export interface IconButtonProps extends Omit<ButtonProps, 'children'> {
  icon: React.ReactNode;
  accessibilityLabel: string;
}

export const IconButton: React.FC<IconButtonProps> = (props) => {
  const { icon, size = 'md', ...rest } = props;

  const sizeConfig = SIZE_CONFIGS[size];
  const iconSize = sizeConfig.iconSize;

  return (
    <Button
      {...rest}
      style={StyleSheet.compose(
        rest.style,
        {
          width: sizeConfig.minHeight,
          padding: 0,
        } as ViewStyle
      )}
    >
      <View style={{ width: iconSize, height: iconSize }}>{icon}</View>
    </Button>
  );
};

export default Button;
