/**
 * Input Component
 *
 * Reusable text input component with multiple variants and states.
 * Supports icons, error messages, character counts, and password visibility.
 */

import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  TextInput,
  Text,
  StyleSheet,
  ViewStyle,
  TextStyle,
  TextInputProps,
  NativeSyntheticEvent,
  TextInputFocusEventData,
  Pressable,
} from 'react-native';
import { lightTheme, useTheme } from '../../styles/theme';

// Input variants
export type InputVariant = 'default' | 'filled' | 'outlined';
export type InputSize = 'sm' | 'md' | 'lg';

// Input props interface
export interface InputProps extends Omit<TextInputProps, 'style' | 'onChange'> {
  // Label
  label?: string;
  labelStyle?: TextStyle;

  // Helper text
  helperText?: string;
  error?: string;
  errorStyle?: TextStyle;

  // Styling
  variant?: InputVariant;
  size?: InputSize;
  containerStyle?: ViewStyle;
  inputStyle?: TextStyle;
  inputContainerStyle?: ViewStyle;

  // Icons
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  onRightIconPress?: () => void;

  // Character count
  showCharCount?: boolean;
  maxLength?: number;

  // Controlled value
  value?: string;
  onChange?: (value: string) => void;

  // Focus state callback
  onFocus?: (e: NativeSyntheticEvent<TextInputFocusEventData>) => void;
  onBlur?: (e: NativeSyntheticEvent<TextInputFocusEventData>) => void;

  // Accessibility
  accessibilityLabel?: string;
  testID?: string;
}

// Size configurations
const SIZE_CONFIGS = {
  sm: {
    fontSize: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    minHeight: 36,
    iconSize: 16,
  },
  md: {
    fontSize: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    minHeight: 44,
    iconSize: 18,
  },
  lg: {
    fontSize: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    minHeight: 52,
    iconSize: 20,
  },
};

// Create styles based on variant and state
const createStyles = (
  variant: InputVariant,
  size: InputSize,
  hasError: boolean,
  isFocused: boolean,
  theme: typeof lightTheme
) => {
  const sizeConfig = SIZE_CONFIGS[size];
  const colors = theme.colors;

  // Determine border colors
  let borderColor = colors.border.default;
  let borderWidth = 1;

  if (hasError) {
    borderColor = colors.border.error;
    borderWidth = 2;
  } else if (isFocused) {
    borderColor = colors.border.focus;
    borderWidth = 2;
  }

  // Determine background color
  let backgroundColor: string;
  if (variant === 'filled') {
    backgroundColor = colors.background.secondary;
  } else {
    backgroundColor = colors.background.primary;
  }

  return StyleSheet.create({
    container: {
      width: '100%',
    },
    label: {
      fontSize: theme.typography.fontSize.sm,
      fontWeight: theme.typography.fontWeight.medium as any,
      color: hasError ? colors.border.error : colors.text.secondary,
      marginBottom: theme.spacing.xs,
    },
    inputContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor,
      borderRadius: theme.borderRadius.md,
      borderWidth: variant === 'outlined' ? borderWidth : 0,
      borderColor,
      minHeight: sizeConfig.minHeight,
      overflow: 'hidden',
    },
    inputContainerFilled: {
      borderBottomWidth: hasError || isFocused ? 2 : 1,
      borderBottomColor: hasError ? colors.border.error : isFocused ? colors.border.focus : colors.border.default,
      borderRadius: 0,
      backgroundColor: colors.background.secondary,
    },
    leftIcon: {
      marginLeft: theme.spacing.sm,
      marginRight: theme.spacing.xs,
    },
    rightIcon: {
      marginRight: theme.spacing.sm,
      marginLeft: theme.spacing.xs,
    },
    input: {
      flex: 1,
      fontSize: sizeConfig.fontSize,
      color: colors.text.primary,
      paddingVertical: sizeConfig.paddingVertical,
      paddingHorizontal: variant === 'outlined' ? 0 : theme.spacing.sm,
      minHeight: sizeConfig.minHeight,
    },
    helperText: {
      fontSize: theme.typography.fontSize.sm,
      color: hasError ? colors.border.error : colors.text.tertiary,
      marginTop: theme.spacing.xs,
    },
    charCount: {
      fontSize: theme.typography.fontSize.xs,
      color: colors.text.tertiary,
      marginTop: theme.spacing.xs,
      textAlign: 'right',
    },
  });
};

/**
 * Input Component
 */
export const Input: React.FC<InputProps> = React.memo((props) => {
  const {
    label,
    labelStyle,
    helperText,
    error,
    errorStyle,
    variant = 'default',
    size = 'md',
    containerStyle,
    inputStyle,
    inputContainerStyle,
    leftIcon,
    rightIcon,
    onRightIconPress,
    showCharCount = false,
    maxLength,
    value,
    onChange,
    onFocus,
    onBlur,
    accessibilityLabel,
    testID = 'input',
    editable = true,
    ...textInputProps
  } = props;

  const theme = useTheme();
  const [isFocused, setIsFocused] = useState(false);

  const hasError = !!error;
  const styles = useMemo(
    () => createStyles(variant, size, hasError, isFocused, theme),
    [variant, size, hasError, isFocused, theme]
  );

  const handleFocus = useCallback((e: NativeSyntheticEvent<TextInputFocusEventData>) => {
    setIsFocused(true);
    onFocus?.(e);
  }, [onFocus]);

  const handleBlur = useCallback((e: NativeSyntheticEvent<TextInputFocusEventData>) => {
    setIsFocused(false);
    onBlur?.(e);
  }, [onBlur]);

  const handleChange = useCallback((text: string) => {
    onChange?.(text);
  }, [onChange]);

  // Character count display
  const charCount = value?.length ?? 0;
  const charLimitExceeded = maxLength && charCount > maxLength;

  return (
    <View style={StyleSheet.compose(styles.container, containerStyle)}>
      {/* Label */}
      {label && (
        <Text style={StyleSheet.compose(styles.label, labelStyle)}>
          {label}
        </Text>
      )}

      {/* Input Container */}
      <View
        style={StyleSheet.compose(
          variant === 'filled'
            ? styles.inputContainerFilled
            : styles.inputContainer,
          !editable && { opacity: 0.5 },
          inputContainerStyle
        )}
      >
        {/* Left Icon */}
        {leftIcon && (
          <View style={styles.leftIcon}>
            {leftIcon}
          </View>
        )}

        {/* Text Input */}
        <TextInput
          testID={testID}
          value={value}
          onChangeText={handleChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          editable={editable}
          placeholderTextColor={theme.colors.text.tertiary}
          style={StyleSheet.compose(styles.input, inputStyle)}
          maxLength={maxLength}
          accessibilityLabel={accessibilityLabel || label}
          accessibilityState={{ disabled: !editable }}
          {...textInputProps}
        />

        {/* Right Icon */}
        {rightIcon && (
          <Pressable
            onPress={onRightIconPress}
            disabled={!onRightIconPress}
            hitSlop={8}
            style={styles.rightIcon}
          >
            {rightIcon}
          </Pressable>
        )}
      </View>

      {/* Helper Text / Error */}
      {(helperText || error) && (
        <Text style={StyleSheet.compose(styles.helperText, errorStyle)}>
          {error || helperText}
        </Text>
      )}

      {/* Character Count */}
      {showCharCount && maxLength && (
        <Text
          style={[
            styles.charCount,
            charLimitExceeded && { color: theme.colors.border.error },
          ]}
        >
          {charCount} / {maxLength}
        </Text>
      )}
    </View>
  );
});

Input.displayName = 'Input';

// Password Input Component
export interface PasswordInputProps extends Omit<InputProps, 'rightIcon' | 'secureTextEntry'> {
  showVisibilityToggle?: boolean;
}

export const PasswordInput: React.FC<PasswordInputProps> = React.memo((props) => {
  const { showVisibilityToggle = true, ...rest } = props;

  const [showPassword, setShowPassword] = useState(true);
  const theme = useTheme();

  const EyeIcon = (
    <Text style={{ fontSize: 20, color: theme.colors.text.secondary }}>
      {showPassword ? '👁️' : '👁️‍🗨️'}
    </Text>
  );

  return (
    <Input
      {...rest}
      secureTextEntry={showPassword}
      rightIcon={showVisibilityToggle ? EyeIcon : undefined}
      onRightIconPress={() => setShowPassword(!showPassword)}
      testID="password-input"
    />
  );
});

PasswordInput.displayName = 'PasswordInput';

// Search Input Component
export interface SearchInputProps extends Omit<InputProps, 'leftIcon'> {
  onClear?: () => void;
  showClearButton?: boolean;
}

export const SearchInput: React.FC<SearchInputProps> = React.memo((props) => {
  const {
    value = '',
    onClear,
    showClearButton = true,
    onChange,
    ...rest
  } = props;

  const theme = useTheme();

  const SearchIcon = (
    <Text style={{ fontSize: 18, color: theme.colors.text.tertiary }}>
      🔍
    </Text>
  );

  const ClearIcon = value.length > 0 ? (
    <Pressable onPress={() => { onChange?.(''); onClear?.(); }} hitSlop={8}>
      <Text style={{ fontSize: 18, color: theme.colors.text.tertiary }}>
        ✕
      </Text>
    </Pressable>
  ) : null;

  return (
    <Input
      {...rest}
      value={value}
      onChange={onChange}
      leftIcon={SearchIcon}
      rightIcon={showClearButton ? ClearIcon : undefined}
      placeholder="Search..."
      testID="search-input"
    />
  );
});

SearchInput.displayName = 'SearchInput';

// Text Area Component
export interface TextAreaProps extends Omit<InputProps, 'multiline' | 'numberOfLines'> {
  minLines?: number;
  maxLines?: number;
  autoExpand?: boolean;
}

export const TextArea: React.FC<TextAreaProps> = React.memo((props) => {
  const {
    minLines = 3,
    maxLines = 6,
    autoExpand = false,
    size = 'md',
    ...rest
  } = props;

  return (
    <Input
      {...rest}
      size={size}
      multiline
      numberOfLines={autoExpand ? undefined : minLines}
      style={{ textAlignVertical: 'top', minHeight: 80 }}
      testID="text-area"
    />
  );
});

TextArea.displayName = 'TextArea';

export default Input;
