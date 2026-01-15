/**
 * Enhanced Input Component
 *
 * Beautiful, accessible input component with:
 * - Floating labels
 * - Character counter
 * - Validation states
 * - Clear button
 * - Loading states
 * - Theme support
 */

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';
import { useAccessibility } from '../../contexts/accessibility-context';

const inputVariants = cva(
  'flex w-full rounded-md border bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-all duration-200',
  {
    variants: {
      variant: {
        default: 'border-input',
        filled: 'border-transparent bg-muted',
        underlined: 'border-b-2 rounded-none border-x-0 border-t-0 px-0',
      },
      size: {
        sm: 'h-8 px-2 text-xs',
        md: 'h-10 px-3',
        lg: 'h-12 px-4 text-base',
      },
      state: {
        default: '',
        error: 'border-destructive focus-visible:ring-destructive',
        success: 'border-green-500 focus-visible:ring-green-500',
        warning: 'border-yellow-500 focus-visible:ring-yellow-500',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
      state: 'default',
    },
  }
);

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement>,
    VariantProps<typeof inputVariants> {
  label?: string;
  error?: string;
  success?: string;
  warning?: string;
  helperText?: string;
  showCharCount?: boolean;
  maxLength?: number;
  clearable?: boolean;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  onClear?: () => void;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({
    className,
    variant,
    size,
    state,
    label,
    error,
    success,
    warning,
    helperText,
    showCharCount = false,
    maxLength,
    clearable = false,
    loading = false,
    leftIcon,
    rightIcon,
    onClear,
    value,
    disabled,
    ...props
  }, ref) => {
    const [focused, setFocused] = React.useState(false);
    const [internalValue, setInternalValue] = React.useState(value);
    const inputRef = React.useRef<HTMLInputElement>(null);
    const { announce } = useAccessibility();

    React.useImperativeHandle(ref, () => inputRef.current!);

    React.useEffect(() => {
      setInternalValue(value);
    }, [value]);

    const currentState = error ? 'error' : success ? 'success' : warning ? 'warning' : state;
    const hasValue = internalValue !== '' && internalValue !== undefined;
    const showClearButton = clearable && hasValue && !disabled && !loading;

    const handleClear = () => {
      setInternalValue('');
      if (inputRef.current) {
        inputRef.current.value = '';
        inputRef.current.focus();
      }
      onClear?.();
      announce('Input cleared', 'polite');
    };

    const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
      setFocused(true);
      props.onFocus?.(e);
    };

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      setFocused(false);
      props.onBlur?.(e);
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      setInternalValue(e.target.value);
      props.onChange?.(e);
    };

    const charCount = typeof internalValue === 'string' ? internalValue.length : 0;
    const charCountValid = !maxLength || charCount <= maxLength;

    return (
      <div className="relative w-full">
        {label && (
          <label
            className={cn(
              'block text-sm font-medium mb-1.5 transition-colors',
              focused && 'text-primary',
              error && 'text-destructive',
              warning && 'text-yellow-600',
              success && 'text-green-600',
              disabled && 'opacity-50'
            )}
          >
            {label}
          </label>
        )}

        <div className="relative">
          {leftIcon && (
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none">
              {leftIcon}
            </div>
          )}

          <input
            ref={inputRef}
            value={value}
            className={cn(
              inputVariants({ variant, size, state: currentState }),
              leftIcon && 'pl-10',
              (rightIcon || showClearButton || loading) && 'pr-10',
              error && 'animate-shake',
              className
            )}
            disabled={disabled || loading}
            maxLength={maxLength}
            aria-invalid={!!error}
            aria-describedby={error ? `${props.id}-error` : helperText ? `${props.id}-helper` : undefined}
            onFocus={handleFocus}
            onBlur={handleBlur}
            onChange={handleChange}
            {...props}
          />

          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {loading && (
              <div className="animate-spin h-4 w-4 border-2 border-primary border-t-transparent rounded-full" aria-hidden="true" />
            )}
            {!loading && rightIcon && !showClearButton && (
              <div className="text-muted-foreground">{rightIcon}</div>
            )}
            {!loading && showClearButton && (
              <button
                type="button"
                onClick={handleClear}
                className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-sm hover:bg-accent"
                aria-label="Clear input"
                tabIndex={-1}
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Helper Text, Error, and Character Count */}
        <div className="flex items-center justify-between mt-1.5 gap-2">
          <div className="flex-1">
            {error && (
              <p id={`${props.id}-error`} className="text-sm text-destructive flex items-center gap-1">
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                {error}
              </p>
            )}
            {warning && !error && (
              <p className="text-sm text-yellow-600 flex items-center gap-1">
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                {warning}
              </p>
            )}
            {success && !error && !warning && (
              <p className="text-sm text-green-600 flex items-center gap-1">
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                {success}
              </p>
            )}
            {helperText && !error && !warning && !success && (
              <p id={`${props.id}-helper`} className="text-sm text-muted-foreground">
                {helperText}
              </p>
            )}
          </div>

          {showCharCount && maxLength && (
            <p className={cn(
              'text-sm flex-shrink-0',
              charCountValid ? 'text-muted-foreground' : 'text-destructive'
            )}>
              {charCount}/{maxLength}
            </p>
          )}
        </div>
      </div>
    );
  }
);

Input.displayName = 'Input';

// ============================================================================
// Text Area Component
// ============================================================================

export interface TextAreaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement>,
    Omit<InputProps, 'ref'> {
  autoResize?: boolean;
  maxHeight?: number;
}

const TextArea = React.forwardRef<HTMLTextAreaElement, TextAreaProps>(
  ({
    className,
    variant,
    size,
    state,
    label,
    error,
    success,
    warning,
    helperText,
    showCharCount = false,
    maxLength,
    clearable = false,
    loading = false,
    autoResize = false,
    maxHeight,
    value,
    disabled,
    rows = 3,
    ...props
  }, ref) => {
    const [focused, setFocused] = React.useState(false);
    const [internalValue, setInternalValue] = React.useState(value);
    const textAreaRef = React.useRef<HTMLTextAreaElement>(null);
    const { announce } = useAccessibility();

    React.useImperativeHandle(ref, () => textAreaRef.current!);

    React.useEffect(() => {
      setInternalValue(value);
    }, [value]);

    React.useEffect(() => {
      if (autoResize && textAreaRef.current) {
        textAreaRef.current.style.height = 'auto';
        const newHeight = textAreaRef.current.scrollHeight;
        textAreaRef.current.style.height = `${Math.min(newHeight, maxHeight || newHeight)}px`;
      }
    }, [internalValue, autoResize, maxHeight]);

    const currentState = error ? 'error' : success ? 'success' : warning ? 'warning' : state;
    const hasValue = internalValue !== '' && internalValue !== undefined;
    const showClearButton = clearable && hasValue && !disabled && !loading;

    const handleClear = () => {
      setInternalValue('');
      if (textAreaRef.current) {
        textAreaRef.current.value = '';
        textAreaRef.current.focus();
      }
      announce('Text area cleared', 'polite');
    };

    const handleFocus = (e: React.FocusEvent<HTMLTextAreaElement>) => {
      setFocused(true);
      props.onFocus?.(e);
    };

    const handleBlur = (e: React.FocusEvent<HTMLTextAreaElement>) => {
      setFocused(false);
      props.onBlur?.(e);
    };

    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      setInternalValue(e.target.value);
      props.onChange?.(e);
    };

    const charCount = typeof internalValue === 'string' ? internalValue.length : 0;
    const charCountValid = !maxLength || charCount <= maxLength;

    return (
      <div className="relative w-full">
        {label && (
          <label
            className={cn(
              'block text-sm font-medium mb-1.5 transition-colors',
              focused && 'text-primary',
              error && 'text-destructive',
              disabled && 'opacity-50'
            )}
          >
            {label}
          </label>
        )}

        <div className="relative">
          <textarea
            ref={textAreaRef}
            value={value}
            rows={rows}
            className={cn(
              inputVariants({ variant, size, state: currentState }),
              'min-h-[80px] resize-y',
              showClearButton && 'pr-10',
              error && 'animate-shake',
              className
            )}
            style={autoResize ? { overflow: 'hidden' } : {}}
            disabled={disabled || loading}
            maxLength={maxLength}
            aria-invalid={!!error}
            aria-describedby={error ? `${props.id}-error` : helperText ? `${props.id}-helper` : undefined}
            onFocus={handleFocus}
            onBlur={handleBlur}
            onChange={handleChange}
            {...props}
          />

          <div className="absolute right-3 bottom-3 flex items-center gap-1">
            {loading && (
              <div className="animate-spin h-4 w-4 border-2 border-primary border-t-transparent rounded-full" aria-hidden="true" />
            )}
            {!loading && showClearButton && (
              <button
                type="button"
                onClick={handleClear}
                className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-sm hover:bg-accent"
                aria-label="Clear text area"
                tabIndex={-1}
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Helper Text, Error, and Character Count */}
        <div className="flex items-center justify-between mt-1.5 gap-2">
          <div className="flex-1">
            {error && (
              <p id={`${props.id}-error`} className="text-sm text-destructive flex items-center gap-1">
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                {error}
              </p>
            )}
            {helperText && !error && (
              <p id={`${props.id}-helper`} className="text-sm text-muted-foreground">
                {helperText}
              </p>
            )}
          </div>

          {showCharCount && maxLength && (
            <p className={cn(
              'text-sm flex-shrink-0',
              charCountValid ? 'text-muted-foreground' : 'text-destructive'
            )}>
              {charCount}/{maxLength}
            </p>
          )}
        </div>
      </div>
    );
  }
);

TextArea.displayName = 'TextArea';

// ============================================================================
// Search Input Component
// ============================================================================

export interface SearchInputProps extends Omit<InputProps, 'leftIcon' | 'rightIcon'> {
  onSearch?: (value: string) => void;
  searchOnEnter?: boolean;
}

const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  ({ onSearch, searchOnEnter = true, ...props }, ref) => {
    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter' && searchOnEnter) {
        onSearch?.(e.currentTarget.value);
      }
      props.onKeyDown?.(e);
    };

    return (
      <Input
        ref={ref}
        leftIcon={
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        }
        onKeyDown={handleKeyDown}
        {...props}
      />
    );
  }
);

SearchInput.displayName = 'SearchInput';

export { Input, TextArea, SearchInput };
