/**
 * AdaptiveContainer - React container that responds to UX adaptations
 */

import React, { useEffect, useState, useCallback } from 'react';
import type { AdaptationChange, TransitionConfig } from '../core/types';

export interface AdaptiveContainerProps {
  children: React.ReactNode;
  id: string;
  className?: string;
  style?: React.CSSProperties;
  // Event handlers
  onAdaptation?: (changes: AdaptationChange[]) => void;
  onRevert?: () => void;
}

export interface AdaptiveState {
  visible?: boolean;
  minimize?: boolean;
  maximize?: boolean;
  focusMode?: boolean;
  fullscreen?: boolean;
  distractionFree?: boolean;
  complexity?: 'full' | 'reduced' | 'minimal';
  animationIntensity?: 'high' | 'medium' | 'low' | 'minimal';
}

export const AdaptiveContainer: React.FC<AdaptiveContainerProps> = ({
  children,
  id,
  className = '',
  style = {},
  onAdaptation,
  onRevert
}) => {
  const [state, setState] = useState<AdaptiveState>({});
  const [transitions, setTransitions] = useState<Map<string, TransitionConfig>>(new Map());
  const [isTransitioning, setIsTransitioning] = useState(false);

  // Listen for adaptation events
  useEffect(() => {
    const handleAdaptation = (event: CustomEvent) => {
      const { target, property, value, transition, adaptationId } = event.detail;

      if (target === id || target === '*') {
        applyAdaptation({ property, value, transition } as AdaptationChange, adaptationId);
      }
    };

    const handleRevert = (event: CustomEvent) => {
      const { target, adaptationId } = event.detail;

      if (target === id || target === '*') {
        revertAdaptation(adaptationId);
      }
    };

    // Register event listeners
    window.addEventListener('ux-adaptation-change' as any, handleAdaptation as any);
    window.addEventListener('ux-adaptation-revert' as any, handleRevert as any);

    return () => {
      window.removeEventListener('ux-adaptation-change' as any, handleAdaptation as any);
      window.removeEventListener('ux-adaptation-revert' as any, handleRevert as any);
    };
  }, [id]);

  const applyAdaptation = useCallback(
    (change: AdaptationChange, adaptationId: string) => {
      console.log(`[AdaptiveContainer:${id}] Applying adaptation:`, change);

      setIsTransitioning(true);

      // Store transition config
      if (change.transition) {
        setTransitions(prev => new Map(prev).set(adaptationId, change.transition!));
      }

      // Apply the change
      setState((prevState: AdaptiveState) => {
        const newState = { ...prevState };

        switch (change.property) {
          case 'visible':
            newState.visible = change.value as boolean;
            break;

          case 'minimize':
            newState.minimize = change.value as boolean;
            break;

          case 'maximize':
            newState.maximize = change.value as boolean;
            break;

          case 'focusMode':
            newState.focusMode = change.value as boolean;
            break;

          case 'fullscreen':
            newState.fullscreen = change.value as boolean;
            break;

          case 'distractionFree':
            newState.distractionFree = change.value as boolean;
            break;

          case 'complexity':
            newState.complexity = change.value as 'full' | 'reduced' | 'minimal';
            break;

          case 'animationIntensity':
            newState.animationIntensity = change.value as
              | 'high'
              | 'medium'
              | 'low'
              | 'minimal';
            break;

          default:
            // Handle custom properties
            (newState as any)[change.property] = change.value;
        }

        return newState;
      });

      // Notify parent
      if (onAdaptation) {
        onAdaptation([change]);
      }

      // Clear transitioning state after animation
      const duration = change.transition?.duration || 300;
      setTimeout(() => {
        setIsTransitioning(false);
      }, duration);
    },
    [id, onAdaptation]
  );

  const revertAdaptation = useCallback(
    (adaptationId: string) => {
      console.log(`[AdaptiveContainer:${id}] Reverting adaptation:`, adaptationId);

      setIsTransitioning(true);

      // Remove transition config
      setTransitions(prev => {
        const newMap = new Map(prev);
        newMap.delete(adaptationId);
        return newMap;
      });

      // Reset to default state
      setState({});

      // Notify parent
      if (onRevert) {
        onRevert();
      }

      setTimeout(() => {
        setIsTransitioning(false);
      }, 300);
    },
    [id, onRevert]
  );

  // Calculate computed styles based on state
  const computedStyle = useCallback((): React.CSSProperties => {
    const baseStyle: React.CSSProperties = {
      transition: isTransitioning
        ? 'all 0.3s ease-out'
        : 'none',
      ...style
    };

    // Handle visible
    if (state.visible === false) {
      baseStyle.display = 'none';
    }

    // Handle minimize
    if (state.minimize) {
      baseStyle.height = '40px';
      baseStyle.overflow = 'hidden';
    }

    // Handle maximize
    if (state.maximize) {
      baseStyle.width = '100vw';
      baseStyle.height = '100vh';
      baseStyle.position = 'fixed';
      baseStyle.top = '0';
      baseStyle.left = '0';
      baseStyle.zIndex = '9999';
    }

    // Handle fullscreen
    if (state.fullscreen) {
      baseStyle.width = '100vw';
      baseStyle.height = '100vh';
      baseStyle.position = 'fixed';
      baseStyle.top = '0';
      baseStyle.left = '0';
      baseStyle.zIndex = '9999';
    }

    // Handle focus mode
    if (state.focusMode) {
      baseStyle.filter = 'brightness(1.1)';
    }

    // Handle distraction free
    if (state.distractionFree) {
      baseStyle.boxShadow = 'none';
      baseStyle.border = 'none';
    }

    return baseStyle;
  }, [state, style, isTransitioning]);

  // Calculate computed classes
  const computedClasses = useCallback((): string => {
    const classes = ['adaptive-container', className];

    if (state.complexity) {
      classes.push(`complexity-${state.complexity}`);
    }

    if (state.animationIntensity) {
      classes.push(`animation-${state.animationIntensity}`);
    }

    if (isTransitioning) {
      classes.push('transitioning');
    }

    return classes.join(' ');
  }, [state, className, isTransitioning]);

  return (
    <div
      id={id}
      className={computedClasses()}
      style={computedStyle()}
      data-adaptive-state={JSON.stringify(state)}
    >
      {children}
    </div>
  );
};

export default AdaptiveContainer;
