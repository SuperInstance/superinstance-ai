/**
 * StudyLoG.AI - Digital Tutor Frontend Service
 *
 * Frontend service that communicates with the backend via JSON-RPC.
 * Provides a type-safe interface for all tutor capabilities.
 */

import {
  Inject,
  Injectable,
  injectable,
} from '@theia/core/shared/inversify';
import {
  ProxyFactory,
  JsonRpcProxy,
} from '@theia/core/lib/common/messaging/proxy-factory';
import {
  DigitalTutorBackendService,
  DIGITAL_TUTOR_BACKEND_PATH,
} from '../../node/digital-tutor-backend-service';
import {
  Explanation,
  ExplainCodeRequest,
  Suggestion,
  SuggestImprovementRequest,
  Quiz,
  GenerateQuizRequest,
  Annotation,
  AnnotateErrorsRequest,
  Tutorial,
  RecommendTutorialRequest,
  TrackProgressRequest,
  Progress,
  GeneratePathRequest,
  LearningPath,
  Concept,
  TutorSettings,
} from '../../common/TutorTypes';

/**
 * Frontend service for the Digital Tutor
 * Communicates with the backend service via JSON-RPC
 */
@injectable()
export class DigitalTutorFrontendService {
  /**
   * The JSON-RPC proxy to the backend service
   */
  protected readonly backend: JsonRpcProxy<DigitalTutorBackendService>;

  constructor(@inject(ProxyFactory) proxyFactory: ProxyFactory) {
    this.backend = proxyFactory.createProxy<DigitalTutorBackendService>(
      DIGITAL_TUTOR_BACKEND_PATH
    );
    console.log('[DigitalTutor] Frontend service initialized');
  }

  // ========================================================================
  // Code Explanation
  // ========================================================================

  /**
   * Request an explanation for a code snippet
   */
  async explainCode(request: ExplainCodeRequest): Promise<Explanation> {
    return this.backend.explainCode(request);
  }

  // ========================================================================
  // Code Suggestions
  // ========================================================================

  /**
   * Get improvement suggestions for code
   */
  async suggestImprovement(request: SuggestImprovementRequest): Promise<Suggestion[]> {
    return this.backend.suggestImprovement(request);
  }

  // ========================================================================
  // Quiz Generation
  // ========================================================================

  /**
   * Generate a quiz on a specific topic
   */
  async generateQuiz(request: GenerateQuizRequest): Promise<Quiz> {
    return this.backend.generateQuiz(request);
  }

  // ========================================================================
  // Error Annotation
  // ========================================================================

  /**
   * Annotate code errors with explanations
   */
  async annotateErrors(request: AnnotateErrorsRequest): Promise<Annotation[]> {
    return this.backend.annotateErrors(request);
  }

  // ========================================================================
  // Tutorial Recommendations
  // ========================================================================

  /**
   * Get personalized tutorial recommendations
   */
  async recommendTutorial(request: RecommendTutorialRequest): Promise<Tutorial[]> {
    return this.backend.recommendTutorial(request);
  }

  /**
   * Get all available tutorials
   */
  async getAllTutorials(): Promise<Tutorial[]> {
    return this.backend.getAllTutorials();
  }

  // ========================================================================
  // Progress Tracking
  // ========================================================================

  /**
   * Track user learning progress
   */
  async trackProgress(request: TrackProgressRequest): Promise<Progress> {
    return this.backend.trackProgress(request);
  }

  /**
   * Get user progress data
   */
  async getProgress(userId: string): Promise<Progress> {
    return this.backend.getProgress(userId);
  }

  // ========================================================================
  // Learning Paths
  // ========================================================================

  /**
   * Generate a personalized learning path
   */
  async generateLearningPath(request: GeneratePathRequest): Promise<LearningPath> {
    return this.backend.generateLearningPath(request);
  }

  // ========================================================================
  // Concept Lookup
  // ========================================================================

  /**
   * Get a specific concept by ID
   */
  async getConcept(conceptId: string): Promise<Concept | null> {
    return this.backend.getConcept(conceptId);
  }

  /**
   * Search for concepts by query
   */
  async searchConcepts(query: string): Promise<Concept[]> {
    return this.backend.searchConcepts(query);
  }

  /**
   * Get all available concepts
   */
  async getAllConcepts(): Promise<Concept[]> {
    return this.backend.getAllConcepts();
  }

  // ========================================================================
  // Settings Management
  // ========================================================================

  /**
   * Get user settings
   */
  async getSettings(userId: string): Promise<TutorSettings> {
    return this.backend.getSettings(userId);
  }

  /**
   * Update user settings
   */
  async updateSettings(settings: Partial<TutorSettings>): Promise<void> {
    return this.backend.updateSettings(settings);
  }

  // ========================================================================
  // Utility Methods
  // ========================================================================

  /**
   * Get a greeting message from the tutor
   */
  async getGreeting(personality: TutorSettings['personality']): Promise<string> {
    return this.backend.getGreeting(personality);
  }

  /**
   * Get a motivational message
   */
  async getMotivationalMessage(score: number, passingScore?: number): Promise<string> {
    return this.backend.getMotivationalMessage(score, passingScore);
  }

  /**
   * Get a random tip
   */
  async getTip(context?: string): Promise<string> {
    return this.backend.getTip(context);
  }
}
