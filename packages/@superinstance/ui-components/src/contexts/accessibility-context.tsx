import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

// Types
export type AccessibilityLevel = 'minimal' | 'basic' | 'enhanced' | 'advanced';
export type WCAGVersion = 'wcag2.1' | 'wcag2.2';
export type ColorBlindMode = 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia';
export type TextSize = 'sm' | 'base' | 'lg' | 'xl';

interface AccessibilityContextType {
  // Accessibility settings
  accessibilityLevel: AccessibilityLevel;
  wcagVersion: WCAGVersion;
  highContrast: boolean;
  reducedMotion: boolean;
  textSize: TextSize;
  colorBlindMode: ColorBlindMode;
  announcementsEnabled: boolean;
  keyboardNavigation: boolean;
  screenReaderOptimized: boolean;

  // Actions
  setAccessibilityLevel: (level: AccessibilityLevel) => void;
  setWCAGVersion: (version: WCAGVersion) => void;
  toggleHighContrast: () => void;
  setReducedMotion: (enabled: boolean) => void;
  setTextSize: (size: TextSize) => void;
  setColorBlindMode: (mode: ColorBlindMode) => void;
  toggleAnnouncements: () => void;
  toggleKeyboardNavigation: () => void;
  toggleScreenReaderOptimization: () => void;

  // System capabilities
  hasScreenReader: boolean;
  hasReducedMotion: boolean;
  prefersReducedMotion: boolean;
  systemDarkMode: boolean;

  // Actions
  announce: (message: string, priority?: 'polite' | 'assertive') => void;
  skipToContent: () => void;
}

const AccessibilityContext = createContext<AccessibilityContextType | null>(null);

interface AccessibilityProviderProps {
  children: React.ReactNode;
  initialSettings?: Partial<AccessibilityContextType>;
}

export function AccessibilityProvider({ children, initialSettings }: AccessibilityProviderProps) {
  // State
  const [accessibilityLevel, setAccessibilityLevel] = useState<AccessibilityLevel>(
    initialSettings?.accessibilityLevel || 'enhanced'
  );
  const [wcagVersion, setWCAGVersion] = useState<WCAGVersion>(
    initialSettings?.wcagVersion || 'wcag2.1'
  );
  const [highContrast, setHighContrast] = useState<boolean>(
    initialSettings?.highContrast || false
  );
  const [reducedMotion, setReducedMotion] = useState<boolean>(
    initialSettings?.reducedMotion || false
  );
  const [textSize, setTextSize] = useState<TextSize>(
    initialSettings?.textSize || 'base'
  );
  const [colorBlindMode, setColorBlindMode] = useState<ColorBlindMode>(
    initialSettings?.colorBlindMode || 'none'
  );
  const [announcementsEnabled, setAnnouncementsEnabled] = useState<boolean>(
    initialSettings?.announcementsEnabled !== false
  );
  const [keyboardNavigation, setKeyboardNavigation] = useState<boolean>(
    initialSettings?.keyboardNavigation !== false
  );
  const [screenReaderOptimized, setScreenReaderOptimized] = useState<boolean>(
    initialSettings?.screenReaderOptimized !== false
  );

  // System detection
  const [hasScreenReader, setHasScreenReader] = useState<boolean>(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);
  const [systemDarkMode, setSystemDarkMode] = useState<boolean>(false);

  // Initialize system capabilities
  useEffect(() => {
    // Detect screen reader
    const screenReader = detectScreenReader();
    setHasScreenReader(!!screenReader);

    // Check system preferences
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);
    mediaQuery.addEventListener('change', (e) => setPrefersReducedMotion(e.matches));

    // Check system dark mode
    const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemDarkMode(darkModeQuery.matches);
    darkModeQuery.addEventListener('change', (e) => setSystemDarkMode(e.matches));

    // Set initial reduced motion based on system preference
    if (initialSettings?.reducedMotion === undefined) {
      setReducedMotion(prefersReducedMotion);
    }
  }, [prefersReducedMotion, initialSettings?.reducedMotion]);

  // Apply accessibility classes to document
  useEffect(() => {
    const html = document.documentElement;

    // Accessibility level classes
    html.classList.remove('accessibility-minimal', 'accessibility-basic', 'accessibility-enhanced', 'accessibility-advanced');
    html.classList.add(`accessibility-${accessibilityLevel}`);

    // High contrast mode
    if (highContrast) {
      html.classList.add('high-contrast');
    } else {
      html.classList.remove('high-contrast');
    }

    // Text size classes
    html.classList.remove('text-sm', 'text-base', 'text-lg', 'text-xl');
    html.classList.add(`text-${textSize}`);

    // Color blind mode
    if (colorBlindMode !== 'none') {
      html.classList.add(`colorblind-${colorBlindMode}`);
    } else {
      html.classList.remove('colorblind-protanopia', 'colorblind-deuteranopia', 'colorblind-tritanopia');
    }

    // Reduced motion
    if (reducedMotion || prefersReducedMotion) {
      html.classList.add('reduce-motion');
    } else {
      html.classList.remove('reduce-motion');
    }

    // Screen reader optimized
    if (screenReaderOptimized) {
      html.classList.add('screen-reader-optimized');
    } else {
      html.classList.remove('screen-reader-optimized');
    }

    // Keyboard navigation
    if (keyboardNavigation) {
      html.classList.add('keyboard-navigation');
    } else {
      html.classList.remove('keyboard-navigation');
    }

  }, [accessibilityLevel, highContrast, textSize, colorBlindMode, reducedMotion, prefersReducedMotion, screenReaderOptimized, keyboardNavigation]);

  // Announce function
  const announce = useCallback((message: string, priority: 'polite' | 'assertive' = 'polite') => {
    if (!announcementsEnabled) return;

    const announcement = document.createElement('div');
    announcement.setAttribute('aria-live', priority);
    announcement.setAttribute('aria-atomic', 'true');
    announcement.className = 'sr-only';
    announcement.textContent = message;

    document.body.appendChild(announcement);

    // Remove after announcement
    setTimeout(() => {
      announcement.remove();
    }, priority === 'assertive' ? 1000 : 10000);
  }, [announcementsEnabled]);

  // Skip to content function
  const skipToContent = useCallback(() => {
    const skipLink = document.getElementById('skip-to-content');
    if (skipLink) {
      skipLink.focus();
    }
  }, []);

  // Value provided by context
  const value: AccessibilityContextType = {
    // Settings
    accessibilityLevel,
    wcagVersion,
    highContrast,
    reducedMotion,
    textSize,
    colorBlindMode,
    announcementsEnabled,
    keyboardNavigation,
    screenReaderOptimized,

    // System capabilities
    hasScreenReader,
    hasReducedMotion: reducedMotion || prefersReducedMotion,
    prefersReducedMotion,
    systemDarkMode,

    // Actions
    setAccessibilityLevel,
    setWCAGVersion,
    toggleHighContrast: () => setHighContrast(!highContrast),
    setReducedMotion,
    setTextSize,
    setColorBlindMode,
    toggleAnnouncements: () => setAnnouncementsEnabled(!announcementsEnabled),
    toggleKeyboardNavigation: () => setKeyboardNavigation(!keyboardNavigation),
    toggleScreenReaderOptimization: () => setScreenReaderOptimized(!screenReaderOptimized),

    // Actions
    announce,
    skipToContent,
  };

  return (
    <AccessibilityContext.Provider value={value}>
      {children}
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility() {
  const context = useContext(AccessibilityContext);
  if (!context) {
    throw new Error('useAccessibility must be used within an AccessibilityProvider');
  }
  return context;
}

// Helper function to detect screen reader
function detectScreenReader(): string | null {
  const userAgent = navigator.userAgent || navigator.vendor || (window as any).opera;

  // Check common screen reader user agents
  const screenReaderRegex = /JAWS|NVDA|Window-Eyes|System Access|COGS|GuideReader|Home Page Reader|NonVisual Desktop Access|Orca|VoiceOver|TalkBack|SaToGo|SuperNova|HAL||TWS|Window-Eyes|Window-Eyes-Pro|JAWS|JAWS-for-Windows|FreedomScientific|Serotek|SystemAccess|COGS|Supernova|Hal|HAL|TTS|TTS_ENGINE|TTS-SYSTEM|TTS_ENGINE_VERSION|TTS_SYSTEM_VERSION|TTS_SOFTWARE|TTS_SOFTWARE_VERSION|TTS_USER|TTS_USER_AGENT|TTS_USER_AGENT_VERSION|TTS_USER_VERSION|TTS_USER_SOFTWARE|TTS_USER_SOFTWARE_VERSION|TTS_USER_VERSION/i;

  if (screenReaderRegex.test(userAgent)) {
    return userAgent.match(screenReaderRegex)?.[0] || 'Unknown';
  }

  // Check for ARIA live regions being used
  if (document.querySelector('[aria-live]')) {
    return 'Unknown Screen Reader';
  }

  return null;
}