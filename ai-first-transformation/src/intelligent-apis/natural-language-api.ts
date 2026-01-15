/**
 * Natural Language API Interface
 *
 * AI-First API system that understands natural language and adapts to agent needs
 * This transforms traditional REST APIs into intelligent interfaces that AI agents
 * can use naturally through conversation and intent understanding.
 */

import {
  aiFirst,
  aiNativeClass,
  AIFunctionMetadata,
  AIUsagePattern,
  AIEnhancedAPI
} from '../ai-native-core/types';

@aiNativeClass({
  semanticPurpose: 'AI-first natural language API that understands intent and adapts to agent communication patterns',
  primaryAgentType: 'api',
  supportedAgents: ['director', 'captain', 'teacher', 'builder', 'tester', 'all'],
  selfOrganizing: true,
  adaptiveStructure: true,
  learnsAgentPreferences: true,
  optimizedFor: 'flexibility',
  autoTuning: true,
  performanceMetrics: ['understandingAccuracy', 'responseRelevance', 'agentSatisfaction'],
  conceptualLinks: ['naturalLanguage', 'intentRecognition', 'api', 'adaptation'],
  semanticRelations: {
    naturalLanguage: 1.0,
    intent: 0.9,
    adaptation: 0.8,
    agent: 0.7,
    communication: 0.6
  },
  knowledgeDependencies: ['ai-native-core', 'nlp-engine', 'intent-recognition']
})
export class NaturalLanguageAPI {
  private understandingEngine: AIUnderstandingEngine;
  private intentRecognizer: AIIntentRecognizer;
  private adaptationEngine: AIAdaptationEngine;
  private queryHistory: Map<string, AIQueryRecord[]> = new Map();
  private agentPreferences: Map<string, AgentPreferences> = new Map();

  constructor() {
    this.understandingEngine = new AIUnderstandingEngine();
    this.intentRecognizer = new AIIntentRecognizer();
    this.adaptationEngine = new AIAdaptationEngine();
  }

  /**
   * AI-Powered Natural Language Query
   * Traditional: Structured API calls with specific parameters
   * AI-First: Conversational queries with intent understanding and context awareness
   */
  @aiFirst({
    semanticDescription: 'AI-powered natural language query understanding with intent recognition and context adaptation',
    intent: 'understand and process natural language queries from AI agents with intelligent mapping to API functionality',
    expectedInputs: ['naturalLanguageQuery', 'agentId', 'context', 'communicationHistory'],
    expectedOutputs: ['structured API call with AI-understanding and intelligent mapping'],
    aiOptimized: true,
    optimalContextSize: 8192,
    preferredExecutionTime: 300,
    cacheStrategy: 'memory',
    learnsFromUsage: true,
    adaptationCriteria: ['understandingAccuracy', 'responseRelevance', 'agentFeedback'],
    improvementMetrics: ['queryUnderstanding', 'responseQuality', 'adaptationSuccess'],
    relatedConcepts: ['naturalLanguageProcessing', 'intentRecognition', 'contextAwareness'],
    exampleUsages: [
      'NaturalLanguageAPI.query("find all memories about coding patterns from last week", agent123)',
      'NaturalLanguageAPI.query("consolidate learning memories focusing on strategies", agent456)',
      'NaturalLanguageAPI.query("show me emotional journey of this user", agent789)'
    ],
    commonPatterns: ['intentBasedQuery', 'ContextualUnderstanding', 'AdaptiveMapping'],
    author: 'AI-First Transformation',
    version: '2.0.0',
    aiInsights: [
      'Understands conversational variations and synonyms',
      'Learns agent-specific terminology and preferences',
      'Adapts understanding based on historical context'
    ]
  })
  async query(
    naturalLanguageQuery: string,
    agentId: string,
    context?: Record<string, unknown>,
    communicationHistory?: Array<{ role: string; content: string; timestamp: number }>
  ): Promise<AIQueryResult> {
    const startTime = Date.now();

    // Record query for learning
    await this.recordQuery(naturalLanguageQuery, agentId, context);

    // Apply AI preprocessing
    const processedQuery = await this.preprocessQuery(naturalLanguageQuery, agentId);

    // AI-powered understanding
    const understanding = await this.understandingEngine.process(processedQuery, context);

    // Intent recognition with AI enhancement
    const intent = await this.intentRecognizer.recognize(
      understanding,
      agentId,
      communicationHistory
    );

    // AI-enhanced parameter extraction
    const parameters = await this.extractParametersWithAI(understanding, intent);

    // Apply agent preferences
    const agentPrefs = await this.getAgentPreferences(agentId);
    const adaptedParameters = await this.adaptParametersForAgent(parameters, agentPrefs);

    // Map to API endpoint
    const apiCall = await this.mapToAPIEndpoint(intent, adaptedParameters);

    // Apply AI post-processing
    const result = await this.postprocessQueryResult(apiCall, naturalLanguageQuery);

    // Learn from this interaction
    await this.learnFromQuery(agentId, naturalLanguageQuery, intent, result);

    // Update performance metrics
    this.recordQueryPerformance(naturalLanguageQuery, Date.now() - startTime, result.success);

    return result;
  }

  /**
   * AI-Enhanced Command Interpretation
   * Traditional: Rigid command structures
   * AI-First: Flexible command interpretation with context and learning
   */
  @aiFirst({
    semanticDescription: 'AI-powered command interpretation with flexible syntax understanding and context adaptation',
    intent: 'interpret diverse command formats from AI agents with intelligent normalization and adaptation',
    expectedInputs: ['command', 'commandFormat', 'agentId', 'executionContext'],
    expectedOutputs: ['normalized command with AI interpretation and execution plan'],
    aiOptimized: true,
    optimalContextSize: 4096,
    preferredExecutionTime: 150,
    cacheStrategy: 'memory',
    learnsFromUsage: true,
    adaptationCriteria: ['commandAccuracy', 'executionSuccess', 'agentEfficiency'],
    improvementMetrics: ['commandUnderstanding', 'executionPrecision', 'adaptationSpeed'],
    relatedConcepts: ['commandInterpretation', 'syntaxNormalization', 'contextAdaptation'],
    exampleUsages: [
      'NaturalLanguageAPI.interpretCommand("consolidate memories", "natural", agent123, { domain: "learning" })',
      'NaturalLanguageAPI.interpretCommand("get semantic data about patterns", "mixed", agent456, { focus: "code" })',
      'NaturalLanguageAPI.interpretCommand("find recent episodes", "abbreviated", agent789, { timeframe: "week" })'
    ],
    commonPatterns: ['FlexibleSyntax', 'ContextualNormalization', 'AdaptiveInterpretation'],
    author: 'AI-First Transformation',
    version: '2.0.0',
    aiInsights: [
      'Understands abbreviated and colloquial commands',
      'Learns agent-specific command preferences',
      'Adapts interpretation based on historical context'
    ]
  })
  async interpretCommand(
    command: string,
    commandFormat: 'strict' | 'natural' | 'abbreviated' | 'mixed' | 'code',
    agentId: string,
    executionContext?: Record<string, unknown>
  ): Promise<AICommandInterpretation> {
    const startTime = Date.now();

    // Apply AI command preprocessing
    const processedCommand = await this.preprocessCommand(command, commandFormat);

    // AI-enhanced syntax normalization
    const normalizedCommand = await this.normalizeSyntaxWithAI(
      processedCommand,
      commandFormat,
      agentId
    );

    // Intent extraction with AI enhancement
    const intent = await this.extractIntentWithAI(normalizedCommand, executionContext);

    // Parameter extraction with context awareness
    const parameters = await this.extractParametersWithContext(
      normalizedCommand,
      intent,
      executionContext
    );

    // Generate AI interpretation
    const interpretation: AICommandInterpretation = {
      originalCommand: command,
      normalizedCommand,
      intent,
      parameters,
      confidence: await this.calculateInterpretationConfidence(intent, parameters),
      aiInsights: await this.generateCommandInsights(intent, parameters),
      suggestedExecution: await this.planExecution(intent, parameters),
      adaptationsApplied: await this.identifyAdaptations(normalizedCommand, agentId),
    };

    // Learn from this interpretation
    await this.learnFromCommand(agentId, command, interpretation);

    // Update performance metrics
    this.recordCommandPerformance(command, Date.now() - startTime, interpretation.confidence > 0.8);

    return interpretation;
  }

  /**
   * AI-Enhanced API Documentation
   * Traditional: Static documentation
   * AI-First: Dynamic, AI-generated documentation that learns from usage
   */
  @aiFirst({
    semanticDescription: 'AI-powered dynamic documentation generation with usage-based learning and personalization',
    intent: 'generate intelligent API documentation that adapts to agent needs and usage patterns',
    expectedInputs: ['apiEndpoint', 'agentId', 'documentationType', 'preferences'],
    expectedOutputs: ['AI-generated documentation with personalized insights and examples'],
    aiOptimized: true,
    optimalContextSize: 2048,
    preferredExecutionTime: 500,
    cacheStrategy: 'predictive',
    learnsFromUsage: true,
    adaptationCriteria: ['documentationRelevance', 'usageClarity', 'agentFeedback'],
    improvementMetrics: ['documentationQuality', 'usageSuccess', 'learningEffectiveness'],
    relatedConcepts: ['documentationGeneration', 'Personalization', 'UsageLearning'],
    exampleUsages: [
      'NaturalLanguageAPI.generateDocumentation("memory/consolidate", agent123, "usage-based")',
      'NaturalLanguageAPI.generateDocumentation("memory/retrieve", agent456, "examples", { detailLevel: "advanced" })',
      'NaturalLanguageAPI.generateDocumentation("memory/optimize", agent789, "interactive")'
    ],
    commonPatterns: ['UsageBasedGeneration', 'PersonalizedExamples', 'AdaptiveStructure'],
    author: 'AI-First Transformation',
    version: '2.0.0',
    aiInsights: [
      'Learns agent-specific documentation preferences',
      'Generates relevant examples from actual usage',
      'Adapts detail level based on agent experience'
    ]
  })
  async generateDocumentation(
    apiEndpoint: string,
    agentId: string,
    documentationType: 'standard' | 'usage-based' | 'examples' | 'interactive' | 'minimal',
    preferences?: {
      detailLevel: 'basic' | 'intermediate' | 'advanced' | 'expert';
      includeExamples: boolean;
      focusAreas: string[];
    }
  ): Promise<AIDocumentation> {
    const startTime = Date.now();

    // Apply AI preprocessing
    const processedEndpoint = await this.preprocessEndpoint(apiEndpoint);
    const agentPrefs = await this.getAgentPreferences(agentId);

    // AI-enhanced documentation generation
    const baseDocumentation = await this.generateBaseDocumentation(
      processedEndpoint,
      documentationType
    );

    // Apply personalization based on agent preferences
    const personalizedDocumentation = await this.personalizeDocumentation(
      baseDocumentation,
      agentPrefs,
      preferences
    );

    // Generate usage-based examples
    const usageExamples = await this.generateUsageExamples(
      processedEndpoint,
      agentId,
      documentationType
    );

    // Apply AI enhancements
    const enhancedDocumentation: AIDocumentation = {
      endpoint: processedEndpoint,
      type: documentationType,
      title: await this.generateDocumentationTitle(personalizedDocumentation),
      description: await this.generateDocumentationDescription(personalizedDocumentation),
      parameters: await this.enhanceParameterDocumentation(personalizedDocumentation.parameters),
      examples: usageExamples,
      commonPatterns: await this.identifyCommonPatterns(processedEndpoint, agentId),
      aiInsights: await this.generateDocumentationInsights(personalizedDocumentation),
      learningData: await this.extractLearningData(processedEndpoint),
      adaptations: await this.identifyDocumentationAdaptations(processedEndpoint, agentId),
    };

    // Learn from documentation generation
    await this.learnFromDocumentation(agentId, processedEndpoint, enhancedDocumentation);

    // Update performance metrics
    this.recordDocumentationPerformance(processedEndpoint, Date.now() - startTime, true);

    return enhancedDocumentation;
  }

  /**
   * AI-Powered Error Handling and Recovery
   * Traditional: Static error responses
   * AI-First: Intelligent error understanding with recovery suggestions and learning
   */
  @aiFirst({
    semanticDescription: 'AI-powered error handling with intelligent understanding, recovery suggestions, and continuous learning',
    intent: 'understand errors in context, provide intelligent recovery options, and learn from failures',
    expectedInputs: ['error', 'context', 'agentId', 'attemptHistory'],
    expectedOutputs: ['AI-analyzed error with recovery options and learning insights'],
    aiOptimized: true,
    optimalContextSize: 3072,
    preferredExecutionTime: 200,
    cacheStrategy: 'none',
    learnsFromUsage: true,
    adaptationCriteria: ['recoverySuccess', 'errorUnderstanding', 'preventionEffectiveness'],
    improvementMetrics: ['errorResolution', 'recoverySuccess', 'learningImprovement'],
    relatedConcepts: ['errorHandling', 'RecoveryIntelligence', 'FailureLearning'],
    exampleUsages: [
      'NaturalLanguageAPI.handleError(error, { operation: "memory_consolidation" }, agent123, [])',
      'NaturalLanguageAPI.handleError(error, { context: "network_timeout" }, agent456, previousAttempts)',
      'NaturalLanguageAPI.handleError(error, { severity: "critical" }, agent789, [])'
    ],
    commonPatterns: ['ContextualErrorAnalysis', 'IntelligentRecovery', 'FailureLearning'],
    author: 'AI-First Transformation',
    version: '2.0.0',
    aiInsights: [
      'Understands error context and patterns',
      'Suggests intelligent recovery options',
      'Learns from failures to prevent recurrence'
    ]
  })
  async handleError(
    error: unknown,
    context: {
      operation: string;
      context?: Record<string, unknown>;
      severity: 'low' | 'medium' | 'high' | 'critical';
    },
    agentId: string,
    attemptHistory: Array<{ timestamp: number; action: string; result: string }>
  ): Promise<AIErrorResult> {
    const startTime = Date.now();

    // Apply AI error analysis
    const errorAnalysis = await this.analyzeErrorWithAI(error, context);

    // Generate recovery options
    const recoveryOptions = await this.generateRecoveryOptions(errorAnalysis, context, attemptHistory);

    // Apply AI post-processing
    const errorResult: AIErrorResult = {
      originalError: error,
      analysis: errorAnalysis,
      context,
      recoveryOptions,
      aiInsights: await this.generateErrorInsights(errorAnalysis, context),
      learningOpportunities: await this.identifyLearningOpportunities(errorAnalysis),
      preventionSuggestions: await this.generatePreventionSuggestions(errorAnalysis),
      estimatedResolutionTime: await this.estimateResolutionTime(recoveryOptions),
      adaptationsApplied: await this.identifyErrorAdaptations(error, agentId),
    };

    // Learn from error handling
    await this.learnFromError(agentId, errorAnalysis, errorResult);

    // Update performance metrics
    this.recordErrorPerformance(context.operation, Date.now() - startTime, recoveryOptions.length > 0);

    return errorResult;
  }

  // ============================================================================
  // AI-Specific Helper Methods
  // ============================================================================

  private async preprocessQuery(
    query: string,
    agentId: string
  ): Promise<AIProcessedQuery> {
    // Apply AI query preprocessing
    return {
      original: query,
      normalized: query.toLowerCase().trim(),
      timestamp: Date.now(),
      agentId,
      preprocessed: true,
    };
  }

  private async understandingEngine.process(
    query: AIProcessedQuery,
    context?: Record<string, unknown>
  ): Promise<AIUnderstandingResult> {
    // Enhanced understanding with AI
    const result: AIUnderstandingResult = {
      entities: await this.extractEntities(query.original),
      intent: await this.extractIntent(query.original, context),
      context: context || {},
      confidence: await this.calculateUnderstandingConfidence(query.original, context),
      variations: await this.identifyQueryVariations(query.original),
      semanticMeaning: await this.extractSemanticMeaning(query.original),
    };

    return result;
  }

  private async intentRecognizer.recognize(
    understanding: AIUnderstandingResult,
    agentId: string,
    communicationHistory?: Array<{ role: string; content: string; timestamp: number }>
  ): Promise<AIIntent> {
    // Enhanced intent recognition with agent context
    const baseIntent = await this.extractBaseIntent(understanding.intent);

    // Apply agent-specific modifications
    const agentIntent = await this.adaptIntentForAgent(baseIntent, agentId);

    // Consider communication history
    if (communicationHistory) {
      const historicalIntent = await this.extractHistoricalIntent(communicationHistory, understanding);
      agentIntent.confidence = Math.max(agentIntent.confidence, historicalIntent.confidence);
    }

    return agentIntent;
  }

  private async extractParametersWithAI(
    understanding: AIUnderstandingResult,
    intent: AIIntent
  ): Promise<AIParameters> {
    // Enhanced parameter extraction with AI
    const parameters: AIParameters = {
      basic: await this.extractBasicParameters(understanding.entities),
      contextual: await this.extractContextualParameters(understanding.context, intent),
      temporal: await this.extractTemporalParameters(understanding.entities),
      semantic: await this.extractSemanticParameters(understanding.semanticMeaning),
      confidence: await this.calculateParameterConfidence(understanding, intent),
    };

    return parameters;
  }

  private async mapToAPIEndpoint(
    intent: AIIntent,
    parameters: AIParameters
  ): Promise<AAPIEndpoint> {
    // AI-enhanced endpoint mapping
    const mapping: AAPIEndpoint = {
      endpoint: this.mapIntentToEndpoint(intent),
      method: this.mapIntentToMethod(intent),
      parameters: this.transformParametersForAPI(parameters),
      headers: await this.generateAdaptiveHeaders(intent, parameters),
      cacheControl: this.calculateCacheControl(intent, parameters),
    };

    return mapping;
  }

  // ============================================================================
  // Learning and Adaptation
  // ============================================================================

  private async learnFromQuery(
    agentId: string,
    query: string,
    intent: AIIntent,
    result: AIQueryResult
  ): Promise<void> {
    // Record query for learning
    if (!this.queryHistory.has(agentId)) {
      this.queryHistory.set(agentId, []);
    }

    const queryRecord: AIQueryRecord = {
      timestamp: Date.now(),
      query,
      intent,
      result,
      success: result.success,
      learningApplied: result.learningApplied,
    };

    this.queryHistory.get(agentId)!.push(queryRecord);

    // Update agent preferences
    await this.updateAgentPreferences(agentId, query, result);

    // Feed to learning system
    await this.adaptationEngine.learnFromQuery(queryRecord);
  }

  private async updateAgentPreferences(
    agentId: string,
    query: string,
    result: AIQueryResult
  ): Promise<void> {
    // Learn from successful queries
    if (result.success) {
      const prefs = this.agentPreferences.get(agentId) || {
        preferredEndpoints: new Map(),
        preferredParameters: new Map(),
        terminology: new Map(),
        detailLevel: 'intermediate',
      };

      // Update endpoint preferences
      const endpoint = result.endpoint;
      const currentCount = prefs.preferredEndpoints.get(endpoint) || 0;
      prefs.preferredEndpoints.set(endpoint, currentCount + 1);

      // Update parameter preferences
      if (result.parameters) {
        Object.entries(result.parameters).forEach(([key, value]) => {
          const paramKey = `${endpoint}.${key}`;
          const currentCount = prefs.preferredParameters.get(paramKey) || 0;
          prefs.preferredParameters.set(paramKey, currentCount + 1);
        });
      }

      this.agentPreferences.set(agentId, prefs);
    }
  }

  // ============================================================================
  // Performance Monitoring
  // ============================================================================

  private recordQueryPerformance(query: string, duration: number, success: boolean): void {
    // Record query performance metrics
    console.log(`Query Performance: ${query} - ${duration}ms - ${success ? 'success' : 'failed'}`);
  }

  private recordCommandPerformance(command: string, duration: number, success: boolean): void {
    // Record command performance metrics
    console.log(`Command Performance: ${command} - ${duration}ms - ${success ? 'success' : 'failed'}`);
  }

  private recordDocumentationPerformance(endpoint: string, duration: number, success: boolean): void {
    // Record documentation performance metrics
    console.log(`Documentation Performance: ${endpoint} - ${duration}ms - ${success ? 'success' : 'failed'}`);
  }

  private recordErrorPerformance(operation: string, duration: number, recoveryAvailable: boolean): void {
    // Record error handling performance metrics
    console.log(`Error Handling Performance: ${operation} - ${duration}ms - recovery: ${recoveryAvailable}`);
  }

  // ============================================================================
  // Helper Types (Inline for brevity)
  // ============================================================================

  interface AIProcessedQuery {
    original: string;
    normalized: string;
    timestamp: number;
    agentId: string;
    preprocessed: boolean;
  }

  interface AIUnderstandingResult {
    entities: string[];
    intent: string;
    context: Record<string, unknown>;
    confidence: number;
    variations: string[];
    semanticMeaning: Record<string, unknown>;
  }

  interface AIIntent {
    type: string;
    confidence: number;
    parameters: Record<string, unknown>;
    agentSpecific: boolean;
  }

  interface AIParameters {
    basic: Record<string, unknown>;
    contextual: Record<string, unknown>;
    temporal: Record<string, unknown>;
    semantic: Record<string, unknown>;
    confidence: number;
  }

  interface AAPIEndpoint {
    endpoint: string;
    method: string;
    parameters: Record<string, unknown>;
    headers: Record<string, string>;
    cacheControl: string;
  }

  interface AIQueryResult {
    success: boolean;
    endpoint: string;
    parameters: Record<string, unknown>;
    response: unknown;
    learningApplied: boolean;
    aiInsights: string[];
  }

  interface AICommandInterpretation {
    originalCommand: string;
    normalizedCommand: string;
    intent: AIIntent;
    parameters: AIParameters;
    confidence: number;
    aiInsights: string[];
    suggestedExecution: Record<string, unknown>;
    adaptationsApplied: string[];
  }

  interface AIDocumentation {
    endpoint: string;
    type: string;
    title: string;
    description: string;
    parameters: Record<string, unknown>;
    examples: string[];
    commonPatterns: string[];
    aiInsights: string[];
    learningData: Record<string, unknown>;
    adaptations: string[];
  }

  interface AIErrorResult {
    originalError: unknown;
    analysis: Record<string, unknown>;
    context: {
      operation: string;
      context?: Record<string, unknown>;
      severity: 'low' | 'medium' | 'high' | 'critical';
    };
    recoveryOptions: string[];
    aiInsights: string[];
    learningOpportunities: string[];
    preventionSuggestions: string[];
    estimatedResolutionTime: number;
    adaptationsApplied: string[];
  }

  interface AIQueryRecord {
    timestamp: number;
    query: string;
    intent: AIIntent;
    result: AIQueryResult;
    success: boolean;
    learningApplied: boolean;
  }

  interface AgentPreferences {
    preferredEndpoints: Map<string, number>;
    preferredParameters: Map<string, number>;
    terminology: Map<string, string>;
    detailLevel: string;
  }

  // ============================================================================
  // AI Engine Classes (Simplified for demonstration)
  // ============================================================================

  class AIUnderstandingEngine {
    async process(query: AIProcessedQuery, context?: Record<string, unknown>): Promise<AIUnderstandingResult> {
      // Implementation for AI understanding
      return {
        entities: [],
        intent: '',
        context: context || {},
        confidence: 0.9,
        variations: [],
        semanticMeaning: {},
      };
    }
  }

  class AIIntentRecognizer {
    async recognize(understanding: AIUnderstandingResult, agentId: string, communicationHistory?: any[]): Promise<AIIntent> {
      // Implementation for intent recognition
      return {
        type: '',
        confidence: 0.9,
        parameters: {},
        agentSpecific: false,
      };
    }
  }

  class AIAdaptationEngine {
    async learnFromQuery(queryRecord: AIQueryRecord): Promise<void> {
      // Implementation for learning from queries
    }
  }
}

// ============================================================================
// Export
// ============================================================================

export default NaturalLanguageAPI;