/**
 * Pattern Recognition System
 *
 * Identifies and extracts successful patterns from agent interactions,
 * enabling learning and improvement over time.
 */

export interface Pattern {
  id: string;
  name: string;
  category: 'command' | 'code' | 'solution' | 'workflow' | 'collaboration';
  description: string;

  // Pattern structure
  input: PatternInput;
  output: PatternOutput;
  context: PatternContext;

  // Performance metrics
  successRate: number;
  usageCount: number;
  avgDuration: number;
  lastUsed: number;

  // Validation
  validated: boolean;
  validationCount: number;
}

export interface PatternInput {
  command: string;
  parameters: Record<string, unknown>;
  preconditions: string[];
}

export interface PatternOutput {
  result: unknown;
  postconditions: string[];
  artifacts: string[];
}

export interface PatternContext {
  agentType: string;
  taskType: string;
  complexity: 'low' | 'medium' | 'high';
  dependencies: string[];
  relatedPatterns: string[];
}

export interface PatternMatch {
  pattern: Pattern;
  confidence: number;
  missingInputs: string[];
  contextMatch: number;
}

/**
 * Pattern Recognition Engine
 */
export class PatternRecognitionEngine {
  private patterns: Map<string, Pattern>;
  private index: PatternIndex;

  constructor() {
    this.patterns = new Map();
    this.index = {
      byCategory: new Map(),
      byAgent: new Map(),
      byTaskType: new Map(),
      bySuccessRate: new Map(),
      commandTrie: new TrieNode(),
    };
  }

  /**
   * Extract a pattern from an interaction
   */
  extractPattern(interaction: {
    agentType: string;
    taskType: string;
    command: string;
    parameters: Record<string, unknown>;
    result: unknown;
    success: boolean;
    duration: number;
    context?: Record<string, unknown>;
  }): Pattern | null {
    if (!interaction.success) {
      return null; // Only extract from successful interactions
    }

    // Determine pattern category
    const category = this.categorizeInteraction(interaction);

    // Create pattern
    const pattern: Pattern = {
      id: this.generatePatternId(interaction),
      name: this.generatePatternName(interaction, category),
      category,
      description: this.generateDescription(interaction, category),
      input: {
        command: interaction.command,
        parameters: this.extractParameters(interaction),
        preconditions: this.extractPreconditions(interaction),
      },
      output: {
        result: interaction.result,
        postconditions: this.extractPostconditions(interaction),
        artifacts: this.extractArtifacts(interaction),
      },
      context: {
        agentType: interaction.agentType,
        taskType: interaction.taskType,
        complexity: this.assessComplexity(interaction),
        dependencies: [],
        relatedPatterns: [],
      },
      successRate: 1,
      usageCount: 1,
      avgDuration: interaction.duration,
      lastUsed: Date.now(),
      validated: false,
      validationCount: 0,
    };

    this.addPattern(pattern);
    return pattern;
  }

  /**
   * Add a pattern to the recognition engine
   */
  addPattern(pattern: Pattern): void {
    this.patterns.set(pattern.id, pattern);
    this.indexPattern(pattern);
  }

  /**
   * Find matching patterns for an interaction
   */
  findMatches(interaction: {
    agentType: string;
    taskType: string;
    command: string;
    parameters?: Record<string, unknown>;
    context?: Record<string, unknown>;
  }): PatternMatch[] {
    const matches: PatternMatch[] = [];

    // Find by agent type and task type
    const candidatePatterns = this.getCandidatePatterns(
      interaction.agentType,
      interaction.taskType
    );

    for (const pattern of candidatePatterns) {
      const match = this.evaluateMatch(pattern, interaction);
      if (match.confidence > 0.5) {
        matches.push(match);
      }
    }

    return matches.sort((a, b) => b.confidence - a.confidence);
  }

  /**
   * Update pattern performance
   */
  updatePerformance(
    patternId: string,
    success: boolean,
    duration: number
  ): void {
    const pattern = this.patterns.get(patternId);
    if (!pattern) {
      return;
    }

    pattern.usageCount++;
    pattern.lastUsed = Date.now();

    // Update success rate
    const weight = Math.min(pattern.usageCount, 100);
    pattern.successRate =
      (pattern.successRate * weight + (success ? 1 : 0)) / (weight + 1);

    // Update average duration
    pattern.avgDuration =
      (pattern.avgDuration * (pattern.usageCount - 1) + duration) /
      pattern.usageCount;

    // Re-index if success rate changed significantly
    if (pattern.usageCount % 10 === 0) {
      this.reindexPattern(pattern);
    }
  }

  /**
   * Validate a pattern
   */
  validatePattern(patternId: string, successful: boolean): void {
    const pattern = this.patterns.get(patternId);
    if (!pattern) {
      return;
    }

    pattern.validationCount++;

    if (successful) {
      // Mark as validated after 5+ successful validations
      if (pattern.validationCount >= 5) {
        pattern.validated = true;
      }
    } else {
      // Reset validation if it fails
      pattern.validated = false;
      pattern.validationCount = 0;
    }
  }

  /**
   * Get patterns by category
   */
  getByCategory(category: Pattern['category']): Pattern[] {
    const ids = this.index.byCategory.get(category) || new Set();
    return Array.from(ids)
      .map(id => this.patterns.get(id))
      .filter((p): p is Pattern => p !== undefined)
      .sort((a, b) => b.successRate - a.successRate);
  }

  /**
   * Get patterns by agent type
   */
  getByAgentType(agentType: string): Pattern[] {
    const ids = this.index.byAgent.get(agentType) || new Set();
    return Array.from(ids)
      .map(id => this.patterns.get(id))
      .filter((p): p is Pattern => p !== undefined)
      .sort((a, b) => b.successRate - a.successRate);
  }

  /**
   * Get high-performing patterns
   */
  getTopPatterns(minSuccessRate = 0.8, minUsage = 5): Pattern[] {
    return Array.from(this.patterns.values()).filter(
      p => p.successRate >= minSuccessRate && p.usageCount >= minUsage
    ).sort((a, b) => b.successRate - a.successRate);
  }

  /**
   * Get pattern statistics
   */
  getStats(): {
    totalPatterns: number;
    patternsByCategory: Record<string, number>;
    patternsByAgent: Record<string, number>;
    avgSuccessRate: number;
    validatedPatterns: number;
  } {
    const patterns = Array.from(this.patterns.values());
    const patternsByCategory: Record<string, number> = {};
    const patternsByAgent: Record<string, number> = {};
    let totalSuccessRate = 0;
    let validatedCount = 0;

    for (const pattern of patterns) {
      patternsByCategory[pattern.category] =
        (patternsByCategory[pattern.category] || 0) + 1;
      patternsByAgent[pattern.context.agentType] =
        (patternsByAgent[pattern.context.agentType] || 0) + 1;
      totalSuccessRate += pattern.successRate;
      if (pattern.validated) validatedCount++;
    }

    return {
      totalPatterns: patterns.length,
      patternsByCategory,
      patternsByAgent,
      avgSuccessRate: patterns.length > 0 ? totalSuccessRate / patterns.length : 0,
      validatedPatterns: validatedCount,
    };
  }

  // Private helper methods

  private categorizeInteraction(interaction: {
    agentType: string;
    taskType: string;
    command: string;
    parameters: Record<string, unknown>;
    result: unknown;
    success: boolean;
    duration: number;
    context?: Record<string, unknown>;
  }): Pattern['category'] {
    // Determine category based on agent type and command
    if (interaction.agentType === 'builder' || interaction.agentType === 'vibe-coder') {
      return 'code';
    }
    if (interaction.command.toLowerCase().includes('workflow') ||
        interaction.command.toLowerCase().includes('pipeline')) {
      return 'workflow';
    }
    if (interaction.taskType.includes('collaboration') ||
        interaction.taskType.includes('team')) {
      return 'collaboration';
    }
    if (interaction.taskType.includes('solve') ||
        interaction.taskType.includes('fix')) {
      return 'solution';
    }
    return 'command';
  }

  private generatePatternId(interaction: {
    agentType: string;
    taskType: string;
    command: string;
  }): string {
    const hash = this.hash(
      `${interaction.agentType}:${interaction.taskType}:${interaction.command}`
    );
    return `pat_${hash}`;
  }

  private generatePatternName(
    interaction: { command: string; agentType: string },
    category: Pattern['category']
  ): string {
    const commandSummary = interaction.command.substring(0, 50);
    return `${category}:${interaction.agentType}:${commandSummary}`;
  }

  private generateDescription(
    interaction: { command: string; context?: Record<string, unknown> },
    category: Pattern['category']
  ): string {
    return `Pattern for ${category} - ${interaction.command}`;
  }

  private extractParameters(interaction: {
    parameters: Record<string, unknown>;
  }): Record<string, unknown> {
    // Extract relevant parameters (excluding sensitive data)
    const params: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(interaction.parameters)) {
      if (!key.toLowerCase().includes('token') &&
          !key.toLowerCase().includes('password') &&
          !key.toLowerCase().includes('secret')) {
        params[key] = value;
      }
    }
    return params;
  }

  private extractPreconditions(interaction: {
    context?: Record<string, unknown>;
  }): string[] {
    // Extract preconditions from context
    const preconditions: string[] = [];
    if (interaction.context?.preconditions) {
      return interaction.context.preconditions as string[];
    }
    return preconditions;
  }

  private extractPostconditions(interaction: {
    result: unknown;
    context?: Record<string, unknown>;
  }): string[] {
    const postconditions: string[] = [];
    if (interaction.context?.postconditions) {
      return interaction.context.postconditions as string[];
    }
    return postconditions;
  }

  private extractArtifacts(interaction: {
    result: unknown;
  }): string[] {
    // Extract artifact references from result
    const artifacts: string[] = [];
    if (typeof interaction.result === 'object' && interaction.result !== null) {
      const result = interaction.result as Record<string, unknown>;
      if (result.files) {
        artifacts.push(...(result.files as string[]));
      }
      if (result.artifacts) {
        artifacts.push(...(result.artifacts as string[]));
      }
    }
    return artifacts;
  }

  private assessComplexity(interaction: {
    command: string;
    parameters: Record<string, unknown>;
    duration: number;
  }): 'low' | 'medium' | 'high' {
    // Assess complexity based on command length, parameters, and duration
    const commandComplexity = interaction.command.length;
    const paramComplexity = Object.keys(interaction.parameters).length;
    const durationComplexity = interaction.duration;

    if (commandComplexity < 50 && paramComplexity < 3 && durationComplexity < 1000) {
      return 'low';
    }
    if (commandComplexity < 150 && paramComplexity < 7 && durationComplexity < 5000) {
      return 'medium';
    }
    return 'high';
  }

  private indexPattern(pattern: Pattern): void {
    // Category index
    if (!this.index.byCategory.has(pattern.category)) {
      this.index.byCategory.set(pattern.category, new Set());
    }
    this.index.byCategory.get(pattern.category)!.add(pattern.id);

    // Agent type index
    if (!this.index.byAgent.has(pattern.context.agentType)) {
      this.index.byAgent.set(pattern.context.agentType, new Set());
    }
    this.index.byAgent.get(pattern.context.agentType)!.add(pattern.id);

    // Task type index
    if (!this.index.byTaskType.has(pattern.context.taskType)) {
      this.index.byTaskType.set(pattern.context.taskType, new Set());
    }
    this.index.byTaskType.get(pattern.context.taskType)!.add(pattern.id);

    // Success rate index
    const successRateBucket = Math.floor(pattern.successRate * 10) / 10;
    if (!this.index.bySuccessRate.has(successRateBucket)) {
      this.index.bySuccessRate.set(successRateBucket, new Set());
    }
    this.index.bySuccessRate.get(successRateBucket)!.add(pattern.id);

    // Command trie index
    this.index.commandTrie.insert(pattern.input.command, pattern.id);
  }

  private reindexPattern(pattern: Pattern): void {
    // Remove from old success rate bucket and add to new one
    const oldBucket = Math.floor((pattern.successRate * 10 - 0.1) * 10) / 10;
    const newBucket = Math.floor(pattern.successRate * 10) / 10;

    if (oldBucket !== newBucket) {
      this.index.bySuccessRate.get(oldBucket)?.delete(pattern.id);
      if (!this.index.bySuccessRate.has(newBucket)) {
        this.index.bySuccessRate.set(newBucket, new Set());
      }
      this.index.bySuccessRate.get(newBucket)!.add(pattern.id);
    }
  }

  private getCandidatePatterns(agentType: string, taskType: string): Pattern[] {
    const agentPatterns = this.index.byAgent.get(agentType) || new Set();
    const taskPatterns = this.index.byTaskType.get(taskType) || new Set();

    // Intersection of agent and task patterns
    const candidateIds = new Set(
      [...agentPatterns].filter(id => taskPatterns.has(id))
    );

    return Array.from(candidateIds)
      .map(id => this.patterns.get(id))
      .filter((p): p is Pattern => p !== undefined);
  }

  private evaluateMatch(
    pattern: Pattern,
    interaction: {
      command: string;
      parameters?: Record<string, unknown>;
      context?: Record<string, unknown>;
    }
  ): PatternMatch {
    // Calculate command similarity
    const commandSimilarity = this.stringSimilarity(
      pattern.input.command,
      interaction.command
    );

    // Calculate parameter match
    const paramMatch = this.calculateParameterMatch(
      pattern.input.parameters,
      interaction.parameters || {}
    );

    // Calculate context match
    const contextMatch = this.calculateContextMatch(
      pattern.context,
      interaction.context || {}
    );

    // Overall confidence
    const confidence =
      commandSimilarity * 0.5 +
      paramMatch * 0.3 +
      contextMatch * 0.2;

    // Find missing inputs
    const missingInputs = this.findMissingInputs(
      pattern.input.parameters,
      interaction.parameters || {}
    );

    return {
      pattern,
      confidence,
      missingInputs,
      contextMatch,
    };
  }

  private calculateParameterMatch(
    patternParams: Record<string, unknown>,
    inputParams: Record<string, unknown>
  ): number {
    const patternKeys = Object.keys(patternParams);
    if (patternKeys.length === 0) {
      return 1; // No parameters required
    }

    const matchCount = patternKeys.filter(key => key in inputParams).length;
    return matchCount / patternKeys.length;
  }

  private calculateContextMatch(
    patternContext: PatternContext,
    inputContext: Record<string, unknown>
  ): number {
    // Simple context matching (can be enhanced)
    let matchScore = 0;
    let totalChecks = 0;

    if (inputContext.complexity === patternContext.complexity) {
      matchScore++;
    }
    totalChecks++;

    return matchScore / totalChecks;
  }

  private findMissingInputs(
    patternParams: Record<string, unknown>,
    inputParams: Record<string, unknown>
  ): string[] {
    return Object.keys(patternParams).filter(key => !(key in inputParams));
  }

  private stringSimilarity(str1: string, str2: string): number {
    const len1 = str1.length;
    const len2 = str2.length;
    const maxLen = Math.max(len1, len2);

    if (maxLen === 0) return 1;

    // Levenshtein distance
    const distance = this.levenshteinDistance(str1, str2);
    return 1 - distance / maxLen;
  }

  private levenshteinDistance(str1: string, str2: string): number {
    const matrix: number[][] = [];

    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }

    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }

    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }

    return matrix[str2.length][str1.length];
  }

  private hash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(16);
  }
}

// Index structures

interface PatternIndex {
  byCategory: Map<Pattern['category'], Set<string>>;
  byAgent: Map<string, Set<string>>;
  byTaskType: Map<string, Set<string>>;
  bySuccessRate: Map<number, Set<string>>;
  commandTrie: TrieNode;
}

class TrieNode {
  children: Map<string, TrieNode> = new Map();
  patternIds: Set<string> = new Set();

  insert(word: string, patternId: string): void {
    let node = this;
    for (const char of word.toLowerCase()) {
      if (!node.children.has(char)) {
        node.children.set(char, new TrieNode());
      }
      node = node.children.get(char)!;
    }
    node.patternIds.add(patternId);
  }

  search(prefix: string): Set<string> {
    let node = this;
    for (const char of prefix.toLowerCase()) {
      if (!node.children.has(char)) {
        return new Set();
      }
      node = node.children.get(char)!;
    }

    const results = new Set<string>();
    this.collectAll(node, results);
    return results;
  }

  private collectAll(node: TrieNode, results: Set<string>): void {
    for (const id of node.patternIds) {
      results.add(id);
    }
    for (const child of node.children.values()) {
      this.collectAll(child, results);
    }
  }
}
