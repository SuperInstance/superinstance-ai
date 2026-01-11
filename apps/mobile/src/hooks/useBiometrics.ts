/**
 * useBiometrics Hook
 *
 * Provides biometric authentication functionality using react-native-biometrics.
 * Supports Face ID, Touch ID, and fingerprint authentication on iOS and Android.
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { Platform, NativeModules, NativeEventEmitter } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Biometric type enum
export enum BiometricType {
  TOUCH_ID = 'TouchID',
  FACE_ID = 'FaceID',
  FINGERPRINT = 'Biometrics',
  NONE = 'None',
}

// Authentication result
export interface BiometricAuthResult {
  success: boolean;
  error?: string;
}

// Hook configuration
export interface UseBiometricsOptions {
  promptMessage?: string;
  fallbackPromptMessage?: string;
  cancelButtonText?: string;
  allowDeviceCredentials?: boolean;
}

// Hook return type
interface UseBiometricsReturn {
  isAvailable: boolean;
  biometricType: BiometricType;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  authenticate: () => Promise<BiometricAuthResult>;
  checkAvailability: () => Promise<boolean>;
  isEnabled: boolean;
  setEnabled: (enabled: boolean) => Promise<void>;
  hasPermission: boolean;
}

// Storage keys
const BIOMETRICS_ENABLED_KEY = '@studylog_biometrics_enabled';
const BIOMETRICS_LAST_AUTH_KEY = '@studylog_biometrics_last_auth';

// Auth timeout in milliseconds (5 minutes)
const AUTH_TIMEOUT = 5 * 60 * 1000;

/**
 * Hook for biometric authentication
 */
export function useBiometrics(options: UseBiometricsOptions = {}): UseBiometricsReturn {
  const {
    promptMessage = 'Authenticate to access StudyLoG.AI',
    fallbackPromptMessage = 'Use device credentials instead',
    cancelButtonText = 'Cancel',
    allowDeviceCredentials = false,
  } = options;

  const [isAvailable, setIsAvailable] = useState(false);
  const [biometricType, setBiometricType] = useState<BiometricType>(BiometricType.NONE);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isEnabled, setIsEnabled] = useState(false);
  const [hasPermission, setHasPermission] = useState(false);

  const authTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Check if biometrics module is available
  const getBiometricsModule = useCallback(() => {
    try {
      // @ts-ignore - Dynamic module check
      const { ReactNativeBiometrics } = require('react-native-biometrics');
      return new ReactNativeBiometrics({ allowDeviceCredentials });
    } catch (error) {
      console.warn('react-native-biometrics not installed');
      return null;
    }
  }, [allowDeviceCredentials]);

  // Check biometric availability on mount
  useEffect(() => {
    checkAvailability();
    checkEnabledStatus();

    return () => {
      if (authTimeoutRef.current) {
        clearTimeout(authTimeoutRef.current);
      }
    };
  }, []);

  // Check if biometric authentication is enabled
  const checkEnabledStatus = useCallback(async () => {
    try {
      const enabled = await AsyncStorage.getItem(BIOMETRICS_ENABLED_KEY);
      const enabledValue = enabled === 'true';
      setIsEnabled(enabledValue);

      if (enabledValue) {
        // Check if last auth is still valid
        const lastAuth = await AsyncStorage.getItem(BIOMETRICS_LAST_AUTH_KEY);
        if (lastAuth) {
          const lastAuthTime = parseInt(lastAuth, 10);
          const isStillValid = Date.now() - lastAuthTime < AUTH_TIMEOUT;
          setIsAuthenticated(isStillValid);
        }
      }
    } catch (error) {
      console.error('Error checking biometric enabled status:', error);
    }
  }, []);

  // Check biometric availability
  const checkAvailability = useCallback(async (): Promise<boolean> => {
    try {
      const rnBiometrics = getBiometricsModule();
      if (!rnBiometrics) {
        setBiometricType(BiometricType.NONE);
        return false;
      }

      const { available, biometryType } = await rnBiometrics.isSensorAvailable();

      setIsAvailable(available);
      setHasPermission(available);

      if (biometryType === ReactNativeBiometrics.BiometryTypes.TouchID) {
        setBiometricType(BiometricType.TOUCH_ID);
      } else if (biometryType === ReactNativeBiometrics.BiometryTypes.FaceID) {
        setBiometricType(BiometricType.FACE_ID);
      } else if (biometryType === ReactNativeBiometrics.BiometryTypes.Biometrics) {
        setBiometricType(BiometricType.FINGERPRINT);
      } else {
        setBiometricType(BiometricType.NONE);
      }

      return available;
    } catch (error) {
      console.error('Error checking biometric availability:', error);
      setIsAvailable(false);
      setBiometricType(BiometricType.NONE);
      return false;
    }
  }, [getBiometricsModule]);

  // Set biometric authentication enabled state
  const setEnabled = useCallback(async (enabled: boolean) => {
    try {
      await AsyncStorage.setItem(BIOMETRICS_ENABLED_KEY, enabled.toString());
      setIsEnabled(enabled);

      if (!enabled) {
        setIsAuthenticated(false);
        await AsyncStorage.removeItem(BIOMETRICS_LAST_AUTH_KEY);
      }
    } catch (error) {
      console.error('Error setting biometric enabled state:', error);
      throw error;
    }
  }, []);

  // Perform biometric authentication
  const authenticate = useCallback(async (): Promise<BiometricAuthResult> => {
    if (!isAvailable) {
      return {
        success: false,
        error: 'Biometric authentication is not available on this device',
      };
    }

    setIsLoading(true);
    setError(null);

    try {
      const rnBiometrics = getBiometricsModule();
      if (!rnBiometrics) {
        throw new Error('Biometric module not available');
      }

      // Determine prompt message based on biometric type
      let message = promptMessage;
      if (biometricType === BiometricType.FACE_ID) {
        message = promptMessage || 'Authenticate with Face ID';
      } else if (biometricType === BiometricType.TOUCH_ID) {
        message = promptMessage || 'Authenticate with Touch ID';
      } else if (biometricType === BiometricType.FINGERPRINT) {
        message = promptMessage || 'Authenticate with fingerprint';
      }

      const { success, error: authError } = await rnBiometrics.biometricPromises({
        promptMessage: message,
        fallbackPromptMessage,
        cancelButtonText,
      });

      if (success) {
        setIsAuthenticated(true);
        setError(null);

        // Store last successful authentication time
        await AsyncStorage.setItem(BIOMETRICS_LAST_AUTH_KEY, Date.now().toString());

        // Reset authentication after timeout
        if (authTimeoutRef.current) {
          clearTimeout(authTimeoutRef.current);
        }
        authTimeoutRef.current = setTimeout(() => {
          setIsAuthenticated(false);
        }, AUTH_TIMEOUT);

        return { success: true };
      } else {
        const errorMessage = authError || 'Authentication failed';
        setError(errorMessage);
        setIsAuthenticated(false);
        return { success: false, error: errorMessage };
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Authentication error';
      setError(errorMessage);
      setIsAuthenticated(false);
      return { success: false, error: errorMessage };
    } finally {
      setIsLoading(false);
    }
  }, [
    isAvailable,
    promptMessage,
    fallbackPromptMessage,
    cancelButtonText,
    biometricType,
    getBiometricsModule,
  ]);

  // Get biometric type display name
  const getBiometricName = useCallback((): string => {
    switch (biometricType) {
      case BiometricType.FACE_ID:
        return 'Face ID';
      case BiometricType.TOUCH_ID:
        return 'Touch ID';
      case BiometricType.FINGERPRINT:
        return 'Fingerprint';
      default:
        return 'Biometrics';
    }
  }, [biometricType]);

  return {
    isAvailable,
    biometricType,
    isAuthenticated,
    isLoading,
    error,
    authenticate,
    checkAvailability,
    isEnabled,
    setEnabled,
    hasPermission,
  };
}

/**
 * Hook for protecting sensitive operations with biometrics
 */
export function useBiometricProtection(options: UseBiometricsOptions = {}) {
  const biometrics = useBiometrics(options);

  const protectOperation = useCallback(async <T,>(
    operation: () => Promise<T>,
    requireAuth: boolean = true
  ): Promise<T> => {
    // If biometrics is not enabled or configured, proceed without auth
    if (!requireAuth || !biometrics.isEnabled || !biometrics.isAvailable) {
      return operation();
    }

    // If already authenticated recently, proceed
    if (biometrics.isAuthenticated) {
      return operation();
    }

    // Otherwise, require authentication first
    const result = await biometrics.authenticate();

    if (!result.success) {
      throw new Error(result.error || 'Authentication required');
    }

    return operation();
  }, [biometrics]);

  return {
    ...biometrics,
    protectOperation,
  };
}

/**
 * Hook for biometric-aware settings
 */
export function useBiometricSettings() {
  const [showPrompt, setShowPrompt] = useState(false);
  const biometrics = useBiometrics();

  const toggleBiometrics = useCallback(async () => {
    if (!biometrics.isAvailable) {
      return;
    }

    if (biometrics.isEnabled) {
      await biometrics.setEnabled(false);
    } else {
      // Show prompt to enable biometrics
      setShowPrompt(true);
    }
  }, [biometrics]);

  const confirmEnable = useCallback(async () => {
    setShowPrompt(false);

    // Test authentication before enabling
    const result = await biometrics.authenticate();

    if (result.success) {
      await biometrics.setEnabled(true);
    }
  }, [biometrics]);

  return {
    ...biometrics,
    showPrompt,
    toggleBiometrics,
    confirmEnable,
    cancelEnable: () => setShowPrompt(false),
  };
}

// Type import for the module
declare global {
  // @ts-ignore
  var ReactNativeBiometrics: {
    BiometryTypes: {
      TouchID: string;
      FaceID: string;
      Biometrics: string;
    };
  };
}

export default useBiometrics;
