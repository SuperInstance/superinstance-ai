import { useEffect, useRef } from 'react';
import { useAccessibility } from '@/contexts/accessibility-context';

export function useAnnouncement(message: string, priority: 'polite' | 'assertive' = 'polite') {
  const { announce } = useAccessibility();
  const lastMessageRef = useRef<string>('');

  useEffect(() => {
    // Only announce if the message has changed
    if (message !== lastMessageRef.current) {
      announce(message, priority);
      lastMessageRef.current = message;
    }
  }, [message, priority, announce]);
}

export function useDelayedAnnouncement(
  message: string,
  delay: number = 1000,
  priority: 'polite' | 'assertive' = 'polite'
) {
  const { announce } = useAccessibility();

  useEffect(() => {
    const timer = setTimeout(() => {
      announce(message, priority);
    }, delay);

    return () => clearTimeout(timer);
  }, [message, delay, priority, announce]);
}