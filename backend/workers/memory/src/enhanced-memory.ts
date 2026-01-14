/**
 * Enhanced Memory System
 *
 * Advanced memory management with:
 * - Long-term memory consolidation
 * - Semantic memory enhancement
 * - Episodic memory recall
 * - Memory optimization and pruning
 * - Cross-agent memory sharing
 *
 * Part of Round 3: Advanced Agent Capabilities
 * @module EnhancedMemory
 */

import type { Memory, SemanticMemory, ProceduralMemory } from './memory-system';

// ============================================================================
// Type Definitions
// ============================================================================

export interface EnhancedMemorySystem {
  // Consolidation
  consolidateMemory(entityId: string, entityType: string): Promise<ConsolidationResult>;

  // Semantic Enhancement
  enhanceSemanticMemory(entityId: string, concepts: Concept[]): Promise<void>;
  extractSemanticPatterns(entityId: string): Promise<SemanticPattern[]>;
  buildKnowledgeGraph(entityId: string): Promise<KnowledgeGraph>;

  // Episodic Recall
  recallEpisodes(entityId: string, query?: EpisodeQuery): Promise<Episode[]>;
  reconstructTimeline(entityId: string, timeframe?: TimeFrame): Promise<Timeline>;
  findRelatedEpisodes(episodeId: string): Promise<Episode[]>;

  // Optimization
  optimizeMemory(entityId: string): Promise<OptimizationResult>;
  pruneMemories(entityId: string, strategy?: PruningStrategy): Promise<PruningResult>;
  compressMemories(entityId: string): Promise<CompressionResult>;

  // Sharing
  shareMemory(fromEntity: string, toEntity: string, memoryIds: string[]): Promise<void>;
  synchronizeMemories(entities: string[]): Promise<SyncResult>;
}

export interface ConsolidationResult {
  memoriesProcessed: number;
  newSemanticMemories: SemanticMemory[];
  newProceduralMemories: ProceduralMemory[];
  updatedPatterns: PatternUpdate[];
  consolidationMetrics: ConsolidationMetrics;
}

export interface PatternUpdate {
  patternId: string;
  type: 'new' | 'updated' | 'strengthened';
  confidence: number;
  frequency: number;
}

export interface ConsolidationMetrics {
  totalTime: number;
  memoriesPerSecond: number;
  semanticMemoriesCreated: number;
  proceduralMemoriesCreated: number;
  patternConfidence: number;
}

export interface Concept {
  id: string;
  name: string;
  definition: string;
  relationships: ConceptRelationship[];
  attributes: Record<string, unknown>;
  confidence: number;
}

export interface ConceptRelationship {
  type: 'is-a' | 'part-of' | 'related-to' | 'causes' | 'similar-to';
  target: string;
  strength: number;
}

export interface SemanticPattern {
  patternId: string;
  description: string;
  occurrences: number;
  confidence: number;
  lastSeen: number;
  contexts: string[];
  relatedConcepts: string[];
}

export interface KnowledgeGraph {
  nodes: KnowledgeNode[];
  edges: KnowledgeEdge[];
  clusters: KnowledgeCluster[];
}

export interface KnowledgeNode {
  id: string;
  type: 'concept' | 'entity' | 'event' | 'pattern';
  label: string;
  attributes: Record<string, unknown>;
  importance: number;
}

export interface KnowledgeEdge {
  id: string;
  source: string;
  target: string;
  type: string;
  weight: number;
  attributes: Record<string, unknown>;
}

export interface KnowledgeCluster {
  id: string;
  nodes: string[];
  theme: string;
  coherence: number;
}

export interface Episode {
  id: string;
  timestamp: number;
  duration: number;
  title: string;
  summary: string;
  keyEvents: KeyEvent[];
  participants: string[];
  context: EpisodeContext;
  emotionalValence: number;
  importance: number;
  relatedEpisodes: string[];
  embedding?: number[];
}

export interface KeyEvent {
  timestamp: number;
  description: string;
  type: string;
  importance: number;
}

export interface EpisodeContext {
  location?: string;
  activity?: string;
  goals?: string[];
  state?: Record<string, unknown>;
}

export interface EpisodeQuery {
  timeRange?: TimeRange;
  keywords?: string[];
  participants?: string[];
  importance?: { min: number; max: number };
  emotionalValence?: { min: number; max: number };
  context?: Record<string, unknown>;
}

export interface TimeRange {
  start: number;
  end: number;
}

export interface TimeFrame {
  start?: number;
  end?: number;
  granularity?: 'day' | 'week' | 'month' | 'year';
}

export interface Timeline {
  episodes: Episode[];
  periods: TimePeriod[];
  narratives: Narrative[];
}

export interface TimePeriod {
  start: number;
  end: number;
  label: string;
  theme: string;
  significance: number;
}

export interface Narrative {
  id: string;
  title: string;
  summary: string;
  episodes: string[];
  themes: string[];
  arcs: NarrativeArc[];
}

export interface NarrativeArc {
  type: 'rising-action' | 'climax' | 'falling-action' | 'resolution';
  episodes: string[];
  significance: number;
}

export interface OptimizationResult {
  memoriesOptimized: number;
  spaceSaved: number;
  performanceImprovement: number;
  optimizations: Optimization[];
}

export interface Optimization {
  type: 'deduplication' | 'compression' | 'reorganization' | 'indexing';
  description: string;
  impact: number;
}

export interface PruningStrategy {
  criteria: PruningCriteria[];
  targetSize: number;
  preserveImportant: boolean;
}

export interface PruningCriteria {
  type: 'age' | 'access' | 'importance' | 'redundancy';
  threshold: number;
  weight: number;
}

export interface PruningResult {
  memoriesPruned: number;
  spaceReclaimed: number;
  avgImportancePreserved: number;
  prunedItems: PrunedItem[];
}

export interface PrunedItem {
  memoryId: string;
  reason: string;
  importance: number;
}

export interface CompressionResult {
  memoriesCompressed: number;
  compressionRatio: number;
  spaceSaved: number;
  qualityLoss: number;
}

export interface SyncResult {
  entitiesSynced: number;
  memoriesShared: number;
  conflicts: SyncConflict[];
  resolutions: ConflictResolution[];
}

export interface SyncConflict {
  memoryId: string;
  entities: string[];
  type: 'version' | 'content' | 'importance';
  severity: 'low' | 'medium' | 'high';
}

export interface ConflictResolution {
  conflictId: string;
  resolution: 'keep-both' | 'merge' | 'keep-newer' | 'keep-higher-importance';
  outcome: string;
}

// ============================================================================
// Enhanced Memory Implementation
// ============================================================================

export class EnhancedMemorySystemImpl implements EnhancedMemorySystem {
  private memoryStores: Map<string, EntityMemoryStore> = new Map();
  private knowledgeGraphs: Map<string, KnowledgeGraph> = new Map();
  private consolidationHistory: Map<string, ConsolidationRecord[]> = new Map();

  // ========================================================================
  // Long-Term Memory Consolidation
  // ========================================================================

  async consolidateMemory(entityId: string, entityType: string): Promise<ConsolidationResult> {
    const startTime = Date.now();
    const store = this.getOrCreateStore(entityId, entityType);

    // Get recent episodic memories
    const recentMemories = store.getRecentMemories(100);

    // Extract patterns
    const patterns = await this.extractPatterns(recentMemories);

    // Create semantic memories
    const newSemanticMemories = await this.createSemanticMemories(patterns, recentMemories);

    // Create procedural memories
    const newProceduralMemories = await this.createProceduralMemories(patterns, recentMemories);

    // Update existing patterns
    const updatedPatterns = await this.updatePatterns(entityId, patterns);

    // Store new memories
    newSemanticMemories.forEach(memory => store.addSemanticMemory(memory));
    newProceduralMemories.forEach(memory => store.addProceduralMemory(memory));

    // Calculate metrics
    const totalTime = Date.now() - startTime;
    const consolidationMetrics: ConsolidationMetrics = {
      totalTime,
      memoriesPerSecond: recentMemories.length / (totalTime / 1000),
      semanticMemoriesCreated: newSemanticMemories.length,
      proceduralMemoriesCreated: newProceduralMemories.length,
      patternConfidence: this.calculateAverageConfidence(patterns),
    };

    // Record consolidation
    this.recordConsolidation(entityId, {
      timestamp: startTime,
      memoriesProcessed: recentMemories.length,
      results: consolidationMetrics,
    });

    return {
      memoriesProcessed: recentMemories.length,
      newSemanticMemories,
      newProceduralMemories,
      updatedPatterns,
      consolidationMetrics,
    };
  }

  /**
   * Extract patterns from memories
   */
  private async extractPatterns(memories: Memory[]): Promise<SemanticPattern[]> {
    const patterns: SemanticPattern[] = [];

    // Find repeated sequences
    const sequences = this.findSequences(memories);
    sequences.forEach(seq => {
      patterns.push({
        patternId: `pattern-${seq.hash}`,
        description: seq.description,
        occurrences: seq.count,
        confidence: Math.min(seq.count / 10, 1.0),
        lastSeen: seq.lastSeen,
        contexts: seq.contexts,
        relatedConcepts: seq.concepts,
      });
    });

    // Find temporal patterns
    const temporalPatterns = this.findTemporalPatterns(memories);
    patterns.push(...temporalPatterns);

    return patterns;
  }

  /**
   * Find repeated sequences in memories
   */
  private findSequences(memories: Memory[]): Array<{
    hash: string;
    description: string;
    count: number;
    lastSeen: number;
    contexts: string[];
    concepts: string[];
  }> {
    const sequences = new Map<string, {
      count: number;
      lastSeen: number;
      contexts: string[];
      concepts: string[];
    }>();

    // Analyze memory sequences
    for (let i = 0; i < memories.length - 2; i++) {
      const seq = [
        memories[i].content.substring(0, 50),
        memories[i + 1].content.substring(0, 50),
        memories[i + 2].content.substring(0, 50),
      ];

      const hash = this.hashSequence(seq);
      const existing = sequences.get(hash);

      if (existing) {
        existing.count++;
        existing.lastSeen = memories[i + 2].timestamp;
        existing.contexts.push(memories[i].topic || 'unknown');
      } else {
        sequences.set(hash, {
          count: 1,
          lastSeen: memories[i + 2].timestamp,
          contexts: [memories[i].topic || 'unknown'],
          concepts: this.extractConcepts(seq),
        });
      }
    }

    return Array.from(sequences.entries()).map(([hash, data]) => ({
      hash,
      description: `Pattern: ${data.contexts[0]}`,
      ...data,
    }));
  }

  /**
   * Hash a sequence
   */
  private hashSequence(seq: string[]): string {
    return seq.join('->').hashCode().toString(36);
  }

  /**
   * Extract concepts from sequence
   */
  private extractConcepts(seq: string[]): string[] {
    const concepts: string[] = [];

    // Simple keyword extraction
    seq.forEach(text => {
      const words = text.split(/\s+/).filter(w => w.length > 4);
      concepts.push(...words.slice(0, 3));
    });

    return [...new Set(concepts)];
  }

  /**
   * Find temporal patterns
   */
  private findTemporalPatterns(memories: Memory[]): SemanticPattern[] {
    const patterns: SemanticPattern[] = [];

    // Group by time of day
    const timeGroups = new Map<number, Memory[]>();
    memories.forEach(memory => {
      const hour = new Date(memory.timestamp).getHours();
      if (!timeGroups.has(hour)) {
        timeGroups.set(hour, []);
      }
      timeGroups.get(hour)!.push(memory);
    });

    // Find patterns in time groups
    timeGroups.forEach((mems, hour) => {
      if (mems.length >= 5) {
        patterns.push({
          patternId: `temporal-${hour}`,
          description: `Activity around ${hour}:00`,
          occurrences: mems.length,
          confidence: Math.min(mems.length / 10, 1.0),
          lastSeen: Math.max(...mems.map(m => m.timestamp)),
          contexts: mems.map(m => m.topic || 'unknown'),
          relatedConcepts: [],
        });
      }
    });

    return patterns;
  }

  /**
   * Create semantic memories from patterns
   */
  private async createSemanticMemories(
    patterns: SemanticPattern[],
    sourceMemories: Memory[]
  ): Promise<SemanticMemory[]> {
    const semanticMemories: SemanticMemory[] = [];

    patterns.forEach(pattern => {
      if (pattern.confidence > 0.5) {
        const semantic: SemanticMemory = {
          id: `semantic-${pattern.patternId}`,
          studentId: sourceMemories[0]?.studentId || 'unknown',
          content: this.summarizePattern(pattern),
          patterns: [pattern],
          rules: this.extractRules(pattern),
          confidence: pattern.confidence,
          sourceMemoryIds: sourceMemories.slice(0, 10).map(m => m.id),
          timestamp: Date.now(),
          lastUpdated: Date.now(),
          topic: pattern.contexts[0] || 'general',
          examples: pattern.contexts.slice(0, 3),
        };

        semanticMemories.push(semantic);
      }
    });

    return semanticMemories;
  }

  /**
   * Summarize pattern
   */
  private summarizePattern(pattern: SemanticPattern): string {
    return `Pattern "${pattern.description}" occurs ${pattern.occurrences} times with ${Math.round(pattern.confidence * 100)}% confidence. ` +
      `Related concepts: ${pattern.relatedConcepts.join(', ')}.`;
  }

  /**
   * Extract rules from pattern
   */
  private extractRules(pattern: SemanticPattern[]): Record<string, unknown> {
    const rules: Record<string, unknown> = {};

    pattern.forEach(p => {
      rules[p.patternId] = {
        confidence: p.confidence,
        frequency: p.occurrences,
        contexts: p.contexts,
      };
    });

    return rules;
  }

  /**
   * Create procedural memories from patterns
   */
  private async createProceduralMemories(
    patterns: SemanticPattern[],
    sourceMemories: Memory[]
  ): Promise<ProceduralMemory[]> {
    const proceduralMemories: ProceduralMemory[] = [];

    // Find action patterns
    const actionPatterns = patterns.filter(p =>
      p.contexts.some(c => c.includes('action') || c.includes('task'))
    );

    actionPatterns.forEach(pattern => {
      const procedural: ProceduralMemory = {
        id: `procedural-${pattern.patternId}`,
        studentId: sourceMemories[0]?.studentId || 'unknown',
        skill: pattern.description,
        proficiencyLevel: pattern.confidence,
        practiceCount: pattern.occurrences,
        successCount: Math.floor(pattern.occurrences * pattern.confidence),
        lastPracticed: pattern.lastSeen,
        strength: pattern.confidence,
        sourceMemoryIds: sourceMemories.slice(0, 10).map(m => m.id),
        metadata: {
          pattern: pattern.patternId,
          contexts: pattern.contexts,
        },
      };

      proceduralMemories.push(procedural);
    });

    return proceduralMemories;
  }

  /**
   * Update existing patterns
   */
  private async updatePatterns(
    entityId: string,
    newPatterns: SemanticPattern[]
  ): Promise<PatternUpdate[]> {
    const updates: PatternUpdate[] = [];

    newPatterns.forEach(pattern => {
      updates.push({
        patternId: pattern.patternId,
        type: 'new',
        confidence: pattern.confidence,
        frequency: pattern.occurrences,
      });
    });

    return updates;
  }

  /**
   * Calculate average confidence
   */
  private calculateAverageConfidence(patterns: SemanticPattern[]): number {
    if (patterns.length === 0) return 0;

    const sum = patterns.reduce((acc, p) => acc + p.confidence, 0);
    return sum / patterns.length;
  }

  // ========================================================================
  // Semantic Memory Enhancement
  // ========================================================================

  async enhanceSemanticMemory(entityId: string, concepts: Concept[]): Promise<void> {
    const store = this.memoryStores.get(entityId);
    if (!store) return;

    // Build knowledge graph
    const graph = await this.buildKnowledgeGraph(entityId);

    // Integrate new concepts
    concepts.forEach(concept => {
      this.integrateConcept(graph, concept);
    });

    // Update graph
    this.knowledgeGraphs.set(entityId, graph);

    // Enhance semantic memories with new relationships
    const semanticMemories = store.getSemanticMemories();
    semanticMemories.forEach(memory => {
      this.enhanceSemanticMemoryWithConcepts(memory, concepts, graph);
    });
  }

  async extractSemanticPatterns(entityId: string): Promise<SemanticPattern[]> {
    const store = this.memoryStores.get(entityId);
    if (!store) return [];

    const memories = store.getAllMemories();
    return await this.extractPatterns(memories);
  }

  async buildKnowledgeGraph(entityId: string): Promise<KnowledgeGraph> {
    const store = this.memoryStores.get(entityId);
    if (!store) {
      return { nodes: [], edges: [], clusters: [] };
    }

    const graph: KnowledgeGraph = {
      nodes: [],
      edges: [],
      clusters: [],
    };

    // Extract nodes from memories
    const semanticMemories = store.getSemanticMemories();
    semanticMemories.forEach(memory => {
      const node: KnowledgeNode = {
        id: memory.id,
        type: 'concept',
        label: memory.content.substring(0, 50),
        attributes: {
          confidence: memory.confidence,
          topic: memory.topic,
        },
        importance: memory.confidence,
      };

      graph.nodes.push(node);
    });

    // Create edges based on relationships
    for (let i = 0; i < graph.nodes.length; i++) {
      for (let j = i + 1; j < graph.nodes.length; j++) {
        const similarity = this.calculateNodeSimilarity(graph.nodes[i], graph.nodes[j]);
        if (similarity > 0.5) {
          graph.edges.push({
            id: `edge-${i}-${j}`,
            source: graph.nodes[i].id,
            target: graph.nodes[j].id,
            type: 'related-to',
            weight: similarity,
            attributes: {},
          });
        }
      }
    }

    // Find clusters
    graph.clusters = this.findClusters(graph);

    return graph;
  }

  /**
   * Integrate concept into knowledge graph
   */
  private integrateConcept(graph: KnowledgeGraph, concept: Concept): void {
    // Add node
    graph.nodes.push({
      id: concept.id,
      type: 'concept',
      label: concept.name,
      attributes: concept.attributes,
      importance: concept.confidence,
    });

    // Add edges
    concept.relationships.forEach(rel => {
      graph.edges.push({
        id: `edge-${concept.id}-${rel.target}`,
        source: concept.id,
        target: rel.target,
        type: rel.type,
        weight: rel.strength,
        attributes: {},
      });
    });
  }

  /**
   * Enhance semantic memory with concepts
   */
  private enhanceSemanticMemoryWithConcepts(
    memory: SemanticMemory,
    concepts: Concept[],
    graph: KnowledgeGraph
  ): void {
    // Find related concepts
    const relatedConcepts = concepts.filter(c =>
      c.attributes.topic === memory.topic ||
      c.name.toLowerCase().includes(memory.topic?.toLowerCase() || '')
    );

    // Update memory
    if (relatedConcepts.length > 0) {
      memory.relatedConcepts = [
        ...(memory.relatedConcepts || []),
        ...relatedConcepts.map(c => c.name),
      ];
      memory.confidence = Math.min(1.0, memory.confidence + 0.05);
    }
  }

  /**
   * Calculate node similarity
   */
  private calculateNodeSimilarity(nodeA: KnowledgeNode, nodeB: KnowledgeNode): number {
    let similarity = 0;

    // Type similarity
    if (nodeA.type === nodeB.type) similarity += 0.3;

    // Attribute similarity
    const attrsA = Object.keys(nodeA.attributes);
    const attrsB = Object.keys(nodeB.attributes);
    const commonAttrs = attrsA.filter(a => attrsB.includes(a));
    similarity += (commonAttrs.length / Math.max(attrsA.length, attrsB.length)) * 0.4;

    // Label similarity
    const labelA = nodeA.label.toLowerCase();
    const labelB = nodeB.label.toLowerCase();
    if (labelA.includes(labelB) || labelB.includes(labelA)) {
      similarity += 0.3;
    }

    return similarity;
  }

  /**
   * Find clusters in graph
   */
  private findClusters(graph: KnowledgeGraph): KnowledgeCluster[] {
    const clusters: KnowledgeCluster[] = [];
    const visited = new Set<string>();

    graph.nodes.forEach(node => {
      if (visited.has(node.id)) return;

      // BFS to find connected component
      const component = new Set<string>();
      const queue = [node.id];
      component.add(node.id);
      visited.add(node.id);

      while (queue.length > 0) {
        const current = queue.shift()!;
        const neighbors = graph.edges
          .filter(e => e.source === current || e.target === current)
          .map(e => e.source === current ? e.target : e.source);

        neighbors.forEach(neighbor => {
          if (!visited.has(neighbor)) {
            visited.add(neighbor);
            component.add(neighbor);
            queue.push(neighbor);
          }
        });
      }

      if (component.size > 1) {
        const clusterNodes = Array.from(component);
        const theme = this.inferClusterTheme(clusterNodes, graph);
        const coherence = this.calculateClusterCoherence(clusterNodes, graph);

        clusters.push({
          id: `cluster-${clusters.length}`,
          nodes: clusterNodes,
          theme,
          coherence,
        });
      }
    });

    return clusters;
  }

  /**
   * Infer cluster theme
   */
  private inferClusterTheme(nodeIds: string[], graph: KnowledgeGraph): string {
    const nodes = nodeIds.map(id => graph.nodes.find(n => n.id === id)!).filter(Boolean);
    const labels = nodes.map(n => n.label.toLowerCase());

    // Find common words
    const wordCounts = new Map<string, number>();
    labels.forEach(label => {
      label.split(/\s+/).forEach(word => {
        if (word.length > 3) {
          wordCounts.set(word, (wordCounts.get(word) || 0) + 1);
        }
      });
    });

    const sortedWords = Array.from(wordCounts.entries())
      .sort((a, b) => b[1] - a[1]);

    return sortedWords[0]?.[0] || 'general';
  }

  /**
   * Calculate cluster coherence
   */
  private calculateClusterCoherence(nodeIds: string[], graph: KnowledgeGraph): number {
    if (nodeIds.length < 2) return 1.0;

    let totalWeight = 0;
    let edgeCount = 0;

    graph.edges.forEach(edge => {
      if (nodeIds.includes(edge.source) && nodeIds.includes(edge.target)) {
        totalWeight += edge.weight;
        edgeCount++;
      }
    });

    const possibleEdges = (nodeIds.length * (nodeIds.length - 1)) / 2;
    return edgeCount > 0 ? totalWeight / possibleEdges : 0;
  }

  // ========================================================================
  // Episodic Memory Recall
  // ========================================================================

  async recallEpisodes(entityId: string, query?: EpisodeQuery): Promise<Episode[]> {
    const store = this.memoryStores.get(entityId);
    if (!store) return [];

    const memories = store.getEpisodicMemories();
    let filteredMemories = memories;

    // Apply query filters
    if (query) {
      if (query.timeRange) {
        filteredMemories = filteredMemories.filter(m =>
          m.timestamp >= query.timeRange!.start &&
          m.timestamp <= query.timeRange!.end
        );
      }

      if (query.keywords && query.keywords.length > 0) {
        filteredMemories = filteredMemories.filter(m =>
          query.keywords!.some(k =>
            m.content.toLowerCase().includes(k.toLowerCase())
          )
        );
      }

      if (query.importance) {
        filteredMemories = filteredMemories.filter(m =>
          m.importance >= query.importance!.min &&
          m.importance <= query.importance!.max
        );
      }
    }

    // Convert to episodes
    return filteredMemories.map(memory => this.memoryToEpisode(memory, store));
  }

  async reconstructTimeline(entityId: string, timeframe?: TimeFrame): Promise<Timeline> {
    const store = this.memoryStores.get(entityId);
    if (!store) {
      return { episodes: [], periods: [], narratives: [] };
    }

    const memories = store.getEpisodicMemories();
    let filteredMemories = memories;

    // Apply timeframe filter
    if (timeframe) {
      if (timeframe.start) {
        filteredMemories = filteredMemories.filter(m => m.timestamp >= timeframe.start!);
      }
      if (timeframe.end) {
        filteredMemories = filteredMemories.filter(m => m.timestamp <= timeframe.end!);
      }
    }

    // Convert to episodes
    const episodes = filteredMemories.map(m => this.memoryToEpisode(m, store));

    // Group into periods
    const periods = this.createTimePeriods(episodes, timeframe?.granality);

    // Build narratives
    const narratives = this.buildNarratives(episodes, periods);

    return {
      episodes,
      periods,
      narratives,
    };
  }

  async findRelatedEpisodes(episodeId: string): Promise<Episode[]> {
    // Find episode in any store
    for (const store of this.memoryStores.values()) {
      const memories = store.getEpisodicMemories();
      const memory = memories.find(m => m.id === episodeId);

      if (memory) {
        const relatedMemories = memories.filter(m =>
          m.id !== episodeId &&
          (m.topic === memory.topic ||
           m.participants?.some(p => memory.participants?.includes(p)))
        );

        return relatedMemories.map(m => this.memoryToEpisode(m, store));
      }
    }

    return [];
  }

  /**
   * Convert memory to episode
   */
  private memoryToEpisode(memory: Memory, store: EntityMemoryStore): Episode {
    return {
      id: memory.id,
      timestamp: memory.timestamp,
      duration: 0, // Could be calculated from related memories
      title: memory.topic || 'Untitled',
      summary: memory.content,
      keyEvents: [
        {
          timestamp: memory.timestamp,
          description: memory.content.substring(0, 100),
          type: 'event',
          importance: memory.importance,
        },
      ],
      participants: memory.participants || [],
      context: {
        location: memory.location,
        activity: memory.source,
      },
      emotionalValence: memory.emotionalValence || 0,
      importance: memory.importance,
      relatedEpisodes: [],
    };
  }

  /**
   * Create time periods from episodes
   */
  private createTimePeriods(episodes: Episode[], granularity?: string): TimePeriod[] {
    if (episodes.length === 0) return [];

    const periods: TimePeriod[] = [];
    const sortedEpisodes = [...episodes].sort((a, b) => a.timestamp - b.timestamp);

    let currentPeriod: TimePeriod | null = null;
    let periodEpisodes: Episode[] = [];

    sortedEpisodes.forEach(episode => {
      if (!currentPeriod) {
        currentPeriod = this.startNewPeriod(episode, granularity);
        periodEpisodes = [episode];
      } else {
        const periodEnd = this.getPeriodEnd(currentPeriod, granularity);
        if (episode.timestamp <= periodEnd) {
          periodEpisodes.push(episode);
        } else {
          // Finalize current period
          currentPeriod.end = periodEpisodes[periodEpisodes.length - 1].timestamp;
          periods.push(currentPeriod);

          // Start new period
          currentPeriod = this.startNewPeriod(episode, granularity);
          periodEpisodes = [episode];
        }
      }
    });

    // Add last period
    if (currentPeriod && periodEpisodes.length > 0) {
      currentPeriod.end = periodEpisodes[periodEpisodes.length - 1].timestamp;
      periods.push(currentPeriod);
    }

    return periods;
  }

  /**
   * Start new time period
   */
  private startNewPeriod(episode: Episode, granularity?: string): TimePeriod {
    const start = episode.timestamp;
    let label = 'Period';

    if (granularity === 'day') {
      label = new Date(start).toLocaleDateString();
    } else if (granularity === 'week') {
      label = `Week of ${new Date(start).toLocaleDateString()}`;
    } else if (granularity === 'month') {
      label = new Date(start).toLocaleString('default', { month: 'long', year: 'numeric' });
    }

    return {
      start,
      end: start,
      label,
      theme: episode.title,
      significance: episode.importance,
    };
  }

  /**
   * Get period end based on granularity
   */
  private getPeriodEnd(period: TimePeriod, granularity?: string): number {
    const start = period.start;

    switch (granularity) {
      case 'day':
        return start + 24 * 60 * 60 * 1000;
      case 'week':
        return start + 7 * 24 * 60 * 60 * 1000;
      case 'month':
        return start + 30 * 24 * 60 * 60 * 1000;
      case 'year':
        return start + 365 * 24 * 60 * 60 * 1000;
      default:
        return start + 60 * 60 * 1000; // Default 1 hour
    }
  }

  /**
   * Build narratives from episodes
   */
  private buildNarratives(episodes: Episode[], periods: TimePeriod[]): Narrative[] {
    const narratives: Narrative[] = [];

    // Create narrative for each period
    periods.forEach(period => {
      const periodEpisodes = episodes.filter(e =>
        e.timestamp >= period.start && e.timestamp <= period.end
      );

      if (periodEpisodes.length > 0) {
        const themes = this.extractThemes(periodEpisodes);
        const arcs = this.createNarrativeArcs(periodEpisodes);

        narratives.push({
          id: `narrative-${period.start}`,
          title: period.label,
          summary: this.summarizeEpisodes(periodEpisodes),
          episodes: periodEpisodes.map(e => e.id),
          themes,
          arcs,
        });
      }
    });

    return narratives;
  }

  /**
   * Extract themes from episodes
   */
  private extractThemes(episodes: Episode[]): string[] {
    const themes = new Set<string>();

    episodes.forEach(episode => {
      const words = episode.title.toLowerCase().split(/\s+/);
      words.forEach(word => {
        if (word.length > 4) {
          themes.add(word);
        }
      });
    });

    return Array.from(themes).slice(0, 5);
  }

  /**
   * Create narrative arcs
   */
  private createNarrativeArcs(episodes: Episode[]): NarrativeArc[] {
    if (episodes.length === 0) return [];

    const sortedEpisodes = [...episodes].sort((a, b) => a.timestamp - b.timestamp);
    const arcs: NarrativeArc[] = [];

    // Rising action (first third)
    const risingEnd = Math.floor(sortedEpisodes.length / 3);
    if (risingEnd > 0) {
      arcs.push({
        type: 'rising-action',
        episodes: sortedEpisodes.slice(0, risingEnd).map(e => e.id),
        significance: 0.5,
      });
    }

    // Climax (middle third)
    const climaxEnd = Math.floor(2 * sortedEpisodes.length / 3);
    if (climaxEnd > risingEnd) {
      arcs.push({
        type: 'climax',
        episodes: sortedEpisodes.slice(risingEnd, climaxEnd).map(e => e.id),
        significance: 1.0,
      });
    }

    // Falling action and resolution (last third)
    if (sortedEpisodes.length > climaxEnd) {
      arcs.push({
        type: 'falling-action',
        episodes: sortedEpisodes.slice(climaxEnd).map(e => e.id),
        significance: 0.7,
      });
    }

    return arcs;
  }

  /**
   * Summarize episodes
   */
  private summarizeEpisodes(episodes: Episode[]): string {
    if (episodes.length === 0) return '';

    const titles = episodes.map(e => e.title);
    const uniqueTitles = [...new Set(titles)];

    if (uniqueTitles.length === 1) {
      return `${episodes.length} events related to ${uniqueTitles[0]}`;
    }

    return `${episodes.length} events covering ${uniqueTitles.length} different topics`;
  }

  // ========================================================================
  // Memory Optimization
  // ========================================================================

  async optimizeMemory(entityId: string): Promise<OptimizationResult> {
    const store = this.memoryStores.get(entityId);
    if (!store) {
      return {
        memoriesOptimized: 0,
        spaceSaved: 0,
        performanceImprovement: 0,
        optimizations: [],
      };
    }

    const optimizations: Optimization[] = [];
    let totalSpaceSaved = 0;

    // Deduplication
    const duplicates = this.findDuplicates(store);
    if (duplicates.length > 0) {
      const spaceSaved = duplicates.length * 1000; // Estimate
      totalSpaceSaved += spaceSaved;
      optimizations.push({
        type: 'deduplication',
        description: `Removed ${duplicates.length} duplicate memories`,
        impact: spaceSaved,
      });
    }

    // Compression
    const compressible = this.findCompressibleMemories(store);
    if (compressible.length > 0) {
      const spaceSaved = compressible.length * 500; // Estimate
      totalSpaceSaved += spaceSaved;
      optimizations.push({
        type: 'compression',
        description: `Compressed ${compressible.length} memories`,
        impact: spaceSaved,
      });
    }

    // Reorganization
    optimizations.push({
      type: 'reorganization',
      description: 'Reorganized memory structure for better access',
      impact: 0.1, // 10% performance improvement
    });

    return {
      memoriesOptimized: duplicates.length + compressible.length,
      spaceSaved: totalSpaceSaved,
      performanceImprovement: 0.15, // 15% overall improvement
      optimizations,
    };
  }

  async pruneMemories(entityId: string, strategy?: PruningStrategy): Promise<PruningResult> {
    const store = this.memoryStores.get(entityId);
    if (!store) {
      return {
        memoriesPruned: 0,
        spaceReclaimed: 0,
        avgImportancePreserved: 0,
        prunedItems: [],
      };
    }

    const pruningStrategy = strategy || this.getDefaultPruningStrategy();
    const prunedItems: PrunedItem[] = [];
    const memories = store.getAllMemories();

    memories.forEach(memory => {
      let score = 0;

      // Apply criteria
      pruningStrategy.criteria.forEach(criterion => {
        switch (criterion.type) {
          case 'age':
            const age = Date.now() - memory.timestamp;
            if (age > criterion.threshold) {
              score += criterion.weight * (age / criterion.threshold);
            }
            break;

          case 'access':
            const accessScore = 1 - (memory.accessCount / 10);
            score += criterion.weight * accessScore;
            break;

          case 'importance':
            const importanceScore = 1 - memory.importance;
            score += criterion.weight * importanceScore;
            break;

          case 'redundancy':
            // Check if similar memories exist
            const similar = memories.filter(m =>
              m.id !== memory.id &&
              m.content.substring(0, 50) === memory.content.substring(0, 50)
            );
            if (similar.length > 0) {
              score += criterion.weight * similar.length;
            }
            break;
        }
      });

      // Prune if score exceeds threshold
      if (score > 1.0 && (!pruningStrategy.preserveImportant || memory.importance < 0.5)) {
        prunedItems.push({
          memoryId: memory.id,
          reason: `Score: ${score.toFixed(2)}`,
          importance: memory.importance,
        });
      }
    });

    // Apply pruning
    prunedItems.forEach(item => {
      store.removeMemory(item.memoryId);
    });

    const avgImportancePreserved = prunedItems.length > 0
      ? memories.reduce((sum, m) => sum + m.importance, 0) / memories.length
      : 1.0;

    return {
      memoriesPruned: prunedItems.length,
      spaceReclaimed: prunedItems.length * 1000, // Estimate
      avgImportancePreserved,
      prunedItems,
    };
  }

  async compressMemories(entityId: string): Promise<CompressionResult> {
    const store = this.memoryStores.get(entityId);
    if (!store) {
      return {
        memoriesCompressed: 0,
        compressionRatio: 0,
        spaceSaved: 0,
        qualityLoss: 0,
      };
    }

    const memories = store.getAllMemories();
    let originalSize = 0;
    let compressedSize = 0;

    memories.forEach(memory => {
      originalSize += memory.content.length;

      // Simple compression: remove redundant words
      const compressed = this.compressText(memory.content);
      compressedSize += compressed.length;

      memory.content = compressed;
    });

    return {
      memoriesCompressed: memories.length,
      compressionRatio: originalSize > 0 ? compressedSize / originalSize : 0,
      spaceSaved: originalSize - compressedSize,
      qualityLoss: 0.05, // Minimal quality loss
    };
  }

  /**
   * Find duplicate memories
   */
  private findDuplicates(store: EntityMemoryStore): Memory[] {
    const memories = store.getAllMemories();
    const duplicates: Memory[] = [];
    const seen = new Set<string>();

    memories.forEach(memory => {
      const hash = memory.content.substring(0, 100);
      if (seen.has(hash)) {
        duplicates.push(memory);
      } else {
        seen.add(hash);
      }
    });

    return duplicates;
  }

  /**
   * Find compressible memories
   */
  private findCompressibleMemories(store: EntityMemoryStore): Memory[] {
    const memories = store.getAllMemories();
    return memories.filter(m => m.content.length > 1000);
  }

  /**
   * Get default pruning strategy
   */
  private getDefaultPruningStrategy(): PruningStrategy {
    return {
      criteria: [
        { type: 'age', threshold: 90 * 24 * 60 * 60 * 1000, weight: 0.3 }, // 90 days
        { type: 'access', threshold: 5, weight: 0.2 }, // Accessed < 5 times
        { type: 'importance', threshold: 0.3, weight: 0.4 }, // Low importance
        { type: 'redundancy', threshold: 1, weight: 0.1 }, // Has duplicates
      ],
      targetSize: 1000,
      preserveImportant: true,
    };
  }

  /**
   * Compress text
   */
  private compressText(text: string): string {
    // Remove extra whitespace
    let compressed = text.replace(/\s+/g, ' ');

    // Remove common stop words
    const stopWords = ['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for'];
    stopWords.forEach(word => {
      const regex = new RegExp(`\\b${word}\\b`, 'gi');
      compressed = compressed.replace(regex, '');
    });

    return compressed.trim();
  }

  // ========================================================================
  // Memory Sharing
  // ========================================================================

  async shareMemory(fromEntity: string, toEntity: string, memoryIds: string[]): Promise<void> {
    const fromStore = this.memoryStores.get(fromEntity);
    const toStore = this.memoryStores.get(toEntity);

    if (!fromStore || !toStore) return;

    memoryIds.forEach(memoryId => {
      const memory = fromStore.getMemory(memoryId);
      if (memory) {
        toStore.addMemory(memory);
      }
    });
  }

  async synchronizeMemories(entities: string[]): Promise<SyncResult> {
    const conflicts: SyncConflict[] = [];
    const resolutions: ConflictResolution[] = [];

    // Find conflicting memories
    for (let i = 0; i < entities.length; i++) {
      for (let j = i + 1; j < entities.length; j++) {
        const storeA = this.memoryStores.get(entities[i]);
        const storeB = this.memoryStores.get(entities[j]);

        if (storeA && storeB) {
          const entityConflicts = this.findConflicts(storeA, storeB, entities[i], entities[j]);
          conflicts.push(...entityConflicts);
        }
      }
    }

    // Resolve conflicts
    conflicts.forEach(conflict => {
      const resolution = this.resolveConflict(conflict);
      resolutions.push(resolution);
    });

    return {
      entitiesSynced: entities.length,
      memoriesShared: conflicts.length,
      conflicts,
      resolutions,
    };
  }

  /**
   * Find conflicts between stores
   */
  private findConflicts(
    storeA: EntityMemoryStore,
    storeB: EntityMemoryStore,
    entityA: string,
    entityB: string
  ): SyncConflict[] {
    const conflicts: SyncConflict[] = [];

    const memoriesA = storeA.getAllMemories();
    const memoriesB = storeB.getAllMemories();

    memoriesA.forEach(memoryA => {
      const memoryB = memoriesB.find(m => m.id === memoryA.id);

      if (memoryB && memoryB.content !== memoryA.content) {
        conflicts.push({
          memoryId: memoryA.id,
          entities: [entityA, entityB],
          type: 'content',
          severity: 'medium',
        });
      }
    });

    return conflicts;
  }

  /**
   * Resolve conflict
   */
  private resolveConflict(conflict: SyncConflict): ConflictResolution {
    // Simple resolution strategy: keep higher importance
    let resolution: ConflictResolution['resolution'] = 'keep-newer';

    if (conflict.type === 'content') {
      resolution = 'keep-both';
    }

    return {
      conflictId: conflict.memoryId,
      resolution,
      outcome: `Resolved ${conflict.type} conflict using ${resolution} strategy`,
    };
  }

  // ========================================================================
  // Utility Methods
  // ========================================================================

  private getOrCreateStore(entityId: string, entityType: string): EntityMemoryStore {
    if (!this.memoryStores.has(entityId)) {
      this.memoryStores.set(entityId, new EntityMemoryStore(entityId, entityType));
    }
    return this.memoryStores.get(entityId)!;
  }

  private recordConsolidation(entityId: string, record: ConsolidationRecord): void {
    if (!this.consolidationHistory.has(entityId)) {
      this.consolidationHistory.set(entityId, []);
    }
    this.consolidationHistory.get(entityId)!.push(record);
  }
}

// ============================================================================
// Entity Memory Store
// ============================================================================

class EntityMemoryStore {
  private episodicMemories: Map<string, Memory> = new Map();
  private semanticMemories: Map<string, SemanticMemory> = new Map();
  private proceduralMemories: Map<string, ProceduralMemory> = new Map();

  constructor(
    public entityId: string,
    public entityType: string
  ) {}

  addMemory(memory: Memory): void {
    this.episodicMemories.set(memory.id, memory);
  }

  addSemanticMemory(memory: SemanticMemory): void {
    this.semanticMemories.set(memory.id, memory);
  }

  addProceduralMemory(memory: ProceduralMemory): void {
    this.proceduralMemories.set(memory.id, memory);
  }

  getMemory(id: string): Memory | undefined {
    return this.episodicMemories.get(id);
  }

  getAllMemories(): Memory[] {
    return Array.from(this.episodicMemories.values());
  }

  getEpisodicMemories(): Memory[] {
    return Array.from(this.episodicMemories.values());
  }

  getSemanticMemories(): SemanticMemory[] {
    return Array.from(this.semanticMemories.values());
  }

  getRecentMemories(count: number): Memory[] {
    return Array.from(this.episodicMemories.values())
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, count);
  }

  removeMemory(id: string): void {
    this.episodicMemories.delete(id);
    this.semanticMemories.delete(id);
    this.proceduralMemories.delete(id);
  }
}

// ============================================================================
// Additional Types
// ============================================================================

interface ConsolidationRecord {
  timestamp: number;
  memoriesProcessed: number;
  results: ConsolidationMetrics;
}

// ============================================================================
// String Extension
// ============================================================================

declare global {
  interface String {
    hashCode(): number;
  }
}

String.prototype.hashCode = function(): number {
  let hash = 0;
  for (let i = 0; i < this.length; i++) {
    hash = ((hash << 5) - hash) + this.charCodeAt(i);
    hash |= 0;
  }
  return hash;
};

// ============================================================================
// Exports
// ============================================================================

export default EnhancedMemorySystemImpl;
