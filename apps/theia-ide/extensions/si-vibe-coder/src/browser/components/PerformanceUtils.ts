/**
 * Performance Utilities - Debouncing, Throttling, and Lazy Loading
 *
 * Collection of performance optimization utilities for vibe-coding:
 * - Debounced function calls
 * - Throttled updates
 * - Lazy component loading
 * - Memoization utilities
 * - RequestIdleCallback scheduling
 *
 * @module PerformanceUtils
 */

// ============================================================================
// Debounce
// ============================================================================

/**
 * Creates a debounced function that delays invoking func until after wait milliseconds
 * have elapsed since the last time the debounced function was invoked.
 *
 * @example
 * ```tsx
 * const debouncedSearch = debounce((query: string) => {
 *   performSearch(query);
 * }, 300);
 *
 * <input onChange={(e) => debouncedSearch(e.target.value)} />
 * ```
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const debounced = (...args: Parameters<T>) => {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }

    timeoutId = setTimeout(() => {
      func(...args);
      timeoutId = null;
    }, wait);
  };

  // Add method to cancel pending invocation
  debounced.cancel = () => {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
  };

  // Add method to immediately invoke pending function
  debounced.flush = () => {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      func();
      timeoutId = null;
    }
  };

  return debounced as typeof debounced & {
    cancel: () => void;
    flush: () => void;
  };
}

// ============================================================================
// Throttle
// ============================================================================

/**
 * Creates a throttled function that only invokes func at most once per every wait milliseconds.
 *
 * @example
 * ```tsx
 * const throttledScroll = throttle((event: Event) => {
 *   handleScroll(event);
 * }, 100);
 *
 * window.addEventListener('scroll', throttledScroll);
 * ```
 */
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let lastCallTime = 0;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  let lastArgs: Parameters<T> | null = null;

  const throttled = (...args: Parameters<T>) => {
    const now = Date.now();
    const timeSinceLastCall = now - lastCallTime;

    lastArgs = args;

    if (timeSinceLastCall >= wait) {
      // Enough time has passed, call immediately
      lastCallTime = now;
      func(...args);
    } else if (timeoutId === null) {
      // Schedule trailing call
      timeoutId = setTimeout(() => {
        lastCallTime = Date.now();
        timeoutId = null;
        if (lastArgs) {
          func(...lastArgs);
        }
      }, wait - timeSinceLastCall);
    }
  };

  // Add method to cancel pending invocation
  throttled.cancel = () => {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
    lastArgs = null;
  };

  return throttled as typeof throttled & {
    cancel: () => void;
  };
}

// ============================================================================
// Request Animation Frame Throttle
// ============================================================================

/**
 * Creates a function that's throttled using requestAnimationFrame.
 * Ideal for visual updates like scrolling or resizing.
 *
 * @example
 * ```tsx
 * const rafThrottledUpdate = rafThrottle(() => {
 *   updateVisuals();
 * });
 * ```
 */
export function rafThrottle<T extends (...args: any[]) => any>(
  func: T
): (...args: Parameters<T>) => void {
  let rafId: number | null = null;
  let lastArgs: Parameters<T> | null = null;

  const throttled = (...args: Parameters<T>) => {
    lastArgs = args;

    if (rafId === null) {
      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (lastArgs) {
          func(...lastArgs);
        }
      });
    }
  };

  // Add method to cancel pending invocation
  throttled.cancel = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastArgs = null;
  };

  return throttled as typeof throttled & {
    cancel: () => void;
  };
}

// ============================================================================
// Memoization
// ============================================================================>

/**
 * Simple memoization cache for expensive function calls.
 *
 * @example
 * ```tsx
 * const expensiveCalculation = memoize((n: number) => {
 *   return fibonacci(n);
 * });
 *
 * expensiveCalculation(100); // Computed
 * expensiveCalculation(100); // Cached
 * ```
 */
export function memoize<F extends (...args: any[]) => any>(
  func: F,
  keyGenerator?: (...args: Parameters<F>) => string
): F {
  const cache = new Map<string, ReturnType<F>>();

  const memoized = (...args: Parameters<F>): ReturnType<F> => {
    const key = keyGenerator
      ? keyGenerator(...args)
      : JSON.stringify(args);

    if (cache.has(key)) {
      return cache.get(key)!;
    }

    const result = func(...args);
    cache.set(key, result);
    return result;
  };

  // Clear cache
  memoized.clear = () => {
    cache.clear();
  };

  // Get cache size
  memoized.size = () => {
    return cache.size;
  };

  return memoized as F & {
    clear: () => void;
    size: () => number;
  };
}

/**
 * LRU (Least Recently Used) cache with max size limit.
 *
 * @example
 * ```tsx
 * const cachedFetch = memoizeLRU(fetch, { maxSize: 100 });
 * ```
 */
export function memoizeLRU<F extends (...args: any[]) => any>(
  func: F,
  options: { maxSize?: number; keyGenerator?: (...args: Parameters<F>) => string } = {}
): F {
  const { maxSize = 100, keyGenerator } = options;
  const cache = new Map<string, { value: ReturnType<F>; timestamp: number }>();

  const memoized = (...args: Parameters<F>): ReturnType<F> => {
    const key = keyGenerator
      ? keyGenerator(...args)
      : JSON.stringify(args);

    if (cache.has(key)) {
      // Update timestamp for LRU
      const entry = cache.get(key)!;
      entry.timestamp = Date.now();
      return entry.value;
    }

    const result = func(...args);
    cache.set(key, { value: result, timestamp: Date.now() });

    // Evict oldest if over limit
    if (cache.size > maxSize) {
      let oldestKey: string | null = null;
      let oldestTimestamp = Infinity;

      for (const [k, v] of cache.entries()) {
        if (v.timestamp < oldestTimestamp) {
          oldestTimestamp = v.timestamp;
          oldestKey = k;
        }
      }

      if (oldestKey) {
        cache.delete(oldestKey);
      }
    }

    return result;
  };

  memoized.clear = () => {
    cache.clear();
  };

  memoized.size = () => {
    return cache.size;
  };

  return memoized as F & {
    clear: () => void;
    size: () => number;
  };
}

// ============================================================================
// Lazy Loading
// ============================================================================

/**
 * Lazy load a component or module.
 *
 * @example
 * ```tsx
 * const HeavyComponent = lazyLoad(() =>
 *   import('./HeavyComponent').then(m => m.HeavyComponent)
 * );
 *
 * // In render
 * <Suspense fallback={<Loading />}>
 *   <HeavyComponent />
 * </Suspense>
 * ```
 */
export function lazyLoad<T>(
  loader: () => Promise<T>
): () => Promise<T> {
  let promise: Promise<T> | null = null;

  return () => {
    if (promise === null) {
      promise = loader();
    }
    return promise;
  };
}

/**
 * Create a lazy-loaded image component with progressive loading.
 *
 * @example
 * ```tsx
 * const LazyImage = createLazyImageComponent();
 *
 * <LazyImage
 *   src="/image.png"
 *   placeholder="data:image/svg+xml,..."
 *   alt="Description"
 * />
 * ```
 */
export function createLazyImageComponent() {
  return React.lazy(() => {
    return Promise.resolve({
      default: function LazyImage({
        src,
        placeholder,
        alt,
        className,
        style,
      }: {
        src: string;
        placeholder?: string;
        alt: string;
        className?: string;
        style?: React.CSSProperties;
      }) {
        const [imageSrc, setImageSrc] = React.useState(placeholder || '');
        const [isLoaded, setIsLoaded] = React.useState(false);

        React.useEffect(() => {
          const img = new Image();
          img.onload = () => {
            setImageSrc(src);
            setIsLoaded(true);
          };
          img.src = src;
        }, [src]);

        return (
          <img
            src={imageSrc}
            alt={alt}
            className={`${className || ''} ${isLoaded ? 'loaded' : 'loading'}`}
            style={{
              ...style,
              transition: 'opacity 0.3s',
              opacity: isLoaded ? 1 : 0.5,
            }}
          />
        );
      },
    });
  });
}

// ============================================================================
// Request Idle Callback
// ============================================================================

/**
 * Schedule a function to run during browser idle periods.
 * Falls back to setTimeout for browsers that don't support requestIdleCallback.
 *
 * @example
 * ```tsx
 * scheduleIdleCallback(() => {
 *   performLowPriorityWork();
 * }, { timeout: 2000 });
 * ```
 */
export function scheduleIdleCallback(
  callback: () => void,
  options?: { timeout?: number }
): () => void {
  // Check for browser support
  if ('requestIdleCallback' in window) {
    const handle = (window as any).requestIdleCallback(callback, options);
    return () => (window as any).cancelIdleCallback(handle);
  }

  // Fallback to setTimeout
  const handle = setTimeout(callback, options?.timeout || 0);
  return () => clearTimeout(handle);
}

/**
 * Process a list of items in chunks during idle periods.
 *
 * @example
 * ```tsx
 * const items = Array.from({ length: 1000 }, (_, i) => i);
 *
 * processItemsInIdlePeriods(items, (item) => {
 *   expensiveOperation(item);
 * });
 * ```
 */
export function processItemsInIdlePeriods<T>(
  items: T[],
  processor: (item: T) => void,
  options: { chunkSize?: number; onComplete?: () => void } = {}
): () => void {
  const { chunkSize = 10, onComplete } = options;
  let index = 0;
  let cancelled = false;

  const processChunk = () => {
    if (cancelled) return;

    const start = index;
    const end = Math.min(index + chunkSize, items.length);

    for (let i = start; i < end; i++) {
      processor(items[i]);
    }

    index = end;

    if (index < items.length) {
      scheduleIdleCallback(processChunk);
    } else {
      onComplete?.();
    }
  };

  // Start processing
  scheduleIdleCallback(processChunk);

  // Return cancel function
  return () => {
    cancelled = true;
  };
}

// ============================================================================
// React Hooks
// ============================================================================

/**
 * Hook for debounced value updates.
 *
 * @example
 * ```tsx
 * function SearchComponent() {
 *   const [query, setQuery] = useState('');
 *   const debouncedQuery = useDebounce(query, 300);
 *
 *   useEffect(() => {
 *     if (debouncedQuery) {
 *       performSearch(debouncedQuery);
 *     }
 *   }, [debouncedQuery]);
 *
 *   return <input value={query} onChange={(e) => setQuery(e.target.value)} />;
 * }
 * ```
 */
export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = React.useState(value);

  React.useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

/**
 * Hook for throttled value updates.
 *
 * @example
 * ```tsx
 * function ScrollComponent() {
 *   const [scrollPos, setScrollPos] = useState(0);
 *   const throttledScroll = useThrottle(scrollPos, 100);
 *
 *   useEffect(() => {
 *   // Use throttledScroll for expensive operations
 *   }, [throttledScroll]);
 *
 *   return <div onScroll={(e) => setScrollPos(e.currentTarget.scrollTop)} />;
 * }
 * ```
 */
export function useThrottle<T>(value: T, limit: number): T {
  const [throttledValue, setThrottledValue] = React.useState(value);
  const lastRan = React.useRef(Date.now());

  React.useEffect(() => {
    const handler = setTimeout(() => {
      if (Date.now() - lastRan.current >= limit) {
        setThrottledValue(value);
        lastRan.current = Date.now();
      }
    }, limit - (Date.now() - lastRan.current));

    return () => {
      clearTimeout(handler);
    };
  }, [value, limit]);

  return throttledValue;
}

/**
 * Hook for lazy loading data.
 *
 * @example
 * ```tsx
 * function UserList() {
 *   const { data, loading, error, load } = useLazyLoad(() =>
 *     fetch('/api/users').then(r => r.json())
 *   );
 *
 *   return (
 *     <div>
 *       <button onClick={load}>Load Users</button>
 *       {loading && <p>Loading...</p>}
 *       {data && <ul>{data.map(u => <li key={u.id}>{u.name}</li>)}</ul>}
 *     </div>
 *   );
 * }
 * ```
 */
export function useLazyLoad<T>(
  fetcher: () => Promise<T>,
  options: { cache?: boolean } = {}
): {
  data: T | null;
  loading: boolean;
  error: Error | null;
  load: () => Promise<void>;
  reset: () => void;
} {
  const [data, setData] = React.useState<T | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<Error | null>(null);
  const cachedPromise = React.useRef<Promise<T> | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      // Use cached promise if available and caching is enabled
      const promise = options.cache && cachedPromise.current
        ? cachedPromise.current
        : fetcher();

      if (options.cache && !cachedPromise.current) {
        cachedPromise.current = promise;
      }

      const result = await promise;
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setLoading(false);
    }
  }, [fetcher, options.cache]);

  const reset = React.useCallback(() => {
    setData(null);
    setError(null);
    cachedPromise.current = null;
  }, []);

  return { data, loading, error, load, reset };
}

// ============================================================================
// Performance Monitoring
// ============================================================================

/**
 * Measure the performance of a function.
 *
 * @example
 * ```tsx
 * const result = measurePerformance(() => {
 *   return expensiveOperation();
 * }, 'expensiveOperation');
 * // Logs: "expensiveOperation took 123ms"
 * ```
 */
export function measurePerformance<T>(fn: () => T, label: string): T {
  const start = performance.now();
  const result = fn();
  const end = performance.now();

  console.log(`${label} took ${(end - start).toFixed(2)}ms`);
  return result;
}

/**
 * Async version of measurePerformance.
 */
export async function measurePerformanceAsync<T>(
  fn: () => Promise<T>,
  label: string
): Promise<T> {
  const start = performance.now();
  const result = await fn();
  const end = performance.now();

  console.log(`${label} took ${(end - start).toFixed(2)}ms`);
  return result;
}

/**
 * Create a performance marker.
 *
 * @example
 * ```tsx
 * const marker = createPerformanceMarker('my-operation');
 * // ... do work ...
 * marker.end();
 * ```
 */
export function createPerformanceMarker(name: string) {
  performance.mark(`${name}-start`);

  return {
    end: () => {
      performance.mark(`${name}-end`);
      performance.measure(name, `${name}-start`, `${name}-end`);

      const entries = performance.getEntriesByName(name);
      const lastEntry = entries[entries.length - 1];
      if (lastEntry) {
        console.log(`${name} took ${lastEntry.duration.toFixed(2)}ms`);
      }

      // Cleanup marks
      performance.clearMarks(`${name}-start`);
      performance.clearMarks(`${name}-end`);
      performance.clearMeasures(name);
    },
  };
}

// ============================================================================
// React import for hooks
// ============================================================================

import * as React from 'react';

export default {
  debounce,
  throttle,
  rafThrottle,
  memoize,
  memoizeLRU,
  lazyLoad,
  createLazyImageComponent,
  scheduleIdleCallback,
  processItemsInIdlePeriods,
  useDebounce,
  useThrottle,
  useLazyLoad,
  measurePerformance,
  measurePerformanceAsync,
  createPerformanceMarker,
};
