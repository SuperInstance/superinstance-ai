/**
 * Error Handler - User-Friendly Error Display and Recovery
 *
 * Provides clear, actionable error messages for vibe-coding failures.
 * Categorizes errors and suggests recovery actions.
 *
 * Features:
 * - Error categorization (network, parsing, auth, rate limit, etc.)
 * - Actionable error messages with suggested fixes
 * - Error recovery workflows
 * - Error logging and reporting
 * - Graceful degradation
 *
 * @module ErrorHandler
 */

import * as React from 'react';

// ============================================================================
// Types
// ============================================================================

export type ErrorCategory =
  | 'network'
  | 'authentication'
  | 'rate_limit'
  | 'parsing'
  | 'file_operation'
  | 'llm_api'
  | 'validation'
  | 'timeout'
  | 'unknown';

export type ErrorSeverity = 'low' | 'medium' | 'high' | 'critical';

export interface VibeCodingError {
  /** Unique error identifier */
  id: string;
  /** Error category */
  category: ErrorCategory;
  /** Error severity level */
  severity: ErrorSeverity;
  /** User-friendly error message */
  message: string;
  /** Technical details for debugging */
  technicalDetails?: string;
  /** Suggested recovery actions */
  suggestions: ErrorSuggestion[];
  /** Original error that caused this */
  originalError?: Error;
  /** Timestamp when error occurred */
  timestamp: number;
  /** Whether error is recoverable */
  recoverable: boolean;
  /** Additional context */
  context?: Record<string, unknown>;
}

export interface ErrorSuggestion {
  /** Action label */
  label: string;
  /** Action type */
  action: 'retry' | 'configure' | 'contact_support' | 'ignore' | 'custom';
  /** Handler for this action */
  handler?: () => void | Promise<void>;
  /** Icon class */
  icon?: string;
}

export interface ErrorHandlerProps {
  /** Current error to display */
  error: VibeCodingError | null;
  /** Called when user dismisses the error */
  onDismiss?: () => void;
  /** Called when error is resolved */
  onResolve?: () => void;
  /** Custom class name */
  className?: string;
  /** Whether to show technical details */
  showTechnicalDetails?: boolean;
}

export interface ErrorHandlerOptions {
  /** Maximum errors to keep in history */
  maxHistorySize?: number;
  /** Whether to log errors to console */
  logToConsole?: boolean;
  /** Error reporting endpoint */
  reportingEndpoint?: string;
  /** Custom error categorizer */
  categorizer?: (error: Error) => ErrorCategory;
}

// ============================================================================
// Error Categorization
// ============================================================================

/**
 * Categorize an error based on its properties
 */
function categorizeError(error: Error): ErrorCategory {
  const message = error.message.toLowerCase();
  const name = error.name.toLowerCase();

  // Network errors
  if (
    message.includes('network') ||
    message.includes('fetch') ||
    message.includes('connection') ||
    message.includes('econnrefused') ||
    name.includes('networkerror') ||
    message.includes('failed to fetch')
  ) {
    return 'network';
  }

  // Authentication errors
  if (
    message.includes('unauthorized') ||
    message.includes('authentication') ||
    message.includes('401') ||
    message.includes('invalid api key') ||
    message.includes('credentials')
  ) {
    return 'authentication';
  }

  // Rate limit errors
  if (
    message.includes('rate limit') ||
    message.includes('429') ||
    message.includes('too many requests') ||
    message.includes('quota exceeded')
  ) {
    return 'rate_limit';
  }

  // Timeout errors
  if (
    message.includes('timeout') ||
    message.includes('timed out') ||
    name.includes('timeouterror')
  ) {
    return 'timeout';
  }

  // Parsing errors
  if (
    message.includes('parse') ||
    message.includes('invalid json') ||
    message.includes('syntax') ||
    message.includes('unexpected token')
  ) {
    return 'parsing';
  }

  // File operation errors
  if (
    message.includes('enoent') ||
    message.includes('file not found') ||
    message.includes('permission denied') ||
    message.includes('eacces') ||
    message.includes('read file')
  ) {
    return 'file_operation';
  }

  // LLM API errors
  if (
    message.includes('anthropic') ||
    message.includes('openai') ||
    message.includes('claude') ||
    message.includes('gpt') ||
    message.includes('llm') ||
    message.includes('model')
  ) {
    return 'llm_api';
  }

  // Validation errors
  if (
    message.includes('validation') ||
    message.includes('invalid') ||
    message.includes('required')
  ) {
    return 'validation';
  }

  return 'unknown';
}

/**
 * Determine error severity
 */
function getSeverity(category: ErrorCategory): ErrorSeverity {
  const severityMap: Record<ErrorCategory, ErrorSeverity> = {
    authentication: 'high',
    rate_limit: 'medium',
    network: 'medium',
    timeout: 'medium',
    parsing: 'low',
    file_operation: 'high',
    llm_api: 'medium',
    validation: 'low',
    unknown: 'medium',
  };

  return severityMap[category];
}

/**
 * Get user-friendly error message
 */
function getUserMessage(category: ErrorCategory, error: Error): string {
  const messages: Record<ErrorCategory, string> = {
    network: 'Unable to connect to the AI service. Please check your internet connection.',
    authentication: 'Your API credentials are invalid or missing. Please check your configuration.',
    rate_limit: 'You have reached the rate limit. Please wait a moment before trying again.',
    timeout: 'The request timed out. The service may be experiencing high load.',
    parsing: 'Failed to parse the response. The AI returned invalid data.',
    file_operation: 'Could not access the requested file. Check that the file exists and you have permission.',
    llm_api: 'The AI service returned an error. Please try again.',
    validation: 'Some input was invalid. Please check your request and try again.',
    unknown: 'An unexpected error occurred. Please try again.',
  };

  return messages[category];
}

/**
 * Get error suggestions
 */
function getErrorSuggestions(category: ErrorCategory): ErrorSuggestion[] {
  const suggestions: Record<ErrorCategory, ErrorSuggestion[]> = {
    network: [
      { label: 'Retry', action: 'retry', icon: 'fa fa-redo' },
      { label: 'Check Connection', action: 'custom', icon: 'fa fa-wifi' },
    ],
    authentication: [
      { label: 'Open Settings', action: 'configure', icon: 'fa fa-cog' },
      { label: 'Check API Key', action: 'configure', icon: 'fa fa-key' },
    ],
    rate_limit: [
      { label: 'Retry Later', action: 'retry', icon: 'fa fa-clock' },
      { label: 'Upgrade Plan', action: 'custom', icon: 'fa fa-star' },
    ],
    timeout: [
      { label: 'Retry', action: 'retry', icon: 'fa fa-redo' },
      { label: 'Increase Timeout', action: 'configure', icon: 'fa fa-hourglass' },
    ],
    parsing: [
      { label: 'Retry', action: 'retry', icon: 'fa fa-redo' },
      { label: 'Report Issue', action: 'contact_support', icon: 'fa fa-bug' },
    ],
    file_operation: [
      { label: 'Open File', action: 'configure', icon: 'fa fa-file' },
      { label: 'Check Permissions', action: 'custom', icon: 'fa fa-lock' },
    ],
    llm_api: [
      { label: 'Retry', action: 'retry', icon: 'fa fa-redo' },
      { label: 'Change Model', action: 'configure', icon: 'fa fa-exchange-alt' },
    ],
    validation: [
      { label: 'Fix Input', action: 'custom', icon: 'fa fa-edit' },
    ],
    unknown: [
      { label: 'Retry', action: 'retry', icon: 'fa fa-redo' },
      { label: 'Report Issue', action: 'contact_support', icon: 'fa fa-bug' },
    ],
  };

  return suggestions[category];
}

// ============================================================================
// Error Handler Class
// ============================================================================

/**
 * Manages error state and provides error handling utilities
 */
export class ErrorHandler {
  private options: Required<ErrorHandlerOptions>;
  private errorHistory: VibeCodingError[] = [];
  private currentError: VibeCodingError | null = null;

  constructor(options: ErrorHandlerOptions = {}) {
    this.options = {
      maxHistorySize: options.maxHistorySize ?? 100,
      logToConsole: options.logToConsole ?? true,
      reportingEndpoint: options.reportingEndpoint ?? '',
      categorizer: options.categorizer ?? categorizeError,
    };
  }

  /**
   * Create a VibeCodingError from a generic error
   */
  createError(error: Error | string, context?: Record<string, unknown>): VibeCodingError {
    const errorObj = typeof error === 'string' ? new Error(error) : error;
    const category = this.options.categorizer(errorObj);
    const severity = getSeverity(category);

    const vibeError: VibeCodingError = {
      id: this.generateErrorId(),
      category,
      severity,
      message: getUserMessage(category, errorObj),
      technicalDetails: errorObj.stack || errorObj.message,
      suggestions: getErrorSuggestions(category),
      originalError: errorObj,
      timestamp: Date.now(),
      recoverable: ['network', 'rate_limit', 'timeout', 'llm_api'].includes(category),
      context,
    };

    // Add to history
    this.errorHistory.push(vibeError);
    if (this.errorHistory.length > this.options.maxHistorySize) {
      this.errorHistory.shift();
    }

    // Log to console
    if (this.options.logToConsole) {
      console.error('[VibeCoder Error]', vibeError);
    }

    this.currentError = vibeError;
    return vibeError;
  }

  /**
   * Handle an error and return the formatted version
   */
  handleError(error: Error | string, context?: Record<string, unknown>): VibeCodingError {
    return this.createError(error, context);
  }

  /**
   * Clear the current error
   */
  clearError(): void {
    this.currentError = null;
  }

  /**
   * Get the current error
   */
  getCurrentError(): VibeCodingError | null {
    return this.currentError;
  }

  /**
   * Get error history
   */
  getErrorHistory(): VibeCodingError[] {
    return [...this.errorHistory];
  }

  /**
   * Get errors by category
   */
  getErrorsByCategory(category: ErrorCategory): VibeCodingError[] {
    return this.errorHistory.filter(e => e.category === category);
  }

  /**
   * Report error to external service
   */
  async reportError(error: VibeCodingError): Promise<boolean> {
    if (!this.options.reportingEndpoint) {
      return false;
    }

    try {
      const response = await fetch(this.options.reportingEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          error: {
            id: error.id,
            category: error.category,
            severity: error.severity,
            message: error.message,
            technicalDetails: error.technicalDetails,
            timestamp: error.timestamp,
            context: error.context,
          },
          userAgent: navigator.userAgent,
          url: window.location.href,
        }),
      });

      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Check if an error is recoverable
   */
  isRecoverable(error: VibeCodingError): boolean {
    return error.recoverable;
  }

  private generateErrorId(): string {
    return `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Dispose and cleanup
   */
  dispose(): void {
    this.errorHistory = [];
    this.currentError = null;
  }
}

// ============================================================================
// Error Display Component
// ============================================================================

/**
 * React component for displaying errors with recovery actions
 */
export const ErrorDisplay: React.FC<ErrorHandlerProps> = ({
  error,
  onDismiss,
  onResolve,
  className = '',
  showTechnicalDetails = false,
}) => {
  if (!error) {
    return null;
  }

  const severityConfig = {
    low: { icon: 'fa-info-circle', color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.1)' },
    medium: { icon: 'fa-exclamation-triangle', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.1)' },
    high: { icon: 'fa-exclamation-circle', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.1)' },
    critical: { icon: 'fa-times-circle', color: '#dc2626', bg: 'rgba(220, 38, 38, 0.1)' },
  };

  const config = severityConfig[error.severity];

  const handleSuggestionClick = (suggestion: ErrorSuggestion) => {
    suggestion.handler?.();

    if (suggestion.action === 'retry' && onResolve) {
      onResolve();
    } else if (onDismiss) {
      onDismiss();
    }
  };

  return (
    <div
      className={`si-error-display si-error-${error.severity} ${className}`}
      style={{
        padding: '16px',
        borderRadius: '8px',
        background: config.bg,
        border: `1px solid ${config.color}`,
        marginBottom: '16px',
      }}
    >
      {/* Error Header */}
      <div className="si-error-header" style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
        <i className={`fa ${config.icon}`} style={{ color: config.color, fontSize: '20px' }} />
        <div style={{ flex: 1 }}>
          <h3 style={{ margin: '0 0 4px', fontSize: '16px', color: config.color }}>
            {error.category.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())} Error
          </h3>
          <p style={{ margin: 0, fontSize: '14px', color: 'var(--theia-ui-font-color)' }}>
            {error.message}
          </p>
        </div>
        {onDismiss && (
          <button
            className="si-error-dismiss"
            onClick={onDismiss}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--theia-ui-font-color2)',
              cursor: 'pointer',
              padding: '4px',
            }}
            title="Dismiss"
          >
            <i className="fa fa-times" />
          </button>
        )}
      </div>

      {/* Suggestions */}
      {error.suggestions.length > 0 && (
        <div className="si-error-suggestions" style={{ marginTop: '12px' }}>
          <p style={{ margin: '0 0 8px', fontSize: '12px', color: 'var(--theia-ui-font-color2)' }}>
            Suggested actions:
          </p>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {error.suggestions.map((suggestion, index) => (
              <button
                key={index}
                className="si-error-action-btn"
                onClick={() => handleSuggestionClick(suggestion)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 12px',
                  background: 'var(--theia-background)',
                  border: `1px solid ${config.color}`,
                  borderRadius: '4px',
                  fontSize: '13px',
                  cursor: 'pointer',
                  color: config.color,
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = config.bg;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'var(--theia-background)';
                }}
              >
                {suggestion.icon && <i className={suggestion.icon} />}
                {suggestion.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Technical Details */}
      {showTechnicalDetails && error.technicalDetails && (
        <details
          style={{ marginTop: '12px' }}
          className="si-error-technical"
        >
          <summary
            style={{
              cursor: 'pointer',
              fontSize: '12px',
              color: 'var(--theia-ui-font-color2)',
              userSelect: 'none',
            }}
          >
            Technical Details
          </summary>
          <pre
            style={{
              margin: '8px 0 0',
              padding: '8px',
              background: 'var(--theia-editor-background)',
              borderRadius: '4px',
              fontSize: '11px',
              overflow: 'auto',
              maxHeight: '200px',
            }}
          >
            {error.technicalDetails}
          </pre>
        </details>
      )}

      {/* Error ID and Timestamp */}
      <div
        className="si-error-footer"
        style={{
          marginTop: '12px',
          paddingTop: '8px',
          borderTop: '1px solid rgba(0,0,0,0.1)',
          fontSize: '11px',
          color: 'var(--theia-ui-font-color2)',
          display: 'flex',
          justifyContent: 'space-between',
        }}
      >
        <span>ID: {error.id}</span>
        <span>{new Date(error.timestamp).toLocaleTimeString()}</span>
      </div>
    </div>
  );
};

// ============================================================================
// Error Boundary Component
// ============================================================================

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: (error: Error, retry: () => void) => React.ReactNode;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/**
 * Error boundary for catching React component errors
 */
export class VibeCoderErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    this.props.onError?.(error, errorInfo);

    // Log error
    console.error('[VibeCoder Error Boundary]', error, errorInfo);
  }

  handleRetry = (): void => {
    this.setState({ hasError: false, error: null });
  };

  render(): React.ReactNode {
    if (this.state.hasError && this.state.error) {
      if (this.props.fallback) {
        return this.props.fallback(this.state.error, this.handleRetry);
      }

      return (
        <div className="si-error-boundary" style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          padding: '32px',
          textAlign: 'center',
        }}>
          <i className="fa fa-exclamation-triangle fa-3x" style={{ color: '#f59e0b', marginBottom: '16px' }} />
          <h2>Something went wrong</h2>
          <p style={{ color: 'var(--theia-ui-font-color2)', marginBottom: '16px' }}>
            {this.state.error.message}
          </p>
          <button
            onClick={this.handleRetry}
            style={{
              padding: '8px 16px',
              background: 'var(--theia-accent-color)',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
            }}
          >
            Try Again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

// ============================================================================
// Hooks
// ============================================================================}

/**
 * Hook for managing errors in functional components
 *
 * @example
 * ```tsx
 * function MyComponent() {
 *   const { error, handleError, clearError } = useErrorHandler();
 *
 *   const fetch = async () => {
 *     try {
 *       await api.call();
 *     } catch (e) {
 *       handleError(e);
 *     }
 *   };
 *
 *   return (
 *     <>
 *       <ErrorDisplay error={error} onDismiss={clearError} />
 *       <button onClick={fetch}>Fetch</button>
 *     </>
 *   );
 * }
 * ```
 */
export function useErrorHandler(options?: ErrorHandlerOptions) {
  const handlerRef = React.useRef(new ErrorHandler(options));
  const [error, setError] = React.useState<VibeCodingError | null>(null);

  const handleError = React.useCallback((err: Error | string, context?: Record<string, unknown>) => {
    const vibeError = handlerRef.current.handleError(err, context);
    setError(vibeError);
    return vibeError;
  }, []);

  const clearError = React.useCallback(() => {
    handlerRef.current.clearError();
    setError(null);
  }, []);

  const reportError = React.useCallback(async (err: VibeCodingError) => {
    return await handlerRef.current.reportError(err);
  }, []);

  return {
    error,
    handleError,
    clearError,
    reportError,
    handler: handlerRef.current,
  };
}

export default ErrorHandler;
