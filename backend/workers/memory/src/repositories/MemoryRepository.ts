/**
 * Memory Repository
 *
 * Repository implementation for memory operations using D1.
 * Separates data access logic from business logic.
 *
 * @module memory/repositories/MemoryRepository
 */

import { D1Repository } from '../../../../shared/repository/src/base/D1Repository.js';
import type { Memory, SemanticMemory, ProceduralMemory, LearningProfile } from '../../../studylog-github/backend/lib/memory-system';

// ============================================================================
// Repository Types
// ============================================================================

export interface D1MemoryRecord {
  id: string;
  student_id: string;
  content: string;
  memory_type: string;
  tier: string;
  importance: number;
  emotional_valence: number;
  timestamp: number;
  expires_at: number | null;
  access_count: number;
  last_accessed: number;
  consolidation_count: number;
  topic: string | null;
  location: string | null;
  participants: string;
  related_concepts: string;
  is_temporal_landmark: number;
  landmark_type: string | null;
  landmark_reason: string | null;
  source: string | null;
  tags: string;
  metadata: string;
}

export interface D1SemanticMemoryRecord {
  id: string;
  student_id: string;
  content: string;
  patterns: string;
  rules: string;
  confidence: number;
  source_memory_ids: string;
  timestamp: number;
  last_updated: number;
  topic: string;
  examples: string;
}

export interface D1ProceduralMemoryRecord {
  id: string;
  student_id: string;
  skill: string;
  proficiency_level: number;
  practice_count: number;
  success_count: number;
  last_practiced: number;
  strength: number;
  source_memory_ids: string;
  metadata: string;
}

export interface D1LearningProfileRecord {
  student_id: string;
  working_memory: string;
  short_term_memory: string;
  long_term_memory: string;
  total_importance: number;
  last_consolidation: number;
  consolidation_count: number;
  memories_by_topic: string;
  avg_retention: number;
}

// ============================================================================
// Memory Repository
// ============================================================================

/**
 * Repository for episodic memory operations
 */
export class MemoryRepository extends D1Repository<D1MemoryRecord, string> {
  constructor(db: D1Database) {
    super(db, 'memories');
  }

  /**
   * Find memories by student ID
   */
  async findByStudentId(
    studentId: string,
    options?: {
      tier?: string;
      memoryType?: string;
      limit?: number;
      offset?: number;
    }
  ): Promise<D1MemoryRecord[]> {
    return this.findAll({
      filter: {
        student_id: studentId,
        ...(options?.tier && { tier: options.tier }),
        ...(options?.memoryType && { memory_type: options.memoryType }),
      } as Partial<D1MemoryRecord>,
      orderBy: 'timestamp' as keyof D1MemoryRecord,
      orderDirection: 'DESC',
      limit: options?.limit,
      offset: options?.offset,
    });
  }

  /**
   * Find temporal landmarks for a student
   */
  async findTemporalLandmarks(studentId: string, limit = 50): Promise<D1MemoryRecord[]> {
    const sql = `
      SELECT * FROM ${this.tableName}
      WHERE student_id = ? AND is_temporal_landmark = 1
      ORDER BY timestamp DESC
      LIMIT ?
    `;

    const result = await this.query<D1MemoryRecord>(sql, [studentId, limit]);
    return result;
  }

  /**
   * Update memory access statistics
   */
  async updateAccessStats(memoryId: string): Promise<void> {
    const sql = `
      UPDATE ${this.tableName}
      SET access_count = access_count + 1,
          last_accessed = ?
      WHERE id = ?
    `;

    await this.query(sql, [Date.now(), memoryId]);
  }

  /**
   * Increment consolidation count
   */
  async incrementConsolidation(memoryId: string): Promise<void> {
    const sql = `
      UPDATE ${this.tableName}
      SET consolidation_count = consolidation_count + 1
      WHERE id = ?
    `;

    await this.query(sql, [memoryId]);
  }

  /**
   * Delete expired memories
   */
  async deleteExpired(now: number = Date.now()): Promise<number> {
    const sql = `DELETE FROM ${this.tableName} WHERE expires_at IS NOT NULL AND expires_at < ?`;
    const result = await this.query(sql, [now]);

    // Return count of deleted rows
    const countResult = await this.query<{ count: number }>(
      'SELECT changes() as count',
      []
    );
    return countResult[0]?.count || 0;
  }

  /**
   * Get memory statistics for a student
   */
  async getStudentStats(studentId: string): Promise<{
    totalMemories: number;
    workingCount: number;
    shortTermCount: number;
    longTermCount: number;
    landmarkCount: number;
    avgEmotionalValence: number;
  }> {
    const sql = `
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN tier = 'working' THEN 1 ELSE 0 END) as working,
        SUM(CASE WHEN tier = 'short_term' THEN 1 ELSE 0 END) as short_term,
        SUM(CASE WHEN tier = 'long_term' THEN 1 ELSE 0 END) as long_term,
        SUM(CASE WHEN is_temporal_landmark = 1 THEN 1 ELSE 0 END) as landmarks,
        AVG(emotional_valence) as avg_emotion
      FROM ${this.tableName}
      WHERE student_id = ?
    `;

    const result = await this.query<{
      total: number;
      working: number;
      short_term: number;
      long_term: number;
      landmarks: number;
      avg_emotion: number;
    }>(sql, [studentId]);

    const stats = result[0];

    return {
      totalMemories: stats?.total || 0,
      workingCount: stats?.working || 0,
      shortTermCount: stats?.short_term || 0,
      longTermCount: stats?.long_term || 0,
      landmarkCount: stats?.landmarks || 0,
      avgEmotionalValence: Math.round((stats?.avg_emotion || 0) * 100) / 100,
    };
  }

  /**
   * Convert domain Memory to D1 record
   */
  static toD1Record(memory: Memory): Omit<D1MemoryRecord, 'id'> {
    return {
      student_id: memory.studentId,
      content: memory.content,
      memory_type: memory.memoryType,
      tier: memory.tier,
      importance: memory.importance,
      emotional_valence: memory.emotionalValence,
      timestamp: memory.timestamp,
      expires_at: memory.expiresAt || null,
      access_count: memory.accessCount,
      last_accessed: memory.lastAccessed,
      consolidation_count: memory.consolidationCount,
      topic: memory.topic || null,
      location: memory.location || null,
      participants: JSON.stringify(memory.participants),
      related_concepts: JSON.stringify(memory.relatedConcepts),
      is_temporal_landmark: memory.isTemporalLandmark ? 1 : 0,
      landmark_type: memory.landmarkType || null,
      landmark_reason: memory.landmarkReason || null,
      source: memory.source || null,
      tags: JSON.stringify(memory.tags),
      metadata: JSON.stringify(memory.metadata),
    };
  }

  /**
   * Convert D1 record to domain Memory
   */
  static fromD1Record(record: D1MemoryRecord): Memory {
    return {
      id: record.id,
      studentId: record.student_id,
      content: record.content,
      memoryType: record.memory_type,
      tier: record.tier,
      importance: record.importance,
      emotionalValence: record.emotional_valence,
      timestamp: record.timestamp,
      expiresAt: record.expires_at,
      accessCount: record.access_count,
      lastAccessed: record.last_accessed,
      consolidationCount: record.consolidation_count,
      topic: record.topic || undefined,
      location: record.location || undefined,
      participants: JSON.parse(record.participants),
      relatedConcepts: JSON.parse(record.related_concepts),
      isTemporalLandmark: record.is_temporal_landmark === 1,
      landmarkType: record.landmark_type || undefined,
      landmarkReason: record.landmark_reason || undefined,
      source: record.source || undefined,
      tags: JSON.parse(record.tags),
      metadata: JSON.parse(record.metadata),
    };
  }
}

// ============================================================================
// Semantic Memory Repository
// ============================================================================

/**
 * Repository for semantic memory operations
 */
export class SemanticMemoryRepository extends D1Repository<D1SemanticMemoryRecord, string> {
  constructor(db: D1Database) {
    super(db, 'semantic_memories');
  }

  /**
   * Find semantic memories by student ID
   */
  async findByStudentId(studentId: string): Promise<D1SemanticMemoryRecord[]> {
    return this.findAll({
      filter: { student_id: studentId } as Partial<D1SemanticMemoryRecord>,
    });
  }

  /**
   * Find by topic
   */
  async findByTopic(topic: string): Promise<D1SemanticMemoryRecord[]> {
    return this.findAll({
      filter: { topic } as Partial<D1SemanticMemoryRecord>,
      orderBy: 'timestamp' as keyof D1SemanticMemoryRecord,
      orderDirection: 'DESC',
    });
  }

  /**
   * Update confidence score
   */
  async updateConfidence(id: string, confidence: number): Promise<void> {
    const sql = `
      UPDATE ${this.tableName}
      SET confidence = ?, last_updated = ?
      WHERE id = ?
    `;

    await this.query(sql, [confidence, Date.now(), id]);
  }

  /**
   * Convert domain SemanticMemory to D1 record
   */
  static toD1Record(semantic: SemanticMemory): Omit<D1SemanticMemoryRecord, 'id'> {
    return {
      student_id: semantic.studentId,
      content: semantic.content,
      patterns: JSON.stringify(semantic.patterns),
      rules: JSON.stringify(semantic.rules),
      confidence: semantic.confidence,
      source_memory_ids: JSON.stringify(semantic.sourceMemoryIds),
      timestamp: semantic.timestamp,
      last_updated: semantic.lastUpdated,
      topic: semantic.topic,
      examples: JSON.stringify(semantic.examples),
    };
  }

  /**
   * Convert D1 record to domain SemanticMemory
   */
  static fromD1Record(record: D1SemanticMemoryRecord): SemanticMemory {
    return {
      id: record.id,
      studentId: record.student_id,
      content: record.content,
      patterns: JSON.parse(record.patterns),
      rules: JSON.parse(record.rules),
      confidence: record.confidence,
      sourceMemoryIds: JSON.parse(record.source_memory_ids),
      timestamp: record.timestamp,
      lastUpdated: record.last_updated,
      topic: record.topic,
      examples: JSON.parse(record.examples),
    };
  }
}

// ============================================================================
// Procedural Memory Repository
// ============================================================================

/**
 * Repository for procedural memory operations
 */
export class ProceduralMemoryRepository extends D1Repository<D1ProceduralMemoryRecord, string> {
  constructor(db: D1Database) {
    super(db, 'procedural_memories');
  }

  /**
   * Find procedural memories by student ID
   */
  async findByStudentId(studentId: string): Promise<D1ProceduralMemoryRecord[]> {
    return this.findAll({
      filter: { student_id: studentId } as Partial<D1ProceduralMemoryRecord>,
    });
  }

  /**
   * Find by skill name
   */
  async findBySkill(skill: string): Promise<D1ProceduralMemoryRecord[]> {
    return this.findAll({
      filter: { skill } as Partial<D1ProceduralMemoryRecord>,
    });
  }

  /**
   * Update practice statistics
   */
  async updatePractice(
    id: string,
    success: boolean,
    strength: number
  ): Promise<void> {
    const sql = `
      UPDATE ${this.tableName}
      SET practice_count = practice_count + 1,
          ${success ? 'success_count = success_count + 1,' : ''}
          strength = ?,
          last_practiced = ?
      WHERE id = ?
    `;

    await this.query(sql, [strength, Date.now(), id]);
  }

  /**
   * Convert domain ProceduralMemory to D1 record
   */
  static toD1Record(procedural: ProceduralMemory): Omit<D1ProceduralMemoryRecord, 'id'> {
    return {
      student_id: procedural.studentId,
      skill: procedural.skill,
      proficiency_level: procedural.proficiencyLevel,
      practice_count: procedural.practiceCount,
      success_count: procedural.successCount,
      last_practiced: procedural.lastPracticed,
      strength: procedural.strength,
      source_memory_ids: JSON.stringify(procedural.sourceMemoryIds),
      metadata: JSON.stringify(procedural.metadata),
    };
  }

  /**
   * Convert D1 record to domain ProceduralMemory
   */
  static fromD1Record(record: D1ProceduralMemoryRecord): ProceduralMemory {
    return {
      id: record.id,
      studentId: record.student_id,
      skill: record.skill,
      proficiencyLevel: record.proficiency_level,
      practiceCount: record.practice_count,
      successCount: record.success_count,
      lastPracticed: record.last_practiced,
      strength: record.strength,
      sourceMemoryIds: JSON.parse(record.source_memory_ids),
      metadata: JSON.parse(record.metadata),
    };
  }
}

// ============================================================================
// Learning Profile Repository
// ============================================================================

/**
 * Repository for learning profile operations
 */
export class LearningProfileRepository extends D1Repository<D1LearningProfileRecord, string> {
  constructor(db: D1Database) {
    super(db, 'learning_profiles');
  }

  /**
   * Get or create learning profile
   */
  async getOrCreate(studentId: string): Promise<D1LearningProfileRecord> {
    const existing = await this.findById(studentId);

    if (existing) {
      return existing;
    }

    // Create new profile
    const newProfile: Omit<D1LearningProfileRecord, 'student_id'> = {
      working_memory: JSON.stringify([]),
      short_term_memory: JSON.stringify([]),
      long_term_memory: JSON.stringify([]),
      total_importance: 0,
      last_consolidation: Date.now(),
      consolidation_count: 0,
      memories_by_topic: JSON.stringify({}),
      avg_retention: 0,
    };

    await this.create({
      student_id: studentId,
      ...newProfile,
    } as unknown as Omit<D1LearningProfileRecord, 'id'>);

    return {
      student_id: studentId,
      ...newProfile,
    };
  }

  /**
   * Update learning profile
   */
  async updateProfile(
    studentId: string,
    updates: Partial<Omit<D1LearningProfileRecord, 'student_id'>>
  ): Promise<void> {
    await this.update(studentId, updates as Partial<D1LearningProfileRecord>);
  }

  /**
   * Increment consolidation count
   */
  async incrementConsolidation(studentId: string): Promise<void> {
    const sql = `
      UPDATE ${this.tableName}
      SET consolidation_count = consolidation_count + 1,
          last_consolidation = ?
      WHERE student_id = ?
    `;

    await this.query(sql, [Date.now(), studentId]);
  }
}
