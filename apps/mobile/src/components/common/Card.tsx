/**
 * Card Component
 *
 * Reusable card container component with multiple variants.
 * Supports padding, shadows, borders, and pressable states.
 */

import React, { useMemo } from 'react';
import {
  View,
  StyleSheet,
  ViewStyle,
  TouchableOpacity,
  TouchableOpacityProps,
} from 'react-native';
import { lightTheme, useTheme } from '../../styles/theme';

// Card variants
export type CardVariant = 'default' | 'outlined' | 'elevated' | 'filled';

// Card padding preset
export type CardPadding = 'none' | 'xs' | 'sm' | 'md' | 'lg' | 'xl';

// Card props interface
export interface CardProps {
  // Content
  children: React.ReactNode;

  // Styling
  variant?: CardVariant;
  padding?: CardPadding;
  borderRadius?: number;

  // Behavior
  pressable?: boolean;
  onPress?: TouchableOpacityProps['onPress'];
  onLongPress?: TouchableOpacityProps['onLongPress'];
  disabled?: boolean;
  activeOpacity?: number;

  // Style overrides
  style?: ViewStyle;
  contentStyle?: ViewStyle;

  // Appearance
  backgroundColor?: string;
  borderColor?: string;
  shadow?: boolean;

  // Accessibility
  accessible?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;

  // Theme colors for dark mode
  useDarkColor?: boolean;
}

// Padding configurations
const PADDING_CONFIGS: Record<CardPadding, number> = {
  none: 0,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
};

// Create styles based on variant
const createStyles = (
  variant: CardVariant,
  padding: CardPadding,
  borderRadius: number,
  theme: typeof lightTheme,
  backgroundColor?: string,
  borderColor?: string,
  shadow: boolean = true
) => {
  const colors = theme.colors;

  // Determine background color
  let bgColor = backgroundColor;
  if (!bgColor) {
    switch (variant) {
      case 'default':
      case 'outlined':
        bgColor = colors.background.primary;
        break;
      case 'elevated':
        bgColor = colors.background.primary;
        break;
      case 'filled':
        bgColor = colors.background.secondary;
        break;
    }
  }

  // Determine border
  let borderStyle: ViewStyle = {};
  if (variant === 'outlined' || borderColor) {
    borderStyle = {
      borderWidth: 1,
      borderColor: borderColor || colors.border.default,
    };
  }

  // Determine shadow
  let shadowStyle: ViewStyle = {};
  if ((variant === 'elevated' || shadow) && theme.mode === 'light') {
    shadowStyle = {
      ...theme.shadows.md,
    };
  }

  return StyleSheet.create({
    card: {
      backgroundColor: bgColor,
      borderRadius,
      padding: PADDING_CONFIGS[padding],
      overflow: 'hidden',
      ...borderStyle,
      ...shadowStyle,
    },
    pressable: {
      cursor: 'pointer',
    },
    content: {
      flex: 1,
    },
  });
};

/**
 * Card Component
 */
export const Card: React.FC<CardProps> = React.memo((props) => {
  const {
    children,
    variant = 'default',
    padding = 'md',
    borderRadius,
    pressable = false,
    onPress,
    onLongPress,
    disabled = false,
    activeOpacity = 0.7,
    style,
    contentStyle,
    backgroundColor,
    borderColor,
    shadow = true,
    accessible = true,
    accessibilityLabel,
    accessibilityHint,
    testID = 'card',
    useDarkColor,
  } = props;

  const theme = useTheme();
  const defaultBorderRadius = theme.borderRadius.lg;

  const styles = useMemo(
    () => createStyles(
      variant,
      padding,
      borderRadius !== undefined ? borderRadius : defaultBorderRadius,
      theme,
      backgroundColor,
      borderColor,
      shadow
    ),
    [variant, padding, borderRadius, defaultBorderRadius, theme, backgroundColor, borderColor, shadow]
  );

  const cardContent = (
    <View style={StyleSheet.compose(styles.content, contentStyle)}>
      {children}
    </View>
  );

  const accessibilityProps = {
    accessible,
    accessibilityLabel,
    accessibilityHint,
    accessibilityRole: pressable ? 'button' : 'none',
    accessibilityState: { disabled },
  };

  if (pressable) {
    return (
      <TouchableOpacity
        testID={testID}
        onPress={onPress}
        onLongPress={onLongPress}
        disabled={disabled}
        activeOpacity={activeOpacity}
        style={StyleSheet.compose(
          styles.card,
          styles.pressable,
          style
        )}
        {...accessibilityProps}
      >
        {cardContent}
      </TouchableOpacity>
    );
  }

  return (
    <View
      testID={testID}
      style={StyleSheet.compose(styles.card, style)}
      {...accessibilityProps}
    >
      {cardContent}
    </View>
  );
});

Card.displayName = 'Card';

// Preset card variants
export interface OutlinedCardProps extends Omit<CardProps, 'variant'> {}
export const OutlinedCard: React.FC<OutlinedCardProps> = (props) => (
  <Card {...props} variant="outlined" />
);

export interface ElevatedCardProps extends Omit<CardProps, 'variant'> {}
export const ElevatedCard: React.FC<ElevatedCardProps> = (props) => (
  <Card {...props} variant="elevated" />
);

export interface FilledCardProps extends Omit<CardProps, 'variant'> {}
export const FilledCard: React.FC<FilledCardProps> = (props) => (
  <Card {...props} variant="filled" />
);

// Card header component
export interface CardHeaderProps {
  children: React.ReactNode;
  style?: ViewStyle;
  testID?: string;
}

export const CardHeader: React.FC<CardHeaderProps> = ({ children, style, testID = 'card-header' }) => {
  const theme = useTheme();

  return (
    <View
      testID={testID}
      style={StyleSheet.compose({
        marginBottom: theme.spacing.md,
      }, style)}
    >
      {children}
    </View>
  );
};

// Card title component
export interface CardTitleProps {
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  style?: ViewStyle;
  testID?: string;
}

export const CardTitle: React.FC<CardTitleProps> = ({
  children,
  size = 'lg',
  style,
  testID = 'card-title'
}) => {
  const theme = useTheme();

  const fontSize = {
    sm: theme.typography.fontSize.base,
    md: theme.typography.fontSize.lg,
    lg: theme.typography.fontSize.xl,
    xl: theme.typography.fontSize['2xl'],
  };

  return (
    <View
      testID={testID}
      style={StyleSheet.compose({
        marginBottom: theme.spacing.xs,
      }, style)}
    >
      {typeof children === 'string' ? (
        <Text
          style={{
            fontSize: fontSize[size],
            fontWeight: theme.typography.fontWeight.semibold as any,
            color: theme.colors.text.primary,
          }}
        >
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
};

// Card content component
export interface CardContentProps {
  children: React.ReactNode;
  style?: ViewStyle;
  testID?: string;
}

export const CardContent: React.FC<CardContentProps> = ({ children, style, testID = 'card-content' }) => {
  return (
    <View testID={testID} style={style}>
      {children}
    </View>
  );
};

// Card footer component
export interface CardFooterProps {
  children: React.ReactNode;
  style?: ViewStyle;
  testID?: string;
}

export const CardFooter: React.FC<CardFooterProps> = ({ children, style, testID = 'card-footer' }) => {
  const theme = useTheme();

  return (
    <View
      testID={testID}
      style={StyleSheet.compose({
        marginTop: theme.spacing.md,
        paddingTop: theme.spacing.md,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border.default,
      }, style)}
    >
      {children}
    </View>
  );
};

// Card actions component (for buttons at the bottom)
export interface CardActionsProps {
  children: React.ReactNode;
  align?: 'left' | 'center' | 'right' | 'space-between';
  style?: ViewStyle;
  testID?: string;
}

export const CardActions: React.FC<CardActionsProps> = ({
  children,
  align = 'right',
  style,
  testID = 'card-actions'
}) => {
  const theme = useTheme();

  const justifyContent = {
    left: 'flex-start',
    center: 'center',
    right: 'flex-end',
    'space-between': 'space-between',
  }[align];

  return (
    <View
      testID={testID}
      style={StyleSheet.compose({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: justifyContent as any,
        gap: theme.spacing.sm,
        marginTop: theme.spacing.md,
      }, style)}
    >
      {children}
    </View>
  );
};

// Need to import Text for CardTitle
import { Text } from 'react-native';

export default Card;
