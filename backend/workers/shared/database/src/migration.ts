/**
 * Database Migration Manager for D1 Performance Optimizations
 *
 * Handles schema optimizations and data migrations:
 * - Index creation and management
 * - Data migration for performance improvements
 * - Schema updates for new features
 * - Migration history tracking
 */

export interface Migration {
  id: string;
  name: string;
  version: string;
  description: string;
  up: string;
  down: string;
  dependencies?: string[];
}

export interface MigrationResult {
  success: boolean;
  migration: Migration;
  error?: string;
  executionTime: number;
  timestamp: Date;
}

/**
 * Migration Manager for D1 Database Performance
 */
export class MigrationManager {
  private db: any;
  private migrations: Migration[] = [];
  private migrationTable = 'schema_migrations';

  constructor(db: any) {
    this.db = db;
    this.initializeMigrations();
  }

  /**
   * Initialize and register all migrations
   */
  private initializeMigrations(): void {
    this.migrations = [
      {
        id: '001_create_session_participants_junction',
        name: 'Create Session Participants Junction Table',
        version: '1.0.0',
        description: 'Replace JSON array searches with proper junction table',
        up: `
          -- Create junction table for session participants
          CREATE TABLE IF NOT EXISTS session_participants (
            session_id TEXT NOT NULL,
            student_id TEXT NOT NULL,
            joined_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
            left_at INTEGER,
            PRIMARY KEY (session_id, student_id)
          );

          -- Create indexes
          CREATE INDEX IF NOT EXISTS idx_session_participants_session ON session_participants(session_id);
          CREATE INDEX IF NOT EXISTS idx_session_participants_student ON session_participants(student_id);
          CREATE INDEX IF NOT EXISTS idx_session_participants_both ON session_participants(session_id, student_id);
        `,
        down: `
          DROP TABLE IF EXISTS session_participants;
        `
      },
      {
        id: '002_create_character_interactions_index',
        name: 'Create Character Interactions Index',
        version: '1.0.1',
        description: 'Optimize character interaction queries',
        up: `
          CREATE INDEX IF NOT EXISTS idx_character_interactions_character ON character_interactions(character_id);
          CREATE INDEX IF NOT EXISTS idx_character_interactions_student ON character_interactions(student_id);
          CREATE INDEX IF NOT EXISTS idx_character_interactions_time ON character_interactions(interaction_time DESC);
        `,
        down: `
          DROP INDEX IF EXISTS idx_character_interactions_character;
          DROP INDEX IF EXISTS idx_character_interactions_student;
          DROP INDEX IF EXISTS idx_character_interactions_time;
        `
      },
      {
        id: '003_optimize_memories_indexes',
        name: 'Optimize Memory Tables Indexes',
        version: '1.0.2',
        description: 'Add composite indexes for memory queries',
        up: `
          -- Composite indexes for memory queries
          CREATE INDEX IF NOT EXISTS idx_memories_student_topic ON memories(student_id, topic);
          CREATE INDEX IF NOT EXISTS idx_memories_student_timestamp_desc ON memories(student_id, timestamp DESC);
          CREATE INDEX IF NOT EXISTS idx_memories_temporal_landmarks ON memories(student_id, is_temporal_landmark, timestamp DESC);
          CREATE INDEX IF NOT EXISTS idx_memories_emotional_range ON memories(student_id, emotional_valence);
        `,
        down: `
          DROP INDEX IF EXISTS idx_memories_student_topic;
          DROP INDEX IF EXISTS idx_memories_student_timestamp_desc;
          DROP INDEX IF EXISTS idx_memories_temporal_landmarks;
          DROP INDEX IF EXISTS idx_memories_emotional_range;
        `
      },
      {
        id: '004_create_routing_indexes',
        name: 'Create Routing History Indexes',
        version: '1.0.3',
        description: 'Optimize routing history queries',
        up: `
          CREATE INDEX IF NOT EXISTS idx_routing_history_student_source_success ON routing_history(student_id, source, success);
          CREATE INDEX IF NOT EXISTS idx_routing_history_cost ON routing_history(student_id, cost_estimate);
          CREATE INDEX IF NOT EXISTS idx_routing_history_time ON routing_history(created_at DESC);
        `,
        down: `
          DROP INDEX IF EXISTS idx_routing_history_student_source_success;
          DROP INDEX IF EXISTS idx_routing_history_cost;
          DROP INDEX IF EXISTS idx_routing_history_time;
        `
      },
      {
        id: '005_create_session_attempts_indexes',
        name: 'Create Session Attempts Indexes',
        version: '1.0.4',
        description: 'Optimize session attempt tracking',
        up: `
          CREATE INDEX IF NOT EXISTS idx_session_attempts_student_session ON session_attempts(student_id, session_id);
          CREATE INDEX IF EXISTS idx_session_attempts_patterns ON session_attempts(student_id, attempt_type, source);
          CREATE INDEX IF EXISTS idx_session_attempts_time ON session_attempts(start_time DESC);
        `,
        down: `
          DROP INDEX IF EXISTS idx_session_attempts_student_session;
          DROP INDEX IF EXISTS idx_session_attempts_patterns;
          DROP INDEX IF EXISTS idx_session_attempts_time;
        `
      },
      {
        id: '006_create_characters_filters_index',
        name: 'Create Characters Filters Index',
        version: '1.0.5',
        description: 'Optimize character filtering queries',
        up: `
          CREATE INDEX IF NOT EXISTS idx_characters_filters ON character_sheets(product, character_type, maturity_level);
          CREATE INDEX IF NOT EXISTS idx_characters_name_search ON character_sheets(name COLLATE NOCASE);
        `,
        down: `
          DROP INDEX IF EXISTS idx_characters_filters;
          DROP INDEX IF EXISTS idx_characters_name_search;
        `
      },
      {
        id: '007_migrate_training_sessions_json',
        name: 'Migrate Training Sessions JSON to Junction',
        version: '1.0.6',
        description: 'Migrate JSON array data to proper relationships',
        up: `
          -- Migrate existing JSON data to junction table
          INSERT INTO session_participants (session_id, student_id, joined_at)
          SELECT
            session_id,
            value as student_id,
            created_at as joined_at
          FROM training_sessions,
            json_each(student_ids) as value
          WHERE json_array_length(student_ids) > 0;
        `,
        down: `
          -- Note: This migration cannot be easily undone without the original data
        `,
        dependencies: ['001_create_session_participants_junction']
      },
      {
        id: '008_create_training_indexes',
        name: 'Create Training Table Indexes',
        version: '1.0.7',
        description: 'Optimize training table queries',
        up: `
          CREATE INDEX IF NOT EXISTS idx_training_sessions_duration ON training_sessions(duration);
          CREATE INDEX IF NOT EXISTS idx_training_sessions_status ON training_sessions(status);
          CREATE INDEX IF NOT EXISTS idx_training_records_session ON training_records(session_id);
          CREATE INDEX IF NOT EXISTS idx_training_records_student ON training_records(student_id);
        `,
        down: `
          DROP INDEX IF EXISTS idx_training_sessions_duration;
          DROP INDEX IF EXISTS idx_training_sessions_status;
          DROP INDEX IF EXISTS idx_training_records_session;
          DROP INDEX IF EXISTS idx_training_records_student;
        `
      },
      {
        id: '009_create_aggregation_views',
        name: 'Create Aggregation Views',
        version: '1.0.8',
        description: 'Create views for common aggregation queries',
        up: `
          -- Student performance view
          CREATE VIEW IF NOT EXISTS v_student_performance AS
          SELECT
            s.student_id,
            s.name,
            COUNT(se.session_id) as total_sessions,
            SUM(CASE WHEN se.status = 'completed' THEN 1 ELSE 0 END) as completed_sessions,
            AVG(se.duration) as avg_session_duration,
            MAX(se.created_at) as last_session_date,
            COUNT(rh.routing_id) as total_escalations,
            AVG(rh.cost_estimate) as avg_escalation_cost
          FROM students s
          LEFT JOIN sessions se ON s.student_id = se.student_id
          LEFT JOIN routing_history rh ON s.student_id = rh.student_id
          GROUP BY s.student_id, s.name;

          -- Memory statistics view
          CREATE VIEW IF NOT EXISTS v_memory_stats AS
          SELECT
            m.student_id,
            COUNT(*) as total_memories,
            COUNT(DISTINCT m.tier) as unique_tiers,
            AVG(m.emotional_valence) as avg_emotional_valence,
            MAX(m.timestamp) as latest_memory
          FROM memories m
          GROUP BY m.student_id;
        `,
        down: `
          DROP VIEW IF EXISTS v_student_performance;
          DROP VIEW IF EXISTS v_memory_stats;
        `
      },
      {
        id: '010_create_fulltext_search',
        name: 'Create Full-Text Search Index',
        version: '1.0.9',
        description: 'Add full-text search for content',
        up: `
          -- Create virtual table for full-text search
          CREATE VIRTUAL TABLE IF NOT EXISTS memories_fts USING fts5(content, student_id, tokenize='porter');

          -- Populate with existing data
          INSERT INTO memories_fts(memory_id, content, student_id)
          SELECT memory_id, content, student_id FROM memories;

          -- Create trigger to keep indexes synced
          CREATE TRIGGER IF NOT EXISTS memories_ai AFTER INSERT ON memories BEGIN
            INSERT INTO memories_fts(memory_id, content, student_id)
            VALUES (new.memory_id, new.content, new.student_id);
          END;

          CREATE TRIGGER IF NOT EXISTS memories_ad AFTER DELETE ON memories BEGIN
            DELETE FROM memories_fts WHERE memory_id = old.memory_id;
          END;

          CREATE TRIGGER IF NOT EXISTS memories_au AFTER UPDATE ON memories BEGIN
            DELETE FROM memories_fts WHERE memory_id = old.memory_id;
            INSERT INTO memories_fts(memory_id, content, student_id)
            VALUES (new.memory_id, new.content, new.student_id);
          END;
        `,
        down: `
          DROP TRIGGER IF EXISTS memories_ai;
          DROP TRIGGER IF EXISTS memories_ad;
          DROP TRIGGER IF EXISTS memories_au;
          DROP TABLE IF EXISTS memories_fts;
        `
      }
    ];
  }

  /**
   * Create migrations table if it doesn't exist
   */
  private async initializeMigrationsTable(): Promise<void> {
    try {
      await this.db.prepare(`
        CREATE TABLE IF NOT EXISTS ${this.migrationTable} (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          version TEXT NOT NULL,
          description TEXT,
          executed_at INTEGER NOT NULL,
          execution_time INTEGER NOT NULL,
          checksum TEXT
        )
      `).run();
    } catch (error) {
      console.error('Failed to initialize migrations table:', error);
      throw error;
    }
  }

  /**
   * Get executed migrations
   */
  async getExecutedMigrations(): Promise<Migration[]> {
    await this.initializeMigrationsTable();

    try {
      const result = await this.db.prepare(`
        SELECT * FROM ${this.migrationTable}
        ORDER BY executed_at DESC
      `).all();

      return result.results.map((row: any) => ({
        id: row.id,
        name: row.name,
        version: row.version,
        description: row.description,
        up: '',
        down: ''
      }));
    } catch (error) {
      console.error('Failed to get executed migrations:', error);
      return [];
    }
  }

  /**
   * Check if migration is executed
   */
  async isMigrationExecuted(migrationId: string): Promise<boolean> {
    const executed = await this.getExecutedMigrations();
    return executed.some(m => m.id === migrationId);
  }

  /**
   * Execute a single migration
   */
  async executeMigration(migration: Migration): Promise<MigrationResult> {
    const startTime = Date.now();
    const result: MigrationResult = {
      success: false,
      migration,
      executionTime: 0,
      timestamp: new Date()
    };

    try {
      // Check dependencies
      if (migration.dependencies) {
        for (const dep of migration.dependencies) {
          const isExecuted = await this.isMigrationExecuted(dep);
          if (!isExecuted) {
            throw new Error(`Migration ${migration.id} depends on ${dep} which is not executed`);
          }
        }
      }

      // Begin transaction
      await this.db.exec('BEGIN TRANSACTION');

      // Execute migration
      await this.db.exec(migration.up);

      // Record migration
      await this.db.prepare(`
        INSERT INTO ${this.migrationTable}
        (id, name, version, description, executed_at, execution_time, checksum)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).bind(
        migration.id,
        migration.name,
        migration.version,
        migration.description,
        Date.now(),
        Date.now() - startTime,
        this.generateChecksum(migration)
      ).run();

      // Commit transaction
      await this.db.exec('COMMIT');

      result.success = true;
      result.executionTime = Date.now() - startTime;

      console.log(`✅ Migration executed: ${migration.id} (${result.executionTime}ms)`);
    } catch (error) {
      // Rollback on error
      try {
        await this.db.exec('ROLLBACK');
      } catch (rollbackError) {
        console.error('Failed to rollback migration:', rollbackError);
      }

      result.success = false;
      result.error = error.message;
      result.executionTime = Date.now() - startTime;

      console.error(`❌ Migration failed: ${migration.id}`, error);
    }

    return result;
  }

  /**
   * Rollback a migration
   */
  async rollbackMigration(migrationId: string): Promise<MigrationResult | null> {
    const migration = this.migrations.find(m => m.id === migrationId);
    if (!migration) {
      return null;
    }

    const startTime = Date.now();
    const result: MigrationResult = {
      success: false,
      migration,
      executionTime: 0,
      timestamp: new Date()
    };

    try {
      // Begin transaction
      await this.db.exec('BEGIN TRANSACTION');

      // Execute rollback
      await this.db.exec(migration.down);

      // Remove migration record
      await this.db.prepare(`
        DELETE FROM ${this.migrationTable} WHERE id = ?
      `).bind(migrationId).run();

      // Commit transaction
      await this.db.exec('COMMIT');

      result.success = true;
      result.executionTime = Date.now() - startTime;

      console.log(`✅ Migration rolled back: ${migrationId} (${result.executionTime}ms)`);
    } catch (error) {
      // Rollback on error
      try {
        await this.db.exec('ROLLBACK');
      } catch (rollbackError) {
        console.error('Failed to rollback migration:', rollbackError);
      }

      result.success = false;
      result.error = error.message;
      result.executionTime = Date.now() - startTime;

      console.error(`❌ Migration rollback failed: ${migrationId}`, error);
    }

    return result;
  }

  /**
   * Run all pending migrations
   */
  async runPendingMigrations(): Promise<MigrationResult[]> {
    const executed = await this.getExecutedMigrations();
    const executedIds = executed.map(m => m.id);
    const pending = this.migrations.filter(m => !executedIds.includes(m.id));

    console.log(`🚀 Running ${pending.length} pending migrations...`);

    const results: MigrationResult[] = [];

    for (const migration of pending) {
      // Sort by dependencies
      const sorted = this.sortMigrationsByDependencies([migration]);

      for (const mig of sorted) {
        const result = await this.executeMigration(mig);
        results.push(result);
      }
    }

    return results;
  }

  /**
   * Sort migrations by dependencies (topological sort)
   */
  private sortMigrationsByDependencies(migrations: Migration[]): Migration[] {
    const sorted: Migration[] = [];
    const visited = new Set<string>();
    const visiting = new Set<string>();

    const visit = (migration: Migration): void => {
      if (visited.has(migration.id)) return;
      if (visiting.has(migration.id)) {
        throw new Error(`Circular dependency detected involving migration ${migration.id}`);
      }

      visiting.add(migration.id);

      // Visit dependencies first
      if (migration.dependencies) {
        for (const depId of migration.dependencies) {
          const dep = this.migrations.find(m => m.id === depId);
          if (dep) {
            visit(dep);
          }
        }
      }

      visiting.delete(migration.id);
      visited.add(migration.id);
      sorted.push(migration);
    };

    for (const migration of migrations) {
      visit(migration);
    }

    return sorted;
  }

  /**
   * Generate checksum for migration
   */
  private generateChecksum(migration: Migration): string {
    const content = `${migration.id}${migration.name}${migration.version}${migration.up}`;
    return this.simpleHash(content);
  }

  /**
   * Simple hash function for checksum
   */
  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return hash.toString(16);
  }

  /**
   * Get migration status report
   */
  async getStatusReport(): Promise<{
    total: number;
    executed: number;
    pending: number;
    lastMigration?: string;
    migrations: Array<{
      id: string;
      name: string;
      version: string;
      status: 'executed' | 'pending';
      executionTime?: number;
    }>;
  }> {
    const executed = await this.getExecutedMigrations();
    const executedIds = executed.map(m => m.id);
    const pending = this.migrations.filter(m => !executedIds.includes(m.id));

    return {
      total: this.migrations.length,
      executed: executed.length,
      pending: pending.length,
      lastMigration: executed.length > 0 ? executed[0].id : undefined,
      migrations: this.migrations.map(migration => ({
        id: migration.id,
        name: migration.name,
        version: migration.version,
        status: executedIds.includes(migration.id) ? 'executed' : 'pending',
        executionTime: executed.find(e => e.id === migration.id)?.executionTime
      }))
    };
  }
}

/**
 * Create migration manager instance
 */
export function createMigrationManager(db: any): MigrationManager {
  return new MigrationManager(db);
}