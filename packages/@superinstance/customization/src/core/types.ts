/**
 * User Customization Framework - Core Type Definitions
 *
 * Supports real-time UX adaptation for gamers, students, game-makers,
 * educators, and developers.
 */

/**
 * User Persona Types - Primary user categories for the platform
 */
export enum UserPersona {
  GAMER = 'gamer',
  STUDENT = 'student',
  GAME_MAKER = 'game_maker',
  EDUCATOR = 'educator',
  DEVELOPER = 'developer',
}

/**
 * Experience Level - Determines AI assistance and complexity
 */
export enum ExperienceLevel {
  BEGINNER = 'beginner',
  INTERMEDIATE = 'intermediate',
  ADVANCED = 'advanced',
  EXPERT = 'expert',
}

/**
 * Interaction Style - Primary input method preference
 */
export enum InteractionStyle {
  VOICE_FIRST = 'voice_first',
  TEXT_FIRST = 'text_first',
  CLICK_FIRST = 'click_first',
  HYBRID = 'hybrid',
}

/**
 * Learning Style - How users prefer to receive information
 */
export enum LearningStyle {
  VISUAL = 'visual',
  TEXTUAL = 'textual',
  HANDS_ON = 'hands_on',
  MIXED = 'mixed',
}

/**
 * Workflow Style - How users approach tasks
 */
export enum WorkflowStyle {
  SEQUENTIAL = 'sequential',
  PARALLEL = 'parallel',
  EXPLORATORY = 'exploratory',
}

/**
 * Theme Mode - Visual appearance preference
 */
export enum ThemeMode {
  LIGHT = 'light',
  DARK = 'dark',
  AUTO = 'auto',
  CUSTOM = 'custom',
}

/**
 * Animation Level - Motion and feedback preference
 */
export enum AnimationLevel {
  NONE = 'none',
  REDUCED = 'reduced',
  NORMAL = 'normal',
  ENHANCED = 'enhanced',
}

/**
 * Density Level - Information density preference
 */
export enum DensityLevel {
  SPACIOUS = 'spacious',
  COMFORTABLE = 'comfortable',
  DENSE = 'dense',
}

/**
 * Interface Layout Configuration
 */
export interface InterfaceLayout {
  /** Panel positions and sizes */
  panels: PanelConfig[];
  /** Toolbar configuration */
  toolbar: ToolbarConfig;
  /** Sidebar configuration */
  sidebar: SidebarConfig;
  /** Status bar visibility and content */
  statusBar: StatusBarConfig;
  /** Workspace preset name */
  preset: string;
}

/**
 * Panel Configuration
 */
export interface PanelConfig {
  /** Unique panel identifier */
  id: string;
  /** Panel title */
  title: string;
  /** Whether panel is visible */
  visible: boolean;
  /** Panel position (left, right, top, bottom, center) */
  position: PanelPosition;
  /** Panel size in pixels or percentage */
  size: number | string;
  /** Minimum size constraint */
  minSize?: number;
  /** Maximum size constraint */
  maxSize?: number;
  /** Whether panel is resizable */
  resizable: boolean;
  /** Whether panel is collapsible */
  collapsible: boolean;
  /** Z-index for stacking */
  zIndex?: number;
}

/**
 * Panel Position
 */
export enum PanelPosition {
  LEFT = 'left',
  RIGHT = 'right',
  TOP = 'top',
  BOTTOM = 'bottom',
  CENTER = 'center',
  FLOATING = 'floating',
}

/**
 * Toolbar Configuration
 */
export interface ToolbarConfig {
  /** Whether toolbar is visible */
  visible: boolean;
  /** Toolbar position */
  position: 'top' | 'bottom' | 'left' | 'right';
  /** Toolbar items */
  items: ToolbarItem[];
  /** Icon size */
  iconSize: number;
  /** Show text labels */
  showLabels: boolean;
}

/**
 * Toolbar Item
 */
export interface ToolbarItem {
  /** Unique item identifier */
  id: string;
  /** Action identifier */
  action: string;
  /** Icon identifier */
  icon: string;
  /** Label text */
  label: string;
  /** Whether item is visible */
  visible: boolean;
  /** Item position in toolbar */
  order: number;
  /** Keyboard shortcut */
  shortcut?: string;
}

/**
 * Sidebar Configuration
 */
export interface SidebarConfig {
  /** Whether sidebar is visible */
  visible: boolean;
  /** Sidebar position */
  position: 'left' | 'right';
  /** Sidebar width */
  width: number;
  /** Sidebar sections */
  sections: SidebarSection[];
  /** Default expanded section */
  defaultSection?: string;
}

/**
 * Sidebar Section
 */
export interface SidebarSection {
  /** Section identifier */
  id: string;
  /** Section title */
  title: string;
  /** Icon identifier */
  icon: string;
  /** Whether section is expanded */
  expanded: boolean;
  /** Section items */
  items: SidebarItem[];
}

/**
 * Sidebar Item
 */
export interface SidebarItem {
  /** Item identifier */
  id: string;
  /** Item title */
  title: string;
  /** Icon identifier */
  icon?: string;
  /** Action to perform */
  action: string;
  /** Whether item is visible */
  visible: boolean;
  /** Item order */
  order: number;
}

/**
 * Status Bar Configuration
 */
export interface StatusBarConfig {
  /** Whether status bar is visible */
  visible: boolean;
  /** Status bar position */
  position: 'top' | 'bottom';
  /** Status bar items */
  items: StatusBarItem[];
}

/**
 * Status Bar Item
 */
export interface StatusBarItem {
  /** Item identifier */
  id: string;
  /** Item type */
  type: 'text' | 'icon' | 'progress' | 'custom';
  /** Item content */
  content: string;
  /** Alignment */
  align: 'left' | 'center' | 'right';
  /** Priority for hiding when space is limited */
  priority: number;
}

/**
 * Interaction Preferences
 */
export interface InteractionPreferences {
  /** Primary interaction style */
  style: InteractionStyle;
  /** Keyboard shortcuts */
  shortcuts: KeyboardShortcutMap;
  /** Gesture preferences */
  gestures: GesturePreferences;
  /** Controller configuration */
  controller?: ControllerConfig;
  /** Mouse sensitivity */
  mouseSensitivity: number;
  /** Double-click speed */
  doubleClickSpeed: number;
  /** Scroll speed */
  scrollSpeed: number;
}

/**
 * Keyboard Shortcut Map
 */
export interface KeyboardShortcutMap {
  [actionId: string]: string | null; // null means disabled
}

/**
 * Gesture Preferences
 */
export interface GesturePreferences {
  /** Whether gestures are enabled */
  enabled: boolean;
  /** Gesture sensitivity */
  sensitivity: number;
  /** Custom gesture mappings */
  customGestures: GestureMapping[];
}

/**
 * Gesture Mapping
 */
export interface GestureMapping {
  /** Gesture identifier */
  gesture: string;
  /** Action to perform */
  action: string;
}

/**
 * Controller Configuration
 */
export interface ControllerConfig {
  /** Controller type */
  type: 'xbox' | 'playstation' | 'nintendo' | 'generic';
  /** Button mappings */
  buttons: ControllerButtonMap;
  /** Stick sensitivity */
  stickSensitivity: number;
  /** Vibration enabled */
  vibration: boolean;
}

/**
 * Controller Button Map
 */
export interface ControllerButtonMap {
  [buttonId: string]: string;
}

/**
 * AI Assistance Configuration
 */
export interface AIAssistanceConfig {
  /** Assistance level */
  level: AssistanceLevel;
  /** Autocompletion enabled */
  autocomplete: boolean;
  /** Suggestions enabled */
  suggestions: boolean;
  /** Hint aggressiveness */
  hintAggressiveness: number; // 0-100
  /** Explanation verbosity */
  explanationVerbosity: ExplanationVerbosity;
  /** Proactive assistance */
  proactive: boolean;
  /** Learning from user behavior */
  learning: boolean;
}

/**
 * Assistance Level
 */
export enum AssistanceLevel {
  GUIDED = 'guided', // Step-by-step guidance
  SUGGESTIONS = 'suggestions', // Suggestions and hints
  MINIMAL = 'minimal', // Minimal intervention
  ON_DEMAND = 'on_demand', // Only when requested
}

/**
 * Explanation Verbosity
 */
export enum ExplanationVerbosity {
  CONCISE = 'concise',
  STANDARD = 'standard',
  DETAILED = 'detailed',
  COMPREHENSIVE = 'comprehensive',
}

/**
 * Visual Preferences
 */
export interface VisualPreferences {
  /** Theme mode */
  themeMode: ThemeMode;
  /** Custom theme colors */
  customTheme?: CustomTheme;
  /** Text scale */
  textScale: number; // 0.5 - 2.0
  /** UI scale */
  uiScale: number; // 0.5 - 2.0
  /** Font family */
  fontFamily: string;
  /** Animation level */
  animationLevel: AnimationLevel;
  /** Density level */
  density: DensityLevel;
  /** Accent color */
  accentColor: string;
  /** Accessibility options */
  accessibility: AccessibilityOptions;
}

/**
 * Custom Theme
 */
export interface CustomTheme {
  /** Primary color */
  primary: string;
  /** Secondary color */
  secondary: string;
  /** Background color */
  background: string;
  /** Surface color */
  surface: string;
  /** Text color */
  text: string;
  /** Border color */
  border: string;
}

/**
 * Accessibility Options
 */
export interface AccessibilityOptions {
  /** Reduce motion */
  reduceMotion: boolean;
  /** High contrast */
  highContrast: boolean;
  /** Screen reader support */
  screenReader: boolean;
  /** Keyboard navigation */
  keyboardNavigation: boolean;
  /** Focus indicator size */
  focusIndicatorSize: number;
  /** Color blind mode */
  colorBlindMode: ColorBlindMode;
}

/**
 * Color Blind Mode
 */
export enum ColorBlindMode {
  NONE = 'none',
  PROTANOPIA = 'protanopia', // Red-blind
  DEUTERANOPIA = 'deuteranopia', // Green-blind
  TRITANOPIA = 'tritanopia', // Blue-blind
  MONOCHROMACY = 'monochromacy', // Total color blindness
}

/**
 * Workflow Preferences
 */
export interface WorkflowPreferences {
  /** Workflow style */
  style: WorkflowStyle;
  /** Auto-save enabled */
  autoSave: boolean;
  /** Auto-save interval in seconds */
  autoSaveInterval: number;
  /** Undo/redo history limit */
  historyLimit: number;
  /** Multi-tasking behavior */
  multitasking: MultitaskingBehavior;
  /** Task switching behavior */
  taskSwitching: TaskSwitchingBehavior;
  /** Parallel operation limit */
  parallelLimit: number;
}

/**
 * Multitasking Behavior
 */
export enum MultitaskingBehavior {
  SINGLE_TASK = 'single_task',
  LIMITED = 'limited',
  UNLIMITED = 'unlimited',
}

/**
 * Task Switching Behavior
 */
export enum TaskSwitchingBehavior {
  PRESERVE_STATE = 'preserve_state',
  MINIMAL_STATE = 'minimal_state',
  CLEAN_STATE = 'clean_state',
}

/**
 * Learning Preferences
 */
export interface LearningPreferences {
  /** Learning style */
  style: LearningStyle;
  /** Tutorial frequency */
  tutorialFrequency: TutorialFrequency;
  /** Hint aggressiveness */
  hintAggressiveness: number; // 0-100
  /** Challenge level */
  challengeLevel: ChallengeLevel;
  /** Progress tracking enabled */
  progressTracking: boolean;
  /** Achievement notifications */
  achievementNotifications: boolean;
  /** Learning goals */
  goals: LearningGoal[];
}

/**
 * Tutorial Frequency
 */
export enum TutorialFrequency {
  NEVER = 'never',
  RARELY = 'rarely',
  SOMETIMES = 'sometimes',
  OFTEN = 'often',
  ALWAYS = 'always',
}

/**
 * Challenge Level
 */
export enum ChallengeLevel {
  RELAXED = 'relaxed',
  BALANCED = 'balanced',
  CHALLENGING = 'challenging',
  EXPERT = 'expert',
}

/**
 * Learning Goal
 */
export interface LearningGoal {
  /** Goal identifier */
  id: string;
  /** Goal title */
  title: string;
  /** Goal description */
  description: string;
  /** Target completion date */
  targetDate?: Date;
  /** Progress percentage */
  progress: number;
  /** Whether goal is active */
  active: boolean;
}

/**
 * Complete User Profile
 */
export interface UserProfile {
  /** Unique profile identifier */
  id: string;
  /** Profile name */
  name: string;
  /** User persona */
  persona: UserPersona;
  /** Experience level */
  experienceLevel: ExperienceLevel;
  /** Interface layout */
  layout: InterfaceLayout;
  /** Interaction preferences */
  interaction: InteractionPreferences;
  /** AI assistance configuration */
  aiAssistance: AIAssistanceConfig;
  /** Visual preferences */
  visual: VisualPreferences;
  /** Workflow preferences */
  workflow: WorkflowPreferences;
  /** Learning preferences */
  learning: LearningPreferences;
  /** Profile metadata */
  metadata: ProfileMetadata;
  /** Created timestamp */
  createdAt: Date;
  /** Last modified timestamp */
  modifiedAt: Date;
}

/**
 * Profile Metadata
 */
export interface ProfileMetadata {
  /** Profile version */
  version: string;
  /** Whether profile is a template */
  isTemplate: boolean;
  /** Template ID if based on template */
  templateId?: string;
  /** Tags for categorization */
  tags: string[];
  /** Profile description */
  description?: string;
  /** Author */
  author?: string;
  /** Rating (1-5) */
  rating?: number;
  /** Download count */
  downloads?: number;
}

/**
 * Profile Template
 */
export interface ProfileTemplate {
  /** Template identifier */
  id: string;
  /** Template name */
  name: string;
  /** Template description */
  description: string;
  /** Target persona */
  persona: UserPersona;
  /** Default profile data */
  defaultProfile: Partial<UserProfile>;
  /** Customizable sections */
  customizable: (keyof UserProfile)[];
  /** Template thumbnail */
  thumbnail?: string;
  /** Featured template */
  featured?: boolean;
}

/**
 * Customization Event
 */
export interface CustomizationEvent {
  /** Event type */
  type: CustomizationEventType;
  /** Event timestamp */
  timestamp: Date;
  /** Event data */
  data: any;
  /** Source component */
  source: string;
}

/**
 * Customization Event Types
 */
export enum CustomizationEventType {
  PROFILE_LOADED = 'profile_loaded',
  PROFILE_UPDATED = 'profile_updated',
  PROFILE_SAVED = 'profile_saved',
  PROFILE_DELETED = 'profile_deleted',
  LAYOUT_CHANGED = 'layout_changed',
  INTERACTION_CHANGED = 'interaction_changed',
  VISUAL_CHANGED = 'visual_changed',
  WORKFLOW_CHANGED = 'workflow_changed',
  AI_ASSISTANCE_CHANGED = 'ai_assistance_changed',
  LEARNING_PREFERENCE_CHANGED = 'learning_preference_changed',
  PRESET_APPLIED = 'preset_applied',
  CUSTOM_COMPONENT_ADDED = 'custom_component_added',
  CUSTOM_COMPONENT_REMOVED = 'custom_component_removed',
}

/**
 * Behavior Tracking Data
 */
export interface BehaviorTrackingData {
  /** User action */
  action: string;
  /** Action timestamp */
  timestamp: Date;
  /** Action context */
  context: Record<string, any>;
  /** Action duration */
  duration?: number;
  /** Action success */
  success: boolean;
}

/**
 * Adaptation Suggestion
 */
export interface AdaptationSuggestion {
  /** Suggestion identifier */
  id: string;
  /** Suggestion type */
  type: SuggestionType;
  /** Suggestion title */
  title: string;
  /** Suggestion description */
  description: string;
  /** Suggested changes */
  changes: Partial<UserProfile>;
  /** Confidence score */
  confidence: number;
  /** Reason for suggestion */
  reason: string;
}

/**
 * Suggestion Type
 */
export enum SuggestionType {
  LAYOUT = 'layout',
  INTERACTION = 'interaction',
  VISUAL = 'visual',
  WORKFLOW = 'workflow',
  AI_ASSISTANCE = 'ai_assistance',
  LEARNING = 'learning',
}

/**
 * Component Customization
 */
export interface ComponentCustomization {
  /** Component identifier */
  componentId: string;
  /** Custom properties */
  properties: Record<string, any>;
  /** Custom styles */
  styles?: Record<string, string>;
  /** Custom behaviors */
  behaviors?: string[];
  /** Visibility rules */
  visibility?: VisibilityRule;
}

/**
 * Visibility Rule
 */
export interface VisibilityRule {
  /** Rule condition */
  condition: string;
  /** Show or hide */
  action: 'show' | 'hide';
}
