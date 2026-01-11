/**
 * Character Context Library - Database Layer
 *
 * D1 database operations for character sheets and related data.
 */

import type {
  Env,
  CharacterSheet,
  CharacterVersionHistory,
  CharacterInteraction,
  LoRAAdapter,
  LoRATrainingJob,
  LoRAABTest,
  MaturityThreshold,
  MaturityCheckResponse,
  CreateCharacterRequest,
  UpdateCharacterRequest,
  LogInteractionRequest,
  CharacterSheetSummary,
  MaturityLevel,
  Product,
  CharacterType,
} from './types';

// ============================================================================
// Character Sheet Operations
// ============================================================================

/**
 * Get a character sheet by ID
 */
export async function getCharacter(
  db: D1Database,
  characterId: string
): Promise<CharacterSheet | null> {
  const result = await db
    .prepare(`
      SELECT * FROM character_sheets
      WHERE character_id = ?
    `)
    .bind(characterId)
    .first();

  if (!result) return null;

  return mapCharacterFromDb(result);
}

/**
 * List character sheets with filtering and pagination
 */
export async function listCharacters(
  db: D1Database,
  options: {
    product?: Product;
    characterType?: CharacterType;
    isActive?: boolean;
    isPublic?: boolean;
    maturityLevel?: MaturityLevel;
    page?: number;
    pageSize?: number;
  } = {}
): Promise<{ characters: CharacterSheetSummary[]; total: number }> {
  const {
    product,
    characterType,
    isActive,
    isPublic,
    maturityLevel,
    page = 1,
    pageSize = 50,
  } = options;

  // Build WHERE clause
  const conditions: string[] = ['1=1'];
  const bindings: unknown[] = [];

  if (product) {
    conditions.push('product = ?');
    bindings.push(product);
  }

  if (characterType) {
    conditions.push('character_type = ?');
    bindings.push(characterType);
  }

  if (isActive !== undefined) {
    conditions.push('is_active = ?');
    bindings.push(isActive ? 1 : 0);
  }

  if (isPublic !== undefined) {
    conditions.push('is_public = ?');
    bindings.push(isPublic ? 1 : 0);
  }

  if (maturityLevel !== undefined) {
    conditions.push('maturity_level = ?');
    bindings.push(maturityLevel);
  }

  const whereClause = conditions.join(' AND ');

  // Get total count
  const countResult = await db
    .prepare(`
      SELECT COUNT(*) as count FROM character_sheets
      WHERE ${whereClause}
    `)
    .bind(...bindings)
    .first();

  const total = (countResult?.count as number) || 0;

  // Get paginated results
  const offset = (page - 1) * pageSize;
  const results = await db
    .prepare(`
      SELECT
        character_id, name, character_type, product, version,
        interaction_count, maturity_level, is_active,
        current_lora_adapter, updated_at
      FROM character_sheets
      WHERE ${whereClause}
      ORDER BY updated_at DESC
      LIMIT ? OFFSET ?
    `)
    .bind(...bindings, pageSize, offset)
    .all();

  const characters = (results.results || []).map(mapCharacterSummaryFromDb);

  return { characters, total };
}

/**
 * Create a new character sheet
 */
export async function createCharacter(
  db: D1Database,
  request: CreateCharacterRequest,
  createdBy?: string
): Promise<CharacterSheet> {
  const characterId = `char_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  const now = Date.now();

  // Determine maturity threshold from default values
  let maturityThreshold = request.maturityThreshold;
  if (!maturityThreshold) {
    const threshold = await getDefaultMaturityThreshold(
      db,
      request.characterType,
      request.product
    );
    maturityThreshold = threshold?.level3Threshold || 5000;
  }

  await db
    .prepare(`
      INSERT INTO character_sheets (
        character_id, name, description,
        version,
        base_model, base_model_provider,
        system_prompt, personality_traits, knowledge_base, behavior_patterns,
        product, character_type,
        maturity_threshold, maturity_level,
        created_at, updated_at, created_by,
        is_active, is_public
      ) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)
    `)
    .bind(
      characterId,
      request.name,
      request.description || null,
      request.baseModel,
      request.baseModelProvider,
      request.systemPrompt || null,
      JSON.stringify(request.personalityTraits || {}),
      JSON.stringify(request.knowledgeBase || {}),
      JSON.stringify(request.behaviorPatterns || {}),
      request.product,
      request.characterType,
      maturityThreshold,
      now,
      now,
      createdBy || null,
      1,
      request.isPublic ? 1 : 0
    )
    .run();

  return (await getCharacter(db, characterId))!;
}

/**
 * Update a character sheet (creates new version)
 */
export async function updateCharacter(
  db: D1Database,
  characterId: string,
  request: UpdateCharacterRequest,
  changedBy?: string
): Promise<CharacterSheet> {
  const now = Date.now();

  // Get current character
  const current = await getCharacter(db, characterId);
  if (!current) {
    throw new Error('Character not found');
  }

  // Save current version to history
  await saveCharacterVersion(db, current, request.changeReason, changedBy);

  // Build update fields
  const updates: string[] = [];
  const bindings: unknown[] = [];

  if (request.name !== undefined) {
    updates.push('name = ?');
    bindings.push(request.name);
  }
  if (request.description !== undefined) {
    updates.push('description = ?');
    bindings.push(request.description);
  }
  if (request.systemPrompt !== undefined) {
    updates.push('system_prompt = ?');
    bindings.push(request.systemPrompt);
  }
  if (request.personalityTraits !== undefined) {
    updates.push('personality_traits = ?');
    bindings.push(JSON.stringify(request.personalityTraits));
  }
  if (request.knowledgeBase !== undefined) {
    updates.push('knowledge_base = ?');
    bindings.push(JSON.stringify(request.knowledgeBase));
  }
  if (request.behaviorPatterns !== undefined) {
    updates.push('behavior_patterns = ?');
    bindings.push(JSON.stringify(request.behaviorPatterns));
  }

  // Always update version and timestamp
  updates.push('version = version + 1');
  updates.push('updated_at = ?');
  bindings.push(now);

  bindings.push(characterId);

  await db
    .prepare(`
      UPDATE character_sheets
      SET ${updates.join(', ')}
      WHERE character_id = ?
    `)
    .bind(...bindings)
    .run();

  return (await getCharacter(db, characterId))!;
}

/**
 * Delete (deactivate) a character
 */
export async function deleteCharacter(db: D1Database, characterId: string): Promise<boolean> {
  const result = await db
    .prepare(`
      UPDATE character_sheets
      SET is_active = 0
      WHERE character_id = ?
    `)
    .bind(characterId)
    .run();

  return (result.meta.changes || 0) > 0;
}

// ============================================================================
// Version History Operations
// ============================================================================

/**
 * Save character version to history
 */
async function saveCharacterVersion(
  db: D1Database,
  character: CharacterSheet,
  reason?: string,
  changedBy?: string
): Promise<void> {
  const historyId = `hist_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;

  await db
    .prepare(`
      INSERT INTO character_version_history (
        history_id, character_id, version,
        character_snapshot, change_reason, changed_by,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .bind(
      historyId,
      character.characterId,
      character.version,
      JSON.stringify(character),
      reason || null,
      changedBy || null,
      Date.now()
    )
    .run();
}

/**
 * Get version history for a character
 */
export async function getCharacterVersions(
  db: D1Database,
  characterId: string
): Promise<CharacterVersionHistory[]> {
  const results = await db
    .prepare(`
      SELECT * FROM character_version_history
      WHERE character_id = ?
      ORDER BY version DESC
    `)
    .bind(characterId)
    .all();

  return (results.results || []).map((row: any) => ({
    historyId: row.history_id,
    characterId: row.character_id,
    version: row.version,
    characterSnapshot: JSON.parse(row.character_snapshot),
    changeReason: row.change_reason,
    changedBy: row.changed_by,
    createdAt: row.created_at,
  }));
}

// ============================================================================
// Interaction Operations
// ============================================================================

/**
 * Log an interaction for a character
 */
export async function logInteraction(
  db: D1Database,
  request: LogInteractionRequest
): Promise<CharacterInteraction> {
  const interactionId = `inter_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  const now = Date.now();

  await db
    .prepare(`
      INSERT INTO character_interactions (
        interaction_id, character_id, session_id, user_id,
        user_message, character_response,
        timestamp, context_type, module, tokens_used,
        user_rating, was_helpful, feedback,
        training_record_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .bind(
      interactionId,
      request.characterId,
      request.sessionId || null,
      request.userId || null,
      request.userMessage,
      request.characterResponse,
      now,
      request.contextType || null,
      request.module || null,
      request.tokensUsed || null,
      request.userRating || null,
      request.wasHelpful !== undefined ? (request.wasHelpful ? 1 : 0) : null,
      request.feedback || null,
      request.trainingRecordId || null
    )
    .run();

  // Update character interaction count and check maturity
  await updateCharacterInteractionStats(db, request.characterId);

  return (await getInteraction(db, interactionId))!;
}

/**
 * Get an interaction by ID
 */
async function getInteraction(
  db: D1Database,
  interactionId: string
): Promise<CharacterInteraction | null> {
  const result = await db
    .prepare(`
      SELECT * FROM character_interactions
      WHERE interaction_id = ?
    `)
    .bind(interactionId)
    .first();

  if (!result) return null;

  return mapInteractionFromDb(result);
}

/**
 * Get recent interactions for a character
 */
export async function getRecentInteractions(
  db: D1Database,
  characterId: string,
  limit = 100
): Promise<CharacterInteraction[]> {
  const results = await db
    .prepare(`
      SELECT * FROM character_interactions
      WHERE character_id = ?
      ORDER BY timestamp DESC
      LIMIT ?
    `)
    .bind(characterId, limit)
    .all();

  return (results.results || []).map(mapInteractionFromDb);
}

/**
 * Update character interaction stats and check maturity
 */
async function updateCharacterInteractionStats(
  db: D1Database,
  characterId: string
): Promise<void> {
  const now = Date.now();

  // Update interaction count
  await db
    .prepare(`
      UPDATE character_sheets
      SET
        interaction_count = interaction_count + 1,
        updated_at = ?
      WHERE character_id = ?
    `)
    .bind(now, characterId)
    .run();

  // Recalculate maturity level
  await recalculateMaturityLevel(db, characterId);
}

/**
 * Recalculate maturity level for a character
 */
async function recalculateMaturityLevel(
  db: D1Database,
  characterId: string
): Promise<void> {
  // Get character and thresholds
  const character = await getCharacter(db, characterId);
  if (!character) return;

  const threshold = await getDefaultMaturityThreshold(
    db,
    character.characterType,
    character.product
  );
  if (!threshold) return;

  // Determine maturity level based on interaction count
  let newLevel: MaturityLevel = 0;
  const count = character.interactionCount;

  if (count >= threshold.level5Threshold) newLevel = 5;
  else if (count >= threshold.level4Threshold) newLevel = 4;
  else if (count >= threshold.level3Threshold) newLevel = 3;
  else if (count >= threshold.level2Threshold) newLevel = 2;
  else if (count >= threshold.level1Threshold) newLevel = 1;

  // Update if changed
  if (newLevel !== character.maturityLevel) {
    await db
      .prepare(`
        UPDATE character_sheets
        SET maturity_level = ?
        WHERE character_id = ?
      `)
      .bind(newLevel, characterId)
      .run();
  }
}

/**
 * Check if a character is ready for training
 */
export async function checkMaturity(
  db: D1Database,
  characterId: string
): Promise<MaturityCheckResponse> {
  const character = await getCharacter(db, characterId);
  if (!character) {
    throw new Error('Character not found');
  }

  const threshold = await getDefaultMaturityThreshold(
    db,
    character.characterType,
    character.product
  );

  if (!threshold) {
    throw new Error('No maturity threshold found for character type');
  }

  const readyForTraining =
    character.interactionCount >= threshold.level3Threshold &&
    (!character.lastTrainingAt ||
      character.interactionCount - (character.lastTrainingAt || 0) >=
        threshold.level3Threshold);

  const recommendedActions: string[] = [];

  if (character.maturityLevel < 1) {
    recommendedActions.push('Continue interactions to reach Level 1 maturity');
  } else if (character.maturityLevel < 2) {
    recommendedActions.push('Character developing basic patterns');
  } else if (character.maturityLevel < 3) {
    recommendedActions.push('Character showing distinct traits');
  } else if (character.maturityLevel >= 3 && readyForTraining) {
    recommendedActions.push('Ready for LoRA training - submit training job');
  }

  if (character.maturityLevel >= 4) {
    recommendedActions.push('Consider second-generation LoRA training');
  }

  return {
    characterId: character.characterId,
    maturityLevel: character.maturityLevel,
    interactionCount: character.interactionCount,
    thresholds: {
      level1: threshold.level1Threshold,
      level2: threshold.level2Threshold,
      level3: threshold.level3Threshold,
      level4: threshold.level4Threshold,
      level5: threshold.level5Threshold,
    },
    readyForTraining,
    recommendedActions,
  };
}

/**
 * Get characters ready for training
 */
export async function getCharactersReadyForTraining(
  db: D1Database,
  product?: Product
): Promise<CharacterSheet[]> {
  let query = `
    SELECT cs.* FROM character_sheets cs
    INNER JOIN maturity_thresholds mt
      ON cs.character_type = mt.character_type
      AND cs.product = mt.product
    WHERE cs.is_active = 1
      AND cs.interaction_count >= mt.level_3_threshold
  `;

  const bindings: unknown[] = [];

  if (product) {
    query += ' AND cs.product = ?';
    bindings.push(product);
  }

  const results = await db.prepare(query).bind(...bindings).all();

  return (results.results || []).map(mapCharacterFromDb);
}

// ============================================================================
// Maturity Threshold Operations
// ============================================================================

/**
 * Get default maturity threshold for character type and product
 */
async function getDefaultMaturityThreshold(
  db: D1Database,
  characterType: CharacterType,
  product: Product
): Promise<MaturityThreshold | null> {
  const result = await db
    .prepare(`
      SELECT * FROM maturity_thresholds
      WHERE character_type = ? AND product = ?
    `)
    .bind(characterType, product)
    .first();

  if (!result) return null;

  return {
    thresholdId: result.threshold_id,
    characterType: result.character_type,
    product: result.product,
    level1Threshold: result.level_1_threshold,
    level2Threshold: result.level_2_threshold,
    level3Threshold: result.level_3_threshold,
    level4Threshold: result.level_4_threshold,
    level5Threshold: result.level_5_threshold,
  };
}

/**
 * Get or create maturity threshold
 */
export async function getOrCreateMaturityThreshold(
  db: D1Database,
  characterType: CharacterType,
  product: Product,
  defaults?: Partial<MaturityThreshold>
): Promise<MaturityThreshold> {
  const existing = await getDefaultMaturityThreshold(db, characterType, product);

  if (existing) return existing;

  // Create with defaults
  const thresholdId = `thresh_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  const thresholds = defaults || getDefaultThresholds(characterType);

  await db
    .prepare(`
      INSERT INTO maturity_thresholds (
        threshold_id, character_type, product,
        level_1_threshold, level_2_threshold, level_3_threshold,
        level_4_threshold, level_5_threshold
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .bind(
      thresholdId,
      characterType,
      product,
      thresholds.level1Threshold || 500,
      thresholds.level2Threshold || 2000,
      thresholds.level3Threshold || 5000,
      thresholds.level4Threshold || 10000,
      thresholds.level5Threshold || 25000
    )
    .run();

  return (await getDefaultMaturityThreshold(db, characterType, product))!;
}

/**
 * Get default thresholds for character type
 */
function getDefaultThresholds(
  characterType: CharacterType
): Partial<MaturityThreshold> {
  switch (characterType) {
    case 'tutor':
      return {
        level1Threshold: 200,
        level2Threshold: 1000,
        level3Threshold: 2500,
        level4Threshold: 5000,
        level5Threshold: 15000,
      };
    case 'npc':
      return {
        level1Threshold: 500,
        level2Threshold: 2500,
        level3Threshold: 5000,
        level4Threshold: 10000,
        level5Threshold: 25000,
      };
    case 'agent':
      return {
        level1Threshold: 1000,
        level2Threshold: 5000,
        level3Threshold: 10000,
        level4Threshold: 25000,
        level5Threshold: 50000,
      };
    default:
      return {
        level1Threshold: 500,
        level2Threshold: 2500,
        level3Threshold: 5000,
        level4Threshold: 10000,
        level5Threshold: 25000,
      };
  }
}

// ============================================================================
// LoRA Adapter Operations
// ============================================================================

/**
 * Get active adapter for a character
 */
export async function getActiveAdapter(
  db: D1Database,
  characterId: string
): Promise<LoRAAdapter | null> {
  const result = await db
    .prepare(`
      SELECT la.* FROM lora_adapters la
      INNER JOIN character_sheets cs ON cs.current_lora_adapter = la.adapter_id
      WHERE cs.character_id = ? AND la.is_active = 1
    `)
    .bind(characterId)
    .first();

  if (!result) return null;

  return mapAdapterFromDb(result);
}

/**
 * Set active adapter for a character
 */
export async function setActiveAdapter(
  db: D1Database,
  characterId: string,
  adapterId: string
): Promise<void> {
  await db
    .prepare(`
      UPDATE character_sheets
      SET current_lora_adapter = ?
      WHERE character_id = ?
    `)
    .bind(adapterId, characterId)
    .run();

  // Update adapter status
  await db
    .prepare(`
      UPDATE lora_adapters
      SET is_active = 1, promoted_at = ?
      WHERE adapter_id = ?
    `)
    .bind(Date.now(), adapterId)
    .run();

  // Deactivate other adapters for this character
  await db
    .prepare(`
      UPDATE lora_adapters
      SET is_active = 0
      WHERE character_id = ? AND adapter_id != ?
    `)
    .bind(characterId, adapterId)
    .run();
}

// ============================================================================
// Training Job Operations
// ============================================================================

/**
 * Create a training job
 */
export async function createTrainingJob(
  db: D1Database,
  characterId: string,
  baseModel: string,
  trainingConfig: unknown,
  trainingDataCount: number,
  priority = 0
): Promise<string> {
  const jobId = `job_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  const now = Date.now();

  // Get character version
  const character = await getCharacter(db, characterId);
  if (!character) {
    throw new Error('Character not found');
  }

  await db
    .prepare(`
      INSERT INTO lora_training_jobs (
        job_id, character_id, character_version,
        base_model, training_config,
        training_data_count, train_test_split,
        status, priority,
        submitted_at
      ) VALUES (?, ?, ?, ?, ?, ?, 0.9, 'pending', ?, ?)
    `)
    .bind(
      jobId,
      characterId,
      character.version,
      baseModel,
      JSON.stringify(trainingConfig),
      trainingDataCount,
      priority,
      now
    )
    .run();

  return jobId;
}

/**
 * Get pending training jobs
 */
export async function getPendingTrainingJobs(
  db: D1Database,
  limit = 10
): Promise<LoRATrainingJob[]> {
  const results = await db
    .prepare(`
      SELECT * FROM lora_training_jobs
      WHERE status = 'pending'
      ORDER BY priority DESC, submitted_at ASC
      LIMIT ?
    `)
    .bind(limit)
    .all();

  return (results.results || []).map(mapTrainingJobFromDb);
}

/**
 * Update training job status
 */
export async function updateTrainingJobStatus(
  db: D1Database,
  jobId: string,
  status: string,
  outputAdapterId?: string,
  validationMetrics?: unknown,
  errorMessage?: string
): Promise<void> {
  const updates: string[] = ['status = ?'];
  const bindings: unknown[] = [status];

  if (status === 'running') {
    updates.push('started_at = ?');
    bindings.push(Date.now());
  } else if (
    status === 'completed' ||
    status === 'failed' ||
    status === 'validating'
  ) {
    updates.push('completed_at = ?');
    bindings.push(Date.now());
  }

  if (outputAdapterId) {
    updates.push('output_adapter_id = ?');
    bindings.push(outputAdapterId);
  }

  if (validationMetrics) {
    updates.push('validation_metrics = ?');
    bindings.push(JSON.stringify(validationMetrics));
  }

  if (errorMessage) {
    updates.push('error_message = ?');
    bindings.push(errorMessage);
  }

  bindings.push(jobId);

  await db
    .prepare(`
      UPDATE lora_training_jobs
      SET ${updates.join(', ')}
      WHERE job_id = ?
    `)
    .bind(...bindings)
    .run();
}

// ============================================================================
// A/B Test Operations
// ============================================================================

/**
 * Create an A/B test
 */
export async function createABTest(
  db: D1Database,
  characterId: string,
  adapterA: string,
  adapterB: string,
  splitPercentage: number,
  minSampleSize = 100,
  testDurationMs?: number
): Promise<string> {
  const testId = `abtest_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  const now = Date.now();

  await db
    .prepare(`
      INSERT INTO lora_ab_tests (
        test_id, character_id,
        adapter_a, adapter_b,
        split_percentage, min_sample_size, test_duration_ms,
        status, started_at, total_requests
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'running', ?, 0)
    `)
    .bind(
      testId,
      characterId,
      adapterA,
      adapterB,
      splitPercentage,
      minSampleSize,
      testDurationMs || null,
      now
    )
    .run();

  return testId;
}

/**
 * Get A/B test by ID
 */
export async function getABTest(
  db: D1Database,
  testId: string
): Promise<LoRAABTest | null> {
  const result = await db
    .prepare(`
      SELECT * FROM lora_ab_tests
      WHERE test_id = ?
    `)
    .bind(testId)
    .first();

  if (!result) return null;

  return mapABTestFromDb(result);
}

/**
 * Record performance metric for an adapter
 */
export async function recordAdapterMetric(
  db: D1Database,
  adapterId: string,
  characterId: string,
  requestId: string,
  latencyMs: number,
  errorOccurred: boolean,
  abTestId?: string,
  tokensGenerated?: number
): Promise<void> {
  const metricId = `metric_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;

  await db
    .prepare(`
      INSERT INTO adapter_performance_metrics (
        metric_id, adapter_id, character_id, ab_test_id,
        request_id, timestamp,
        latency_ms, tokens_generated,
        error_occurred
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .bind(
      metricId,
      adapterId,
      characterId,
      abTestId || null,
      requestId,
      Date.now(),
      latencyMs,
      tokensGenerated || null,
      errorOccurred ? 1 : 0
    )
    .run();

  // Update A/B test request count if applicable
  if (abTestId) {
    await db
      .prepare(`
        UPDATE lora_ab_tests
        SET total_requests = total_requests + 1
        WHERE test_id = ?
      `)
      .bind(abTestId)
      .run();
  }
}

// ============================================================================
// Mapping Functions
// ============================================================================

function mapCharacterFromDb(row: any): CharacterSheet {
  return {
    characterId: row.character_id,
    name: row.name,
    description: row.description,
    version: row.version,
    parentVersion: row.parent_version,
    baseModel: row.base_model,
    baseModelProvider: row.base_model_provider,
    systemPrompt: row.system_prompt,
    personalityTraits: row.personality_traits
      ? JSON.parse(row.personality_traits)
      : undefined,
    knowledgeBase: row.knowledge_base ? JSON.parse(row.knowledge_base) : undefined,
    behaviorPatterns: row.behavior_patterns
      ? JSON.parse(row.behavior_patterns)
      : undefined,
    interactionCount: row.interaction_count,
    sessionCount: row.session_count,
    totalTokensGenerated: row.total_tokens_generated,
    maturityThreshold: row.maturity_threshold,
    maturityLevel: row.maturity_level,
    lastTrainingAt: row.last_training_at,
    currentLoraAdapter: row.current_lora_adapter,
    product: row.product,
    characterType: row.character_type,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    createdBy: row.created_by,
    isActive: row.is_active === 1,
    isPublic: row.is_public === 1,
  };
}

function mapCharacterSummaryFromDb(row: any): CharacterSheetSummary {
  return {
    characterId: row.character_id,
    name: row.name,
    characterType: row.character_type,
    product: row.product,
    version: row.version,
    interactionCount: row.interaction_count,
    maturityLevel: row.maturity_level,
    isActive: row.is_active === 1,
    currentLoraAdapter: row.current_lora_adapter,
    updatedAt: row.updated_at,
  };
}

function mapInteractionFromDb(row: any): CharacterInteraction {
  return {
    interactionId: row.interaction_id,
    characterId: row.character_id,
    sessionId: row.session_id,
    userId: row.user_id,
    userMessage: row.user_message,
    characterResponse: row.character_response,
    timestamp: row.timestamp,
    contextType: row.context_type,
    module: row.module,
    tokensUsed: row.tokens_used,
    userRating: row.user_rating,
    wasHelpful: row.was_helpful === 1,
    feedback: row.feedback,
    trainingRecordId: row.training_record_id,
  };
}

function mapAdapterFromDb(row: any): LoRAAdapter {
  return {
    adapterId: row.adapter_id,
    characterId: row.character_id,
    characterVersion: row.character_version,
    baseModel: row.base_model,
    rank: row.rank,
    alpha: row.alpha,
    dropout: row.dropout,
    targetModules: row.target_modules ? JSON.parse(row.target_modules) : [],
    r2Key: row.r2_key,
    fileSizeBytes: row.file_size_bytes,
    trainingJobId: row.training_job_id,
    validationMetrics: row.validation_metrics
      ? JSON.parse(row.validation_metrics)
      : undefined,
    trainingMetrics: row.training_metrics
      ? JSON.parse(row.training_metrics)
      : undefined,
    isActive: row.is_active === 1,
    isCanary: row.is_canary === 1,
    canaryPercentage: row.canary_percentage,
    createdAt: row.created_at,
    promotedAt: row.promoted_at,
    deprecatedAt: row.deprecated_at,
  };
}

function mapTrainingJobFromDb(row: any): LoRATrainingJob {
  return {
    jobId: row.job_id,
    characterId: row.character_id,
    characterVersion: row.character_version,
    baseModel: row.base_model,
    trainingConfig: JSON.parse(row.training_config),
    trainingDataCount: row.training_data_count,
    trainTestSplit: row.train_test_split,
    status: row.status,
    priority: row.priority,
    submittedAt: row.submitted_at,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    trainingLocation: row.training_location,
    workerId: row.worker_id,
    outputAdapterId: row.output_adapter_id,
    validationMetrics: row.validation_metrics
      ? JSON.parse(row.validation_metrics)
      : undefined,
    errorMessage: row.error_message,
  };
}

function mapABTestFromDb(row: any): LoRAABTest {
  return {
    testId: row.test_id,
    characterId: row.character_id,
    adapterA: row.adapter_a,
    adapterB: row.adapter_b,
    splitPercentage: row.split_percentage,
    minSampleSize: row.min_sample_size,
    testDurationMs: row.test_duration_ms,
    status: row.status,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    winner: row.winner,
    confidenceLevel: row.confidence_level,
    metricsA: row.metrics_a ? JSON.parse(row.metrics_a) : undefined,
    metricsB: row.metrics_b ? JSON.parse(row.metrics_b) : undefined,
    totalRequests: row.total_requests,
  };
}
