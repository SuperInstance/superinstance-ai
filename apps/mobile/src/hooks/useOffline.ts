/**
 * useOffline Hook
 *
 * Detects offline/online status and provides utilities for offline-aware features.
 * Uses NetInfo for network state detection with AsyncStorage for offline queue.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import NetInfo from '@react-native-community/netinfo';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Offline queue item structure
export interface OfflineQueueItem {
  id: string;
  endpoint: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: any;
  headers?: Record<string, string>;
  timestamp: number;
  retries: number;
  maxRetries: number;
}

// Hook return type
interface UseOfflineReturn {
  isOnline: boolean;
  isOffline: boolean;
  connectionType: string | null;
  queueSize: number;
  processQueue: () => Promise<void>;
  clearQueue: () => Promise<void>;
  addToQueue: (item: Omit<OfflineQueueItem, 'id' | 'timestamp' | 'retries'>) => Promise<void>;
  isOperationQueued: boolean;
}

// Queue storage key
const QUEUE_STORAGE_KEY = '@studylog_offline_queue';

// Default max retries
const DEFAULT_MAX_RETRIES = 3;

/**
 * Hook for offline mode detection and queue management
 */
export function useOffline(): UseOfflineReturn {
  const [isOnline, setIsOnline] = useState(true);
  const [connectionType, setConnectionType] = useState<string | null>(null);
  const [queueSize, setQueueSize] = useState(0);
  const [isOperationQueued, setIsOperationQueued] = useState(false);

  const processingRef = useRef(false);
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const timeoutRefs = useRef<NodeJS.Timeout[]>([]);

  // Initialize network listener
  useEffect(() => {
    unsubscribeRef.current = NetInfo.addEventListener((state) => {
      const isConnected = state.isConnected ?? false;
      const type = state.type;

      setIsOnline(isConnected);
      setConnectionType(isConnected ? type : null);

      // Process queue when coming back online
      if (isConnected && !processingRef.current) {
        processQueue();
      }
    });

    // Check initial state
    NetInfo.fetch().then((state) => {
      setIsOnline(state.isConnected ?? false);
      setConnectionType(state.type);
    });

    // Load initial queue size
    updateQueueSize();

    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
      }
      // Clear all pending timeouts
      timeoutRefs.current.forEach(clearTimeout);
      timeoutRefs.current = [];
    };
  }, []);

  // Update queue size from storage
  const updateQueueSize = useCallback(async () => {
    try {
      const queueData = await AsyncStorage.getItem(QUEUE_STORAGE_KEY);
      const queue: OfflineQueueItem[] = queueData ? JSON.parse(queueData) : [];
      setQueueSize(queue.length);
    } catch (error) {
      console.error('Error updating queue size:', error);
      setQueueSize(0);
    }
  }, []);

  // Add item to offline queue
  const addToQueue = useCallback(async (
    item: Omit<OfflineQueueItem, 'id' | 'timestamp' | 'retries'>
  ) => {
    try {
      const queueData = await AsyncStorage.getItem(QUEUE_STORAGE_KEY);
      const queue: OfflineQueueItem[] = queueData ? JSON.parse(queueData) : [];

      const queueItem: OfflineQueueItem = {
        ...item,
        id: `offline_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        timestamp: Date.now(),
        retries: 0,
      };

      queue.push(queueItem);
      await AsyncStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));

      setQueueSize(queue.length);
      setIsOperationQueued(true);

      // Reset queued flag after a delay
      const timeoutId = setTimeout(() => setIsOperationQueued(false), 2000);
      timeoutRefs.current.push(timeoutId);
    } catch (error) {
      console.error('Error adding to queue:', error);
      throw error;
    }
  }, []);

  // Process offline queue
  const processQueue = useCallback(async () => {
    if (!isOnline || processingRef.current) {
      return;
    }

    processingRef.current = true;

    try {
      const queueData = await AsyncStorage.getItem(QUEUE_STORAGE_KEY);
      if (!queueData) {
        return;
      }

      let queue: OfflineQueueItem[] = JSON.parse(queueData);
      const processedItems: string[] = [];
      const failedItems: OfflineQueueItem[] = [];

      for (const item of queue) {
        try {
          const response = await fetch(item.endpoint, {
            method: item.method,
            headers: {
              'Content-Type': 'application/json',
              ...item.headers,
            },
            body: item.body ? JSON.stringify(item.body) : undefined,
          });

          if (response.ok) {
            processedItems.push(item.id);
          } else {
            // Retry logic
            if (item.retries < (item.maxRetries ?? DEFAULT_MAX_RETRIES)) {
              failedItems.push({ ...item, retries: item.retries + 1 });
            } else {
              // Max retries reached, remove from queue
              processedItems.push(item.id);
              console.error(`Max retries reached for item ${item.id}`);
            }
          }
        } catch (error) {
          // Network error during queue processing
          if (item.retries < (item.maxRetries ?? DEFAULT_MAX_RETRIES)) {
            failedItems.push({ ...item, retries: item.retries + 1 });
          } else {
            processedItems.push(item.id);
          }
        }
      }

      // Update queue
      if (processedItems.length > 0 || failedItems.length !== queue.length) {
        const newQueue = queue.filter(
          (item) => !processedItems.includes(item.id)
        );
        await AsyncStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(failedItems));
        setQueueSize(failedItems.length);
      }
    } catch (error) {
      console.error('Error processing queue:', error);
    } finally {
      processingRef.current = false;
    }
  }, [isOnline]);

  // Clear the offline queue
  const clearQueue = useCallback(async () => {
    try {
      await AsyncStorage.removeItem(QUEUE_STORAGE_KEY);
      setQueueSize(0);
    } catch (error) {
      console.error('Error clearing queue:', error);
      throw error;
    }
  }, []);

  return {
    isOnline,
    isOffline: !isOnline,
    connectionType,
    queueSize,
    processQueue,
    clearQueue,
    addToQueue,
    isOperationQueued,
  };
}

/**
 * Hook component for offline-aware data fetching
 */
export interface UseOfflineFetchOptions<T> {
  enabled?: boolean;
  staleTime?: number;
  cacheKey?: string;
}

export function useOfflineFetch<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: UseOfflineFetchOptions<T> = {}
) {
  const { isOnline } = useOffline();
  const [data, setData] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const { enabled = true, staleTime = 5 * 60 * 1000, cacheKey } = options;

  // Track if component is mounted to prevent state updates after unmount
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;

    if (!enabled) {
      return;
    }

    const fetchData = async () => {
      if (!isMountedRef.current) return;

      setIsLoading(true);
      setError(null);

      try {
        // Try to load from cache first
        if (cacheKey) {
          const cached = await AsyncStorage.getItem(cacheKey);
          if (cached && isMountedRef.current) {
            const { data: cachedData, timestamp } = JSON.parse(cached);
            const isStale = Date.now() - timestamp > staleTime;

            if (!isStale && !isOnline) {
              setData(cachedData);
              setIsLoading(false);
              return;
            }
          }
        }

        // Fetch fresh data
        const result = await fetcher();

        if (!isMountedRef.current) return;

        setData(result);

        // Cache the result
        if (cacheKey) {
          await AsyncStorage.setItem(
            cacheKey,
            JSON.stringify({ data: result, timestamp: Date.now() })
          );
        }
      } catch (err) {
        if (isMountedRef.current && err instanceof Error) {
          setError(err);
        }
      } finally {
        if (isMountedRef.current) {
          setIsLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      isMountedRef.current = false;
    };
  }, [key, enabled, isOnline, staleTime, cacheKey, fetcher]);

  const refetch = useCallback(() => {
    // Trigger refetch logic
    if (!isMountedRef.current) return;
    setIsLoading(true);
    fetcher()
      .then((result) => {
        if (isMountedRef.current) setData(result);
      })
      .catch((err) => {
        if (isMountedRef.current) setError(err);
      })
      .finally(() => {
        if (isMountedRef.current) setIsLoading(false);
      });
  }, [fetcher]);

  return {
    data,
    isLoading,
    error,
    isOffline: !isOnline,
    refetch,
  };
}

export default useOffline;
