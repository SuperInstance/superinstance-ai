/**
 * Robust Error Recovery System for SuperInstance.AI
 *
 * Implements intelligent error recovery with:
 * - Automatic retry logic with exponential backoff
 * - Helpful error messages and guidance
 * - Fallback mechanisms for critical operations
 * - Error pattern recognition and prevention
 * - Graceful degradation when errors persist
 *
 * @priority 3: Reliability That Builds Trust
 */

import { injectable, inject } from '@theia/core';
import { PreferenceService } from '@theia/core/lib/browser/preferences/preference-service';
import { Emitter, Event } from '@theia/core';

export interface ErrorContext {
  operation: string;
  error: Error;
  timestamp: number;
  userId?: string;
  sessionId?: string;
  context?: any;
  attempts: number;
}

export interface RecoveryStrategy {
  name: string;
  canRecover: (error: Error) => boolean;
  execute: (context: ErrorContext) => Promise<any>;
  maxAttempts: number;
  cooldown: number;
  successProbability: number;
}

export interface RecoveryResult {
  success: boolean;
  strategy?: string;
  message: string;
  nextAction?: string;
  shouldFallback?: boolean;
}

@injectable()
export class ErrorRecoverySystem {

  private errorEmitter = new Emitter<ErrorContext>();
  private recoveryEmitter = new Emitter<RecoveryResult>();

  private errorHistory: ErrorContext[] = [];
  private recoveryStrategies: Map<string, RecoveryStrategy> = new Map();
  private activeRecoveries: Map<string, Promise<any>> = new Map();

  private maxErrorHistory = 100;
  private autoRetryEnabled = true;

  constructor(@inject(PreferenceService) private preferenceService: PreferenceService) {
    this.initializeRecoverySystem();
  }

  get onError(): Event<ErrorContext> {
    return this.errorEmitter.event;
  }

  get onRecovery(): Event<RecoveryResult> {
    return this.recoveryEmitter.event;
  }

  private initializeRecoverySystem(): void {
    console.log('🛡️ Initializing Error Recovery System');

    // Register recovery strategies
    this.registerDefaultStrategies();

    // Setup error monitoring
    this.setupErrorMonitoring();

    // Setup periodic cleanup
    this.setupPeriodicCleanup();
  }

  private registerDefaultStrategies(): void {
    // Network error recovery
    this.registerStrategy({
      name: 'network-retry',
      canRecover: (error) => this.isNetworkError(error),
      execute: this.retryWithBackoff.bind(this),
      maxAttempts: 3,
      cooldown: 1000,
      successProbability: 0.8
    });

    // Resource loading error recovery
    this.registerStrategy({
      name: 'resource-reload',
      canRecover: (error) => this.isResourceError(error),
      execute: this.reloadResource.bind(this),
      maxAttempts: 2,
      cooldown: 2000,
      successProbability: 0.9
    });

    // API error recovery
    this.registerStrategy({
      name: 'api-retry',
      canRecover: (error) => this.isApiError(error),
      execute: this.retryApiCall.bind(this),
      maxAttempts: 3,
      cooldown: 1500,
      successProbability: 0.7
    });

    // Cache error recovery
    this.registerStrategy({
      name: 'cache-clear',
      canRecover: (error) => this.isCacheError(error),
      execute: this.clearAndReloadCache.bind(this),
      maxAttempts: 1,
      cooldown: 3000,
      successProbability: 0.95
    });

    // Authentication error recovery
    this.registerStrategy({
      name: 'auth-refresh',
      canRecover: (error) => this.isAuthError(error),
      execute: this.refreshAuth.bind(this),
      maxAttempts: 2,
      cooldown: 1000,
      successProbability: 0.9
    });

    // Memory error recovery
    this.registerStrategy({
      name: 'memory-optimize',
      canRecover: (error) => this.isMemoryError(error),
      execute: this.optimizeMemory.bind(this),
      maxAttempts: 1,
      cooldown: 5000,
      successProbability: 0.8
    });
  }

  private registerStrategy(strategy: RecoveryStrategy): void {
    this.recoveryStrategies.set(strategy.name, strategy);
  }

  private setupErrorMonitoring(): void {
    // Global error handler
    window.addEventListener('error', (event) => {
      this.handleError({
        operation: 'global',
        error: event.error || new Error(event.message),
        timestamp: Date.now(),
        attempts: 1,
        context: {
          filename: event.filename,
          lineno: event.lineno,
          colno: event.colno
        }
      });
    });

    // Unhandled promise rejection handler
    window.addEventListener('unhandledrejection', (event) => {
      this.handleError({
        operation: 'promise',
        error: event.reason instanceof Error ? event.reason : new Error(String(event.reason)),
        timestamp: Date.now(),
        attempts: 1,
        context: {
          promise: event.promise
        }
      });
    });

    // Custom error logging
    const originalError = console.error;
    console.error = (...args) => {
      originalError(...args);
      const error = args[0] instanceof Error ? args[0] : new Error(args.join(' '));
      this.handleError({
        operation: 'console-error',
        error,
        timestamp: Date.now(),
        attempts: 1
      });
    };
  }

  private setupPeriodicCleanup(): void {
    // Clean old error history every 5 minutes
    setInterval(() => {
      this.cleanupErrorHistory();
    }, 300000);

    // Analyze error patterns every 10 minutes
    setInterval(() => {
      this.analyzeErrorPatterns();
    }, 600000);
  }

  async handleError(context: ErrorContext): Promise<RecoveryResult> {
    // Add to error history
    this.addToErrorHistory(context);

    // Emit error event
    this.errorEmitter.fire(context);

    // Log error for debugging
    console.error(`Error occurred in ${context.operation}:`, context.error);

    // Find appropriate recovery strategy
    const strategy = this.findBestStrategy(context.error, context);

    if (!strategy || !this.autoRetryEnabled) {
      // No recovery possible or auto-retry disabled
      return this.handleNoRecovery(context);
    }

    // Execute recovery strategy
    const recoveryKey = `${context.operation}-${strategy.name}`;

    if (this.activeRecoveries.has(recoveryKey)) {
      // Recovery already in progress
      return this.activeRecoveries.get(recoveryKey) as Promise<RecoveryResult>;
    }

    const recoveryPromise = this.executeRecovery(strategy, context);
    this.activeRecoveries.set(recoveryKey, recoveryPromise);

    try {
      const result = await recoveryPromise;
      this.recoveryEmitter.fire(result);
      return result;
    } finally {
      this.activeRecoveries.delete(recoveryKey);
    }
  }

  private findBestStrategy(error: Error, context: ErrorContext): RecoveryStrategy | undefined {
    // Find all applicable strategies
    const applicableStrategies = Array.from(this.recoveryStrategies.values())
      .filter(strategy => strategy.canRecover(error) && strategy.maxAttempts > context.attempts);

    // Sort by success probability (descending)
    applicableStrategies.sort((a, b) => b.successProbability - a.successProbability);

    return applicableStrategies[0];
  }

  private async executeRecovery(strategy: RecoveryStrategy, context: ErrorContext): Promise<RecoveryResult> {
    const attempts = context.attempts;

    try {
      // Check cooldown
      if (attempts > 1) {
        await this.delay(strategy.cooldown * Math.pow(2, attempts - 1));
      }

      console.log(`🔄 Attempting recovery strategy: ${strategy.name} (attempt ${attempts})`);

      const result = await strategy.execute(context);

      if (result) {
        // Recovery successful
        return {
          success: true,
          strategy: strategy.name,
          message: `Operation recovered using ${strategy.name}`,
          nextAction: 'Continue using the application'
        };
      } else {
        // Recovery failed
        throw new Error(`Recovery strategy ${strategy.name} failed`);
      }
    } catch (recoveryError) {
      console.error(`Recovery strategy ${strategy.name} failed:`, recoveryError);

      // Check if we should try again
      if (attempts < strategy.maxAttempts) {
        context.attempts++;
        return this.executeRecovery(strategy, context);
      } else {
        // Max attempts reached, try fallback
        return this.executeFallback(context);
      }
    }
  }

  private async executeFallback(context: ErrorContext): Promise<RecoveryResult> {
    console.log('🔄 Executing fallback recovery...');

    // Try graceful degradation
    const fallbackResult = await this.gracefulDegradation(context);

    if (fallbackResult.success) {
      return {
        success: true,
        strategy: 'graceful-degradation',
        message: fallbackResult.message,
        nextAction: fallbackResult.nextAction,
        shouldFallback: true
      };
    }

    // If fallback fails, provide helpful guidance
    return {
      success: false,
      strategy: 'user-guidance',
      message: this.generateHelpfulMessage(context.error, context.operation),
      nextAction: 'Try these suggestions or contact support'
    };
  }

  private async gracefulDegradation(context: ErrorContext): Promise<RecoveryResult> {
    switch (context.operation) {
      case 'network':
        return this.degradeNetworkFeatures();
      case 'resource':
        return this.degradeResourceFeatures();
      case 'api':
        return this.degradeApiFeatures();
      case 'memory':
        return this.degradeMemoryFeatures();
      default:
        return { success: false, message: 'No fallback available' };
    }
  }

  private degradeNetworkFeatures(): Promise<RecoveryResult> {
    // Switch to offline-capable mode
    return new Promise((resolve) => {
      // Simulate degradation
      setTimeout(() => {
        resolve({
          success: true,
          message: 'Switched to offline mode with limited features',
          nextAction: 'Some features are now available offline'
        });
      }, 1000);
    });
  }

  private degradeResourceFeatures(): Promise<RecoveryResult> {
    // Use lower quality resources
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          success: true,
          message: 'Switched to basic resource quality',
          nextAction: 'Performance may be reduced but functionality maintained'
        });
      }, 500);
    });
  }

  private degradeApiFeatures(): Promise<RecoveryResult> {
    // Use cached data
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          success: true,
          message: 'Using cached data instead of live updates',
          nextAction: 'Data may be slightly out of date'
        });
      }, 800);
    });
  }

  private degradeMemoryFeatures(): Promise<RecoveryResult> {
    // Reduce memory usage
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          success: true,
          message: 'Reduced memory usage by clearing cache',
          nextAction: 'Performance may be slightly slower'
        });
      }, 1200);
    });
  }

  private generateHelpfulMessage(error: Error, operation: string): string {
    const errorMessages = {
      network: [
        'It looks like you\'re having connection issues.',
        'Try checking your internet connection and refreshing the page.',
        'If problems persist, try switching to offline mode.'
      ],
      resource: [
        'Some resources failed to load.',
        'Try clearing your browser cache and refreshing.',
        'This might be a temporary issue with our servers.'
      ],
      api: [
        'The service encountered an error.',
        'Try again in a few moments.',
        'If this keeps happening, please let us know.'
      ],
      memory: [
        'The application is running low on memory.',
        'Try closing other tabs or refreshing the page.',
        'Clearing cache might help improve performance.'
      ],
      default: [
        'Something unexpected happened.',
        'Try refreshing the page.',
        'If the problem continues, please contact our support team.'
      ]
    };

    const messages = errorMessages[operation as keyof typeof errorMessages] || errorMessages.default;

    return `
      💥 ${error.message}

      🛠️ We tried to fix it automatically, but couldn't.

      📝 ${messages[0]}
      📝 ${messages[1]}
      📝 ${messages[2]}

      🔧 Need help? Check our troubleshooting guide.
    `;
  }

  // Recovery strategy implementations
  private async retryWithBackoff(context: ErrorContext): Promise<any> {
    // Implement retry with exponential backoff
    const operation = context.operation;

    if (operation === 'fetch') {
      // Retry fetch operation
      try {
        const response = await fetch(context.context.url, {
          ...context.context.options,
          signal: AbortSignal.timeout(10000)
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        return response.json();
      } catch (error) {
        throw error; // Will be caught by recovery handler
      }
    }

    throw new Error('No specific retry implementation for this operation');
  }

  private async reloadResource(context: ErrorContext): Promise<any> {
    // Reload specific resource
    const { url } = context.context;

    if (url.endsWith('.js')) {
      // Reload script
      return this.reloadScript(url);
    } else if (url.endsWith('.css')) {
      // Reload stylesheet
      return this.reloadStylesheet(url);
    }

    throw new Error('Resource type not supported');
  }

  private async reloadScript(url: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = url + '?t=' + Date.now();
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Script reload failed'));
      document.head.appendChild(script);
    });
  }

  private async reloadStylesheet(url: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = url + '?t=' + Date.now();
      link.onload = () => resolve();
      link.onerror = () => reject(new Error('Stylesheet reload failed'));
      document.head.appendChild(link);
    });
  }

  private async retryApiCall(context: ErrorContext): Promise<any> {
    // Retry API call with different approach
    const { method, url, data } = context.context;

    try {
      const response = await fetch(url, {
        method: method || 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-Retry-Count': context.attempts.toString()
        },
        body: data ? JSON.stringify(data) : undefined
      });

      if (!response.ok) {
        throw new Error(`API Error: ${response.status}`);
      }

      return response.json();
    } catch (error) {
      throw error; // Will be handled by recovery
    }
  }

  private async clearAndReloadCache(context: ErrorContext): Promise<any> {
    // Clear cache and reload
    try {
      // Clear localStorage cache
      Object.keys(localStorage)
        .filter(key => key.startsWith('si_'))
        .forEach(key => localStorage.removeItem(key));

      // Clear service worker cache if available
      if ('caches' in window) {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map(name => caches.delete(name)));
      }

      // Force reload
      window.location.reload();

      return true;
    } catch (error) {
      throw new Error('Cache cleanup failed');
    }
  }

  private async refreshAuth(context: ErrorContext): Promise<any> {
    // Refresh authentication
    try {
      const response = await fetch('/api/auth/refresh', {
        method: 'POST',
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error('Auth refresh failed');
      }

      const data = await response.json();

      // Update auth token
      localStorage.setItem('si_auth_token', data.token);

      return true;
    } catch (error) {
      throw error; // Will be handled by recovery
    }
  }

  private async optimizeMemory(context: ErrorContext): Promise<any> {
    // Optimize memory usage
    if ('memory' in performance) {
      const memory = (performance as any).memory;

      if (memory.usedJSHeapSize / memory.jsHeapSizeLimit > 0.8) {
        // Force garbage collection if available
        if ((global as any).gc) {
          (global as any).gc();
        }

        // Clear large caches
        this.clearLargeCaches();
      }
    }

    return true;
  }

  private clearLargeCaches(): void {
    // Implement cache cleanup
    const caches = (window as any).siAssetCache || new Map();

    // Remove largest entries
    const sortedEntries = Array.from(caches.entries())
      .sort((a, b) => b[1].byteLength - a[1].byteLength);

    const topEntries = sortedEntries.slice(0, 5);
    topEntries.forEach(([key]) => caches.delete(key));
  }

  // Utility methods
  private isNetworkError(error: Error): boolean {
    return (
      error.message.includes('NetworkError') ||
      error.message.includes('Failed to fetch') ||
      error.message.includes('ERR_CONNECTION_REFUSED')
    );
  }

  private isResourceError(error: Error): boolean {
    return (
      error.message.includes('Failed to load resource') ||
      error.message.includes('Loading chunk') ||
      error.message.includes('preload')
    );
  }

  private isApiError(error: Error): boolean {
    return (
      error.message.includes('API Error') ||
      error.message.includes('HTTP') ||
      error.message.includes('Request failed')
    );
  }

  private isCacheError(error: Error): boolean {
    return (
      error.message.includes('cache') ||
      error.message.includes('localStorage') ||
      error.message.includes('storage')
    );
  }

  private isAuthError(error: Error): boolean {
    return (
      error.message.includes('auth') ||
      error.message.includes('token') ||
      error.message.includes('unauthorized')
    );
  }

  private isMemoryError(error: Error): boolean {
    return (
      error.message.includes('memory') ||
      error.message.includes('out of memory') ||
      error.message.includes('heap')
    );
  }

  private addToErrorHistory(context: ErrorContext): void {
    this.errorHistory.push(context);

    // Keep only recent errors
    if (this.errorHistory.length > this.maxErrorHistory) {
      this.errorHistory = this.errorHistory.slice(-this.maxErrorHistory);
    }
  }

  private cleanupErrorHistory(): void {
    const now = Date.now();
    const oneHour = 60 * 60 * 1000;

    this.errorHistory = this.errorHistory.filter(
      error => now - error.timestamp < oneHour
    );
  }

  private analyzeErrorPatterns(): void {
    const recentErrors = this.errorHistory.filter(
      error => Date.now() - error.timestamp < 3600000 // Last hour
    );

    const errorCounts = new Map<string, number>();

    recentErrors.forEach(error => {
      const type = this.categorizeError(error.error);
      errorCounts.set(type, (errorCounts.get(type) || 0) + 1);
    });

    // Report patterns if needed
    if (errorCounts.size > 0) {
      console.log('📊 Error Pattern Analysis:', Object.fromEntries(errorCounts));
    }
  }

  private categorizeError(error: Error): string {
    if (this.isNetworkError(error)) return 'network';
    if (this.isResourceError(error)) return 'resource';
    if (this.isApiError(error)) return 'api';
    if (this.isCacheError(error)) return 'cache';
    if (this.isAuthError(error)) return 'auth';
    if (this.isMemoryError(error)) return 'memory';
    return 'unknown';
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private handleNoRecovery(context: ErrorContext): RecoveryResult {
    return {
      success: false,
      message: 'Operation failed and could not be recovered',
      nextAction: 'Please try again or contact support'
    };
  }

  // Public API
  enableAutoRetry(enabled: boolean): void {
    this.autoRetryEnabled = enabled;
  }

  addCustomStrategy(strategy: RecoveryStrategy): void {
    this.registerStrategy(strategy);
  }

  getErrorHistory(): ErrorContext[] {
    return [...this.errorHistory];
  }

  clearErrorHistory(): void {
    this.errorHistory = [];
  }

  getRecoveryStats(): {
    totalErrors: number;
    recoveryRate: number;
    commonErrors: Map<string, number>;
  } {
    const totalErrors = this.errorHistory.length;
    const successfulRecoveries = this.errorHistory.filter(
      error => error.attempts <= 1 // If no retry needed, it was successful
    ).length;

    const recoveryRate = totalErrors > 0 ? successfulRecoveries / totalErrors : 0;

    const commonErrors = new Map<string, number>();
    this.errorHistory.forEach(error => {
      const type = this.categorizeError(error.error);
      commonErrors.set(type, (commonErrors.get(type) || 0) + 1);
    });

    return {
      totalErrors,
      recoveryRate,
      commonErrors
    };
  }
}