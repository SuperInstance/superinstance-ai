/**
 * Agent Learning Coordinator - Cloudflare Worker
 *
 * Multi-Agent Learning System for SuperInstance.AI
 * Enables agents to learn from interactions and collaborate more effectively over time.
 *
 * Learning Dimensions:
 * 1. Command Understanding - Learn user vocabulary, phrasing, context
 * 2. Code Generation - Adapt to coding style, project conventions
 * 3. Problem Solving - Build solution pattern library
 * 4. Collaboration - Learn optimal agent team compositions
 * 5. Performance - Track optimizations and resource usage
 */

import { Router } from 'itty-router';
import SecurityUtils from '@superinstance/security';
import {
  validateRequest,
  validateSchema,
  sanitizeString,
  validationErrorResponse,
  sanitizeErrorResponse,
  VALIDATION_CORS_HEADERS,
  MAX_REQUEST_SIZE,
  MAX_STRING_LENGTH,
} from '../../shared/src/validator';

// ============================================================================
// Types & Interfaces
// ============================================================================

interface Env {
  LEARNING_DATA: KVNamespace;
  PATTERNS: KVNamespace;
  USER_PROFILES: KVNamespace;
  COMMUNITY_KNOWLEDGE: KVNamespace;
  METRICS: KVNamespace;
  VECTORIZE: VectorizeIndex;
  D1: D1Database;
}

/**
 * Learning interaction record
 */
interface LearningInteraction {
  id: string;
  timestamp: number;
  userId: string;
  agentType: string;
  sessionId: string;

  // Input
  command: string;
  context: Record<string, unknown>;
  agentState: Record<string, unknown>;

  // Output
  response: unknown;
  success: boolean;
  quality: number; // 0-1 user satisfaction

  // Metrics
  duration: number;
  tokensUsed: number;
  error?: string;

  // Learning signals
  userAccepted: boolean;
  userModified: boolean;
  userRating?: number; // 1-5
}

/**
 * User profile for personalization
 */
interface UserProfile {
  userId: string;
  createdAt: number;
  lastUpdated: number;

  // Preferences
  codingStyle: CodingStyle;
  vocabulary: Record<string, number>; // word -> frequency
  commandPatterns: CommandPattern[];
  domainKnowledge: Record<string, number>; // domain -> confidence

  // Performance
  preferredAgents: string[];
  successfulPatterns: string[];
  failedPatterns: string[];

  // Privacy
  dataRetentionDays: number;
  communityContribution: boolean;
}

interface CodingStyle {
  indentation: 'spaces' | 'tabs';
  indentSize: number;
  semicolons: boolean;
  quotes: 'single' | 'double';
  namingConvention: 'camelCase' | 'snake_case' | 'PascalCase';
  commentStyle: 'line' | 'block' | 'jsdoc';
  maxLineLength: number;
}

interface CommandPattern {
  pattern: string;
  frequency: number;
  lastUsed: number;
  successRate: number;
  agent: string;
}

/**
 * Knowledge pattern for cross-agent sharing
 */
interface KnowledgePattern {
  id: string;
  name: string;
  category: 'command' | 'code' | 'solution' | 'collaboration';
  description: string;

  // Pattern data
  input: Record<string, unknown>;
  output: Record<string, unknown>;
  context: Record<string, unknown>;

  // Success metrics
  successRate: number;
  usageCount: number;
  lastUsed: number;

  // Agent compatibility
  compatibleAgents: string[];

  // Community aggregation
  communityVerified: boolean;
  communityRating: number;

  // Privacy
  anonymized: boolean;
  contributorHash?: string;
}

/**
 * Agent team composition for collaboration learning
 */
interface AgentTeamComposition {
  id: string;
  name: string;
  taskType: string;

  // Team setup
  agents: string[];
  coordination: 'parallel' | 'sequential' | 'hierarchical';

  // Performance
  successRate: number;
  avgDuration: number;
  usageCount: number;

  // Dependencies
  dependencies: Array<[string, string]>; // [agent1, agent2] pairs
}

/**
 * Learning metrics
 */
interface LearningMetrics {
  agentType: string;
  timeframe: 'hour' | 'day' | 'week' | 'month';

  // Learning progress
  interactionsLearned: number;
  patternsExtracted: number;
  improvementsMade: number;

  // Performance
  avgResponseTime: number;
  successRate: number;
  userSatisfaction: number;

  // Knowledge sharing
  patternsShared: number;
  patternsReceived: number;
  communityContributions: number;
}

// ============================================================================
// Router Setup
// ============================================================================

const router = Router();

// ============================================================================
// Health Check
// ============================================================================

router.get('/health', () => {
  return Response.json({
    status: 'healthy',
    service: 'agent-learning-coordinator',
    timestamp: Date.now(),
  }, {
    headers: {
      ...SecurityUtils.createSecurityHeaders(),
      ...VALIDATION_CORS_HEADERS,
    },
  });
});

// ============================================================================
// Learning Data Collection
// ============================================================================

/**
 * POST /interactions
 * Record a learning interaction from agent execution
 */
router.post('/interactions', async (req, env: Env) => {
  const validation = await validateRequest(req as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      userId: { type: 'string', required: true },
      agentType: { type: 'string', required: true },
      sessionId: { type: 'string', required: true },
      command: { type: 'string', required: true, maxLength: MAX_STRING_LENGTH.CONTENT },
      context: { type: 'object', required: false },
      agentState: { type: 'object', required: false },
      response: { type: 'object', required: false },
      success: { type: 'boolean', required: true },
      quality: { type: 'number', min: 0, max: 1, required: false },
      duration: { type: 'number', min: 0, required: true },
      tokensUsed: { type: 'number', min: 0, required: false },
      error: { type: 'string', required: false },
      userAccepted: { type: 'boolean', required: false },
      userModified: { type: 'boolean', required: false },
      userRating: { type: 'number', min: 1, max: 5, required: false },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  try {
    const data = validation.data as Partial<LearningInteraction>;

    // Create interaction record
    const interaction: LearningInteraction = {
      id: `int_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now(),
      userId: data.userId!,
      agentType: data.agentType!,
      sessionId: data.sessionId!,
      command: data.command!,
      context: data.context || {},
      agentState: data.agentState || {},
      response: data.response || {},
      success: data.success!,
      quality: data.quality ?? (data.success ? 0.8 : 0.2),
      duration: data.duration!,
      tokensUsed: data.tokensUsed ?? 0,
      error: data.error,
      userAccepted: data.userAccepted ?? true,
      userModified: data.userModified ?? false,
      userRating: data.userRating,
    };

    // Store interaction
    await storeInteraction(env, interaction);

    // Trigger learning processes
    const learningTasks = await Promise.allSettled([
      updateUserProfile(env, interaction),
      extractPatterns(env, interaction),
      updateAgentMetrics(env, interaction),
    ]);

    // Check if any learning tasks failed
    const failures = learningTasks.filter(t => t.status === 'rejected');
    if (failures.length > 0) {
      console.error('Learning tasks failed:', failures);
    }

    return Response.json({
      success: true,
      interactionId: interaction.id,
      patternsExtracted: learningTasks[1].status === 'fulfilled' ? learningTasks[1].value : 0,
    }, { headers: VALIDATION_CORS_HEADERS });

  } catch (error) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * GET /interactions/:userId
 * Get learning interactions for a user
 */
router.get('/interactions/:userId', async (req, env: Env) => {
  const { userId } = req.named;

  if (!userId || typeof userId !== 'string') {
    return validationErrorResponse(['Invalid userId'], 400, VALIDATION_CORS_HEADERS);
  }

  try {
    const interactions = await getUserInteractions(env, userId, 100);
    return Response.json({ interactions }, { headers: VALIDATION_CORS_HEADERS });
  } catch (error) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

// ============================================================================
// User Profile Management
// ============================================================================

/**
 * GET /profile/:userId
 * Get user learning profile
 */
router.get('/profile/:userId', async (req, env: Env) => {
  const { userId } = req.named;

  if (!userId || typeof userId !== 'string') {
    return validationErrorResponse(['Invalid userId'], 400, VALIDATION_CORS_HEADERS);
  }

  try {
    const profile = await getUserProfile(env, userId);
    return Response.json(profile, { headers: VALIDATION_CORS_HEADERS });
  } catch (error) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * PATCH /profile/:userId
 * Update user preferences
 */
router.patch('/profile/:userId', async (req, env: Env) => {
  const { userId } = req.named;

  const validation = await validateRequest(req as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      codingStyle: { type: 'object', required: false },
      preferredAgents: { type: 'array', required: false },
      dataRetentionDays: { type: 'number', min: 1, max: 365, required: false },
      communityContribution: { type: 'boolean', required: false },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  try {
    const profile = await getUserProfile(env, userId);
    const updates = validation.data as Partial<UserProfile>;

    // Apply updates
    if (updates.codingStyle) {
      profile.codingStyle = { ...profile.codingStyle, ...updates.codingStyle };
    }
    if (updates.preferredAgents) {
      profile.preferredAgents = updates.preferredAgents as string[];
    }
    if (updates.dataRetentionDays !== undefined) {
      profile.dataRetentionDays = updates.dataRetentionDays;
    }
    if (updates.communityContribution !== undefined) {
      profile.communityContribution = updates.communityContribution;
    }

    profile.lastUpdated = Date.now();
    await saveUserProfile(env, profile);

    return Response.json(profile, { headers: VALIDATION_CORS_HEADERS });
  } catch (error) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * DELETE /profile/:userId
 * Delete user profile and learning data (GDPR compliance)
 */
router.delete('/profile/:userId', async (req, env: Env) => {
  const { userId } = req.named;

  if (!userId || typeof userId !== 'string') {
    return validationErrorResponse(['Invalid userId'], 400, VALIDATION_CORS_HEADERS);
  }

  try {
    // Delete profile
    await env.USER_PROFILES.delete(`profile:${userId}`);

    // Delete interactions
    const interactions = await getUserInteractions(env, userId, Infinity);
    await Promise.all(
      interactions.map(i => env.LEARNING_DATA.delete(`interaction:${i.id}`))
    );

    return Response.json({
      success: true,
      deleted: interactions.length,
    }, { headers: VALIDATION_CORS_HEADERS });
  } catch (error) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

// ============================================================================
// Pattern Management
// ============================================================================

/**
 * GET /patterns
 * Get all knowledge patterns
 */
router.get('/patterns', async (req, env: Env) => {
  const url = new URL(req.url);
  const category = url.searchParams.get('category');
  const agent = url.searchParams.get('agent');
  const communityVerified = url.searchParams.get('communityVerified') === 'true';

  try {
    const patterns = await getPatterns(env, {
      category: category || undefined,
      agent: agent || undefined,
      communityVerified,
    });

    return Response.json({ patterns }, { headers: VALIDATION_CORS_HEADERS });
  } catch (error) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * GET /patterns/:patternId
 * Get specific pattern
 */
router.get('/patterns/:patternId', async (req, env: Env) => {
  const { patternId } = req.named;

  try {
    const pattern = await env.PATTERNS.get(`pattern:${patternId}`);
    if (!pattern) {
      return Response.json({ error: 'Pattern not found' }, { status: 404, headers: VALIDATION_CORS_HEADERS });
    }

    return Response.json(JSON.parse(pattern), { headers: VALIDATION_CORS_HEADERS });
  } catch (error) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * POST /patterns/:patternId/rate
 * Rate a pattern (community feedback)
 */
router.post('/patterns/:patternId/rate', async (req, env: Env) => {
  const { patternId } = req.named;

  const validation = await validateRequest(req as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      rating: { type: 'number', min: 1, max: 5, required: true },
      userId: { type: 'string', required: true },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  try {
    const patternData = await env.PATTERNS.get(`pattern:${patternId}`);
    if (!patternData) {
      return Response.json({ error: 'Pattern not found' }, { status: 404, headers: VALIDATION_CORS_HEADERS });
    }

    const pattern = JSON.parse(patternData) as KnowledgePattern;
    const { rating } = validation.data as { rating: number };

    // Update community rating (simplified average)
    pattern.communityRating = Math.round(((pattern.communityRating * pattern.usageCount) + rating) / (pattern.usageCount + 1));
    pattern.usageCount++;

    await env.PATTERNS.put(`pattern:${patternId}`, JSON.stringify(pattern));

    return Response.json({
      success: true,
      newRating: pattern.communityRating,
    }, { headers: VALIDATION_CORS_HEADERS });
  } catch (error) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

// ============================================================================
// Agent Team Composition
// ============================================================================

/**
 * GET /teams
 * Get agent team compositions
 */
router.get('/teams', async (req, env: Env) => {
  const url = new URL(req.url);
  const taskType = url.searchParams.get('taskType');

  try {
    const teams = await getAgentTeams(env, taskType || undefined);
    return Response.json({ teams }, { headers: VALIDATION_CORS_HEADERS });
  } catch (error) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * POST /teams
 * Record agent team composition and performance
 */
router.post('/teams', async (req, env: Env) => {
  const validation = await validateRequest(req as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      name: { type: 'string', required: true },
      taskType: { type: 'string', required: true },
      agents: { type: 'array', required: true },
      coordination: { type: 'string', enum: ['parallel', 'sequential', 'hierarchical'], required: true },
      success: { type: 'boolean', required: true },
      duration: { type: 'number', min: 0, required: true },
      dependencies: { type: 'array', required: false },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  try {
    const data = validation.data as {
      name: string;
      taskType: string;
      agents: string[];
      coordination: 'parallel' | 'sequential' | 'hierarchical';
      success: boolean;
      duration: number;
      dependencies?: Array<[string, string]>;
    };

    // Find or create team composition
    const teams = await getAgentTeams(env, data.taskType);
    let team = teams.find(t =>
      t.agents.length === data.agents.length &&
      t.agents.every(a => data.agents.includes(a)) &&
      t.coordination === data.coordination
    );

    if (team) {
      // Update existing team
      team.usageCount++;
      team.successRate = Math.round(((team.successRate * (team.usageCount - 1)) + (data.success ? 1 : 0)) / team.usageCount * 100) / 100;
      team.avgDuration = Math.round(((team.avgDuration * (team.usageCount - 1)) + data.duration) / team.usageCount);
    } else {
      // Create new team
      team = {
        id: `team_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        name: data.name,
        taskType: data.taskType,
        agents: data.agents,
        coordination: data.coordination,
        successRate: data.success ? 1 : 0,
        avgDuration: data.duration,
        usageCount: 1,
        dependencies: data.dependencies || [],
      };
      teams.push(team);
    }

    await saveAgentTeams(env, data.taskType, teams);

    return Response.json({
      success: true,
      team,
    }, { headers: VALIDATION_CORS_HEADERS });
  } catch (error) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

// ============================================================================
// Learning Metrics
// ============================================================================

/**
 * GET /metrics/:agentType
 * Get learning metrics for agent
 */
router.get('/metrics/:agentType', async (req, env: Env) => {
  const { agentType } = req.named;
  const url = new URL(req.url);
  const timeframe = (url.searchParams.get('timeframe') || 'day') as LearningMetrics['timeframe'];

  try {
    const metrics = await getLearningMetrics(env, agentType, timeframe);
    return Response.json(metrics, { headers: VALIDATION_CORS_HEADERS });
  } catch (error) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * GET /metrics
 * Get all learning metrics
 */
router.get('/metrics', async (req, env: Env) => {
  try {
    const agentTypes = ['director', 'captain', 'teacher', 'builder', 'tester', 'vibe-coder', 'asset-generator'];
    const timeframe = 'day';

    const allMetrics = await Promise.all(
      agentTypes.map(async agentType => {
        try {
          return await getLearningMetrics(env, agentType, timeframe);
        } catch {
          return null;
        }
      })
    );

    return Response.json({
      metrics: allMetrics.filter(m => m !== null),
    }, { headers: VALIDATION_CORS_HEADERS });
  } catch (error) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

// ============================================================================
// Community Learning (Privacy-Preserving)
// ============================================================================

/**
 * POST /community/contribute
 * Contribute anonymized pattern to community knowledge
 */
router.post('/community/contribute', async (req, env: Env) => {
  const validation = await validateRequest(req as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      patternId: { type: 'string', required: true },
      userId: { type: 'string', required: true },
      anonymize: { type: 'boolean', required: false },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  try {
    const { patternId, userId, anonymize = true } = validation.data as {
      patternId: string;
      userId: string;
      anonymize: boolean;
    };

    // Check user's community contribution preference
    const profile = await getUserProfile(env, userId);
    if (!profile.communityContribution) {
      return Response.json({
        success: false,
        error: 'User has opted out of community contribution',
      }, { status: 403, headers: VALIDATION_CORS_HEADERS });
    }

    // Get pattern
    const patternData = await env.PATTERNS.get(`pattern:${patternId}`);
    if (!patternData) {
      return Response.json({ error: 'Pattern not found' }, { status: 404, headers: VALIDATION_CORS_HEADERS });
    }

    const pattern = JSON.parse(patternData) as KnowledgePattern;

    // Anonymize if requested
    if (anonymize) {
      pattern.anonymized = true;
      pattern.contributorHash = hashUserId(userId);
    }

    // Mark as community verified
    pattern.communityVerified = true;

    // Save to community knowledge
    await env.COMMUNITY_KNOWLEDGE.put(`community:${patternId}`, JSON.stringify(pattern));

    return Response.json({
      success: true,
      patternId,
      anonymized: pattern.anonymized,
    }, { headers: VALIDATION_CORS_HEADERS });
  } catch (error) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * GET /community/patterns
 * Get community knowledge patterns
 */
router.get('/community/patterns', async (req, env: Env) => {
  const url = new URL(req.url);
  const category = url.searchParams.get('category');
  const minRating = parseFloat(url.searchParams.get('minRating') || '3');

  try {
    const patterns = await getCommunityPatterns(env, {
      category: category || undefined,
      minRating,
    });

    return Response.json({ patterns }, { headers: VALIDATION_CORS_HEADERS });
  } catch (error) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

// ============================================================================
// Recommendations
// ============================================================================

/**
 * POST /recommendations/agents
 * Get agent team recommendations for task
 */
router.post('/recommendations/agents', async (req, env: Env) => {
  const validation = await validateRequest(req as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      taskType: { type: 'string', required: true },
      userId: { type: 'string', required: false },
      complexity: { type: 'string', enum: ['low', 'medium', 'high'], required: false },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  try {
    const { taskType, userId, complexity = 'medium' } = validation.data as {
      taskType: string;
      userId?: string;
      complexity: 'low' | 'medium' | 'high';
    };

    // Get successful team compositions
    const teams = await getAgentTeams(env, taskType);
    const successfulTeams = teams
      .filter(t => t.successRate > 0.7)
      .sort((a, b) => b.successRate - a.successRate)
      .slice(0, 5);

    // Get user preferences if provided
    let preferredAgents: string[] = [];
    if (userId) {
      const profile = await getUserProfile(env, userId);
      preferredAgents = profile.preferredAgents;
    }

    // Score teams based on success rate and user preferences
    const recommendations = successfulTeams.map(team => ({
      ...team,
      matchScore: calculateTeamMatchScore(team, preferredAgents),
    })).sort((a, b) => b.matchScore - a.matchScore);

    return Response.json({
      recommendations,
      taskType,
      complexity,
    }, { headers: VALIDATION_CORS_HEADERS });
  } catch (error) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * POST /recommendations/patterns
 * Get pattern recommendations for agent
 */
router.post('/recommendations/patterns', async (req, env: Env) => {
  const validation = await validateRequest(req as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      agentType: { type: 'string', required: true },
      command: { type: 'string', required: true },
      userId: { type: 'string', required: false },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  try {
    const { agentType, command, userId } = validation.data as {
      agentType: string;
      command: string;
      userId?: string;
    };

    // Get relevant patterns
    const patterns = await getPatterns(env, { agent: agentType });

    // Score patterns by relevance to command
    const scoredPatterns = patterns
      .map(pattern => ({
        ...pattern,
        relevanceScore: calculatePatternRelevance(pattern, command),
      }))
      .filter(p => p.relevanceScore > 0.3)
      .sort((a, b) => b.relevanceScore - a.relevanceScore)
      .slice(0, 10);

    return Response.json({
      patterns: scoredPatterns,
      agentType,
      command,
    }, { headers: VALIDATION_CORS_HEADERS });
  } catch (error) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

// ============================================================================
// Helper Functions
// ============================================================================

async function storeInteraction(env: Env, interaction: LearningInteraction): Promise<void> {
  await env.LEARNING_DATA.put(
    `interaction:${interaction.id}`,
    JSON.stringify(interaction),
    { expirationTtl: 60 * 60 * 24 * 30 } // 30 days
  );

  // Add to user's interaction index
  const indexKey = `user:${interaction.userId}:interactions`;
  const indexData = await env.LEARNING_DATA.get(indexKey);
  const interactionIds = indexData ? JSON.parse(indexData) as string[] : [];
  interactionIds.unshift(interaction.id);

  // Keep last 1000
  if (interactionIds.length > 1000) {
    interactionIds.splice(1000);
  }

  await env.LEARNING_DATA.put(indexKey, JSON.stringify(interactionIds));
}

async function getUserInteractions(env: Env, userId: string, limit: number): Promise<LearningInteraction[]> {
  const indexKey = `user:${userId}:interactions`;
  const indexData = await env.LEARNING_DATA.get(indexKey);

  if (!indexData) {
    return [];
  }

  const interactionIds = JSON.parse(indexData) as string[];
  const limitedIds = interactionIds.slice(0, limit);

  const interactions = await Promise.all(
    limitedIds.map(id => env.LEARNING_DATA.get(`interaction:${id}`))
  );

  return interactions
    .filter((data): data is string => data !== null)
    .map(data => JSON.parse(data) as LearningInteraction);
}

async function getUserProfile(env: Env, userId: string): Promise<UserProfile> {
  const data = await env.USER_PROFILES.get(`profile:${userId}`);

  if (data) {
    return JSON.parse(data) as UserProfile;
  }

  // Create default profile
  const profile: UserProfile = {
    userId,
    createdAt: Date.now(),
    lastUpdated: Date.now(),
    codingStyle: {
      indentation: 'spaces',
      indentSize: 2,
      semicolons: true,
      quotes: 'single',
      namingConvention: 'camelCase',
      commentStyle: 'line',
      maxLineLength: 100,
    },
    vocabulary: {},
    commandPatterns: [],
    domainKnowledge: {},
    preferredAgents: [],
    successfulPatterns: [],
    failedPatterns: [],
    dataRetentionDays: 90,
    communityContribution: false,
  };

  await saveUserProfile(env, profile);
  return profile;
}

async function saveUserProfile(env: Env, profile: UserProfile): Promise<void> {
  await env.USER_PROFILES.put(`profile:${profile.userId}`, JSON.stringify(profile));
}

async function updateUserProfile(env: Env, interaction: LearningInteraction): Promise<void> {
  const profile = await getUserProfile(env, interaction.userId);

  // Update vocabulary
  const words = interaction.command.toLowerCase().split(/\s+/);
  for (const word of words) {
    if (word.length > 2) {
      profile.vocabulary[word] = (profile.vocabulary[word] || 0) + 1;
    }
  }

  // Update command patterns
  const existingPattern = profile.commandPatterns.find(p => p.agent === interaction.agentType);
  if (existingPattern) {
    existingPattern.frequency++;
    existingPattern.lastUsed = interaction.timestamp;
    existingPattern.successRate = Math.round(
      ((existingPattern.successRate * (existingPattern.frequency - 1)) + (interaction.success ? 1 : 0)) / existingPattern.frequency * 100
    ) / 100;
  } else {
    profile.commandPatterns.push({
      pattern: interaction.command.substring(0, 100),
      frequency: 1,
      lastUsed: interaction.timestamp,
      successRate: interaction.success ? 1 : 0,
      agent: interaction.agentType,
    });
  }

  // Update successful/failed patterns
  if (interaction.success) {
    if (!profile.successfulPatterns.includes(interaction.agentType)) {
      profile.successfulPatterns.push(interaction.agentType);
    }
  } else {
    if (!profile.failedPatterns.includes(interaction.agentType)) {
      profile.failedPatterns.push(interaction.agentType);
    }
  }

  profile.lastUpdated = Date.now();
  await saveUserProfile(env, profile);
}

async function extractPatterns(env: Env, interaction: LearningInteraction): Promise<number> {
  // This is a simplified pattern extraction
  // In production, this would use more sophisticated ML/AI

  if (!interaction.success || interaction.quality < 0.7) {
    return 0; // Only extract from high-quality interactions
  }

  const patternsExtracted = 0;

  // Example: Extract code generation pattern
  if (interaction.agentType === 'builder' && typeof interaction.response === 'object') {
    const response = interaction.response as Record<string, unknown>;
    if ('code' in response && typeof response.code === 'string') {
      const pattern: KnowledgePattern = {
        id: `pat_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        name: `Code pattern for ${interaction.command.substring(0, 50)}`,
        category: 'code',
        description: `Successful code generation pattern`,
        input: { command: interaction.command },
        output: { code: response.code },
        context: interaction.context,
        successRate: interaction.quality,
        usageCount: 1,
        lastUsed: interaction.timestamp,
        compatibleAgents: [interaction.agentType],
        communityVerified: false,
        communityRating: 0,
        anonymized: false,
      };

      await env.PATTERNS.put(`pattern:${pattern.id}`, JSON.stringify(pattern));
      return 1;
    }
  }

  return patternsExtracted;
}

async function updateAgentMetrics(env: Env, interaction: LearningInteraction): Promise<void> {
  const key = `metrics:${interaction.agentType}:day`;
  const data = await env.METRICS.get(key);

  let metrics: LearningMetrics;
  if (data) {
    metrics = JSON.parse(data) as LearningMetrics;
  } else {
    metrics = {
      agentType: interaction.agentType,
      timeframe: 'day',
      interactionsLearned: 0,
      patternsExtracted: 0,
      improvementsMade: 0,
      avgResponseTime: 0,
      successRate: 0,
      userSatisfaction: 0,
      patternsShared: 0,
      patternsReceived: 0,
      communityContributions: 0,
    };
  }

  metrics.interactionsLearned++;
  metrics.avgResponseTime = Math.round(
    ((metrics.avgResponseTime * (metrics.interactionsLearned - 1)) + interaction.duration) / metrics.interactionsLearned
  );
  metrics.successRate = Math.round(
    ((metrics.successRate * (metrics.interactionsLearned - 1)) + (interaction.success ? 1 : 0)) / metrics.interactionsLearned * 100
  ) / 100;
  metrics.userSatisfaction = Math.round(
    ((metrics.userSatisfaction * (metrics.interactionsLearned - 1)) + interaction.quality) / metrics.interactionsLearned * 100
  ) / 100;

  await env.METRICS.put(key, JSON.stringify(metrics), { expirationTtl: 60 * 60 * 24 }); // 1 day
}

async function getPatterns(env: Env, filters: {
  category?: string;
  agent?: string;
  communityVerified?: boolean;
}): Promise<KnowledgePattern[]> {
  const patterns: KnowledgePattern[] = [];

  // This is simplified - in production, would use proper querying
  const keys = await env.PATTERNS.list();
  for (const key of keys.keys.slice(0, 100)) {
    const data = await env.PATTERNS.get(key.name);
    if (data) {
      const pattern = JSON.parse(data) as KnowledgePattern;

      // Apply filters
      if (filters.category && pattern.category !== filters.category) continue;
      if (filters.agent && !pattern.compatibleAgents.includes(filters.agent)) continue;
      if (filters.communityVerified && !pattern.communityVerified) continue;

      patterns.push(pattern);
    }
  }

  return patterns.sort((a, b) => b.successRate - a.successRate);
}

async function getAgentTeams(env: Env, taskType?: string): Promise<AgentTeamComposition[]> {
  if (!taskType) {
    // Return teams from all task types
    const allTeams: AgentTeamComposition[] = [];
    const keys = await env.LEARNING_DATA.list({ prefix: 'teams:' });

    for (const key of keys.keys) {
      const data = await env.LEARNING_DATA.get(key.name);
      if (data) {
        allTeams.push(...(JSON.parse(data) as AgentTeamComposition[]));
      }
    }

    return allTeams;
  }

  const data = await env.LEARNING_DATA.get(`teams:${taskType}`);
  return data ? JSON.parse(data) as AgentTeamComposition[] : [];
}

async function saveAgentTeams(env: Env, taskType: string, teams: AgentTeamComposition[]): Promise<void> {
  await env.LEARNING_DATA.put(`teams:${taskType}`, JSON.stringify(teams));
}

async function getLearningMetrics(env: Env, agentType: string, timeframe: LearningMetrics['timeframe']): Promise<LearningMetrics> {
  const key = `metrics:${agentType}:${timeframe}`;
  const data = await env.METRICS.get(key);

  if (data) {
    return JSON.parse(data) as LearningMetrics;
  }

  // Return empty metrics
  return {
    agentType,
    timeframe,
    interactionsLearned: 0,
    patternsExtracted: 0,
    improvementsMade: 0,
    avgResponseTime: 0,
    successRate: 0,
    userSatisfaction: 0,
    patternsShared: 0,
    patternsReceived: 0,
    communityContributions: 0,
  };
}

async function getCommunityPatterns(env: Env, filters: {
  category?: string;
  minRating?: number;
}): Promise<KnowledgePattern[]> {
  const patterns: KnowledgePattern[] = [];

  const keys = await env.COMMUNITY_KNOWLEDGE.list();
  for (const key of keys.keys.slice(0, 100)) {
    const data = await env.COMMUNITY_KNOWLEDGE.get(key.name);
    if (data) {
      const pattern = JSON.parse(data) as KnowledgePattern;

      if (!pattern.communityVerified) continue;
      if (filters.minRating && pattern.communityRating < filters.minRating) continue;
      if (filters.category && pattern.category !== filters.category) continue;

      patterns.push(pattern);
    }
  }

  return patterns.sort((a, b) => b.communityRating - a.communityRating);
}

function hashUserId(userId: string): string {
  // Simple hash for anonymization (use proper hashing in production)
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    const char = userId.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return `user_${Math.abs(hash).toString(16)}`;
}

function calculateTeamMatchScore(team: AgentTeamComposition, preferredAgents: string[]): number {
  let score = team.successRate;

  // Boost score if team uses preferred agents
  const preferredCount = team.agents.filter(a => preferredAgents.includes(a)).length;
  score += (preferredCount / team.agents.length) * 0.2;

  return Math.min(score, 1);
}

function calculatePatternRelevance(pattern: KnowledgePattern, command: string): number {
  // Simple relevance calculation (use embeddings in production)
  const patternInput = JSON.stringify(pattern.input).toLowerCase();
  const commandLower = command.toLowerCase();

  const commandWords = commandLower.split(/\s+/);
  const matches = commandWords.filter(word => patternInput.includes(word)).length;

  return matches / commandWords.length;
}

// ============================================================================
// Main Handler
// ============================================================================

export default {
  fetch: (request: Request, env: Env, ctx: ExecutionContext) =>
    router.handle(request, env, ctx).catch((error) => {
      console.error('Agent Learning Worker error:', error);
      return Response.json(
        { error: error.message || 'Internal server error' },
        { status: 500 }
      );
    }),
};
