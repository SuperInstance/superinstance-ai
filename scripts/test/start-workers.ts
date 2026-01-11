/**
 * Start Local Workers for Testing
 *
 * Spawns local worker processes for integration testing.
 * This allows testing actual worker-to-worker communication.
 *
 * Usage:
 *   tsx scripts/test/start-workers.ts
 *   tsx scripts/test/start-workers.ts --workers session,escalation
 */

import { spawn, ChildProcess } from 'child_process';
import { join } from 'path';
import { EventEmitter } from 'events';

const ROOT_DIR = '/mnt/c/cognitivemill';

interface WorkerConfig {
  name: string;
  port: number;
  script: string;
  env?: Record<string, string>;
}

interface StartOptions {
  workers?: string[];
  detached?: boolean;
  verbose?: boolean;
}

// Available worker configurations
const WORKER_CONFIGS: Record<string, WorkerConfig> = {
  session: {
    name: 'session-worker',
    port: 8787,
    script: 'backend/workers/session-worker/index.ts',
  },
  escalation: {
    name: 'escalation-worker',
    port: 8788,
    script: 'backend/workers/escalation-worker/index.ts',
  },
  memory: {
    name: 'memory-worker',
    port: 8789,
    script: 'backend/workers/memory-worker/index.ts',
  },
  agent: {
    name: 'agent-worker',
    port: 8790,
    script: 'backend/workers/agent-worker/index.ts',
  },
  asset: {
    name: 'asset-worker',
    port: 8791,
    script: 'backend/workers/asset-pipeline/index.ts',
  },
  bazaar: {
    name: 'bazaar-worker',
    port: 8792,
    script: 'backend/workers/bazaar/index.ts',
  },
  gateway: {
    name: 'gateway-worker',
    port: 8793,
    script: 'backend/workers/gateway/index.ts',
  },
};

/**
 * Worker Manager Class
 */
class WorkerManager extends EventEmitter {
  private workers = new Map<string, ChildProcess>();
  private startTime = Date.now();

  /**
   * Start a worker process
   */
  async startWorker(config: WorkerConfig, options: StartOptions = {}): Promise<void> {
    const { verbose = false } = options;

    if (this.workers.has(config.name)) {
      log(`Worker ${config.name} is already running`);
      return;
    }

    log(`Starting worker: ${config.name} on port ${config.port}...`);

    const worker = spawn('npx', ['tsx', 'watch', config.script], {
      cwd: ROOT_DIR,
      stdio: verbose ? 'inherit' : 'pipe',
      env: {
        ...process.env,
        NODE_ENV: 'development',
        WORKER_PORT: config.port.toString(),
        PORT: config.port.toString(),
        WORKER_NAME: config.name,
        ...config.env,
      },
      detached: options.detached ?? false,
    });

    // Handle worker output
    if (!verbose && worker.stdout) {
      worker.stdout.on('data', (data) => {
        this.emit('worker-stdout', config.name, data.toString());
      });
    }

    if (worker.stderr) {
      worker.stderr.on('data', (data) => {
        this.emit('worker-stderr', config.name, data.toString());
        console.error(`[${config.name}] ${data.toString()}`);
      });
    }

    worker.on('error', (error) => {
      this.emit('worker-error', config.name, error);
      console.error(`[${config.name}] Error:`, error);
    });

    worker.on('exit', (code, signal) => {
      this.workers.delete(config.name);
      this.emit('worker-exit', config.name, { code, signal });
      log(`Worker ${config.name} exited (code: ${code}, signal: ${signal})`);
    });

    this.workers.set(config.name, worker);

    // Wait for worker to be ready
    await this.waitForWorkerReady(config);

    log(`✅ Worker ${config.name} started (PID: ${worker.pid})`);
  }

  /**
   * Stop a worker process
   */
  async stopWorker(name: string): Promise<void> {
    const worker = this.workers.get(name);
    if (!worker) {
      log(`Worker ${name} is not running`);
      return;
    }

    log(`Stopping worker: ${name}...`);

    worker.kill('SIGTERM');

    // Wait for graceful shutdown
    await new Promise<void>(resolve => {
      const timeout = setTimeout(() => {
        worker.kill('SIGKILL');
        resolve();
      }, 5000);

      worker.on('exit', () => {
        clearTimeout(timeout);
        resolve();
      });
    });

    this.workers.delete(name);
    log(`✅ Worker ${name} stopped`);
  }

  /**
   * Stop all workers
   */
  async stopAll(): Promise<void> {
    log('Stopping all workers...');

    const stopPromises = Array.from(this.workers.keys()).map(name =>
      this.stopWorker(name)
    );

    await Promise.all(stopPromises);

    log('✅ All workers stopped');
  }

  /**
   * Wait for worker to be ready
   */
  private async waitForWorkerReady(config: WorkerConfig): Promise<void> {
    const maxAttempts = 30;
    const attemptDelay = 500;

    for (let i = 0; i < maxAttempts; i++) {
      try {
        const response = await fetch(`http://localhost:${config.port}/health`);
        if (response.ok) {
          return;
        }
      } catch {
        // Worker not ready yet
      }

      await new Promise(resolve => setTimeout(resolve, attemptDelay));
    }

    throw new Error(`Worker ${config.name} failed to start within ${maxAttempts * attemptDelay}ms`);
  }

  /**
   * Get worker status
   */
  getStatus(): Record<string, { running: boolean; pid?: number; uptime: number }> {
    const status: Record<string, { running: boolean; pid?: number; uptime: number }> = {};

    const uptime = Date.now() - this.startTime;

    for (const [name, worker] of this.workers.entries()) {
      status[name] = {
        running: !worker.killed,
        pid: worker.pid,
        uptime,
      };
    }

    return status;
  }

  /**
   * Get running worker count
   */
  getRunningCount(): number {
    return this.workers.size;
  }
}

/**
 * Logging utility
 */
function log(message: string): void {
  console.log(`[${new Date().toLocaleTimeString()}] ${message}`);
}

/**
 * Start workers for testing
 */
export async function startWorkers(options: StartOptions = {}): Promise<WorkerManager> {
  const { workers: workerNames, verbose = false } = options;

  log('🚀 Starting workers for integration testing');
  log('='.repeat(50));

  const manager = new WorkerManager();

  // Determine which workers to start
  const workersToStart = workerNames
    ? workerNames.map(name => ({ name, config: WORKER_CONFIGS[name] }))
        .filter(w => w.config)
        .map(w => w.config)
    : Object.values(WORKER_CONFIGS);

  // Start each worker
  for (const config of workersToStart) {
    try {
      await manager.startWorker(config, { verbose });
      // Small delay between workers
      await new Promise(resolve => setTimeout(resolve, 500));
    } catch (error) {
      console.error(`Failed to start ${config.name}:`, error);
    }
  }

  log('');
  log(`✅ Started ${manager.getRunningCount()} workers`);
  log('');

  // Print status
  const status = manager.getStatus();
  for (const [name, info] of Object.entries(status)) {
    if (info.running) {
      log(`  ✓ ${name}: running (PID: ${info.pid})`);
    }
  }

  return manager;
}

/**
 * CLI entry point
 */
async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const options: StartOptions = {
    workers: args.filter(a => !a.startsWith('--')).map(s => s.split(','))[0]?.split(','),
    detached: args.includes('--detached'),
    verbose: args.includes('--verbose') || args.includes('-v'),
  };

  const manager = await startWorkers(options);

  // Handle shutdown
  process.on('SIGINT', async () => {
    log('');
    log('Received SIGINT, shutting down workers...');
    await manager.stopAll();
    process.exit(0);
  });

  // Keep process alive if detached
  if (options.detached) {
    log('Workers running in detached mode. Press Ctrl+C to stop.');
    log('');

    // Print status periodically
    setInterval(() => {
      const status = manager.getStatus();
      const running = Object.values(status).filter(s => s.running).length;
      if (running > 0) {
        log(`Status: ${running} workers running`);
      }
    }, 30000);
  } else {
    log('Workers started. Press Ctrl+C to stop.');
  }
}

if (require.main === module) {
  main().catch(console.error);
}

export { WorkerManager, WORKER_CONFIGS };
