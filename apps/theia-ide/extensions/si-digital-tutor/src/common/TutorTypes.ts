/**
 * StudyLoG.AI - Digital Tutor Type Definitions
 *
 * Comprehensive type definitions for the AI tutor widget including
 * explanations, quizzes, tutorials, annotations, and progress tracking.
 */

// ============================================================================
// Core Tutor Types
// ============================================================================

/**
 * Difficulty levels for explanations and content
 */
export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';

/**
 * Language/Programming language identifiers
 */
export type CodeLanguage = 'javascript' | 'typescript' | 'python' | 'java' | 'csharp' | 'cpp' | 'go' | 'rust' | 'gdscript' | 'other';

/**
 * Annotation types for inline code feedback
 */
export type AnnotationType = 'info' | 'warning' | 'suggestion' | 'error' | 'optimization' | 'best-practice';

/**
 * Quiz question types
 */
export type QuestionType = 'multiple-choice' | 'true-false' | 'fill-blank' | 'code-complete' | 'matching';

/**
 * Tutorial step types
 */
export type StepType = 'reading' | 'video' | 'exercise' | 'quiz' | 'code-along' | 'challenge';

/**
 * Learning domain categories
 */
export type LearningDomain = 'programming' | 'algorithms' | 'ai-ml' | 'web-dev' | 'game-dev' | 'database' | 'devops' | 'godot' | 'general';

/**
 * Skill level assessment
 */
export type SkillLevel = 'novice' | 'beginner' | 'competent' | 'proficient' | 'expert';

/**
 * Badge types for achievements
 */
export type BadgeType = 'concept-master' | 'quiz-champion' | 'code-ninja' | 'fast-learner' | 'persistent' | 'helper' | 'explorer';

// ============================================================================
// Code Explanation Types
// ============================================================================

/**
 * Represents a code block with syntax highlighting information
 */
export interface CodeBlock {
  /** The code content */
  code: string;
  /** Programming language */
  language: CodeLanguage;
  /** Optional filename */
  filename?: string;
  /** Line numbers (if applicable) */
  startLine?: number;
  endLine?: number;
  /** Highlighted line numbers */
  highlights?: number[];
}

/**
 * A key point extracted from code explanation
 */
export interface KeyPoint {
  /** Point identifier */
  id: string;
  /** The main point */
  text: string;
  /** Optional code reference */
  codeRef?: {
    line: number;
    snippet: string;
  };
  /** Importance score (0-1) */
  importance: number;
  /** Whether this is a critical concept */
  critical: boolean;
}

/**
 * Related concept reference
 */
export interface RelatedConcept {
  /** Concept identifier */
  id: string;
  /** Concept name */
  name: string;
  /** Brief description */
  description: string;
  /** URL or path to concept details */
  path: string;
}

/**
 * Full code explanation result
 */
export interface Explanation {
  /** Unique explanation ID */
  id: string;
  /** Brief summary of what the code does */
  summary: string;
  /** Detailed key points */
  keyPoints: KeyPoint[];
  /** Code blocks referenced */
  codeBlocks: CodeBlock[];
  /** Related concepts to explore */
  relatedConcepts: RelatedConcept[];
  /** Difficulty level of the code */
  difficulty: DifficultyLevel;
  /** Estimated reading time (seconds) */
  estimatedTime: number;
  /** Tags for categorization */
  tags: string[];
  /** Timestamp when generated */
  generatedAt: number;
}

/**
 * Request for code explanation
 */
export interface ExplainCodeRequest {
  /** The code to explain */
  code: string;
  /** Programming language */
  language: CodeLanguage;
  /** Optional focus area */
  focus?: string;
  /** Context from surrounding code */
  context?: string;
  /** User's skill level */
  skillLevel?: SkillLevel;
  /** Current cursor position */
  cursorPosition?: {
    line: number;
    column: number;
  };
}

// ============================================================================
// Suggestion Types
// ============================================================================

/**
 * Code improvement suggestion
 */
export interface Suggestion {
  /** Unique suggestion ID */
  id: string;
  /** Type of suggestion */
  type: 'optimization' | 'readability' | 'best-practice' | 'bug-fix' | 'security' | 'performance';
  /** Title of the suggestion */
  title: string;
  /** Detailed description */
  description: string;
  /** Original code */
  originalCode: string;
  /** Suggested replacement */
  suggestedCode: string;
  /** Reasoning for the suggestion */
  reasoning: string;
  /** Impact level */
  impact: 'low' | 'medium' | 'high';
  /** Effort to implement */
  effort: 'easy' | 'medium' | 'complex';
  /** Line number this applies to */
  line: number;
}

/**
 * Request for code improvement suggestions
 */
export interface SuggestImprovementRequest {
  /** The code to analyze */
  code: string;
  /** Programming language */
  language: CodeLanguage;
  /** Types of suggestions to include */
  types?: Array<'optimization' | 'readability' | 'best-practice' | 'bug-fix' | 'security' | 'performance'>;
  /** Maximum number of suggestions */
  maxSuggestions?: number;
}

// ============================================================================
// Quiz Types
// ============================================================================

/**
 * Quiz option for multiple choice questions
 */
export interface QuizOption {
  /** Option identifier */
  id: string;
  /** Option text */
  text: string;
  /** Whether this is the correct answer */
  isCorrect: boolean;
  /** Explanation for why this is correct/incorrect */
  explanation?: string;
}

/**
 * A quiz question
 */
export interface QuizQuestion {
  /** Question identifier */
  id: string;
  /** The question text */
  question: string;
  /** Question type */
  type: QuestionType;
  /** Available options (for multiple choice) */
  options: QuizOption[];
  /** Index of the correct answer */
  correctAnswer: number;
  /** Explanation of the correct answer */
  explanation: string;
  /** Difficulty level */
  difficulty: DifficultyLevel;
  /** Points for correct answer */
  points: number;
  /** Time limit in seconds (0 = no limit) */
  timeLimit?: number;
  /** Hints available */
  hints?: string[];
  /** Related code snippet (optional) */
  codeSnippet?: CodeBlock;
}

/**
 * A complete quiz
 */
export interface Quiz {
  /** Quiz identifier */
  id: string;
  /** Quiz title */
  title: string;
  /** Quiz description */
  description: string;
  /** Topic this quiz covers */
  topic: string;
  /** Related domain */
  domain: LearningDomain;
  /** Questions in the quiz */
  questions: QuizQuestion[];
  /** Difficulty level */
  difficulty: DifficultyLevel;
  /** Total possible points */
  totalPoints: number;
  /** Estimated completion time (minutes) */
  estimatedTime: number;
  /** Prerequisites (quiz IDs) */
  prerequisites?: string[];
  /** Tags for filtering */
  tags: string[];
  /** Created timestamp */
  createdAt: number;
}

/**
 * Request to generate a quiz
 */
export interface GenerateQuizRequest {
  /** Topic for the quiz */
  topic: string;
  /** Number of questions */
  questionCount: number;
  /** Difficulty level */
  difficulty: DifficultyLevel;
  /** Domain focus */
  domain?: LearningDomain;
  /** Include code questions */
  includeCode?: boolean;
  /** Language for code questions */
  codeLanguage?: CodeLanguage;
}

// ============================================================================
// Annotation Types
// ============================================================================

/**
 * Inline code annotation
 */
export interface Annotation {
  /** Unique annotation ID */
  id: string;
  /** Line number this annotation applies to */
  line: number;
  /** Start column */
  startColumn?: number;
  /** End column */
  endColumn?: number;
  /** Type of annotation */
  type: AnnotationType;
  /** Annotation message */
  message: string;
  /** Suggested fix (if applicable) */
  suggestion?: string;
  /** Severity for sorting */
  severity: 'info' | 'minor' | 'major' | 'critical';
  /** Whether annotation is dismissible */
  dismissible: boolean;
  /** Link to documentation */
  documentationLink?: string;
}

/**
 * Request to annotate code errors
 */
export interface AnnotateErrorsRequest {
  /** Diagnostics from the editor */
  errors: Array<{
    line: number;
    column: number;
    message: string;
    code?: string;
    source: string;
  }>;
  /** Code context */
  code: string;
  /** Programming language */
  language: CodeLanguage;
}

// ============================================================================
// Tutorial Types
// ============================================================================

/**
 * A single tutorial step
 */
export interface TutorialStep {
  /** Step identifier */
  id: string;
  /** Step number in sequence */
  order: number;
  /** Step title */
  title: string;
  /** Step content (markdown) */
  content: string;
  /** Step type */
  type: StepType;
  /** Code example for this step */
  codeExample?: CodeBlock;
  /** Exercise prompt (if applicable) */
  exercise?: {
    prompt: string;
    starterCode?: string;
    solution?: string;
    hints?: string[];
  };
  /** Expected completion time (minutes) */
  estimatedTime: number;
  /** Whether this step is optional */
  optional: boolean;
  /** Prerequisite step IDs */
  prerequisites?: string[];
}

/**
 * A complete tutorial
 */
export interface Tutorial {
  /** Tutorial identifier */
  id: string;
  /** Tutorial title */
  title: string;
  /** Tutorial description */
  description: string;
  /** Tutorial steps in order */
  steps: TutorialStep[];
  /** Primary topic */
  topic: string;
  /** Learning domain */
  domain: LearningDomain;
  /** Difficulty level */
  difficulty: DifficultyLevel;
  /** Prerequisite knowledge */
  prerequisites: string[];
  /** Learning objectives */
  objectives: string[];
  /** Tags for discovery */
  tags: string[];
  /** Estimated total time (minutes) */
  estimatedTime: number;
  /** Author information */
  author?: {
    name: string;
    avatar?: string;
  };
  /** Tutorial thumbnail */
  thumbnail?: string;
  /** Popularity score */
  popularity: number;
  /** Rating (0-5) */
  rating: number;
  /** Number of ratings */
  ratingCount: number;
  /** Created timestamp */
  createdAt: number;
  /** Last updated timestamp */
  updatedAt: number;
}

/**
 * Request to recommend a tutorial
 */
export interface RecommendTutorialRequest {
  /** User's current skill level */
  skillLevel: SkillLevel;
  /** Topics of interest */
  interests: string[];
  /** Previously completed tutorials */
  completedTutorials?: string[];
  /** Current focus topic */
  currentTopic?: string;
  /** Preferred domains */
  preferredDomains?: LearningDomain[];
  /** Time available (minutes) */
  timeAvailable?: number;
}

// ============================================================================
// Concept Types
// ============================================================================

/**
 * A programming/technical concept definition
 */
export interface Concept {
  /** Concept identifier */
  id: string;
  /** Concept name */
  name: string;
  /** Alternative names */
  aliases: string[];
  /** Brief definition */
  definition: string;
  /** Detailed explanation */
  explanation: string;
  /** Code examples demonstrating the concept */
  examples: CodeBlock[];
  /** Related concepts */
  relatedConcepts: string[];
  /** Prerequisite concepts */
  prerequisites: string[];
  /** Learning domain */
  domain: LearningDomain;
  /** Difficulty level */
  difficulty: DifficultyLevel;
  /** External references */
  references?: Array<{
    title: string;
    url: string;
    type: 'documentation' | 'article' | 'video' | 'tutorial';
  }>;
  /** Common misconceptions */
  misconceptions?: Array<{
    misconception: string;
    correction: string;
  }>;
  /** Tags for search */
  tags: string[];
  /** Last updated timestamp */
  updatedAt: number;
}

// ============================================================================
// Progress Types
// ============================================================================

/**
 * Individual skill progress
 */
export interface SkillProgress {
  /** Skill/Concept identifier */
  skillId: string;
  /** Skill name */
  name: string;
  /** Current proficiency level */
  level: SkillLevel;
  /** Progress percentage (0-100) */
  progress: number;
  /** XP earned in this skill */
  xp: number;
  /** XP needed for next level */
  xpToNext: number;
  /** Last practiced timestamp */
  lastPracticed: number;
  /** Streak days */
  streak: number;
}

/**
 * Achievement badge
 */
export interface Badge {
  /** Badge identifier */
  id: string;
  /** Badge type */
  type: BadgeType;
  /** Badge name */
  name: string;
  /** Badge description */
  description: string;
  /** Badge icon URL */
  icon: string;
  /** Rarity level */
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  /** Date earned */
  earnedAt: number;
  /** Progress towards badge (for multi-step badges) */
  progress?: number;
  /** Required progress */
  required?: number;
}

/**
 * User learning progress
 */
export interface Progress {
  /** User identifier */
  userId: string;
  /** Overall skill level assessment */
  overallLevel: SkillLevel;
  /** Total XP earned */
  totalXP: number;
  /** Individual skill progress */
  skills: SkillProgress[];
  /** Earned badges */
  badges: Badge[];
  /** Completed tutorials */
  completedTutorials: string[];
  /** Completed quizzes */
  completedQuizzes: Array<{
    quizId: string;
    score: number;
    completedAt: number;
  }>;
  /** Current learning streak (days) */
  streak: number;
  /** Longest streak achieved */
  longestStreak: number;
  /** Last activity timestamp */
  lastActivity: number;
  /** Learning goals progress */
  goals: Array<{
    id: string;
    title: string;
    target: string;
    progress: number;
    deadline?: number;
  }>;
  /** Time spent learning (minutes) */
  totalTimeSpent: number;
  /** Topics mastered */
  masteredTopics: string[];
}

/**
 * Request to track progress
 */
export interface TrackProgressRequest {
  /** User identifier */
  userId: string;
  /** Activity type */
  activity: 'lesson-completed' | 'quiz-completed' | 'concept-viewed' | 'code-written' | 'tutorial-started' | 'tutorial-completed';
  /** Related content ID */
  contentId?: string;
  /** Score (for quizzes) */
  score?: number;
  /** Time spent (seconds) */
  timeSpent: number;
}

// ============================================================================
// Learning Path Types
// ============================================================================

/**
 * A learning path node
 */
export interface PathNode {
  /** Node identifier */
  id: string;
  /** Tutorial or quiz ID */
  contentId: string;
  /** Content type */
  type: 'tutorial' | 'quiz' | 'concept' | 'exercise';
  /** Position in the path */
  position: {
    x: number;
    y: number;
  };
  /** Prerequisite node IDs */
  prerequisites: string[];
  /** Completion status */
  status: 'locked' | 'available' | 'in-progress' | 'completed';
}

/**
 * A complete learning path
 */
export interface LearningPath {
  /** Path identifier */
  id: string;
  /** Path name */
  name: string;
  /** Path description */
  description: string;
  /** Domain focus */
  domain: LearningDomain;
  /** Target skill level */
  targetLevel: SkillLevel;
  /** Prerequisites to start this path */
  prerequisites: string[];
  /** Nodes in the path */
  nodes: PathNode[];
  /** Estimated completion time (hours) */
  estimatedTime: number;
  /** Difficulty progression */
  difficulty: 'progressive' | 'mixed';
  /** Path tags */
  tags: string[];
  /** Number of learners enrolled */
  enrollmentCount: number;
  /** Average rating */
  rating: number;
}

/**
 * Request to generate a personalized learning path
 */
export interface GeneratePathRequest {
  /** User's current skill level */
  currentLevel: SkillLevel;
  /** Learning goals */
  goals: string[];
  /** Preferred domains */
  preferredDomains: LearningDomain[];
  /** Time available per week (hours) */
  timeAvailable: number;
  /** Learning style preferences */
  preferences?: {
    prefersVideos?: boolean;
    prefersHandsOn?: boolean;
    prefersQuizzes?: boolean;
  };
  /** Completed content to exclude */
  completedContent?: string[];
}

// ============================================================================
// Tutor Settings Types
// ============================================================================

/**
 * Tutor personality presets
 */
export type TutorPersonality = 'friendly' | 'professional' | 'encouraging' | 'concise' | 'detailed' | 'playful';

/**
 * Avatar/mascot options
 */
export type TutorAvatar = 'robot' | 'owl' | 'cat' | 'fox' | 'none' | 'custom';

/**
 * Tutor widget settings
 */
export interface TutorSettings {
  /** User identifier */
  userId: string;
  /** Preferred tutor personality */
  personality: TutorPersonality;
  /** Selected avatar/mascot */
  avatar: TutorAvatar;
  /** Custom avatar URL (if avatar is 'custom') */
  customAvatar?: string;
  /** Preferred explanation detail level */
  detailLevel: DifficultyLevel;
  /** Whether to show inline annotations */
  showAnnotations: boolean;
  /** Whether to auto-suggest improvements */
  autoSuggest: boolean;
  /** Whether to show quiz hints */
  showHints: boolean;
  /** Maximum number of suggestions to show */
  maxSuggestions: number;
  /** Whether to enable voice feedback */
  voiceEnabled: boolean;
  /** Notification preferences */
  notifications: {
    newContent: boolean;
    progressUpdates: boolean;
    streakReminders: boolean;
    dailyChallenge: boolean;
  };
  /** Learning goals */
  goals: Array<{
    id: string;
    title: string;
    target: string;
    deadline?: number;
  }>;
  /** Preferred domains */
  preferredDomains: LearningDomain[];
  /** Daily time goal (minutes) */
  dailyTimeGoal: number;
}

// ============================================================================
// Tutor Capabilities Interface
// ============================================================================

/**
 * Main interface defining all tutor capabilities
 */
export interface TutorCapabilities {
  /**
   * Explains code with contextual information
   * @param request - The code explanation request
   * @returns Promise resolving to an explanation
   */
  explainCode(request: ExplainCodeRequest): Promise<Explanation>;

  /**
   * Suggests improvements for code
   * @param request - The improvement suggestion request
   * @returns Promise resolving to suggestions
   */
  suggestImprovement(request: SuggestImprovementRequest): Promise<Suggestion[]>;

  /**
   * Generates a quiz on a specific topic
   * @param request - The quiz generation request
   * @returns Promise resolving to a quiz
   */
  generateQuiz(request: GenerateQuizRequest): Promise<Quiz>;

  /**
   * Annotates errors with helpful explanations
   * @param request - The error annotation request
   * @returns Promise resolving to annotations
   */
  annotateErrors(request: AnnotateErrorsRequest): Promise<Annotation[]>;

  /**
   * Recommends a tutorial based on user profile
   * @param request - The tutorial recommendation request
   * @returns Promise resolving to recommended tutorials
   */
  recommendTutorial(request: RecommendTutorialRequest): Promise<Tutorial[]>;

  /**
   * Tracks user progress and updates stats
   * @param request - The progress tracking request
   * @returns Promise resolving to updated progress
   */
  trackProgress(request: TrackProgressRequest): Promise<Progress>;

  /**
   * Generates a personalized learning path
   * @param request - The path generation request
   * @returns Promise resolving to a learning path
   */
  generateLearningPath(request: GeneratePathRequest): Promise<LearningPath>;

  /**
   * Looks up a concept definition
   * @param conceptId - The concept identifier
   * @returns Promise resolving to the concept
   */
  getConcept(conceptId: string): Promise<Concept | null>;

  /**
   * Searches for concepts by query
   * @param query - Search query
   * @returns Promise resolving to matching concepts
   */
  searchConcepts(query: string): Promise<Concept[]>;

  /**
   * Retrieves current user progress
   * @param userId - User identifier
   * @returns Promise resolving to user progress
   */
  getProgress(userId: string): Promise<Progress>;

  /**
   * Updates tutor settings
   * @param settings - New settings to apply
   * @returns Promise resolving when settings are saved
   */
  updateSettings(settings: Partial<TutorSettings>): Promise<void>;

  /**
   * Retrieves tutor settings
   * @param userId - User identifier
   * @returns Promise resolving to current settings
   */
  getSettings(userId: string): Promise<TutorSettings>;
}

// ============================================================================
// Widget State Types
// ============================================================================

/**
 * Main widget view modes
 */
export type TutorViewMode =
  | 'welcome'
  | 'explainer'
  | 'quiz'
  | 'tutorial'
  | 'concepts'
  | 'learning-path'
  | 'settings'
  | 'progress';

/**
 * Current quiz attempt state
 */
export interface QuizAttempt {
  /** Quiz being attempted */
  quiz: Quiz;
  /** Current question index */
  currentQuestion: number;
  /** User's answers */
  answers: Map<number, number>;
  /** Hints used */
  hintsUsed: Set<number>;
  /** Start time */
  startTime: number;
  /** Elapsed time */
  elapsedTime: number;
}

/**
 * Tutorial viewing state
 */
export interface TutorialState {
  /** Tutorial being viewed */
  tutorial: Tutorial;
  /** Current step index */
  currentStep: number;
  /** Completed step indices */
  completedSteps: Set<number>;
  /** Exercise solutions */
  solutions: Map<number, string>;
  /** Start time */
  startTime: number;
}

/**
 * Main widget state
 */
export interface TutorWidgetState {
  /** Current view mode */
  viewMode: TutorViewMode;
  /** Current user ID */
  userId: string;
  /** User progress */
  progress: Progress | null;
  /** Tutor settings */
  settings: TutorSettings | null;
  /** Current quiz attempt */
  quizAttempt: QuizAttempt | null;
  /** Current tutorial state */
  tutorialState: TutorialState | null;
  /** Current explanation */
  currentExplanation: Explanation | null;
  /** Search query for concepts */
  conceptSearch: string;
  /** Whether tutor is processing */
  isProcessing: boolean;
  /** Error message if any */
  error: string | null;
}

// ============================================================================
// Response Wrapper Types
// ============================================================================

/**
 * Standard API response wrapper
 */
export interface TutorResponse<T> {
  /** Whether the request was successful */
  success: boolean;
  /** Response data */
  data?: T;
  /** Error message if unsuccessful */
  error?: string;
  /** Response timestamp */
  timestamp: number;
}

/**
 * Streaming response chunks for real-time updates
 */
export interface TutorStreamChunk {
  /** Chunk type */
  type: 'data' | 'error' | 'complete';
  /** Chunk data */
  data?: unknown;
  /** Error message if type is error */
  error?: string;
  /** Whether this is the final chunk */
  isFinal: boolean;
}
