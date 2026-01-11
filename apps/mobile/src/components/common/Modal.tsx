/**
 * Modal Component
 *
 * Reusable modal dialog component with animations and multiple variants.
 * Supports various content types, scrollable content, and custom actions.
 */

import React, { useEffect, useRef, useMemo } from 'react';
import {
  Modal as RNModal,
  View,
  Text,
  StyleSheet,
  ViewStyle,
  Animated,
  Dimensions,
  Pressable,
  ScrollView,
  ScrollViewProps,
  StatusBar,
  Platform,
} from 'react-native';
import { lightTheme, useTheme } from '../../styles/theme';

// Modal variants
export type ModalVariant = 'center' | 'bottom' | 'full';
export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | 'full';

// Modal props interface
export interface ModalProps {
  // Visibility
  visible: boolean;
  onRequestClose: () => void;

  // Content
  children: React.ReactNode;
  title?: string;
  subtitle?: string;

  // Actions
  primaryAction?: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
    loading?: boolean;
  };
  secondaryAction?: {
    label: string;
    onPress: () => void;
  };
  tertiaryAction?: {
    label: string;
    onPress: () => void;
  };

  // Styling
  variant?: ModalVariant;
  size?: ModalSize;
  contentContainerStyle?: ViewStyle;
  containerStyle?: ViewStyle;

  // Behavior
  dismissable?: boolean;
  scrollable?: boolean;
  scrollViewProps?: ScrollViewProps;
  showCloseButton?: boolean;
  animationDuration?: number;

  // Status bar
  statusBarStyle?: 'default' | 'light-content' | 'dark-content';
  hideStatusBar?: boolean;

  // Accessibility
  testID?: string;
}

// Screen dimensions
const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get('window');

// Size configurations for center modal
const SIZE_CONFIGS: Record<ModalSize, number> = {
  sm: SCREEN_WIDTH * 0.85,
  md: SCREEN_WIDTH * 0.9,
  lg: SCREEN_WIDTH * 0.95,
  xl: SCREEN_WIDTH * 0.98,
  full: SCREEN_WIDTH * 0.98,
};

// Height configurations for bottom modal
const BOTTOM_HEIGHT_CONFIGS: Record<ModalSize, string> = {
  sm: '40%',
  md: '60%',
  lg: '70%',
  xl: '85%',
  full: '95%',
};

// Create styles
const createStyles = (
  variant: ModalVariant,
  size: ModalSize,
  theme: typeof lightTheme
) => {
  const colors = theme.colors;

  // Modal container styles based on variant
  let modalContainerStyle: ViewStyle;
  let modalContentStyle: ViewStyle;

  switch (variant) {
    case 'center':
      modalContainerStyle = {
        justifyContent: 'center',
        alignItems: 'center',
        padding: theme.spacing.lg,
      };
      modalContentStyle = {
        width: SIZE_CONFIGS[size],
        maxHeight: SCREEN_HEIGHT * 0.85,
        borderRadius: theme.borderRadius.xl,
        backgroundColor: colors.background.primary,
      };
      break;

    case 'bottom':
      modalContainerStyle = {
        justifyContent: 'flex-end',
        alignItems: 'center',
      };
      modalContentStyle = {
        width: '100%',
        maxHeight: BOTTOM_HEIGHT_CONFIGS[size] as unknown as number,
        borderTopLeftRadius: theme.borderRadius.xl,
        borderTopRightRadius: theme.borderRadius.xl,
        backgroundColor: colors.background.primary,
        paddingBottom: theme.spacing.xl,
      };
      break;

    case 'full':
      modalContainerStyle = {
        justifyContent: 'center',
        alignItems: 'center',
      };
      modalContentStyle = {
        width: '100%',
        height: '100%',
        backgroundColor: colors.background.primary,
      };
      break;
  }

  return StyleSheet.create({
    modalContainer: {
      flex: 1,
      backgroundColor: colors.overlay.default,
      ...modalContainerStyle,
    },
    modalContent: {
      ...modalContentStyle,
      ...theme.shadows.xl,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: theme.spacing.lg,
      borderBottomWidth: 1,
      borderBottomColor: colors.border.default,
    },
    headerBottom: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: theme.spacing.lg,
      borderTopLeftRadius: theme.borderRadius.xl,
      borderTopRightRadius: theme.borderRadius.xl,
      backgroundColor: colors.background.secondary,
    },
    title: {
      fontSize: theme.typography.fontSize.xl,
      fontWeight: theme.typography.fontWeight.bold as any,
      color: colors.text.primary,
      flex: 1,
    },
    subtitle: {
      fontSize: theme.typography.fontSize.sm,
      color: colors.text.secondary,
      marginTop: theme.spacing.xs,
    },
    closeButton: {
      padding: theme.spacing.sm,
      marginLeft: theme.spacing.sm,
    },
    closeButtonText: {
      fontSize: 24,
      color: colors.text.secondary,
    },
    content: {
      padding: theme.spacing.lg,
    },
    scrollContent: {
      flexGrow: 1,
    },
    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: theme.spacing.sm,
      padding: theme.spacing.lg,
      borderTopWidth: 1,
      borderTopColor: colors.border.default,
    },
    actionsStacked: {
      flexDirection: 'column',
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.lg,
      paddingBottom: theme.spacing.lg,
    },
    handle: {
      width: 40,
      height: 4,
      backgroundColor: colors.gray[400],
      borderRadius: 2,
      alignSelf: 'center',
      marginTop: theme.spacing.sm,
    },
  });
};

/**
 * Modal Component
 */
export const Modal: React.FC<ModalProps> = React.memo((props) => {
  const {
    visible,
    onRequestClose,
    children,
    title,
    subtitle,
    primaryAction,
    secondaryAction,
    tertiaryAction,
    variant = 'center',
    size = 'md',
    contentContainerStyle,
    containerStyle,
    dismissable = true,
    scrollable = false,
    scrollViewProps,
    showCloseButton = true,
    animationDuration = 300,
    statusBarStyle = 'dark-content',
    hideStatusBar = false,
    testID = 'modal',
  } = props;

  const theme = useTheme();
  const styles = useMemo(
    () => createStyles(variant, size, theme),
    [variant, size, theme]
  );

  // Animation values
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(variant === 'bottom' ? 1 : 0)).current;
  const scaleAnim = useRef(new Animated.Value(variant === 'center' ? 0.9 : 1)).current;

  // Handle show/hide animations
  useEffect(() => {
    if (visible) {
      // Show animations
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: animationDuration,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: animationDuration,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: animationDuration,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      // Reset animations for next show
      fadeAnim.setValue(0);
      slideAnim.setValue(variant === 'bottom' ? 1 : 0);
      scaleAnim.setValue(variant === 'center' ? 0.9 : 1);
    }
  }, [visible, animationDuration, variant]);

  // Determine animation style
  const getAnimatedStyle = (): Animated.AnimatedProps<ViewStyle> => {
    const baseStyle = {
      opacity: fadeAnim,
    };

    if (variant === 'bottom') {
      return {
        ...baseStyle,
        transform: [{ translateY: slideAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, SCREEN_HEIGHT],
        }) }],
      };
    } else if (variant === 'center') {
      return {
        ...baseStyle,
        transform: [{ scale: scaleAnim }],
      };
    }

    return baseStyle;
  };

  // Handle backdrop press
  const handleBackdropPress = () => {
    if (dismissable) {
      onRequestClose();
    }
  };

  // Render header
  const renderHeader = () => {
    if (!title && variant !== 'bottom') {
      return null;
    }

    const headerStyle = variant === 'bottom' ? styles.headerBottom : styles.header;
    const showHandle = variant === 'bottom';

    return (
      <View style={headerStyle}>
        <View style={{ flex: 1 }}>
          {showHandle && <View style={styles.handle} />}
          {title && (
            <Text style={styles.title}>{title}</Text>
          )}
          {subtitle && (
            <Text style={styles.subtitle}>{subtitle}</Text>
          )}
        </View>
        {showCloseButton && (
          <Pressable
            onPress={onRequestClose}
            style={styles.closeButton}
            hitSlop={8}
            accessibilityLabel="Close"
            accessibilityRole="button"
          >
            <Text style={styles.closeButtonText}>✕</Text>
          </Pressable>
        )}
      </View>
    );
  };

  // Render actions
  const renderActions = () => {
    if (!primaryAction && !secondaryAction && !tertiaryAction) {
      return null;
    }

    // Stack actions on small screens for bottom modal
    const stacked = variant === 'bottom' && SCREEN_WIDTH < 380;
    const actionsStyle = stacked ? styles.actionsStacked : styles.actions;

    return (
      <View style={actionsStyle}>
        {tertiaryAction && (
          <Pressable
            onPress={tertiaryAction.onPress}
            style={({ pressed }) => ({
              opacity: pressed ? 0.5 : 1,
              padding: theme.spacing.sm,
            })}
            accessibilityRole="button"
          >
            <Text style={{ color: theme.colors.primary[500] }}>
              {tertiaryAction.label}
            </Text>
          </Pressable>
        )}
        {secondaryAction && (
          <Pressable
            onPress={secondaryAction.onPress}
            style={({ pressed }) => ({
              opacity: pressed ? 0.5 : 1,
              padding: theme.spacing.sm,
            })}
            accessibilityRole="button"
          >
            <Text style={{ color: theme.colors.text.secondary }}>
              {secondaryAction.label}
            </Text>
          </Pressable>
        )}
        {primaryAction && (
          <Pressable
            onPress={primaryAction.onPress}
            disabled={primaryAction.disabled || primaryAction.loading}
            style={({ pressed }) => [
              {
                opacity: pressed ? 0.8 : 1,
                backgroundColor: primaryAction.disabled
                  ? theme.colors.gray[300]
                  : theme.colors.primary[500],
                paddingHorizontal: theme.spacing.lg,
                paddingVertical: theme.spacing.sm,
                borderRadius: theme.borderRadius.md,
              },
            ]}
            accessibilityRole="button"
            accessibilityState={{ disabled: primaryAction.disabled }}
          >
            <Text style={{ color: '#FFFFFF', fontWeight: '600' }}>
              {primaryAction.loading ? '...' : primaryAction.label}
            </Text>
          </Pressable>
        )}
      </View>
    );
  };

  // Render content
  const renderContent = () => {
    const content = (
      <View style={StyleSheet.compose(styles.content, contentContainerStyle)}>
        {children}
      </View>
    );

    if (scrollable) {
      return (
        <ScrollView
          {...scrollViewProps}
          style={[styles.content, contentContainerStyle, scrollViewProps?.style]}
          contentContainerStyle={styles.scrollContent}
          bounces={false}
        >
          {children}
        </ScrollView>
      );
    }

    return content;
  };

  return (
    <RNModal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onRequestClose}
      testID={testID}
      statusBarTranslucent={hideStatusBar}
    >
      {hideStatusBar && (
        <StatusBar
          barStyle={statusBarStyle}
          backgroundColor="transparent"
          translucent
        />
      )}

      <Animated.View style={[styles.modalContainer, getAnimatedStyle()]}>
        {/* Backdrop */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleBackdropPress}
          disabled={!dismissable}
        />

        {/* Modal Content */}
        <View style={StyleSheet.compose(styles.modalContent, containerStyle)}>
          {renderHeader()}
          {renderContent()}
          {renderActions()}
        </View>
      </Animated.View>
    </RNModal>
  );
});

Modal.displayName = 'Modal';

// Alert Modal - Simplified modal for alerts and confirmations
export interface AlertModalProps {
  visible: boolean;
  onDismiss: () => void;
  title: string;
  message?: string;
  variant?: 'info' | 'success' | 'warning' | 'error';
  confirmLabel?: string;
  onConfirm?: () => void;
  showCancel?: boolean;
  cancelLabel?: string;
}

export const AlertModal: React.FC<AlertModalProps> = React.memo((props) => {
  const {
    visible,
    onDismiss,
    title,
    message,
    variant = 'info',
    confirmLabel = 'OK',
    onConfirm,
    showCancel = true,
    cancelLabel = 'Cancel',
  } = props;

  const theme = useTheme();

  const variantIcons = {
    info: 'ℹ️',
    success: '✅',
    warning: '⚠️',
    error: '❌',
  };

  const handleConfirm = () => {
    onConfirm?.();
    onDismiss();
  };

  return (
    <Modal
      visible={visible}
      onRequestClose={onDismiss}
      title={title}
      variant="center"
      size="sm"
      primaryAction={{
        label: confirmLabel,
        onPress: handleConfirm,
      }}
      secondaryAction={showCancel ? {
        label: cancelLabel,
        onPress: onDismiss,
      } : undefined}
    >
      <View style={{ alignItems: 'center', paddingVertical: theme.spacing.lg }}>
        <Text style={{ fontSize: 48 }}>{variantIcons[variant]}</Text>
        {message && (
          <Text style={{
            textAlign: 'center',
            color: theme.colors.text.secondary,
            marginTop: theme.spacing.md,
          }}>
            {message}
          </Text>
        )}
      </View>
    </Modal>
  );
});

AlertModal.displayName = 'AlertModal';

export default Modal;
