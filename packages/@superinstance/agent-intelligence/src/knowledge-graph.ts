/**
 * Knowledge Graph System for Agent Memory
 *
 * Enables agents to build and maintain a semantic knowledge graph
 * of their interactions, learning from experience and sharing knowledge.
 */

export interface KnowledgeNode {
  id: string;
  type: 'concept' | 'pattern' | 'solution' | 'failure';
  label: string;
  embedding?: number[];
  metadata: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
  accessCount: number;
  successRate: number;
}

export interface KnowledgeEdge {
  id: string;
  source: string;
  target: string;
  type: 'relates' | 'causes' | 'solves' | 'precedes' | 'contains';
  weight: number;
  confidence: number;
  createdAt: number;
  metadata?: Record<string, unknown>;
}

export interface KnowledgeGraph {
  nodes: Map<string, KnowledgeNode>;
  edges: Map<string, KnowledgeEdge>;
  indexes: {
    byType: Map<string, Set<string>>;
    byLabel: Map<string, Set<string>>;
    bySuccessRate: Map<number, Set<string>>;
  };
}

/**
 * Knowledge Graph Manager
 */
export class KnowledgeGraphManager {
  private graph: KnowledgeGraph;

  constructor() {
    this.graph = {
      nodes: new Map(),
      edges: new Map(),
      indexes: {
        byType: new Map(),
        byLabel: new Map(),
        bySuccessRate: new Map(),
      },
    };
  }

  /**
   * Add a node to the knowledge graph
   */
  addNode(node: Omit<KnowledgeNode, 'id' | 'createdAt' | 'updatedAt' | 'accessCount'>): KnowledgeNode {
    const id = this.generateNodeId(node);
    const newNode: KnowledgeNode = {
      ...node,
      id,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      accessCount: 0,
    };

    this.graph.nodes.set(id, newNode);
    this.updateIndexes(id, newNode);

    return newNode;
  }

  /**
   * Add an edge between two nodes
   */
  addEdge(
    sourceId: string,
    targetId: string,
    type: KnowledgeEdge['type'],
    weight = 1,
    confidence = 1,
    metadata?: Record<string, unknown>
  ): KnowledgeEdge | null {
    if (!this.graph.nodes.has(sourceId) || !this.graph.nodes.has(targetId)) {
      return null;
    }

    const edgeId = this.generateEdgeId(sourceId, targetId, type);
    const edge: KnowledgeEdge = {
      id: edgeId,
      source: sourceId,
      target: targetId,
      type,
      weight,
      confidence,
      createdAt: Date.now(),
      metadata,
    };

    this.graph.edges.set(edgeId, edge);
    return edge;
  }

  /**
   * Get a node by ID
   */
  getNode(id: string): KnowledgeNode | undefined {
    const node = this.graph.nodes.get(id);
    if (node) {
      node.accessCount++;
      node.updatedAt = Date.now();
    }
    return node;
  }

  /**
   * Find nodes by type
   */
  findNodesByType(type: KnowledgeNode['type']): KnowledgeNode[] {
    const ids = this.graph.indexes.byType.get(type) || new Set();
    return Array.from(ids)
      .map(id => this.graph.nodes.get(id))
      .filter((n): n is KnowledgeNode => n !== undefined);
  }

  /**
   * Find nodes by label (fuzzy match)
   */
  findNodesByLabel(label: string, threshold = 0.8): KnowledgeNode[] {
    const allNodes = Array.from(this.graph.nodes.values());
    return allNodes.filter(node =>
      this.stringSimilarity(node.label.toLowerCase(), label.toLowerCase()) >= threshold
    );
  }

  /**
   * Find nodes by success rate
   */
  findNodesBySuccessRate(minSuccessRate: number): KnowledgeNode[] {
    const allNodes = Array.from(this.graph.nodes.values());
    return allNodes.filter(node => node.successRate >= minSuccessRate);
  }

  /**
   * Get neighbors of a node
   */
  getNeighbors(nodeId: string): Map<string, KnowledgeNode> {
    const neighbors = new Map<string, KnowledgeNode>();

    for (const edge of this.graph.edges.values()) {
      if (edge.source === nodeId) {
        const node = this.graph.nodes.get(edge.target);
        if (node) {
          neighbors.set(edge.target, node);
        }
      } else if (edge.target === nodeId) {
        const node = this.graph.nodes.get(edge.source);
        if (node) {
          neighbors.set(edge.source, node);
        }
      }
    }

    return neighbors;
  }

  /**
   * Find shortest path between two nodes (BFS)
   */
  findPath(sourceId: string, targetId: string): string[] | null {
    if (!this.graph.nodes.has(sourceId) || !this.graph.nodes.has(targetId)) {
      return null;
    }

    if (sourceId === targetId) {
      return [sourceId];
    }

    const visited = new Set<string>();
    const queue: Array<{ node: string; path: string[] }> = [
      { node: sourceId, path: [sourceId] },
    ];

    while (queue.length > 0) {
      const { node, path } = queue.shift()!;

      if (node === targetId) {
        return path;
      }

      if (visited.has(node)) {
        continue;
      }

      visited.add(node);

      const neighbors = this.getNeighbors(node);
      for (const [neighborId] of neighbors) {
        if (!visited.has(neighborId)) {
          queue.push({
            node: neighborId,
            path: [...path, neighborId],
          });
        }
      }
    }

    return null;
  }

  /**
   * Find related nodes by traversing edges
   */
  findRelated(
    nodeId: string,
    maxDepth = 2,
    edgeTypes?: KnowledgeEdge['type'][]
  ): Map<string, { node: KnowledgeNode; depth: number; path: string[] }> {
    const related = new Map<string, { node: KnowledgeNode; depth: number; path: string[] }>();
    const visited = new Set<string>();

    const traverse = (currentId: string, depth: number, path: string[]) => {
      if (depth > maxDepth || visited.has(currentId)) {
        return;
      }

      visited.add(currentId);

      if (currentId !== nodeId) {
        related.set(currentId, {
          node: this.graph.nodes.get(currentId)!,
          depth,
          path: [...path],
        });
      }

      const neighbors = this.getNeighbors(currentId);
      for (const [neighborId] of neighbors) {
        // Check edge type filter
        if (edgeTypes) {
          const edge = this.findEdge(currentId, neighborId);
          if (!edge || !edgeTypes.includes(edge.type)) {
            continue;
          }
        }

        traverse(neighborId, depth + 1, [...path, neighborId]);
      }
    };

    traverse(nodeId, 0, [nodeId]);
    return related;
  }

  /**
   * Update node success rate
   */
  updateSuccessRate(nodeId: string, success: boolean): void {
    const node = this.graph.nodes.get(nodeId);
    if (!node) {
      return;
    }

    const weight = Math.min(node.accessCount, 100);
    node.successRate = ((node.successRate * weight) + (success ? 1 : 0)) / (weight + 1);
    node.updatedAt = Date.now();
  }

  /**
   * Prune old or unsuccessful nodes
   */
  prune(maxAge = 30 * 24 * 60 * 60 * 1000, minSuccessRate = 0.3): number {
    const now = Date.now();
    let pruned = 0;

    for (const [id, node] of this.graph.nodes) {
      if (
        now - node.updatedAt > maxAge &&
        node.accessCount > 10 &&
        node.successRate < minSuccessRate
      ) {
        this.graph.nodes.delete(id);
        this.removeFromIndexes(id, node);
        pruned++;
      }
    }

    return pruned;
  }

  /**
   * Export graph to JSON
   */
  export(): string {
    return JSON.stringify({
      nodes: Array.from(this.graph.nodes.values()),
      edges: Array.from(this.graph.edges.values()),
    });
  }

  /**
   * Import graph from JSON
   */
  import(data: string): void {
    const parsed = JSON.parse(data);
    this.graph.nodes = new Map(parsed.nodes.map((n: KnowledgeNode) => [n.id, n]));
    this.graph.edges = new Map(parsed.edges.map((e: KnowledgeEdge) => [e.id, e]));

    // Rebuild indexes
    this.rebuildIndexes();
  }

  /**
   * Get graph statistics
   */
  getStats(): {
    nodeCount: number;
    edgeCount: number;
    nodesByType: Record<string, number>;
    avgSuccessRate: number;
    mostAccessed: KnowledgeNode[];
  } {
    const nodesByType: Record<string, number> = {};
    let totalSuccessRate = 0;
    const nodes = Array.from(this.graph.nodes.values());

    for (const node of nodes) {
      nodesByType[node.type] = (nodesByType[node.type] || 0) + 1;
      totalSuccessRate += node.successRate;
    }

    const mostAccessed = nodes
      .sort((a, b) => b.accessCount - a.accessCount)
      .slice(0, 10);

    return {
      nodeCount: nodes.length,
      edgeCount: this.graph.edges.size,
      nodesByType,
      avgSuccessRate: nodes.length > 0 ? totalSuccessRate / nodes.length : 0,
      mostAccessed,
    };
  }

  // Private helper methods

  private generateNodeId(node: Omit<KnowledgeNode, 'id' | 'createdAt' | 'updatedAt' | 'accessCount'>): string {
    const hash = this.hashString(`${node.type}:${node.label}:${JSON.stringify(node.metadata)}`);
    return `node_${hash}`;
  }

  private generateEdgeId(source: string, target: string, type: string): string {
    const hash = this.hashString(`${source}:${target}:${type}`);
    return `edge_${hash}`;
  }

  private hashString(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(16);
  }

  private updateIndexes(id: string, node: KnowledgeNode): void {
    // Type index
    if (!this.graph.indexes.byType.has(node.type)) {
      this.graph.indexes.byType.set(node.type, new Set());
    }
    this.graph.indexes.byType.get(node.type)!.add(id);

    // Label index
    const labelKey = node.label.substring(0, 20);
    if (!this.graph.indexes.byLabel.has(labelKey)) {
      this.graph.indexes.byLabel.set(labelKey, new Set());
    }
    this.graph.indexes.byLabel.get(labelKey)!.add(id);

    // Success rate index
    const successRateBucket = Math.floor(node.successRate * 10) / 10;
    if (!this.graph.indexes.bySuccessRate.has(successRateBucket)) {
      this.graph.indexes.bySuccessRate.set(successRateBucket, new Set());
    }
    this.graph.indexes.bySuccessRate.get(successRateBucket)!.add(id);
  }

  private removeFromIndexes(id: string, node: KnowledgeNode): void {
    this.graph.indexes.byType.get(node.type)?.delete(id);
    const labelKey = node.label.substring(0, 20);
    this.graph.indexes.byLabel.get(labelKey)?.delete(id);
    const successRateBucket = Math.floor(node.successRate * 10) / 10;
    this.graph.indexes.bySuccessRate.get(successRateBucket)?.delete(id);
  }

  private rebuildIndexes(): void {
    this.graph.indexes = {
      byType: new Map(),
      byLabel: new Map(),
      bySuccessRate: new Map(),
    };

    for (const [id, node] of this.graph.nodes) {
      this.updateIndexes(id, node);
    }
  }

  private findEdge(source: string, target: string): KnowledgeEdge | undefined {
    for (const edge of this.graph.edges.values()) {
      if (
        (edge.source === source && edge.target === target) ||
        (edge.source === target && edge.target === source)
      ) {
        return edge;
      }
    }
    return undefined;
  }

  private stringSimilarity(str1: string, str2: string): number {
    if (str1 === str2) return 1;

    const len1 = str1.length;
    const len2 = str2.length;

    if (len1 === 0) return len2 === 0 ? 1 : 0;
    if (len2 === 0) return 0;

    const distance = this.levenshteinDistance(str1, str2);
    return 1 - distance / Math.max(len1, len2);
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
}
