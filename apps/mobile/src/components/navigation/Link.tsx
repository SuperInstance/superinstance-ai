/**
 * Link Component
 *
 * Navigation link component for the StudyLoG.AI mobile application.
 * Provides a styled, accessible link for navigation within the app.
 */

import React, { useMemo } from 'react';
import {
  Text,
  StyleSheet,
  GestureResponderEvent,
  TextStyle,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../../styles/theme';

// Link variants
export type LinkVariant = 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'muted';
export type LinkSize = 'xs' | 'sm' | 'md' | 'lg';
export type LinkWeight = 'normal' | 'medium' | 'semibold' | 'bold';

// Link props interface
export interface LinkProps {
  // Content
  children: React.ReactNode;

  // Navigation
  onPress?: (event: GestureResponderEvent) => void;
  href?: string; // For web deep linking

  // Styling
  variant?: LinkVariant;
  size?: LinkSize;
  weight?: LinkWeight;
  underline?: boolean | 'hover' | 'always' | 'never';
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';

  // Style overrides
  style?: TextStyle;
  textStyle?: TextStyle;
  containerStyle?: ViewStyle;

  // Behavior
  disabled?: boolean;
  activeOpacity?: number;

  // Accessibility
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}

// Size configurations
const SIZE_CONFIGS = {
  xs: { fontSize: 10, lineHeight: 14 },
  sm: { fontSize: 12, lineHeight: 16 },
  md: { fontSize: 14, lineHeight: 20 },
  lg: { fontSize: 16, lineHeight: 24 },
};

// Create styles
const createStyles = (
  variant: LinkVariant,
  size: LinkSize,
  weight: LinkWeight,
  underline: boolean | 'hover' | 'always' | 'never',
  disabled: boolean,
  theme: typeof lightTheme
) => {
  const sizeConfig = SIZE_CONFIGS[size];
  const colors = theme.colors;

  // Determine color based on variant
  let color: string;
  switch (variant) {
    case 'primary':
      color = colors.primary[500];
      break;
    case 'secondary':
      color = colors.secondary[500];
      break;
    case 'success':
      color = colors.semantic.success;
      break;
    case 'warning':
      color = colors.semantic.warning;
      break;
    case 'danger':
      color = colors.semantic.error;
      break;
    case 'muted':
      color = colors.text.tertiary;
      break;
    default:
      color = colors.primary[500];
  }

  if (disabled) {
    color = colors.text.disabled;
  }

  // Determine font weight
  const fontWeightMap = {
    normal: theme.typography.fontWeight.regular,
    medium: theme.typography.fontWeight.medium,
    semibold: theme.typography.fontWeight.semibold,
    bold: theme.typography.fontWeight.bold,
  };

  // Determine underline
  const shouldUnderline = underline === 'always' || (underline === true && !disabled);

  return StyleSheet.create({
    text: {
      fontSize: sizeConfig.fontSize,
      lineHeight: sizeConfig.lineHeight,
      fontWeight: fontWeightMap[weight] as any,
      color,
      textDecorationLine: shouldUnderline ? 'underline' : 'none',
    },
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
    },
    icon: {
      marginHorizontal: 4,
    },
  });
};

/**
 * Link Component
 *
 * A styled, accessible link for navigation within the app.
 */
export const Link: React.FC<LinkProps> = React.memo((props) => {
  const {
    children,
    onPress,
    href,
    variant = 'primary',
    size = 'md',
    weight = 'medium',
    underline = true,
    icon,
    iconPosition = 'left',
    style,
    textStyle,
    containerStyle,
    disabled = false,
    activeOpacity = 0.7,
    accessibilityLabel,
    accessibilityHint,
    testID = 'link',
  } = props;

  const theme = useTheme();

  const styles = useMemo(
    () => createStyles(variant, size, weight, underline, disabled, theme),
    [variant, size, weight, underline, disabled, theme]
  );

  const handlePress = (event: GestureResponderEvent) => {
    if (disabled) {
      return;
    }

    if (href) {
      // Handle deep linking (would use Linking API in real implementation)
      console.log('Navigate to:', href);
    }

    onPress?.(event);
  };

  const renderContent = () => {
    const textElement = (
      <Text
        testID={testID}
        style={StyleSheet.compose(styles.text, textStyle, style)}
        onPress={handlePress}
        accessible
        accessibilityRole="link"
        accessibilityLabel={accessibilityLabel || (typeof children === 'string' ? children : undefined)}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled }}
      >
        {children}
      </Text>
    );

    if (!icon) {
      return textElement;
    }

    const iconElement = <View style={styles.icon}>{icon}</View>;

    return (
      <View style={StyleSheet.compose(styles.container, containerStyle)}>
        {iconPosition === 'left' && iconElement}
        {textElement}
        {iconPosition === 'right' && iconElement}
      </View>
    );
  };

  return renderContent();
});

Link.displayName = 'Link';

// Need to import View for icon container
import { View } from 'react-native';

// Button-style link (looks like a button but functions as a link)
export interface LinkButtonProps extends Omit<LinkProps, 'underline'> {
  variant?: LinkVariant | 'ghost';
  padding?: number;
  borderRadius?: number;
  backgroundColor?: string;
}

export const LinkButton: React.FC<LinkButtonProps> = React.memo((props) => {
  const {
    children,
    variant = 'primary',
    padding,
    borderRadius,
    backgroundColor,
    style,
    containerStyle,
    ...rest
  } = props;

  const theme = useTheme();

  const getBackgroundColor = () => {
    if (backgroundColor) return backgroundColor;
    if (variant === 'ghost') return 'transparent';
    return theme.colors.primary[50];
  };

  return (
    <View
      style={[
        {
          backgroundColor: getBackgroundColor(),
          paddingVertical: padding || theme.spacing.sm,
          paddingHorizontal: padding || theme.spacing.md,
          borderRadius: borderRadius || theme.borderRadius.md,
        },
        containerStyle,
      ]}
    >
      <Link
        {...rest}
        variant={variant === 'ghost' ? 'primary' : variant}
        underline="never"
        style={StyleSheet.compose(
          { textDecorationLine: 'none' },
          style
        )}
      >
        {children}
      </Link>
    </View>
  );
});

LinkButton.displayName = 'LinkButton';

// External link (opens in browser)
export interface ExternalLinkProps extends LinkProps {
  url: string;
}

export const ExternalLink: React.FC<ExternalLinkProps> = React.memo((props) => {
  const { url, children, ...rest } = props;

  const handlePress = () => {
    // In real implementation, would use:
    // Linking.openURL(url);
    console.log('Opening external URL:', url);
  };

  return (
    <Link
      {...rest}
      onPress={handlePress}
      accessibilityHint="Opens in a new window"
    >
      {children}
      <Text style={{ marginLeft: 4 }}>↗</Text>
    </Link>
  );
});

ExternalLink.displayName = 'ExternalLink';

// Breadcrumb link component
export interface BreadcrumbItem {
  label: string;
  href?: string;
  onPress?: () => void;
}

export interface BreadcrumbProps {
  items: BreadcrumbItem[];
  separator?: React.ReactNode;
  itemStyle?: TextStyle;
  activeItemStyle?: TextStyle;
  containerStyle?: ViewStyle;
}

export const Breadcrumb: React.FC<BreadcrumbProps> = React.memo((props) => {
  const {
    items,
    separator = <Text style={{ color: '#999', marginHorizontal: 8 }}>/</Text>,
    itemStyle,
    activeItemStyle,
    containerStyle,
  } = props;

  const theme = useTheme();

  return (
    <View style={[stylesBreadcrumb.container, containerStyle]}>
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        const isClickable = !isLast && (item.href || item.onPress);

        const content = (
          <Link
            key={item.label}
            onPress={item.onPress}
            href={item.href}
            variant={isLast ? 'muted' : 'primary'}
            size="sm"
            underline={isClickable}
            style={StyleSheet.compose(
              stylesBreadcrumb.item,
              isLast && stylesBreadcrumb.activeItem,
              isLast && activeItemStyle,
              !isLast && itemStyle
            )}
          >
            {item.label}
          </Link>
        );

        return (
          <React.Fragment key={item.label}>
            {content}
            {!isLast && separator}
          </React.Fragment>
        );
      })}
    </View>
  );
});

Breadcrumb.displayName = 'Breadcrumb';

const stylesBreadcrumb = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  item: {
    fontSize: 13,
  },
  activeItem: {
    // Active item styling
  },
});

// Back link (navigates back in history)
export interface BackLinkProps extends Omit<LinkProps, 'children'> {
  label?: string;
}

export const BackLink: React.FC<BackLinkProps> = React.memo((props) => {
  const {
    label = 'Back',
    icon = <Text style={{ fontSize: 16 }}>←</Text>,
    ...rest
  } = props;

  return (
    <Link
      {...rest}
      icon={icon}
      iconPosition="left"
      variant="muted"
    >
      {label}
    </Link>
  );
});

BackLink.displayName = 'BackLink';

// Skip link (accessibility feature)
export interface SkipLinkProps {
  label: string;
  to: string;
  testID?: string;
}

export const SkipLink: React.FC<SkipLinkProps> = React.memo((props) => {
  const { label, to, testID = 'skip-link' } = props;

  const theme = useTheme();

  return (
    <Link
      testID={testID}
      href={to}
      onPress={() => {
        // In real implementation, would scroll to element
        console.log('Skip to:', to);
      }}
      style={{
        position: 'absolute',
        left: -9999,
        width: 1,
        height: 1,
        overflow: 'hidden',
      }}
      accessibilityRole="link"
      accessibilityLabel={label}
      onAccessibilityTap={() => {
        console.log('Skip to:', to);
      }}
    >
      {label}
    </Link>
  );
});

SkipLink.displayName = 'SkipLink';

export default Link;
