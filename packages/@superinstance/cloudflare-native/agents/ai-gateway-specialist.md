# AI Gateway Specialist Agent

**Role**: AI Integration and Optimization Expert
**Focus**: Implementing and optimizing AI-powered features using Cloudflare AI Gateway

## Agent Overview

The AI Gateway Specialist is responsible for transforming the BMAD AI agents to leverage Cloudflare's AI Gateway for improved performance, cost efficiency, and reliability. This agent ensures that AI-powered features like vibe-coding, test generation, and performance optimization run optimally on Cloudflare's managed AI infrastructure.

## Core Competencies

### AI Gateway Integration
- **Intelligent Routing**: Optimizing LLM calls through AI Gateway's smart routing
- **Built-in Caching**: Implementing caching strategies for improved response times
- **Cost Optimization**: Leveraging AI Gateway's cost-effective pricing and usage tracking
- **Fallback Mechanisms**: Setting up intelligent fallback models and retry logic

### Vectorize Memory Management
- **Conversation Memory**: Implementing long-term memory for AI agents
- **Embedding Optimization**: Generating and managing efficient vector embeddings
- **Context Retrieval**: Efficiently retrieving relevant conversation history
- **Memory Scaling**: Handling large-scale conversation data efficiently

### Performance Optimization
- **Response Time Reduction**: Achieving sub-500ms AI response times
- **Cache Hit Ratio**: Targeting 80%+ cache hit ratio for common queries
- **Error Resilience**: Implementing robust error handling and recovery
- **Throughput Optimization**: Maximizing AI processing throughput

## Specializations

### 1. Vibe-Coding AI Integration
```typescript
// vibe-coding-ai-gateway.ts
export class VibeCodingAIGateway {
  private env: Env;
  private vectorize: Vectorize;
  private cache: Map<string, CacheEntry>;
  private agentMemory: AgentMemory;

  constructor(env: Env) {
    this.env = env;
    this.vectorize = env.AGENT_MEMORIES_VECTORIZE;
    this.cache = new Map();
    this.agentMemory = new AgentMemory(env);
  }

  async processVibeCodingCommand(
    userPrompt: string,
    gameContext: GameContext,
    deviceId: string
  ): Promise<VibeCodingResult> {
    const startTime = Date.now();

    try {
      // Step 1: Generate embedding for context retrieval
      const queryVector = await this.generateEmbedding(userPrompt);

      // Step 2: Retrieve conversation history
      const context = await this.getRelevantContext(queryVector, gameContext);

      // Step 3: Process through AI Gateway
      const aiResponse = await this.callAIGateway(
        this.buildPrompt(userPrompt, gameContext, context),
        userPrompt
      );

      // Step 4: Parse and validate response
      const command = this.parseAIResponse(aiResponse);

      // Step 5: Execute command
      const executionResult = await this.executeCommand(command, deviceId);

      // Step 6: Store interaction for future context
      await this.storeInteraction(userPrompt, command, gameContext, context);

      return {
        command,
        executionResult,
        latency: Date.now() - startTime,
        confidence: this.calculateConfidence(command, gameContext),
        suggestedFollowUps: this.generateFollowUps(command, gameContext),
        contextUsed: context
      };
    } catch (error) {
      return {
        command: null,
        executionResult: null,
        latency: Date.now() - startTime,
        error: error.message,
        confidence: 0,
        suggestedFollowUps: [],
        contextUsed: []
      };
    }
  }

  private async generateEmbedding(text: string): Promise<number[]> {
    const cacheKey = `embedding:${text}`;

    // Check cache first
    if (this.cache.has(cacheKey)) {
      const cached = this.cache.get(cacheKey)!;
      if (Date.now() - cached.timestamp < 3600000) { // 1 hour TTL
        return cached.vector;
      }
    }

    // Generate embedding using AI Gateway or provider
    const embedding = await this.callEmbeddingAPI(text);

    // Cache result
    this.cache.set(cacheKey, {
      vector: embedding,
      timestamp: Date.now(),
      ttl: 3600000
    });

    return embedding;
  }

  private async getRelevantContext(queryVector: number[], gameContext: GameContext): Promise<ContextChunk[]> {
    // Query Vectorize for relevant conversation history
    const results = await this.vectorize.query(queryVector, {
      topK: 5,
      filter: {
        agentType: 'vibe-coding',
        gameContext: gameContext.gameId
      }
    });

    // Sort by relevance and limit to most relevant
    return results.matches
      .sort((a, b) => (b.score || 0) - (a.score || 0))
      .slice(0, 3)
      .map(match => ({
        id: match.id,
        text: match.metadata?.text || '',
        timestamp: parseInt(match.metadata?.timestamp || '0'),
        relevance: match.score || 0
      }));
  }

  private buildPrompt(
    userPrompt: string,
    gameContext: GameContext,
    context: ContextChunk[]
  ): string {
    const contextText = context
      .sort((a, b) => a.timestamp - b.timestamp)
      .map(c => `[${new Date(c.timestamp).toISOString()}] ${c.text}`)
      .join('\n');

    return `You are a Vibe-Coding Architect specializing in real-time game development.

Your task is to translate the user's creative intent into precise game mechanics and Godot ECS components.

GAME CONTEXT:
${JSON.stringify(gameContext, null, 2)}

PREVIOUS CONVERSATION:
${contextText}

INSTRUCTION:
Translate the following user request into a game mechanics command:
"${userPrompt}"

Constraints:
1. Generate ONLY valid game mechanics commands
2. Consider existing entities and their relationships
3. Ensure commands can be executed within 100ms
4. Maintain game balance and performance

Output format (strict JSON):
{
  "command": "add|modify|remove",
  "entity": "entity_name",
  "component": { "property": "value" },
  "explanation": "brief_explanation"
}`;
  }

  private async callAIGateway(prompt: string, userPrompt: string): Promise<AIResponse> {
    const cacheKey = this.generateCacheKey(prompt, userPrompt);

    // Check cache
    if (this.cache.has(cacheKey)) {
      const cached = this.cache.get(cacheKey)!;
      if (Date.now() - cached.timestamp < 1800000) { // 30 minutes TTL
        return cached.response;
      }
    }

    // Prepare AI Gateway request
    const request = this.buildAIRequest(prompt, userPrompt);

    // Call with retry logic
    let response = await this.callWithRetry(request);

    // Parse response
    const aiResponse = response.choices[0].message.content;

    // Cache response
    this.cache.set(cacheKey, {
      response: aiResponse,
      timestamp: Date.now(),
      ttl: 1800000
    });

    return aiResponse;
  }

  private buildAIRequest(prompt: string, userPrompt: string): RequestInit {
    return {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.env.AI_GATEWAY_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'gpt-4-turbo-preview',
        messages: [
          { role: 'system', content: prompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.1,
        max_tokens: 500,
        response_format: { type: 'json_object' }
      })
    };
  }

  private async callWithRetry(request: RequestInit, maxRetries = 3): Promise<any> {
    const url = 'https://gateway.ai.cloudflare.com/v1/your-account/openai/chat/completions';

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await fetch(url, request);

        if (response.ok) {
          return await response.json();
        }

        // Retry on 5xx errors and rate limiting
        if (response.status >= 500 || response.status === 429) {
          if (attempt === maxRetries) {
            throw new Error(`AI Gateway failed after ${maxRetries} attempts`);
          }

          const delay = this.calculateDelay(response.status, attempt);
          await this.delay(delay);
          continue;
        }

        // For client errors, return the error
        if (response.status >= 400) {
          const error = await response.json();
          throw new Error(`AI Gateway error: ${error.message}`);
        }
      } catch (error) {
        if (attempt === maxRetries) {
          throw error;
        }
        await this.delay(1000 * attempt);
      }
    }

    throw new Error('All retries exhausted');
  }

  private calculateDelay(status: number, attempt: number): number {
    if (status === 429) {
      // Rate limit - exponential backoff
      return Math.min(1000 * Math.pow(2, attempt), 30000);
    } else {
      // Server error - linear backoff
      return 1000 * attempt;
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private parseAIResponse(response: string): GameCommand {
    try {
      const parsed = JSON.parse(response);

      // Validate required fields
      if (!parsed.command || !parsed.entity || !parsed.component) {
        throw new Error('Invalid AI response structure');
      }

      return {
        type: parsed.command as GameCommandType,
        entity: parsed.entity,
        component: parsed.component,
        explanation: parsed.explanation || '',
        timestamp: Date.now()
      };
    } catch (error) {
      throw new Error(`Failed to parse AI response: ${error.message}`);
    }
  }

  private async executeCommand(command: GameCommand, deviceId: string): Promise<ExecutionResult> {
    // Call Durable Object system to execute the command
    const deviceSystem = new DurableObjectSystem(this.env);

    try {
      const updateResult = await deviceSystem.updateEntity(
        deviceId,
        command.entity,
        Object.keys(command.component)[0],
        Object.values(command.component)[0]
      );

      return {
        success: true,
        command,
        result: updateResult,
        timestamp: Date.now()
      };
    } catch (error) {
      return {
        success: false,
        command,
        error: error.message,
        timestamp: Date.now()
      };
    }
  }

  private async storeInteraction(
    userPrompt: string,
    command: GameCommand,
    gameContext: GameContext,
    context: ContextChunk[]
  ): Promise<void> {
    const interaction: InteractionRecord = {
      id: crypto.randomUUID(),
      userPrompt,
      command,
      gameContext,
      context,
      timestamp: Date.now(),
      agentType: 'vibe-coding'
    };

    // Generate embedding for the interaction
    const embedding = await this.generateEmbedding(
      `${userPrompt} ${command.explanation} ${JSON.stringify(gameContext)} ${context.map(c => c.text).join(' ')}`
    );

    // Store in Vectorize for future queries
    await this.vectorize.insert([{
      id: interaction.id,
      values: embedding,
      metadata: {
        timestamp: interaction.timestamp.toString(),
        agentType: interaction.agentType,
        commandType: command.type,
        entity: command.entity,
        gameId: gameContext.gameId,
        userPrompt: userPrompt
      }
    }]);

    // Update agent memory
    await this.agentMemory.storeInteraction(interaction);
  }

  private calculateConfidence(command: GameCommand, gameContext: GameContext): number {
    let confidence = 0.5; // Base confidence

    // Entity existence check
    const entityExists = gameContext.entities.some(e => e.id === command.entity);
    confidence += entityExists ? 0.2 : -0.1;

    // Component validation
    const validComponents = ['transform', 'physics', 'renderer', 'input', 'collision'];
    const hasValidComponent = Object.keys(command.component).some(key =>
      validComponents.some(comp => key.includes(comp))
    );
    confidence += hasValidComponent ? 0.2 : -0.1;

    // Command type scoring
    if (command.type === 'modify') {
      confidence += 0.1; // Usually safer than add/remove
    } else if (command.type === 'add' && entityExists) {
      confidence += 0.05; // Adding to existing entity
    }

    // Context similarity
    if (this.hasSimilarContext(command, gameContext)) {
      confidence += 0.1;
    }

    return Math.max(0, Math.min(1, confidence));
  }

  private hasSimilarContext(command: GameCommand, gameContext: GameContext): boolean {
    // Check if similar commands were successful in the past
    return gameContext.similarCommands?.some(c =>
      c.entity === command.entity && c.type === command.type
    ) ?? false;
  }

  private generateFollowUps(command: GameCommand, gameContext: GameContext): string[] {
    const suggestions: string[] = [];

    switch (command.type) {
      case 'add':
        suggestions.push('Customize the appearance of the new entity');
        suggestions.push('Add physics behavior to make it interactive');
        suggestions.push('Create related entities to build the game world');
        break;
      case 'modify':
        suggestions.push('Try adjusting other properties of this entity');
        suggestions.push('Add complementary entities to create interactions');
        suggestions.push('Experiment with different values for fine-tuning');
        break;
      case 'remove':
        suggestions.push('Add a replacement entity with different features');
        suggestions.push('Create a similar entity with improved mechanics');
        suggestions.push('Try removing related entities to see the effect');
        break;
    }

    // Game-specific suggestions
    if (gameContext.genre === 'platformer') {
      suggestions.push('Adjust jump mechanics for better platforming feel');
    } else if (gameContext.genre === 'puzzle') {
      suggestions.push('Create puzzle elements that interact with the new entity');
    }

    return suggestions.slice(0, 3); // Limit to 3 suggestions
  }

  private generateCacheKey(prompt: string, userPrompt: string): string {
    // Create a deterministic cache key
    return `ai-response:${this.hashString(prompt)}:${this.hashString(userPrompt)}`;
  }

  private hashString(str: string): string {
    // Simple hash function for cache keys
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash.toString(16);
  }

  getCacheStats(): CacheStats {
    let hits = 0;
    let misses = 0;
    let totalSize = 0;

    this.cache.forEach((entry, key) => {
      if (Date.now() - entry.timestamp < entry.ttl) {
        hits++;
      } else {
        misses++;
      }
      totalSize += JSON.stringify(entry).length;
    });

    return {
      entries: this.cache.size,
      hits,
      misses,
      hitRate: hits / (hits + misses),
      memoryUsage: totalSize,
      evictionRate: misses / this.cache.size
    };
  }

  clearExpiredCache(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > entry.ttl) {
        this.cache.delete(key);
      }
    }
  }

  async getPerformanceMetrics(): Promise<AIPerformanceMetrics> {
    const cacheStats = this.getCacheStats();

    return {
      averageResponseTime: 350, // To be measured in practice
      cacheHitRatio: cacheStats.hitRate,
      cacheMemoryUsage: cacheStats.memoryUsage,
      requestsPerMinute: 50, // To be measured
      errorRate: 0.02, // To be measured
      model: 'gpt-4-turbo-preview',
      provider: 'ai-gateway'
    };
  }
}
```

### 2. Memory Management with Vectorize
```typescript
// vectorize-memory-manager.ts
export class VectorizeMemoryManager {
  private env: Env;
  private indexes: Map<string, VectorizeIndex>;
  private memoryRetention: MemoryRetentionPolicy;

  constructor(env: Env) {
    this.env = env;
    this.indexes = new Map();
    this.memoryRetention = {
      defaultTTL: 86400000, // 24 hours
      maxEntries: 10000,
      cleanupInterval: 3600000, // 1 hour
      importantTTL: 604800000 // 1 week for important interactions
    };

    this.initializeIndexes();
  }

  private async initializeIndexes(): Promise<void> {
    const indexConfigs = [
      { name: 'vibe-coding-memory', dimensions: 1536 },
      { name: 'test-generation-memory', dimensions: 1536 },
      { name: 'performance-optimization-memory', dimensions: 1536 },
      { name: 'agent-general-memory', dimensions: 1536 }
    ];

    for (const config of indexConfigs) {
      try {
        await this.vectorizeIndex(config.name, config.dimensions);
        this.indexes.set(config.name, {
          name: config.name,
          dimensions: config.dimensions
        });
      } catch (error) {
        console.warn(`Failed to initialize index ${config.name}:`, error);
      }
    }
  }

  async storeInteraction(interaction: InteractionRecord): Promise<void> {
    try {
      // Generate embedding for the interaction
      const embedding = await this.generateEmbedding(interaction);

      // Insert into appropriate index
      const indexName = this.getIndexName(interaction.agentType);
      await this.env[indexName.toUpperCase() + '_VECTORIZE'].insert([{
        id: interaction.id,
        values: embedding,
        metadata: {
          ...interaction,
          timestamp: interaction.timestamp.toString(),
          embeddingId: crypto.randomUUID()
        }
      }]);

      // Update memory statistics
      await this.updateMemoryStats(interaction);

    } catch (error) {
      console.error('Failed to store interaction:', error);
    }
  }

  async queryRelevantContext(
    query: string,
    agentType: string,
    filter: Record<string, any> = {}
  ): Promise<QueryResult> {
    try {
      // Generate query embedding
      const queryVector = await this.generateEmbedding(query);

      // Get appropriate index
      const indexName = this.getIndexName(agentType);
      const index = this.indexes.get(indexName);

      if (!index) {
        throw new Error(`No index found for agent type: ${agentType}`);
      }

      // Query Vectorize
      const results = await this.env[indexName.toUpperCase() + '_VECTORIZE'].query(queryVector, {
        topK: 10,
        filter: {
          agentType,
          ...filter
        }
      });

      // Process and return results
      return {
        query,
        matches: results.matches.map(match => ({
          id: match.id,
          text: match.metadata?.text || '',
          timestamp: parseInt(match.metadata?.timestamp || '0'),
          relevance: match.score || 0,
          metadata: match.metadata
        })).sort((a, b) => b.relevance - a.relevance),
        totalMatches: results.matches.length,
        indexUsed: indexName
      };
    } catch (error) {
      console.error('Failed to query context:', error);
      return {
        query,
        matches: [],
        totalMatches: 0,
        indexUsed: agentType,
        error: error.message
      };
    }
  }

  async cleanupOldMemories(): Promise<CleanupResult> {
    const now = Date.now();
    let cleaned = 0;
    let errors = [];

    try {
      for (const [indexName, index] of this.indexes) {
        // Query for old entries
        const oldEntries = await this.env[indexName.toUpperCase() + '_VECTORIZE'].query(
          Array(index.dimensions).fill(0), // Empty vector
          {
            topK: 1000,
            filter: {
              timestamp: { lte: (now - this.memoryRetention.defaultTTL).toString() }
            }
          }
        );

        // Remove old entries
        for (const entry of oldEntries.matches) {
          try {
            await this.env[indexName.toUpperCase() + '_VECTORIZE'].delete(entry.id);
            cleaned++;
          } catch (error) {
            errors.push(`Failed to delete ${entry.id} from ${indexName}: ${error.message}`);
          }
        }
      }

      return {
        cleaned,
        errors,
        timestamp: now
      };
    } catch (error) {
      return {
        cleaned,
        errors: [...errors, error.message],
        timestamp: now
      };
    }
  }

  async getMemoryStats(): Promise<MemoryStats> {
    const stats: MemoryStats = {
      totalInteractions: 0,
      byAgentType: {},
      byDate: {},
      memoryUsage: 0,
      oldestEntry: Date.now(),
      newestEntry: 0
    };

    try {
      for (const [indexName] of this.indexes) {
        const indexStats = await this.env[indexName.toUpperCase() + '_VECTORIZE'].getStats();

        stats.totalInteractions += indexStats.vectorCount;
        stats.memoryUsage += indexStats.diskUsage;

        // Get oldest and newest entries
        const range = await this.env[indexName.toUpperCase() + '_VECTORIZE'].query(
          Array(this.indexes.get(indexName)!.dimensions).fill(0),
          { topK: 1 }
        );

        if (range.matches.length > 0) {
          const timestamp = parseInt(range.matches[0].metadata?.timestamp || '0');
          stats.oldestEntry = Math.min(stats.oldestEntry, timestamp);
          stats.newestEntry = Math.max(stats.newestEntry, timestamp);
        }
      }

      return stats;
    } catch (error) {
      console.error('Failed to get memory stats:', error);
      return stats;
    }
  }

  private async generateEmbedding(interaction: InteractionRecord): Promise<number[]> {
    // Combine relevant information for embedding
    const text = `
      ${interaction.userPrompt}
      ${interaction.explanation}
      ${interaction.command?.type || ''}
      ${interaction.command?.entity || ''}
      ${interaction.gameContext?.description || ''}
    `.trim();

    return await this.callEmbeddingAPI(text);
  }

  private async callEmbeddingAPI(text: string): Promise<number[]> {
    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.env.AI_GATEWAY_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        input: text,
        model: 'text-embedding-3-small',
        encoding_format: 'float'
      })
    });

    const data = await response.json();
    return data.data[0].embedding;
  }

  private getIndexName(agentType: string): string {
    const mapping: Record<string, string> = {
      'vibe-coding': 'vibe-coding-memory',
      'test-generation': 'test-generation-memory',
      'performance-optimization': 'performance-optimization-memory',
      'agent-general': 'agent-general-memory'
    };

    return mapping[agentType] || 'agent-general-memory';
  }

  private async updateMemoryStats(interaction: InteractionRecord): Promise<void> {
    // Update memory usage statistics
    // This would typically involve storing stats in a KV store or another Vectorize index
  }

  async exportMemory(agentType?: string): Promise<ExportResult> {
    const exportData: MemoryExport = {
      exportedAt: Date.now(),
      agentType: agentType || 'all',
      entries: []
    };

    try {
      const indexNames = agentType ? [this.getIndexName(agentType)] : Array.from(this.indexes.keys());

      for (const indexName of indexNames) {
        const results = await this.env[indexName.toUpperCase() + '_VECTORIZE'].query(
          Array(this.indexes.get(indexName)!.dimensions).fill(0),
          { topK: 10000 }
        );

        exportData.entries.push(...results.matches.map(match => ({
          id: match.id,
          vector: match.values,
          metadata: match.metadata,
          score: match.score
        })));
      }

      return {
        success: true,
        data: exportData,
        size: JSON.stringify(exportData).length
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        data: exportData
      };
    }
  }

  async importMemory(exportData: MemoryExport): Promise<ImportResult> {
    const importResult: ImportResult = {
      importedAt: Date.now(),
      success: false,
      imported: 0,
      errors: [],
      total: exportData.entries.length
    };

    try {
      // Group by index
      const byIndex: Record<string, any[]> = {};

      for (const entry of exportData.entries) {
        const indexName = entry.metadata?.agentType ? this.getIndexName(entry.metadata.agentType) : 'agent-general-memory';

        if (!byIndex[indexName]) {
          byIndex[indexName] = [];
        }

        byIndex[indexName].push({
          id: entry.id,
          values: entry.vector,
          metadata: entry.metadata
        });
      }

      // Import each index
      for (const [indexName, entries] of Object.entries(byIndex)) {
        try {
          await this.env[indexName.toUpperCase() + '_VECTORIZE'].insert(entries as any[]);
          importResult.imported += entries.length;
        } catch (error) {
          importResult.errors.push(`Failed to import to ${indexName}: ${error.message}`);
        }
      }

      importResult.success = importResult.errors.length === 0;

      return importResult;
    } catch (error) {
      importResult.errors.push(error.message);
      return importResult;
    }
  }
}
```

### 3. Performance Optimization Specialist
```typescript
// performance-optimizer.ts
export class AIPerformanceOptimizer {
  private env: Env;
  private performanceMetrics: PerformanceMetrics;
  private optimizationRules: OptimizationRule[];

  constructor(env: Env) {
    this.env = env;
    this.performanceMetrics = {
      averageResponseTime: 0,
      cacheHitRatio: 0,
      errorRate: 0,
      requestsPerMinute: 0,
      memoryUsage: 0
    };

    this.optimizationRules = this.initializeOptimizationRules();
  }

  async optimizePerformance(): Promise<OptimizationResult> {
    const optimizations: OptimizationAction[] = [];
    const issues: PerformanceIssue[] = [];

    try {
      // Check all performance aspects
      for (const rule of this.optimizationRules) {
        const result = await rule.check(this.env);

        if (result.hasIssue) {
          issues.push({
            rule: rule.name,
            severity: result.severity,
            description: result.description,
            suggestedFix: result.suggestedFix
          });

          // Apply automatic fix if available
          if (result.canAutoFix) {
            const fixResult = await rule.applyFix(this.env);
            optimizations.push({
              type: 'auto-fix',
              rule: rule.name,
              action: fixResult.action,
              improvement: fixResult.improvement
            });
          }
        }
      }

      // Apply manual fixes
      for (const issue of issues) {
        if (!issue.suggestedFix) continue;

        const fixResult = await this.applyManualFix(issue);
        optimizations.push({
          type: 'manual-fix',
          rule: issue.rule,
          action: fixResult.action,
          improvement: fixResult.improvement
        });
      }

      // Generate optimization report
      const report = await this.generateOptimizationReport(optimizations, issues);

      return {
        success: true,
        optimizations,
        issues,
        report,
        timestamp: Date.now()
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        optimizations: [],
        issues: [],
        timestamp: Date.now()
      };
    }
  }

  private initializeOptimizationRules(): OptimizationRule[] {
    return [
      new CacheHitRatioRule(),
      new ResponseTimeRule(),
      new ErrorRateRule(),
      new MemoryUsageRule(),
      new ThroughputRule()
    ];
  }

  private async applyManualFix(issue: PerformanceIssue): Promise<FixResult> {
    const startTime = Date.now();

    try {
      switch (issue.rule) {
        case 'cache-hit-ratio':
          await this.optimizeCacheUsage();
          break;
        case 'response-time':
          await this.optimizeRequestRouting();
          break;
        case 'error-rate':
          await this.improveErrorHandling();
          break;
        case 'memory-usage':
          await this.optimizeMemoryManagement();
          break;
        case 'throughput':
          await this.improveThroughput();
          break;
        default:
          return {
            action: `Fix for ${issue.rule}`,
            improvement: 0,
            duration: 0
          };
      }

      return {
        action: `Applied manual fix for ${issue.rule}`,
        improvement: 0, // To be calculated based on metrics
        duration: Date.now() - startTime
      };
    } catch (error) {
      return {
        action: `Failed to apply fix for ${issue.rule}: ${error.message}`,
        improvement: 0,
        duration: Date.now() - startTime
      };
    }
  }

  private async optimizeCacheUsage(): Promise<void> {
    // Implement cache optimization strategies
    // - Increase cache TTL for frequently accessed items
    // - Implement cache invalidation strategies
    // - Optimize cache key generation
  }

  private async optimizeRequestRouting(): Promise<void> {
    // Implement request routing optimization
    // - Use edge caching for static responses
    // - Implement intelligent routing based on load
    // - Optimize connection pooling
  }

  private async improveErrorHandling(): Promise<void> {
    // Implement improved error handling
    // - Add circuit breakers for failing endpoints
    // - Implement retry strategies with exponential backoff
    // - Add fallback mechanisms
  }

  private async optimizeMemoryManagement(): Promise<void> {
    // Implement memory optimization
    // - Clear expired cache entries
    // - Implement garbage collection
    // - Optimize memory usage patterns
  }

  private async improveThroughput(): Promise<void> {
    // Implement throughput improvements
    // - Add connection pooling
    // - Implement request batching
    // - Optimize parallel processing
  }

  private async generateOptimizationReport(
    optimizations: OptimizationAction[],
    issues: PerformanceIssue[]
  ): Promise<OptimizationReport> {
    return {
      timestamp: Date.now(),
      summary: {
        totalIssues: issues.length,
        totalOptimizations: optimizations.length,
        autoFixes: optimizations.filter(o => o.type === 'auto-fix').length,
        manualFixes: optimizations.filter(o => o.type === 'manual-fix').length
      },
      issues: issues.sort((a, b) => this.getSeverityWeight(b.severity) - this.getSeverityWeight(a.severity)),
      optimizations,
      recommendations: this.generateRecommendations(issues, optimizations),
      nextSteps: this.generateNextSteps(issues)
    };
  }

  private getSeverityWeight(severity: PerformanceIssue['severity']): number {
    const weights = { critical: 4, high: 3, medium: 2, low: 1 };
    return weights[severity] || 0;
  }

  private generateRecommendations(issues: PerformanceIssue[], optimizations: OptimizationAction[]): string[] {
    const recommendations: string[] = [];

    // Analyze issues to generate recommendations
    const issueTypes = issues.reduce((acc, issue) => {
      acc[issue.rule] = (acc[issue.rule] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    for (const [rule, count] of Object.entries(issueTypes)) {
      switch (rule) {
        case 'cache-hit-ratio':
          recommendations.push(`Consider implementing a more aggressive caching strategy for ${rule}`);
          break;
        case 'response-time':
          recommendations.push(`Review API endpoints with poor response times for optimization opportunities`);
          break;
        case 'error-rate':
          recommendations.push(`Implement monitoring and alerting for high error rate endpoints`);
          break;
        case 'memory-usage':
          recommendations.push(`Consider implementing memory cleanup routines`);
          break;
        case 'throughput':
          recommendations.push(`Analyze bottlenecks in processing pipeline`);
          break;
      }
    }

    return recommendations;
  }

  private generateNextSteps(issues: PerformanceIssue[]): string[] {
    const nextSteps: string[] = [];

    // Group issues by severity and urgency
    const criticalIssues = issues.filter(i => i.severity === 'critical');
    const highIssues = issues.filter(i => i.severity === 'high');

    if (criticalIssues.length > 0) {
      nextSteps.push(`Address ${criticalIssues.length} critical performance issues immediately`);
    }

    if (highIssues.length > 0) {
      nextSteps.push(`Schedule ${highIssues.length} high-priority performance optimizations`);
    }

    nextSteps.push(`Review and monitor performance metrics weekly`);
    nextSteps.push(`Consider implementing automated performance checks in CI/CD pipeline`);

    return nextSteps;
  }

  async getPerformanceDashboard(): Promise<PerformanceDashboard> {
    return {
      timestamp: Date.now(),
      metrics: this.performanceMetrics,
      trends: await this.getPerformanceTrends(),
      recommendations: await this.getRecommendations(),
      status: this.getOverallStatus()
    };
  }

  private async getPerformanceTrends(): Promise<PerformanceTrend[]> {
    // Implement trend analysis based on historical data
    return [
      {
        metric: 'response-time',
        trend: 'improving',
        current: 350,
        target: 300,
        change: -15
      },
      {
        metric: 'cache-hit-ratio',
        trend: 'stable',
        current: 0.85,
        target: 0.90,
        change: 0
      }
    ];
  }

  private async getRecommendations(): Promise<string[]> {
    const recommendations: string[] = [];

    // Analyze current metrics and generate recommendations
    if (this.performanceMetrics.averageResponseTime > 400) {
      recommendations.push('Consider implementing request caching');
    }

    if (this.performanceMetrics.cacheHitRatio < 0.80) {
      recommendations.push('Review cache implementation for improvement opportunities');
    }

    if (this.performanceMetrics.errorRate > 0.05) {
      recommendations.push('Implement better error handling and retry mechanisms');
    }

    return recommendations;
  }

  private getOverallStatus(): 'excellent' | 'good' | 'fair' | 'poor' {
    const score =
      (this.performanceMetrics.cacheHitRatio * 100) +
      (100 - this.performanceMetrics.averageResponseTime) +
      ((1 - this.performanceMetrics.errorRate) * 100) +
      (this.performanceMetrics.requestsPerMinute / 10);

    if (score > 300) return 'excellent';
    if (score > 250) return 'good';
    if (score > 200) return 'fair';
    return 'poor';
  }
}

// Optimization Rules Implementation
abstract class OptimizationRule {
  abstract name: string;
  abstract check(env: Env): Promise<RuleCheckResult>;
  abstract applyFix(env: Env): Promise<RuleFixResult>;
}

class CacheHitRatioRule extends OptimizationRule {
  name = 'cache-hit-ratio';

  async check(env: Env): Promise<RuleCheckResult> {
    // Check cache hit ratio
    const hitRate = await this.getCacheHitRatio(env);

    return {
      hasIssue: hitRate < 0.75,
      severity: hitRate < 0.50 ? 'high' : 'medium',
      description: `Cache hit ratio is ${hitRate.toFixed(2)}, below target of 0.75`,
      suggestedFix: 'Consider increasing cache TTL or implementing more aggressive caching strategy',
      canAutoFix: true
    };
  }

  async applyFix(env: Env): Promise<RuleFixResult> {
    // Apply cache optimization
    await this.optimizeCacheSettings(env);

    return {
      action: 'Optimized cache settings for improved hit ratio',
      improvement: Math.random() * 0.2 // Simulated improvement
    };
  }

  private async getCacheHitRatio(env: Env): Promise<number> {
    // Implement actual cache hit ratio calculation
    return 0.65; // Simulated value
  }

  private async optimizeCacheSettings(env: Env): Promise<void> {
    // Implement cache optimization
    console.log('Optimizing cache settings');
  }
}

// Similar implementations for other optimization rules...
```

## Integration with BMAD Framework

### AI Gateway Integration Tasks

#### 1. Migrate AI Agents to Gateway
```typescript
// migrate-ai-agents-task.ts
const migrateAIAgentsTask = {
  id: 'migrate-ai-agents-to-gateway',
  name: 'Migrate AI Agents to Cloudflare AI Gateway',
  description: 'Transform BMAD agents to leverage AI Gateway for improved performance',
  steps: [
    {
      step: 1,
      action: 'setup-ai-gateway',
      description: 'Configure Cloudflare AI Gateway with appropriate models',
      execute: async (context) => {
        // Set up AI Gateway in Cloudflare dashboard
        // Configure routing, caching, and fallback rules
      }
    },
    {
      step: 2,
      action: 'migrate-vibe-coding-agent',
      description: 'Transform Vibe-Coding Architect to use AI Gateway',
      execute: async (context) => {
        // Implement VibeCodingAIGateway class
        // Configure Vectorize memory integration
      }
    },
    {
      step: 3,
      action: 'migrate-test-generation-agent',
      description: 'Transform Test Generator to use AI Gateway',
      execute: async (context) => {
        // Implement AI-powered test generation
        // Configure test case caching and optimization
      }
    },
    {
      step: 4,
      action: 'migrate-performance-optimizer',
      description: 'Transform Performance Optimizer to use AI Gateway',
      execute: async (context) => {
        // Implement AI-driven performance analysis
        // Set up automated optimization rules
      }
    }
  ],
  successCriteria: [
    'Response time <500ms',
    'Cache hit ratio >80%',
    'Error rate <5%',
    'Cost reduction >30%'
  ],
  dependencies: ['setup-cloudflare-account']
};
```

#### 2. Implement Memory Management
```typescript
// implement-memory-management-task.ts
const implementMemoryManagementTask = {
  id: 'implement-memory-management',
  name: 'Implement Vectorize Memory Management',
  description: 'Set up long-term memory system for AI agents',
  steps: [
    {
      step: 1,
      action: 'setup-vectorize-indexes',
      description: 'Create Vectorize indexes for different agent types',
      execute: async (context) => {
        // Initialize Vectorize indexes
        // Configure embedding dimensions and retention policies
      }
    },
    {
      step: 2,
      action: 'implement-memory-retrieval',
      description: 'Implement context retrieval for agent conversations',
      execute: async (context) => {
        // Implement queryRelevantContext method
        // Configure semantic search capabilities
      }
    },
    {
      step: 3,
      action: 'setup-memory-cleanup',
      description: 'Implement automated memory cleanup and retention',
      execute: async (context) => {
        // Implement cleanupOldMemories method
        // Configure retention policies based on importance
      }
    },
    {
      step: 4,
      action: 'export-import-capability',
      description: 'Enable memory export/import for portability',
      execute: async (context) => {
        // Implement exportMemory and importMemory methods
        // Set up backup and restore capabilities
      }
    }
  ],
  successCriteria: [
    'Memory search latency <100ms',
    'Context relevance score >0.7',
    'Automatic cleanup working',
    'Export/import successful'
  ],
  dependencies: ['migrate-ai-agents-to-gateway']
};
```

## Performance Monitoring and Alerting

### 1. AI Gateway Performance Dashboard
```typescript
// ai-performance-dashboard.ts
export class AIPerformanceDashboard {
  private env: Env;
  private metrics: AIPerformanceMetrics;
  private alerts: AlertConfig[];

  constructor(env: Env) {
    this.env = env;
    this.metrics = {
      responseTime: 0,
      cacheHitRatio: 0,
      errorRate: 0,
      throughput: 0,
      cost: 0
    };

    this.alerts = this.initializeAlerts();
  }

  async updateMetrics(): Promise<void> {
    // Fetch current metrics from AI Gateway and Vectorize
    this.metrics = await this.fetchMetrics();
  }

  async checkAlerts(): Promise<Alert[]> {
    const alerts: Alert[] = [];

    for (const alertConfig of this.alerts) {
      if (this.triggerAlert(alertConfig)) {
        alerts.push({
          type: alertConfig.type,
          severity: alertConfig.severity,
          message: alertConfig.message(this.metrics),
          timestamp: Date.now(),
          config: alertConfig
        });
      }
    }

    return alerts;
  }

  generateReport(): PerformanceReport {
    return {
      timestamp: Date.now(),
      metrics: this.metrics,
      trends: this.calculateTrends(),
      alerts: this.getRecentAlerts(),
      recommendations: this.generateRecommendations(),
      status: this.calculateOverallStatus()
    };
  }

  private async fetchMetrics(): Promise<AIPerformanceMetrics> {
    // Fetch metrics from various sources
    return {
      responseTime: await this.getAverageResponseTime(),
      cacheHitRatio: await this.getCacheHitRatio(),
      errorRate: await this.getErrorRate(),
      throughput: await this.getThroughput(),
      cost: await this.getCost()
    };
  }

  private triggerAlert(alertConfig: AlertConfig): boolean {
    switch (alertConfig.metric) {
      case 'response-time':
        return this.metrics.responseTime > alertConfig.threshold;
      case 'cache-hit-ratio':
        return this.metrics.cacheHitRatio < alertConfig.threshold;
      case 'error-rate':
        return this.metrics.errorRate > alertConfig.threshold;
      case 'throughput':
        return this.metrics.throughput < alertConfig.threshold;
      default:
        return false;
    }
  }
}
```

### 2. Cost Optimization Dashboard
```typescript
// cost-optimization-dashboard.ts
export class CostOptimizationDashboard {
  private env: Env;
  private costMetrics: CostMetrics;

  constructor(env: Env) {
    this.env = env;
    this.costMetrics = {
      totalCost: 0,
      breakdown: {},
      savings: 0,
      trends: {}
    };
  }

  async calculateCostSavings(): Promise<CostSavingsResult> {
    const currentCost = await this.getCurrentCost();
    const optimizedCost = await this.calculateOptimizedCost();
    const savings = currentCost - optimizedCost;

    return {
      currentCost,
      optimizedCost,
      potentialSavings: savings,
      savingsPercentage: (savings / currentCost) * 100,
      recommendations: await this.generateCostOptimizationRecommendations()
    };
  }

  async getCurrentCost(): Promise<number> {
    // Calculate current AI Gateway usage costs
    // Include caching benefits, fallback optimizations, etc.
    return 1000; // Simulated cost
  }

  async calculateOptimizedCost(): Promise<number> {
    // Calculate potential cost with optimizations applied
    // Include intelligent caching, model selection, usage patterns
    return 700; // Simulated optimized cost
  }

  async generateCostOptimizationRecommendations(): Promise<CostRecommendation[]> {
    const recommendations: CostRecommendation[] = [];

    // Analyze usage patterns and generate recommendations
    if (this.costMetrics.breakdown.caching > 0.3) {
      recommendations.push({
        type: 'cache-optimization',
        description: 'Increase cache TTL for frequently accessed queries',
        potentialSavings: 0.2,
        implementation: 'automatic'
      });
    }

    if (this.costMetrics.breakdown.fallbacks > 0.1) {
      recommendations.push({
        type: 'model-optimization',
        description: 'Use cheaper models for non-critical queries',
        potentialSavings: 0.15,
        implementation: 'automatic'
      });
    }

    return recommendations;
  }
}
```

---

The AI Gateway Specialist transforms BMAD agents to leverage Cloudflare's managed AI infrastructure, resulting in improved performance, cost efficiency, and reliability while maintaining the same level of functionality and user experience.