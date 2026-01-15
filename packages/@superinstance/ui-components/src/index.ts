// ============================================================================
// SuperInstance.AI - Enhanced UI/UX Component Library
// ============================================================================
// Family-friendly, accessible components for game creation experiences
// ============================================================================

// Core UI Components with Accessibility Excellence
export { Button } from './components/ui/button';
export {
  Card,
  InteractiveCard,
  StatsCard,
  FeatureCard,
  type CardProps,
} from './components/ui/card';
export {
  Input,
  TextArea,
  SearchInput,
  type InputProps,
  type TextAreaProps,
} from './components/ui/input';

// Legacy exports (compatibility)
export { default as Label } from './components/ui/label';
export { default as Select } from './components/ui/select';
export { default as Checkbox } from './components/ui/checkbox';
export { default as RadioGroup } from './components/ui/radio-group';
export { default as Tabs } from './components/ui/tabs';
export { default as Dialog } from './components/ui/dialog';
export { default as Tooltip } from './components/ui/tooltip';
export { default as Progress } from './components/ui/progress';
export { default as Alert } from './components/ui/alert';
export { default as Badge } from './components/ui/badge';
export { default as Avatar } from './components/ui/avatar';
export { default as Separator } from './components/ui/separator';
export { default as ScrollArea } from './components/ui/scroll-area';

// Design Tokens
export {
  lightColors,
  darkColors,
  lightTheme,
  darkTheme,
  highContrastTheme,
  typography,
  spacing,
  borderRadius,
  shadows,
  animation,
  zIndex,
  breakpoints,
  generateCSSVariables,
  generateColorBlindPalette,
  type ColorTokens,
  type Theme,
} from './tokens';

// Animation Library
export {
  animations,
  keyframes,
  easings,
  spring,
  stagger,
  createAnimation,
  prefersReducedMotion,
  getAnimationDuration,
  createMotionStyle,
  useAnimation,
  useSpring,
  useStagger,
  type SpringConfig,
  type AnimationTokens,
} from './animations';

// Particle Effects & Juice
export {
  ParticleSystem,
  ConfettiExplosion,
  SuccessCelebration,
  AchievementUnlock,
  MagicSparkles,
  FireworkDisplay,
  useParticles,
  type Particle,
  type ParticleSystemProps,
} from './components/juice/particles';

// Collaboration Components
export {
  CollaborationWorkspace,
  SharedCursor,
  ActivityFeed,
  type User,
  type UserRole,
  type AssistanceLevel,
  type Hint,
  type CollaborationWorkspaceProps,
} from './components/collaboration/parent-child-workspace';

// Visual Feedback Components
export {
  DiffViewer,
  Progress as ProgressBar,
  CircularProgress,
  Skeleton,
  Toast,
  useToast,
  type DiffChange,
  type DiffViewerProps,
  type ProgressProps,
  type CircularProgressProps,
  type SkeletonProps,
  type ToastProps,
} from './components/visual/diff-viewer';

// Gamification Components
export {
  AchievementBadge,
  AchievementGrid,
  UserLevelCard,
  Leaderboard,
  DailyChallenges,
  type Achievement,
  type UserProfile,
  type LeaderboardEntry,
  type DailyChallenge,
} from './components/gamification/achievements';

// Accessibility-specific components
export { default as AriaLiveRegion } from './components/aria/aria-live-region';
export { default as KeyboardNavContainer } from './components/keyboard/keyboard-nav-container';
export { default as SkipToContent } from './components/keyboard/skip-to-content';
export { default as HighContrastToggle } from './components/visual/high-contrast-toggle';
export { default as TextSizeControls } from './components/visual/text-size-controls';
export { default as AnimationControls } from './components/visual/animation-controls';

// Complex components
export { default as Wizard } from './components/wizard/wizard';
export { default as DataTable } from './components/data/data-table';
export { default as TreeView } from './components/navigation/tree-view';
export { default as Timeline } from './components/display/timeline';
export { default as Stepper } from './components/navigation/stepper';

// Utilities
export { cn } from './lib/utils';
export { useId } from './hooks/use-id';
export { useFocusTrap } from './hooks/use-focus-trap';
export { useReducedMotion } from './hooks/use-reduced-motion';
export { useAnnouncement } from './hooks/use-announcement';

// Constants
export const ACCESSIBILITY_LEVELS = {
  MINIMAL: 'minimal',
  BASIC: 'basic',
  ENHANCED: 'enhanced',
  ADVANCED: 'advanced'
} as const;

export const WCAG_VERSIONS = {
  WCAG_2_1: 'wcag2.1',
  WCAG_2_2: 'wcag2.2'
} as const;

// Type definitions
export type AccessibilityLevel = typeof ACCESSIBILITY_LEVELS[keyof typeof ACCESSIBILITY_LEVELS];
export type WCAGVersion = typeof WCAG_VERSIONS[keyof typeof WCAG_VERSIONS];

export interface AccessibilityProps {
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  'aria-expanded'?: boolean;
  'aria-hidden'?: boolean;
  'aria-live'?: 'polite' | 'assertive' | 'off';
  'aria-busy'?: boolean;
  role?: string;
  tabIndex?: number;
}

export interface VisualAccessibilityProps {
  highContrast?: boolean;
  reducedMotion?: boolean;
  textSize?: 'sm' | 'base' | 'lg' | 'xl';
  colorBlindMode?: 'protanopia' | 'deuteranopia' | 'tritanopia';
}

// Configuration
export const accessibilityConfig = {
  defaultLevel: 'enhanced' as AccessibilityLevel,
  supportedWCAG: ['wcag2.1'] as WCAGVersion[],
  autoDetect: true,
  announcements: true,
  keyboardNavigation: true,
  screenReader: true,
  visualEnhancements: true
};

// Provider for accessibility context
export { AccessibilityProvider, useAccessibility } from './contexts/accessibility-context';

// Error boundary for accessibility
export { AccessibilityErrorBoundary } from './components/feedback/accessibility-error-boundary';