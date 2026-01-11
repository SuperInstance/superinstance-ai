/**
 * StudyLoG.AI - Digital Tutor Backend Service
 *
 * Backend service providing tutor capabilities via JSON-RPC.
 * Handles code analysis, quiz generation, progress tracking, and more.
 */

import {
  TutorCapabilities,
  ExplainCodeRequest,
  Explanation,
  SuggestImprovementRequest,
  Suggestion,
  GenerateQuizRequest,
  Quiz,
  AnnotateErrorsRequest,
  Annotation,
  RecommendTutorialRequest,
  Tutorial,
  TrackProgressRequest,
  Progress,
  GeneratePathRequest,
  LearningPath,
  Concept,
  TutorSettings,
} from '../../common/TutorTypes';
import { tutorEngine } from '../../common/TutorEngine';

/**
 * Backend service interface for JSON-RPC
 */
export interface DigitalTutorBackendService {
  // Code explanation
  explainCode(request: ExplainCodeRequest): Promise<Explanation>;

  // Code suggestions
  suggestImprovement(request: SuggestImprovementRequest): Promise<Suggestion[]>;

  // Quiz generation
  generateQuiz(request: GenerateQuizRequest): Promise<Quiz>;

  // Error annotation
  annotateErrors(request: AnnotateErrorsRequest): Promise<Annotation[]>;

  // Tutorial recommendations
  recommendTutorial(request: RecommendTutorialRequest): Promise<Tutorial[]>;

  // Progress tracking
  trackProgress(request: TrackProgressRequest): Promise<Progress>;
  getProgress(userId: string): Promise<Progress>;

  // Learning paths
  generateLearningPath(request: GeneratePathRequest): Promise<LearningPath>;

  // Concept lookup
  getConcept(conceptId: string): Promise<Concept | null>;
  searchConcepts(query: string): Promise<Concept[]>;
  getAllConcepts(): Promise<Concept[]>;

  // Tutorial listing
  getAllTutorials(): Promise<Tutorial[]>;

  // Settings management
  getSettings(userId: string): Promise<TutorSettings>;
  updateSettings(settings: Partial<TutorSettings>): Promise<void>;

  // Utility methods
  getGreeting(personality: TutorSettings['personality']): Promise<string>;
  getMotivationalMessage(score: number, passingScore?: number): Promise<string>;
  getTip(context?: string): Promise<string>;
}

/**
 * Backend service implementation
 */
export class DigitalTutorBackendServiceImpl implements DigitalTutorBackendService {
  private readonly engine: TutorCapabilities;

  constructor() {
    this.engine = tutorEngine;
    console.log('[DigitalTutor] Backend service initialized');
  }

  // ========================================================================
  // Code Explanation
  // ========================================================================

  async explainCode(request: ExplainCodeRequest): Promise<Explanation> {
    console.log('[DigitalTutor] Explaining code:', request.code.substring(0, 50) + '...');
    try {
      const explanation = await this.engine.explainCode(request);
      console.log('[DigitalTutor] Explanation generated:', explanation.id);
      return explanation;
    } catch (error) {
      console.error('[DigitalTutor] Error explaining code:', error);
      throw error;
    }
  }

  // ========================================================================
  // Code Suggestions
  // ========================================================================

  async suggestImprovement(request: SuggestImprovementRequest): Promise<Suggestion[]> {
    console.log('[DigitalTutor] Generating suggestions for code');
    try {
      const suggestions = await this.engine.suggestImprovement(request);
      console.log('[DigitalTutor] Generated', suggestions.length, 'suggestions');
      return suggestions;
    } catch (error) {
      console.error('[DigitalTutor] Error generating suggestions:', error);
      throw error;
    }
  }

  // ========================================================================
  // Quiz Generation
  // ========================================================================

  async generateQuiz(request: GenerateQuizRequest): Promise<Quiz> {
    console.log('[DigitalTutor] Generating quiz:', request.topic);
    try {
      const quiz = await this.engine.generateQuiz(request);
      console.log('[DigitalTutor] Quiz generated:', quiz.id);
      return quiz;
    } catch (error) {
      console.error('[DigitalTutor] Error generating quiz:', error);
      throw error;
    }
  }

  // ========================================================================
  // Error Annotation
  // ========================================================================

  async annotateErrors(request: AnnotateErrorsRequest): Promise<Annotation[]> {
    console.log('[DigitalTutor] Annotating', request.errors.length, 'errors');
    try {
      const annotations = await this.engine.annotateErrors(request);
      console.log('[DigitalTutor] Generated', annotations.length, 'annotations');
      return annotations;
    } catch (error) {
      console.error('[DigitalTutor] Error annotating errors:', error);
      throw error;
    }
  }

  // ========================================================================
  // Tutorial Recommendations
  // ========================================================================

  async recommendTutorial(request: RecommendTutorialRequest): Promise<Tutorial[]> {
    console.log('[DigitalTutor] Recommending tutorials for:', request.skillLevel);
    try {
      const tutorials = await this.engine.recommendTutorial(request);
      console.log('[DigitalTutor] Found', tutorials.length, 'tutorials');
      return tutorials;
    } catch (error) {
      console.error('[DigitalTutor] Error recommending tutorials:', error);
      throw error;
    }
  }

  // ========================================================================
  // Progress Tracking
  // ========================================================================

  async trackProgress(request: TrackProgressRequest): Promise<Progress> {
    console.log('[DigitalTutor] Tracking progress:', request.activity);
    try {
      const progress = await this.engine.trackProgress(request);
      console.log('[DigitalTutor] Progress updated. Total XP:', progress.totalXP);
      return progress;
    } catch (error) {
      console.error('[DigitalTutor] Error tracking progress:', error);
      throw error;
    }
  }

  async getProgress(userId: string): Promise<Progress> {
    console.log('[DigitalTutor] Fetching progress for:', userId);
    try {
      const progress = await this.engine.getProgress(userId);
      console.log('[DigitalTutor] Progress fetched. Level:', progress.overallLevel);
      return progress;
    } catch (error) {
      console.error('[DigitalTutor] Error fetching progress:', error);
      throw error;
    }
  }

  // ========================================================================
  // Learning Paths
  // ========================================================================

  async generateLearningPath(request: GeneratePathRequest): Promise<LearningPath> {
    console.log('[DigitalTutor] Generating learning path for:', request.currentLevel);
    try {
      const path = await this.engine.generateLearningPath(request);
      console.log('[DigitalTutor] Learning path generated:', path.id);
      return path;
    } catch (error) {
      console.error('[DigitalTutor] Error generating learning path:', error);
      throw error;
    }
  }

  // ========================================================================
  // Concept Lookup
  // ========================================================================

  async getConcept(conceptId: string): Promise<Concept | null> {
    console.log('[DigitalTutor] Fetching concept:', conceptId);
    try {
      const concept = await this.engine.getConcept(conceptId);
      if (concept) {
        console.log('[DigitalTutor] Concept found:', concept.name);
      } else {
        console.log('[DigitalTutor] Concept not found:', conceptId);
      }
      return concept;
    } catch (error) {
      console.error('[DigitalTutor] Error fetching concept:', error);
      throw error;
    }
  }

  async searchConcepts(query: string): Promise<Concept[]> {
    console.log('[DigitalTutor] Searching concepts for:', query);
    try {
      const concepts = await this.engine.searchConcepts(query);
      console.log('[DigitalTutor] Found', concepts.length, 'concepts');
      return concepts;
    } catch (error) {
      console.error('[DigitalTutor] Error searching concepts:', error);
      throw error;
    }
  }

  async getAllConcepts(): Promise<Concept[]> {
    console.log('[DigitalTutor] Fetching all concepts');
    try {
      const concepts = (this.engine as any).getAllConcepts();
      console.log('[DigitalTutor] Returning', concepts.length, 'concepts');
      return concepts;
    } catch (error) {
      console.error('[DigitalTutor] Error fetching concepts:', error);
      throw error;
    }
  }

  // ========================================================================
  // Tutorial Listing
  // ========================================================================

  async getAllTutorials(): Promise<Tutorial[]> {
    console.log('[DigitalTutor] Fetching all tutorials');
    try {
      const tutorials = (this.engine as any).getAllTutorials();
      console.log('[DigitalTutor] Returning', tutorials.length, 'tutorials');
      return tutorials;
    } catch (error) {
      console.error('[DigitalTutor] Error fetching tutorials:', error);
      throw error;
    }
  }

  // ========================================================================
  // Settings Management
  // ========================================================================

  async getSettings(userId: string): Promise<TutorSettings> {
    console.log('[DigitalTutor] Fetching settings for:', userId);
    try {
      const settings = await this.engine.getSettings(userId);
      console.log('[DigitalTutor] Settings fetched. Avatar:', settings.avatar);
      return settings;
    } catch (error) {
      console.error('[DigitalTutor] Error fetching settings:', error);
      throw error;
    }
  }

  async updateSettings(settings: Partial<TutorSettings>): Promise<void> {
    console.log('[DigitalTutor] Updating settings');
    try {
      await this.engine.updateSettings(settings);
      console.log('[DigitalTutor] Settings updated');
    } catch (error) {
      console.error('[DigitalTutor] Error updating settings:', error);
      throw error;
    }
  }

  // ========================================================================
  // Utility Methods
  // ========================================================================

  async getGreeting(personality: TutorSettings['personality']): Promise<string> {
    return (this.engine as any).getGreeting(personality);
  }

  async getMotivationalMessage(score: number, passingScore: number = 70): Promise<string> {
    return (this.engine as any).getMotivationalMessage(score, passingScore);
  }

  async getTip(context?: string): Promise<string> {
    return (this.engine as any).getTip(context);
  }
}

/**
 * Service path for JSON-RPC connection
 */
export const DIGITAL_TUTOR_BACKEND_PATH = '/services/digital-tutor-backend';
