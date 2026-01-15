/**
 * Community Learning System
 *
 * Privacy-preserving federated learning that enables
 * the entire community to benefit from anonymized aggregate patterns.
 */

export interface FederatedLearningConfig {
  minParticipants: number;
  aggregationStrategy: 'averaging' | 'weighted' | 'median';
  privacyBudget: number; // Differential privacy budget
  updateFrequency: number; // milliseconds
  anonymization: 'local' | 'central' | 'hybrid';
}

export interface CommunityPattern {
  id: string;
  category: string;
  pattern: unknown;
  successRate: number;
  usageCount: number;
  contributors: number;
  lastUpdated: number;
  verified: boolean;
}

export interface FederatedUpdate {
  clientId: string;
  patterns: Array<{
    id: string;
    gradient: number[]; // Weight updates
    weight: number; // Update confidence
  }>;
  metadata: {
    timestamp: number;
    sampleCount: number;
    privacyLoss: number;
  };
}

export interface AggregatedModel {
  version: number;
  timestamp: number;
  participants: number;
  patterns: CommunityPattern[];
  performance: {
    avgSuccessRate: number;
    totalUsage: number;
    errorRate: number;
  };
}

/**
 * Federated Learning Coordinator
 */
export class FederatedLearningCoordinator {
  private config: FederatedLearningConfig;
  private currentModel: AggregatedModel;
  private clientUpdates: Map<string, FederatedUpdate>;
  private aggregationQueue: Array<FederatedUpdate>;
  private privacyTracker: PrivacyTracker;

  constructor(config: Partial<FederatedLearningConfig> = {}) {
    this.config = {
      minParticipants: 10,
      aggregationStrategy: 'weighted',
      privacyBudget: 1.0,
      updateFrequency: 60000, // 1 minute
      anonymization: 'hybrid',
      ...config,
    };

    this.currentModel = this.initializeModel();
    this.clientUpdates = new Map();
    this.aggregationQueue = [];
    this.privacyTracker = new PrivacyTracker(this.config.privacyBudget);
  }

  /**
   * Submit a local update from a client
   */
  async submitUpdate(update: FederatedUpdate): Promise<{
    accepted: boolean;
    reason?: string;
    newVersion?: number;
  }> {
    // Validate update
    const validation = this.validateUpdate(update);
    if (!validation.valid) {
      return { accepted: false, reason: validation.reason };
    }

    // Check privacy budget
    const privacyCost = this.calculatePrivacyCost(update);
    if (!this.privacyTracker.canConsume(privacyCost)) {
      return { accepted: false, reason: 'Privacy budget exceeded' };
    }

    // Anonymize update if needed
    const anonymized = this.anonymizeUpdate(update);

    // Queue for aggregation
    this.aggregationQueue.push(anonymized);
    this.clientUpdates.set(update.clientId, anonymized);

    // Check if we should aggregate
    if (this.aggregationQueue.length >= this.config.minParticipants) {
      await this.aggregateUpdates();
    }

    return {
      accepted: true,
      newVersion: this.currentModel.version,
    };
  }

  /**
   * Get current global model
   */
  getCurrentModel(): AggregatedModel {
    return this.currentModel;
  }

  /**
   * Get personalized model for client
   */
  getPersonalizedModel(clientId: string): {
    globalModel: AggregatedModel;
    personalization: {
      preferredPatterns: string[];
      adaptations: Array<{
        patternId: string;
        weight: number;
      }>;
    };
  } {
    const clientUpdates = this.clientUpdates.get(clientId);

    if (!clientUpdates) {
      return {
        globalModel: this.currentModel,
        personalization: {
          preferredPatterns: [],
          adaptations: [],
        },
      };
    }

    // Calculate personalization based on client's history
    const preferredPatterns = clientUpdates.patterns
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 10)
      .map(p => p.id);

    const adaptations = clientUpdates.patterns
      .filter(p => p.weight > 0.7)
      .map(p => ({
        patternId: p.id,
        weight: p.weight,
      }));

    return {
      globalModel: this.currentModel,
      personalization: {
        preferredPatterns,
        adaptations,
      },
    };
  }

  /**
   * Trigger manual aggregation
   */
  async aggregateUpdates(): Promise<AggregatedModel> {
    if (this.aggregationQueue.length < this.config.minParticipants) {
      throw new Error(`Insufficient participants: ${this.aggregationQueue.length}/${this.config.minParticipants}`);
    }

    // Aggregate patterns
    const aggregatedPatterns = this.aggregatePatterns();

    // Calculate performance metrics
    const performance = this.calculatePerformanceMetrics();

    // Create new model version
    this.currentModel = {
      version: this.currentModel.version + 1,
      timestamp: Date.now(),
      participants: this.aggregationQueue.length,
      patterns: aggregatedPatterns,
      performance,
    };

    // Clear queue
    this.aggregationQueue = [];

    return this.currentModel;
  }

  /**
   * Get community statistics
   */
  getCommunityStats(): {
    totalParticipants: number;
    activeParticipants: number;
    totalPatterns: number;
    avgSuccessRate: number;
    privacyBudgetRemaining: number;
    modelVersion: number;
  } {
    const activeParticipants = Array.from(this.clientUpdates.values()).filter(
      update => Date.now() - update.metadata.timestamp < 3600000 // 1 hour
    ).length;

    return {
      totalParticipants: this.clientUpdates.size,
      activeParticipants,
      totalPatterns: this.currentModel.patterns.length,
      avgSuccessRate: this.currentModel.performance.avgSuccessRate,
      privacyBudgetRemaining: this.privacyTracker.remaining,
      modelVersion: this.currentModel.version,
    };
  }

  /**
   * Verify and validate community patterns
   */
  async verifyPatterns(patternIds: string[]): Promise<{
    verified: string[];
    rejected: string[];
    reasons: Map<string, string>;
  }> {
    const verified: string[] = [];
    const rejected: string[] = [];
    const reasons = new Map<string, string>();

    for (const patternId of patternIds) {
      const pattern = this.currentModel.patterns.find(p => p.id === patternId);

      if (!pattern) {
        rejected.push(patternId);
        reasons.set(patternId, 'Pattern not found');
        continue;
      }

      // Verification criteria
      if (pattern.successRate < 0.7) {
        rejected.push(patternId);
        reasons.set(patternId, 'Success rate below threshold');
        continue;
      }

      if (pattern.contributors < 5) {
        rejected.push(patternId);
        reasons.set(patternId, 'Insufficient contributors');
        continue;
      }

      if (pattern.usageCount < 20) {
        rejected.push(patternId);
        reasons.set(patternId, 'Insufficient usage');
        continue;
      }

      verified.push(patternId);
      pattern.verified = true;
    }

    return { verified, rejected, reasons };
  }

  // Private helper methods

  private initializeModel(): AggregatedModel {
    return {
      version: 1,
      timestamp: Date.now(),
      participants: 0,
      patterns: [],
      performance: {
        avgSuccessRate: 0,
        totalUsage: 0,
        errorRate: 0,
      },
    };
  }

  private validateUpdate(update: FederatedUpdate): { valid: boolean; reason?: string } {
    if (!update.clientId || update.clientId.trim() === '') {
      return { valid: false, reason: 'Missing client ID' };
    }

    if (!update.patterns || update.patterns.length === 0) {
      return { valid: false, reason: 'No patterns provided' };
    }

    if (update.metadata.sampleCount < 1) {
      return { valid: false, reason: 'Invalid sample count' };
    }

    if (update.metadata.privacyLoss < 0) {
      return { valid: false, reason: 'Invalid privacy loss' };
    }

    return { valid: true };
  }

  private calculatePrivacyCost(update: FederatedUpdate): number {
    // Simple privacy cost calculation
    // In production, use proper differential privacy mechanisms
    return update.metadata.privacyLoss / update.metadata.sampleCount;
  }

  private anonymizeUpdate(update: FederatedUpdate): FederatedUpdate {
    // Anonymize based on configuration
    switch (this.config.anonymization) {
      case 'local':
        // Client has already anonymized
        return update;

      case 'central':
        // Add central noise
        return this.addCentralNoise(update);

      case 'hybrid':
        // Both local and central anonymization
        return this.addCentralNoise(update);
    }
  }

  private addCentralNoise(update: FederatedUpdate): FederatedUpdate {
    // Add differential privacy noise
    const epsilon = this.config.privacyBudget / update.patterns.length;

    return {
      ...update,
      patterns: update.patterns.map(pattern => ({
        ...pattern,
        gradient: pattern.gradient.map(g => this.addNoise(g, epsilon)),
      })),
      metadata: {
        ...update.metadata,
        privacyLoss: update.metadata.privacyLoss + epsilon * pattern.gradient.length,
      },
    };
  }

  private addNoise(value: number, epsilon: number): number {
    // Laplace mechanism for differential privacy
    const sensitivity = 1;
    const scale = sensitivity / epsilon;
    const u = Math.random() - 0.5;
    return value + -scale * Math.sign(u) * Math.log(1 - 2 * Math.abs(u));
  }

  private aggregatePatterns(): CommunityPattern[] {
    const patternMap = new Map<string, {
      gradients: number[][];
      weights: number[];
      successRates: number[];
      usageCounts: number[];
      contributors: Set<string>;
    }>();

    // Collect pattern updates
    for (const update of this.aggregationQueue) {
      for (const pattern of update.patterns) {
        if (!patternMap.has(pattern.id)) {
          patternMap.set(pattern.id, {
            gradients: [],
            weights: [],
            successRates: [],
            usageCounts: [],
            contributors: new Set(),
          });
        }

        const data = patternMap.get(pattern.id)!;
        data.gradients.push(pattern.gradient);
        data.weights.push(pattern.weight);
        data.contributors.add(update.clientId);
      }
    }

    // Aggregate using configured strategy
    const aggregated: CommunityPattern[] = [];

    for (const [id, data] of patternMap) {
      const aggregatedGradient = this.aggregateGradients(
        data.gradients,
        data.weights
      );

      aggregated.push({
        id,
        category: 'aggregated',
        pattern: aggregatedGradient,
        successRate: this.average(data.successRates),
        usageCount: this.sum(data.usageCounts),
        contributors: data.contributors.size,
        lastUpdated: Date.now(),
        verified: false,
      });
    }

    return aggregated;
  }

  private aggregateGradients(gradients: number[][], weights: number[]): number[] {
    if (gradients.length === 0) return [];

    switch (this.config.aggregationStrategy) {
      case 'averaging':
        return this.averageGradients(gradients);

      case 'weighted':
        return this.weightedAverageGradients(gradients, weights);

      case 'median':
        return this.medianGradients(gradients);
    }
  }

  private averageGradients(gradients: number[][]): number[] {
    const dimension = gradients[0].length;
    const result: number[] = [];

    for (let i = 0; i < dimension; i++) {
      let sum = 0;
      for (const grad of gradients) {
        sum += grad[i];
      }
      result.push(sum / gradients.length);
    }

    return result;
  }

  private weightedAverageGradients(gradients: number[][], weights: number[]): number[] {
    const dimension = gradients[0].length;
    const result: number[] = [];
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);

    for (let i = 0; i < dimension; i++) {
      let sum = 0;
      for (let j = 0; j < gradients.length; j++) {
        sum += gradients[j][i] * weights[j];
      }
      result.push(sum / totalWeight);
    }

    return result;
  }

  private medianGradients(gradients: number[][]): number[] {
    const dimension = gradients[0].length;
    const result: number[] = [];

    for (let i = 0; i < dimension; i++) {
      const values = gradients.map(g => g[i]).sort((a, b) => a - b);
      const mid = Math.floor(values.length / 2);
      result.push(values.length % 2 === 0 ? (values[mid - 1] + values[mid]) / 2 : values[mid]);
    }

    return result;
  }

  private calculatePerformanceMetrics(): {
    avgSuccessRate: number;
    totalUsage: number;
    errorRate: number;
  } {
    const successRates = this.aggregationQueue.flatMap(u =>
      u.patterns.map(p => p.weight)
    );

    const avgSuccessRate = successRates.length > 0
      ? successRates.reduce((sum, r) => sum + r, 0) / successRates.length
      : 0;

    const totalUsage = this.aggregationQueue.reduce(
      (sum, u) => sum + u.metadata.sampleCount,
      0
    );

    const errorRate = 1 - avgSuccessRate;

    return {
      avgSuccessRate,
      totalUsage,
      errorRate,
    };
  }

  private average(values: number[]): number {
    return values.length > 0
      ? values.reduce((sum, v) => sum + v, 0) / values.length
      : 0;
  }

  private sum(values: number[]): number {
    return values.reduce((sum, v) => sum + v, 0);
  }
}

/**
 * Privacy Tracker for Differential Privacy
 */
class PrivacyTracker {
  private remaining: number;
  private initial: number;

  constructor(initialBudget: number) {
    this.initial = initialBudget;
    this.remaining = initialBudget;
  }

  canConsume(cost: number): boolean {
    return this.remaining >= cost;
  }

  consume(cost: number): void {
    if (!this.canConsume(cost)) {
      throw new Error('Privacy budget exceeded');
    }
    this.remaining -= cost;
  }

  reset(): void {
    this.remaining = this.initial;
  }

  get remaining(): number {
    return this.remaining;
  }
}

/**
 * Community Knowledge Base
 */
export class CommunityKnowledgeBase {
  private patterns: Map<string, CommunityPattern>;
  private coordinator: FederatedLearningCoordinator;

  constructor(coordinator: FederatedLearningCoordinator) {
    this.patterns = new Map();
    this.coordinator = coordinator;
  }

  /**
   * Search community knowledge base
   */
  search(query: {
    category?: string;
    minSuccessRate?: number;
    minContributors?: number;
    verified?: boolean;
  }): CommunityPattern[] {
    let results = Array.from(this.patterns.values());

    if (query.category) {
      results = results.filter(p => p.category === query.category);
    }

    if (query.minSuccessRate) {
      results = results.filter(p => p.successRate >= query.minSuccessRate!);
    }

    if (query.minContributors) {
      results = results.filter(p => p.contributors >= query.minContributors!);
    }

    if (query.verified) {
      results = results.filter(p => p.verified);
    }

    return results.sort((a, b) => b.successRate - a.successRate);
  }

  /**
   * Contribute pattern to community
   */
  async contribute(pattern: Omit<CommunityPattern, 'id' | 'lastUpdated'>): Promise<string> {
    const id = this.generatePatternId(pattern);

    const communityPattern: CommunityPattern = {
      ...pattern,
      id,
      lastUpdated: Date.now(),
    };

    this.patterns.set(id, communityPattern);

    return id;
  }

  /**
   * Get pattern by ID
   */
  getPattern(id: string): CommunityPattern | undefined {
    return this.patterns.get(id);
  }

  /**
   * Rate pattern
   */
  ratePattern(id: string, rating: number): void {
    const pattern = this.patterns.get(id);
    if (!pattern) return;

    // Update success rate based on rating
    const weight = Math.min(pattern.usageCount, 100);
    pattern.successRate = (pattern.successRate * weight + rating / 5) / (weight + 1);
    pattern.usageCount++;
    pattern.lastUpdated = Date.now();
  }

  private generatePatternId(pattern: Omit<CommunityPattern, 'id' | 'lastUpdated'>): string {
    const hash = this.hash(JSON.stringify(pattern));
    return `comm_${hash}`;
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
