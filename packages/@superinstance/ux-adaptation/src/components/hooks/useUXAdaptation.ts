/**
 * React hooks for UX Adaptation integration
 */

import { useEffect, useState, useCallback, useRef } from 'react';
import type {
  Adaptation,
  BehaviorContext,
  AdaptationConfig,
  UserBehavior
} from '../core/types';

// Global engine instance (would be properly initialized in real app)
let globalEngine: any = null;

export interface UseUXAdaptationOptions {
  enabled?: boolean;
  config?: Partial<AdaptationConfig>;
  onAdaptation?: (adaptation: Adaptation) => void;
  onContextChange?: (context: BehaviorContext) => void;
  onPrediction?: (prediction: any) => void;
}

export function useUXAdaptation(options: UseUXAdaptationOptions = {}) {
  const {
    enabled = true,
    config,
    onAdaptation,
    onContextChange,
    onPrediction
  } = options;

  const [isInitialized, setIsInitialized] = useState(false);
  const [currentContext, setCurrentContext] = useState<BehaviorContext>({});
  const [activeAdaptations, setActiveAdaptations] = useState<Adaptation[]>([]);

  // Initialize engine
  useEffect(() => {
    if (!enabled || !globalEngine) return;

    const initEngine = async () => {
      try {
        await globalEngine.start();
        setIsInitialized(true);
        console.log('[useUXAdaptation] Engine initialized');
      } catch (error) {
        console.error('[useUXAdaptation] Failed to initialize engine:', error);
      }
    };

    initEngine();

    return () => {
      if (globalEngine) {
        globalEngine.stop();
      }
    };
  }, [enabled, config]);

  // Listen to events
  useEffect(() => {
    if (!isInitialized || !globalEngine) return;

    const handleAdaptation = (event: any) => {
      const adaptation = event.adaptation;
      setActiveAdaptations(prev => {
        const exists = prev.some(a => a.id === adaptation.id);
        if (exists) {
          return prev.map(a => (a.id === adaptation.id ? adaptation : a));
        }
        return [...prev, adaptation];
      });

      if (onAdaptation) {
        onAdaptation(adaptation);
      }
    };

    const handleContextChange = (context: BehaviorContext) => {
      setCurrentContext(context);
      if (onContextChange) {
        onContextChange(context);
      }
    };

    const handlePrediction = (prediction: any) => {
      if (onPrediction) {
        onPrediction(prediction);
      }
    };

    globalEngine.on('adaptation', handleAdaptation);
    globalEngine.on('context_changed', handleContextChange);
    globalEngine.on('prediction', handlePrediction);

    return () => {
      globalEngine.off('adaptation', handleAdaptation);
      globalEngine.off('context_changed', handleContextChange);
      globalEngine.off('prediction', handlePrediction);
    };
  }, [isInitialized, onAdaptation, onContextChange, onPrediction]);

  // Track behavior
  const trackBehavior = useCallback(
    (behavior: Omit<UserBehavior, 'id' | 'timestamp'>) => {
      if (!isInitialized || !globalEngine) return;

      globalEngine.trackBehavior(behavior);
    },
    [isInitialized]
  );

  // Accept/reject adaptations
  const acceptAdaptation = useCallback(
    (adaptationId: string) => {
      if (!isInitialized || !globalEngine) return;

      globalEngine.acceptAdaptation(adaptationId);
      setActiveAdaptations(prev => prev.filter(a => a.id !== adaptationId));
    },
    [isInitialized]
  );

  const rejectAdaptation = useCallback(
    (adaptationId: string) => {
      if (!isInitialized || !globalEngine) return;

      globalEngine.rejectAdaptation(adaptationId);
      setActiveAdaptations(prev => prev.filter(a => a.id !== adaptationId));
    },
    [isInitialized]
  );

  // Override adaptation types
  const overrideAdaptationType = useCallback(
    (adaptationType: string, override: boolean) => {
      if (!isInitialized || !globalEngine) return;

      globalEngine.overrideAdaptationType(adaptationType, override);
    },
    [isInitialized]
  );

  return {
    isInitialized,
    currentContext,
    activeAdaptations,
    trackBehavior,
    acceptAdaptation,
    rejectAdaptation,
    overrideAdaptationType
  };
}

// Hook for behavior tracking
export function useBehaviorTracker() {
  const isTracking = useRef(false);

  const trackMouse = useCallback((event: MouseEvent) => {
    if (!globalEngine) return;

    globalEngine.trackBehavior({
      type: 'mouse_move',
      data: {
        x: event.clientX,
        y: event.clientY
      }
    });
  }, []);

  const trackClick = useCallback((event: MouseEvent) => {
    if (!globalEngine) return;

    globalEngine.trackBehavior({
      type: 'mouse_click',
      data: {
        x: event.clientX,
        y: event.clientY,
        target: (event.target as HTMLElement)?.tagName
      }
    });
  }, []);

  const trackKey = useCallback((event: KeyboardEvent) => {
    if (!globalEngine) return;

    globalEngine.trackBehavior({
      type: 'key_press',
      data: {
        key: event.key,
        combination: event.ctrlKey || event.metaKey || event.shiftKey ? event.key : undefined
      }
    });
  }, []);

  const startTracking = useCallback(() => {
    if (isTracking.current) return;

    window.addEventListener('mousemove', trackMouse);
    window.addEventListener('click', trackClick);
    window.addEventListener('keydown', trackKey);
    isTracking.current = true;
  }, [trackMouse, trackClick, trackKey]);

  const stopTracking = useCallback(() => {
    if (!isTracking.current) return;

    window.removeEventListener('mousemove', trackMouse);
    window.removeEventListener('click', trackClick);
    window.removeEventListener('keydown', trackKey);
    isTracking.current = false;
  }, [trackMouse, trackClick, trackKey]);

  useEffect(() => {
    return () => {
      stopTracking();
    };
  }, [stopTracking]);

  return {
    startTracking,
    stopTracking,
    isTracking: isTracking.current
  };
}

// Hook for context-aware UI
export function useContextAwareUI() {
  const [context, setContext] = useState<BehaviorContext>({});
  const [isAdapting, setIsAdapting] = useState(false);

  useEffect(() => {
    if (!globalEngine) return;

    const handleContextChange = (newContext: BehaviorContext) => {
      setIsAdapting(true);
      setContext(newContext);

      setTimeout(() => {
        setIsAdapting(false);
      }, 300);
    };

    globalEngine.on('context_changed', handleContextChange);

    return () => {
      globalEngine.off('context_changed', handleContextChange);
    };
  }, []);

  return {
    context,
    isAdapting,
    getUIProps: useCallback(() => {
      return {
        'data-context-task': context.task,
        'data-context-skill': context.skillLevel,
        'data-context-flow': context.flowState,
        'data-context-frustration': context.frustrationLevel,
        'data-context-energy': context.energyLevel,
        'data-is-adapting': isAdapting
      };
    }, [context, isAdapting])
  };
}

// Hook for adaptive features
export function useAdaptiveFeatures() {
  const [features, setFeatures] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!globalEngine) return;

    const handleAdaptation = (event: any) => {
      const adaptation = event.adaptation;

      setFeatures(prev => {
        const newFeatures = { ...prev };

        for (const change of adaptation.changes) {
          if (change.property === 'visible') {
            if (Array.isArray(change.value)) {
              // Handle array of visible features
              for (const feature of change.value as string[]) {
                newFeatures[feature] = true;
              }
            } else {
              newFeatures[change.target] = change.value as boolean;
            }
          }
        }

        return newFeatures;
      });
    };

    const handleRevert = (event: any) => {
      const adaptation = event.adaptation;

      setFeatures(prev => {
        const newFeatures = { ...prev };

        for (const change of adaptation.changes) {
          if (change.property === 'visible') {
            delete newFeatures[change.target];
          }
        }

        return newFeatures;
      });
    };

    globalEngine.on('adaptation', handleAdaptation);
    globalEngine.on('revert', handleRevert);

    return () => {
      globalEngine.off('adaptation', handleAdaptation);
      globalEngine.off('revert', handleRevert);
    };
  }, []);

  return {
    features,
    isFeatureEnabled: useCallback((feature: string) => features[feature] || false, [features])
  };
}

// Set global engine
export function setUXAdaptationEngine(engine: any): void {
  globalEngine = engine;
}

export function getUXAdaptationEngine(): any {
  return globalEngine;
}
