/**
 * SuperInstance.AI - Database Migration Script
 * Handles database schema migrations for production deployment
 */

import { D1Database } from '@cloudflare/workers-types';
import { readFileSync } from 'fs';
import { join } from 'path';

interface Migration {
  id: string;
  name: string;
  up: string;
  down: string;
  timestamp: Date;
  batch?: number;
}

interface MigrationHistory {
  id: string;
  name: string;
  batch: number;
  executed_at: string;
}

class DatabaseMigrator {
  private db: D1Database;
  private migrationsPath: string;
  private migrationsTable: string = 'schema_migrations';

  constructor(db: D1Database, migrationsPath: string) {
    this.db = db;
    this.migrationsPath = migrationsPath;
  }

  /**
   * Initialize migrations table
   */
  async initialize(): Promise<void> {
    await this.db.prepare(`
      CREATE TABLE IF NOT EXISTS ${this.migrationsTable} (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        batch INTEGER NOT NULL,
        executed_at TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `).run();

    console.log('✅ Migration table initialized');
  }

  /**
   * Load migration files from migrations directory
   */
  private loadMigrations(): Migration[] {
    const migrations: Migration[] = [];

    // Read migration files (e.g., 001_create_users.sql, 002_add_indexes.sql)
    const migrationFiles = [
      '001_create_users.sql',
      '002_add_memory_tables.sql',
      '0005_create_session_tables.sql',
      '0007_create_memory_tables.sql',
      '0008_create_memory_tables.sql',
      '0009_create_memory_tables.sql',
      '0010_create_memory_tables.sql',
      '0011_create_memory_tables.sql',
      '0012_create_memory_tables.sql',
      '0013_create_memory_tables.sql',
      '0014_create_memory_tables.sql',
      '0015_create_memory_tables.sql',
      '0016_create_memory_tables.sql',
      '0017_create_memory_tables.sql',
      '0018_create_memory_tables.sql',
      '0019_create_memory_tables.sql',
      '0020_create_memory_tables.sql',
      '0021_create_memory_tables.sql',
      '0022_create_memory_tables.sql',
      '0023_create_memory_tables.sql',
      '0024_create_memory_tables.sql',
      '0025_create_memory_tables.sql',
      '0026_create_memory_tables.sql',
      '0027_create_memory_tables.sql',
      '0028_create_memory_tables.sql',
      '0029_create_memory_tables.sql',
      '0030_create_memory_tables.sql'
    ];

    for (const file of migrationFiles) {
      const filePath = join(this.migrationsPath, file);
      try {
        const content = readFileSync(filePath, 'utf8');
        const id = file.split('_')[0];
        const name = file.replace(/^\d+_/, '').replace(/\.sql$/, '');

        // Split content into up and down migrations
        const upSql = content.match(/-- UP[\s\S]*?-- DOWN/) ?
          content.match(/-- UP[\s\S]*?-- DOWN/)[0].replace(/-- UP\s*/, '').trim() :
          content;

        const downSql = content.match(/-- DOWN[\s\S]*?$/) ?
          content.match(/-- DOWN[\s\S]*?$/)[0].replace(/-- DOWN\s*/, '').trim() :
          '';

        migrations.push({
          id,
          name,
          up: upSql,
          down: downSql,
          timestamp: new Date()
        });
      } catch (error) {
        console.warn(`⚠️  Migration file not found: ${filePath}`);
      }
    }

    // Sort by ID
    return migrations.sort((a, b) => parseInt(a.id) - parseInt(b.id));
  }

  /**
   * Get executed migrations from database
   */
  private async getExecutedMigrations(): Promise<string[]> {
    try {
      const result = await this.db.prepare(`
        SELECT id FROM ${this.migrationsTable}
        ORDER BY id
      `).all();

      return result.results.map((row: any) => row.id);
    } catch (error) {
      console.warn('⚠️  Unable to read migration history:', error);
      return [];
    }
  }

  /**
   * Get pending migrations (not yet executed)
   */
  private async getPendingMigrations(): Promise<Migration[]> {
    const allMigrations = this.loadMigrations();
    const executed = await this.getExecutedMigrations();

    return allMigrations.filter(migration => !executed.includes(migration.id));
  }

  /**
   * Get next batch number
   */
  private async getNextBatchNumber(): Promise<number> {
    try {
      const result = await this.db.prepare(`
        SELECT COALESCE(MAX(batch), 0) as max_batch
        FROM ${this.migrationsTable}
      `).first();

      return (result as any).max_batch + 1;
    } catch (error) {
      return 1;
    }
  }

  /**
   * Run pending migrations
   */
  async migrate(): Promise<void> {
    console.log('🚀 Starting database migration...');

    // Initialize migrations table
    await this.initialize();

    // Get pending migrations
    const pendingMigrations = await this.getPendingMigrations();

    if (pendingMigrations.length === 0) {
      console.log('✅ No pending migrations');
      return;
    }

    console.log(`📝 Found ${pendingMigrations.length} pending migrations`);

    // Get next batch number
    const batchNumber = await this.getNextBatchNumber();

    // Run migrations
    for (const migration of pendingMigrations) {
      try {
        console.log(`⏳ Running migration: ${migration.name} (${migration.id})`);

        // Run UP migration
        if (migration.up) {
          await this.db.prepare(migration.up).run();
        }

        // Record migration
        await this.db.prepare(`
          INSERT INTO ${this.migrationsTable} (id, name, batch, executed_at)
          VALUES (?, ?, ?, ?)
        `).run(migration.id, migration.name, batchNumber, new Date().toISOString());

        console.log(`✅ Migration completed: ${migration.name}`);

      } catch (error) {
        console.error(`❌ Migration failed: ${migration.name}`);
        console.error(`Error: ${error}`);

        // Rollback if possible
        if (migration.down) {
          try {
            console.log(`🔄 Attempting rollback of ${migration.name}...`);
            await this.db.prepare(migration.down).run();
            console.log(`✅ Rollback completed for ${migration.name}`);
          } catch (rollbackError) {
            console.error(`❌ Rollback failed for ${migration.name}`);
            console.error(`Error: ${rollbackError}`);
          }
        }

        throw new Error(`Migration ${migration.name} failed`);
      }
    }

    console.log(`🎉 All migrations completed successfully! Batch: ${batchNumber}`);
  }

  /**
   * Rollback last batch of migrations
   */
  async rollback(): Promise<void> {
    console.log('🔄 Starting database rollback...');

    // Initialize migrations table
    await this.initialize();

    // Get last batch
    try {
      const result = await this.db.prepare(`
        SELECT batch FROM ${this.migrationsTable}
        GROUP BY batch
        ORDER BY batch DESC
        LIMIT 1
      `).first();

      if (!result) {
        console.log('✅ No migrations to rollback');
        return;
      }

      const batchNumber = (result as any).batch;

      // Get migrations in this batch (in reverse order for proper rollback)
      const batchResult = await this.db.prepare(`
        SELECT id, name, down FROM ${this.migrationsTable}
        WHERE batch = ?
        ORDER BY id DESC
      `).all(batchNumber);

      const batchMigrations = batchResult.results as any[];

      if (batchMigrations.length === 0) {
        console.log('✅ No migrations to rollback');
        return;
      }

      console.log(`📝 Found ${batchMigrations.length} migrations to rollback in batch ${batchNumber}`);

      // Rollback migrations
      for (const migration of batchMigrations) {
        try {
          console.log(`⏳ Rolling back migration: ${migration.name} (${migration.id})`);

          // Run DOWN migration
          if (migration.down) {
            await this.db.prepare(migration.down).run();
          }

          // Remove migration record
          await this.db.prepare(`
            DELETE FROM ${this.migrationsTable}
            WHERE id = ? AND batch = ?
          `).run(migration.id, batchNumber);

          console.log(`✅ Migration rolled back: ${migration.name}`);

        } catch (error) {
          console.error(`❌ Rollback failed for ${migration.name}`);
          console.error(`Error: ${error}`);
          throw new Error(`Rollback of ${migration.name} failed`);
        }
      }

      console.log(`🎉 All rollbacks completed successfully! Batch ${batchNumber}`);

    } catch (error) {
      console.error(`❌ Rollback failed: ${error}`);
      throw error;
    }
  }

  /**
   * Reset database (WARNING: This will drop all tables and recreate them)
   */
  async reset(): Promise<void> {
    console.log('⚠️  WARNING: This will reset the entire database!');
    console.log('⚠️  All data will be lost!');

    // Confirm with environment variable
    if (process.env.NODE_ENV !== 'test' && !process.env.FORCE_RESET) {
      console.log('⚠️  Set FORCE_RESET=1 to continue');
      return;
    }

    console.log('🔄 Starting database reset...');

    // Get all migrations
    const migrations = this.loadMigrations();
    const executedMigrations = await this.getExecutedMigrations();

    if (executedMigrations.length === 0) {
      console.log('✅ No migrations to reset');
      return;
    }

    // Run DOWN migrations in reverse order
    for (const migrationId of executedMigrations.reverse()) {
      const migration = migrations.find(m => m.id === migrationId);
      if (migration && migration.down) {
        try {
          console.log(`⏳ Running DOWN migration: ${migration.name} (${migration.id})`);
          await this.db.prepare(migration.down).run();
          console.log(`✅ DOWN migration completed: ${migration.name}`);
        } catch (error) {
          console.error(`❌ DOWN migration failed: ${migration.name}`);
          console.error(`Error: ${error}`);
        }
      }
    }

    // Clear migration history
    await this.db.prepare(`DELETE FROM ${this.migrationsTable}`).run();

    console.log('🎉 Database reset completed!');
  }

  /**
   * Show migration status
   */
  async status(): Promise<void> {
    console.log('📊 Migration Status');
    console.log('==================');

    // Get all migrations
    const allMigrations = this.loadMigrations();

    // Get executed migrations
    const executedMigrations = await this.getExecutedMigrations();

    // Get last batch
    const lastBatchResult = await this.db.prepare(`
      SELECT COALESCE(MAX(batch), 0) as last_batch
      FROM ${this.migrationsTable}
    `).first();

    const lastBatch = (lastBatchResult as any).last_batch;

    console.log(`Total migrations: ${allMigrations.length}`);
    console.log(`Executed migrations: ${executedMigrations.length}`);
    console.log(`Last batch: ${lastBatch}`);
    console.log('');

    // Show migration list
    console.log('Migration List:');
    for (const migration of allMigrations) {
      const status = executedMigrations.includes(migration.id) ? '✅ EXECUTED' : '❌ PENDING';
      console.log(`  [${migration.id}] ${migration.name} - ${status}`);
    }
  }
}

// Export migrator
export default DatabaseMigrator;

// CLI usage
if (require.main === module) {
  const [command, environment] = process.argv.slice(2);

  if (!command) {
    console.log('Usage: ts scripts/ci/migrate.ts <command> [environment]');
    console.log('Commands:');
    console.log('  up        - Run pending migrations');
    console.log('  down      - Rollback last batch');
    console.log('  reset     - Reset database (DANGEROUS)');
    console.log('  status    - Show migration status');
    process.exit(1);
  }

  // Load configuration based on environment
  let dbConfig;
  switch (environment || 'production') {
    case 'staging':
      dbConfig = {
        account_id: process.env.CLOUDFLARE_ACCOUNT_ID_STAGING,
        database_id: process.env.CLOUDFLARE_D1_ID_STAGING
      };
      break;
    case 'dev':
      dbConfig = {
        account_id: process.env.CLOUDFLARE_ACCOUNT_ID_DEV,
        database_id: process.env.CLOUDFLARE_D1_ID_DEV
      };
      break;
    default:
      dbConfig = {
        account_id: process.env.CLOUDFLARE_ACCOUNT_ID,
        database_id: process.env.CLOUDFLARE_D1_ID
      };
  }

  if (!dbConfig.account_id || !dbConfig.database_id) {
    console.error('Missing required environment variables');
    process.exit(1);
  }

  // In production, this would be connected to actual D1 database
  // For now, we'll simulate the migrator
  console.log(`Running migration command: ${command} for ${environment || 'production'}`);
  console.log('Note: This is a simulation. Actual D1 connection would be implemented.');

  process.exit(0);
}