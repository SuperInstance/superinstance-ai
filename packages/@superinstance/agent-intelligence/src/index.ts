/**
 * @superinstance/agent-intelligence
 *
 * Agent Intelligence Framework for SuperInstance.AI
 *
 * Provides learning, adaptation, and collaboration capabilities
 * for AI agents through knowledge graphs, pattern recognition,
 * personalization, and community learning.
 */

// Knowledge Graph
export {
  KnowledgeGraphManager,
  type KnowledgeNode,
  type KnowledgeEdge,
  type KnowledgeGraph,
} from './knowledge-graph';

// Pattern Recognition
export {
  PatternRecognitionEngine,
  type Pattern,
  type PatternInput,
  type PatternOutput,
  type PatternContext,
  type PatternMatch,
} from './pattern-recognition';

// Personalization
export {
  PersonalizationEngine,
  type UserPreferences,
  type CodingStyle,
  type UserBehavior,
  type CommandBehavior,
  type ErrorPattern,
  type SuccessPattern,
  type TimePattern,
  type PersonalizationProfile,
  type AdaptationRecord,
} from './personalization';

// Community Learning
export {
  FederatedLearningCoordinator,
  CommunityKnowledgeBase,
  type FederatedLearningConfig,
  type CommunityPattern,
  type FederatedUpdate,
  type AggregatedModel,
} from './community-learning';

// Comprehensive Agent Intelligence System
export class AgentIntelligenceSystem {
  private knowledgeGraph: KnowledgeGraphManager;
  private patternRecognition: PatternRecognitionEngine;
  private personalization: PersonalizationEngine;
  private federatedLearning: FederatedLearningCoordinator;
  private communityKnowledge: CommunityKnowledgeBase;

  constructor(config?: {
    federatedLearning?: Partial<FederatedLearningConfig>;
  }) {
    this.knowledgeGraph = new KnowledgeGraphManager();
    this.patternRecognition = new PatternRecognitionEngine();
    this.personalization = new PersonalizationEngine();
    this.federatedLearning = new FederatedLearningCoordinator(config?.federatedLearning);
    this.communityKnowledge = new CommunityKnowledgeBase(this.federatedLearning);
  }

  /**
   * Process an interaction through the intelligence system
   */
  async processInteraction(interaction: {
    userId: string;
    agentType: string;
    taskType: string;
    command: string;
    parameters?: Record<string, unknown>;
    result?: unknown;
    success: boolean;
    duration: number;
    rating?: number;
    context?: Record<string, unknown>;
  }): Promise<{
    learned: boolean;
    patternsExtracted: number;
    adaptations: string[];
    recommendations: {
      agents: string[];
      patterns: string[];
      improvements: string[];
    };
  }> {
    const timestamp = Date.now();

    // Extract patterns
    const pattern = this.patternRecognition.extractPattern(interaction);
    const patternsExtracted = pattern ? 1 : 0;

    // Update personalization
    this.personalization.recordInteraction({
      userId: interaction.userId,
      command: interaction.command,
      agentType: interaction.agentType,
      success: interaction.success,
      duration: interaction.duration,
      timestamp,
      rating: interaction.rating,
      context: interaction.context,
    });

    // Update knowledge graph
    if (interaction.success) {
      this.knowledgeGraph.addNode({
        type: 'solution',
        label: interaction.command.substring(0, 100),
        metadata: {
          agentType: interaction.agentType,
          taskType: interaction.taskType,
          result: interaction.result,
          context: interaction.context,
        },
        successRate: interaction.rating ? interaction.rating / 5 : 0.8,
        embedding: undefined,
      });
    }

    // Get recommendations
    const recommendations = this.personalization.getRecommendations(interaction.userId);

    // Get adaptations
    const adaptations = interaction.result
      ? this.personalization.adaptResponse(interaction.userId, {
          content: JSON.stringify(interaction.result),
        }).adaptations
      : [];

    return {
      learned: true,
      patternsExtracted,
      adaptations,
      recommendations,
    };
  }

  /**
   * Get agent intelligence system statistics
   */
  getStats(): {
    knowledgeGraph: ReturnType<KnowledgeGraphManager['getStats']>;
    patternRecognition: ReturnType<PatternRecognitionEngine['getStats']>;
    community: ReturnType<FederatedLearningCoordinator['getCommunityStats']>;
  } {
    return {
      knowledgeGraph: this.knowledgeGraph.getStats(),
      patternRecognition: this.patternRecognition.getStats(),
      community: this.federatedLearning.getCommunityStats(),
    };
  }

  /**
   * Export intelligence data
   */
  export(): {
    knowledgeGraph: string;
    patterns: Array<ReturnType<PatternRecognitionEngine['getTopPatterns']>[0]>;
    personalization: Record<string, unknown>;
  } {
    return {
      knowledgeGraph: this.knowledgeGraph.export(),
      patterns: this.patternRecognition.getTopPatterns(),
      personalization: {},
    };
  }

  /**
   * Import intelligence data
   */
  import(data: {
    knowledgeGraph?: string;
    patterns?: unknown[];
    personalization?: Record<string, unknown>;
  }): void {
    if (data.knowledgeGraph) {
      this.knowledgeGraph.import(data.knowledgeGraph);
    }

    if (data.patterns) {
      // Import patterns
    }
  }

  // Accessor methods for subsystems

  getKnowledgeGraph(): KnowledgeGraphManager {
    return this.knowledgeGraph;
  }

  getPatternRecognition(): PatternRecognitionEngine {
    return this.patternRecognition;
  }

  getPersonalization(): PersonalizationEngine {
    return this.personalization;
  }

  getFederatedLearning(): FederatedLearningCoordinator {
    return this.federatedLearning;
  }

  getCommunityKnowledge(): CommunityKnowledgeBase {
    return this.communityKnowledge;
  }
}
