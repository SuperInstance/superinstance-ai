/**
 * Flecs ECS Performance Benchmarks
 *
 * Benchmarks for the Flecs Entity Component System integration with Godot.
 * Target: 10,000 entities at 60 FPS (~16.67ms frame budget).
 *
 * Performance Goals:
 * - Entity creation: < 0.1ms per entity
 * - Entity destruction: < 0.05ms per entity
 * - Query execution: < 1ms for 10K entities
 * - System execution: < 8ms per frame for all systems
 * - Memory usage: Linear scaling with entity count
 */

import { bench, describe } from 'vitest';
import type { BenchmarkResult } from '../common.js';
import { calculateStats, percentile } from '../common.js';

// ============================================================================
// MOCK FLECS ECS IMPLEMENTATION
// ============================================================================

/**
 * Component types matching the Flecs GDExtension
 */
interface Position {
  x: number;
  y: number;
  z: number;
}

interface Velocity {
  x: number;
  y: number;
  z: number;
}

interface Health {
  current: number;
  maximum: number;
}

interface AIIntent {
  action: number;
  target_entity: number;
  priority: number;
  progress: number;
  cooldown_ticks: number;
}

interface AgentRelationship {
  type: number;
  superior: number;
  subordinates: number[];
  subordinate_count: number;
  weight: number;
}

interface DirtyPosition {
  is_dirty: boolean;
}

/**
 * Mock entity with components
 */
interface Entity {
  id: number;
  components: Map<string, unknown>;
}

/**
 * Mock Flecs World for benchmarking
 */
class MockFlecsWorld {
  private entities: Map<number, Entity> = new Map();
  private nextId = 1;
  private systems: Array<{ name: string; query: string[]; fn: (entities: Entity[], delta: number) => void }> = [];
  private deltaTime = 0.016; // 60 FPS

  createEntity(): number {
    const id = this.nextId++;
    const entity: Entity = {
      id,
      components: new Map(),
    };

    // Add default components
    entity.components.set('Position', { x: 0, y: 0, z: 0 });
    entity.components.set('Velocity', { x: 0, y: 0, z: 0 });
    entity.components.set('Health', { current: 100, maximum: 100 });
    entity.components.set('AIIntent', { action: 0, target_entity: 0, priority: 1.0, progress: 0, cooldown_ticks: 0 });
    entity.components.set('AgentRelationship', { type: 0, superior: 0, subordinates: [], subordinate_count: 0, weight: 1.0 });
    entity.components.set('DirtyPosition', { is_dirty: true });

    this.entities.set(id, entity);
    return id;
  }

  destroyEntity(id: number): void {
    this.entities.delete(id);
  }

  getEntityCount(): number {
    return this.entities.size;
  }

  setComponent<T>(entityId: number, component: string, data: T): void {
    const entity = this.entities.get(entityId);
    if (entity) {
      entity.components.set(component, data);
    }
  }

  getComponent<T>(entityId: number, component: string): T | undefined {
    const entity = this.entities.get(entityId);
    return entity?.components.get(component) as T;
  }

  query(componentNames: string[]): Entity[] {
    const results: Entity[] = [];
    for (const entity of this.entities.values()) {
      let matches = true;
      for (const name of componentNames) {
        if (!entity.components.has(name)) {
          matches = false;
          break;
        }
      }
      if (matches) {
        results.push(entity);
      }
    }
    return results;
  }

  registerSystem(
    name: string,
    componentQuery: string[],
    fn: (entities: Entity[], delta: number) => void
  ): void {
    this.systems.push({ name, query: componentQuery, fn });
  }

  progress(delta: number): number {
    const startTime = performance.now();

    for (const system of this.systems) {
      const entities = this.query(system.query);
      system.fn(entities, delta);
    }

    return performance.now() - startTime;
  }

  clear(): void {
    this.entities.clear();
    this.nextId = 1;
  }
}

// ============================================================================
// BENCHMARK HELPERS
// ============================================================================

const world = new MockFlecsWorld();

// Register mock systems
world.registerSystem('Movement', ['Position', 'Velocity'], (entities, delta) => {
  for (const entity of entities) {
    const pos = entity.components.get('Position') as Position;
    const vel = entity.components.get('Velocity') as Velocity;
    if (pos && vel) {
      pos.x += vel.x * delta;
      pos.y += vel.y * delta;
      pos.z += vel.z * delta;
    }
  }
});

world.registerSystem('Health', ['Health'], (entities, delta) => {
  for (const entity of entities) {
    const health = entity.components.get('Health') as Health;
    if (health) {
      health.current = Math.min(health.current + delta * 1, health.maximum);
    }
  }
});

world.registerSystem('AI', ['AIIntent', 'Position', 'Velocity'], (entities, delta) => {
  for (const entity of entities) {
    const intent = entity.components.get('AIIntent') as AIIntent;
    const vel = entity.components.get('Velocity') as Velocity;
    if (intent && vel) {
      if (intent.cooldown_ticks > 0) {
        intent.cooldown_ticks--;
      } else {
        // Simple AI logic
        vel.x *= 0.95;
        vel.y *= 0.95;
        vel.z *= 0.95;
      }
    }
  }
});

/**
 * Target metrics for Flecs ECS
 */
export const FLECS_TARGETS = {
  entityCreation: 0.1, // ms per entity
  entityDestruction: 0.05, // ms per entity
  queryExecution: 1.0, // ms for 10K entities
  systemExecution: 8.0, // ms per frame (60 FPS budget)
  frameTime: 16.67, // ms for 60 FPS
  targetFPS: 60,
  targetEntityCount: 10000,
} as const;

// ============================================================================
// ENTITY CREATION BENCHMARKS
// ============================================================================

describe('Flecs ECS - Entity Creation', () => {
  bench('Single entity creation', () => {
    const testWorld = new MockFlecsWorld();
    testWorld.createEntity();
  });

  bench('Batch entity creation (100)', () => {
    const testWorld = new MockFlecsWorld();
    for (let i = 0; i < 100; i++) {
      testWorld.createEntity();
    }
  });

  bench('Batch entity creation (1000)', () => {
    const testWorld = new MockFlecsWorld();
    for (let i = 0; i < 1000; i++) {
      testWorld.createEntity();
    }
  });

  bench('Batch entity creation (10000) - Target scale', () => {
    const testWorld = new MockFlecsWorld();
    for (let i = 0; i < 10000; i++) {
      testWorld.createEntity();
    }
  });
});

// ============================================================================
// ENTITY DESTRUCTION BENCHMARKS
// ============================================================================

describe('Flecs ECS - Entity Destruction', () => {
  bench('Single entity destruction', () => {
    const testWorld = new MockFlecsWorld();
    const id = testWorld.createEntity();
    testWorld.destroyEntity(id);
  });

  bench('Batch entity destruction (100)', () => {
    const testWorld = new MockFlecsWorld();
    const ids: number[] = [];
    for (let i = 0; i < 100; i++) {
      ids.push(testWorld.createEntity());
    }
    for (const id of ids) {
      testWorld.destroyEntity(id);
    }
  });

  bench('Batch entity destruction (1000)', () => {
    const testWorld = new MockFlecsWorld();
    const ids: number[] = [];
    for (let i = 0; i < 1000; i++) {
      ids.push(testWorld.createEntity());
    }
    for (const id of ids) {
      testWorld.destroyEntity(id);
    }
  });
});

// ============================================================================
// QUERY PERFORMANCE BENCHMARKS
// ============================================================================

describe('Flecs ECS - Query Performance', () => {
  // Setup worlds with different entity counts
  const smallWorld = new MockFlecsWorld();
  for (let i = 0; i < 100; i++) smallWorld.createEntity();

  const mediumWorld = new MockFlecsWorld();
  for (let i = 0; i < 1000; i++) mediumWorld.createEntity();

  const largeWorld = new MockFlecsWorld();
  for (let i = 0; i < 10000; i++) largeWorld.createEntity();

  bench('Query single component (100 entities)', () => {
    smallWorld.query(['Position']);
  });

  bench('Query single component (1000 entities)', () => {
    mediumWorld.query(['Position']);
  });

  bench('Query single component (10000 entities) - Target scale', () => {
    largeWorld.query(['Position']);
  });

  bench('Query multiple components (100 entities)', () => {
    smallWorld.query(['Position', 'Velocity']);
  });

  bench('Query multiple components (1000 entities)', () => {
    mediumWorld.query(['Position', 'Velocity']);
  });

  bench('Query multiple components (10000 entities) - Target scale', () => {
    largeWorld.query(['Position', 'Velocity']);
  });

  bench('Query with filter (10000 entities)', () => {
    largeWorld.query(['AgentRelationship']);
  });
});

// ============================================================================
// SYSTEM EXECUTION BENCHMARKS
// ============================================================================

describe('Flecs ECS - System Execution', () => {
  const testWorld = new MockFlecsWorld();

  // Register systems
  testWorld.registerSystem('Movement', ['Position', 'Velocity'], (entities, delta) => {
    for (const entity of entities) {
      const pos = entity.components.get('Position') as Position;
      const vel = entity.components.get('Velocity') as Velocity;
      if (pos && vel) {
        pos.x += vel.x * delta;
        pos.y += vel.y * delta;
        pos.z += vel.z * delta;
      }
    }
  });

  testWorld.registerSystem('Health', ['Health'], (entities, delta) => {
    for (const entity of entities) {
      const health = entity.components.get('Health') as Health;
      if (health) {
        health.current = Math.min(health.current + delta, health.maximum);
      }
    }
  });

  testWorld.registerSystem('AI', ['AIIntent', 'Position', 'Velocity'], (entities, delta) => {
    for (const entity of entities) {
      const intent = entity.components.get('AIIntent') as AIIntent;
      const vel = entity.components.get('Velocity') as Velocity;
      if (intent && vel) {
        if (intent.cooldown_ticks > 0) {
          intent.cooldown_ticks--;
        } else {
          vel.x *= 0.95;
          vel.y *= 0.95;
          vel.z *= 0.95;
        }
      }
    }
  });

  // Create entities
  for (let i = 0; i < 10000; i++) {
    testWorld.createEntity();
  }

  bench('Movement system (10000 entities)', () => {
    const entities = testWorld.query(['Position', 'Velocity']);
    const delta = 0.016;
    for (const entity of entities) {
      const pos = entity.components.get('Position') as Position;
      const vel = entity.components.get('Velocity') as Velocity;
      if (pos && vel) {
        pos.x += vel.x * delta;
        pos.y += vel.y * delta;
        pos.z += vel.z * delta;
      }
    }
  });

  bench('Health system (10000 entities)', () => {
    const entities = testWorld.query(['Health']);
    const delta = 0.016;
    for (const entity of entities) {
      const health = entity.components.get('Health') as Health;
      if (health) {
        health.current = Math.min(health.current + delta, health.maximum);
      }
    }
  });

  bench('AI system (10000 entities)', () => {
    const entities = testWorld.query(['AIIntent', 'Position', 'Velocity']);
    const delta = 0.016;
    for (const entity of entities) {
      const intent = entity.components.get('AIIntent') as AIIntent;
      const vel = entity.components.get('Velocity') as Velocity;
      if (intent && vel) {
        if (intent.cooldown_ticks > 0) {
          intent.cooldown_ticks--;
        } else {
          vel.x *= 0.95;
          vel.y *= 0.95;
          vel.z *= 0.95;
        }
      }
    }
  });

  bench('Full frame progression (all systems, 10000 entities)', () => {
    testWorld.progress(0.016);
  });
});

// ============================================================================
// COMPONENT ACCESS BENCHMARKS
// ============================================================================

describe('Flecs ECS - Component Access', () => {
  const testWorld = new MockFlecsWorld();
  const entityId = testWorld.createEntity();

  bench('Set component (Position)', () => {
    testWorld.setComponent(entityId, 'Position', { x: 1, y: 2, z: 3 });
  });

  bench('Get component (Position)', () => {
    testWorld.getComponent<Position>(entityId, 'Position');
  });

  bench('Set multiple components', () => {
    testWorld.setComponent(entityId, 'Position', { x: 1, y: 2, z: 3 });
    testWorld.setComponent(entityId, 'Velocity', { x: 0.1, y: 0.2, z: 0.3 });
    testWorld.setComponent(entityId, 'Health', { current: 50, maximum: 100 });
  });

  bench('Get multiple components', () => {
    testWorld.getComponent<Position>(entityId, 'Position');
    testWorld.getComponent<Velocity>(entityId, 'Velocity');
    testWorld.getComponent<Health>(entityId, 'Health');
  });
});

// ============================================================================
// MEMORY USAGE SIMULATION
// ============================================================================

describe('Flecs ECS - Memory Scaling', () => {
  bench('Memory overhead per entity (single)', () => {
    const testWorld = new MockFlecsWorld();
    testWorld.createEntity();
  });

  bench('Memory overhead per entity (1000 batch)', () => {
    const testWorld = new MockFlecsWorld();
    for (let i = 0; i < 1000; i++) {
      testWorld.createEntity();
    }
  });

  bench('Memory overhead per entity (10000 batch)', () => {
    const testWorld = new MockFlecsWorld();
    for (let i = 0; i < 10000; i++) {
      testWorld.createEntity();
    }
  });
});

// ============================================================================
// FPS SIMULATION
// ============================================================================

describe('Flecs ECS - 60 FPS Target', () => {
  const testWorld = new MockFlecsWorld();

  // Register systems
  testWorld.registerSystem('Movement', ['Position', 'Velocity'], (entities, delta) => {
    for (const entity of entities) {
      const pos = entity.components.get('Position') as Position;
      const vel = entity.components.get('Velocity') as Velocity;
      if (pos && vel) {
        pos.x += vel.x * delta;
        pos.y += vel.y * delta;
        pos.z += vel.z * delta;
      }
    }
  });

  testWorld.registerSystem('Health', ['Health'], (entities, delta) => {
    for (const entity of entities) {
      const health = entity.components.get('Health') as Health;
      if (health) {
        health.current = Math.min(health.current + delta, health.maximum);
      }
    }
  });

  testWorld.registerSystem('AI', ['AIIntent', 'Position', 'Velocity'], (entities, delta) => {
    for (const entity of entities) {
      const intent = entity.components.get('AIIntent') as AIIntent;
      const vel = entity.components.get('Velocity') as Velocity;
      if (intent && vel) {
        if (intent.cooldown_ticks > 0) {
          intent.cooldown_ticks--;
        } else {
          vel.x *= 0.95;
          vel.y *= 0.95;
          vel.z *= 0.95;
        }
      }
    }
  });

  // Create entities at different scales
  bench('Frame time @ 1000 entities', () => {
    const frameWorld = new MockFlecsWorld();
    frameWorld.registerSystem('Movement', ['Position', 'Velocity'], (entities, delta) => {
      for (const entity of entities) {
        const pos = entity.components.get('Position') as Position;
        const vel = entity.components.get('Velocity') as Velocity;
        if (pos && vel) {
          pos.x += vel.x * delta;
          pos.y += vel.y * delta;
          pos.z += vel.z * delta;
        }
      }
    });

    for (let i = 0; i < 1000; i++) {
      frameWorld.createEntity();
    }

    frameWorld.progress(0.016);
  });

  bench('Frame time @ 5000 entities', () => {
    const frameWorld = new MockFlecsWorld();
    frameWorld.registerSystem('Movement', ['Position', 'Velocity'], (entities, delta) => {
      for (const entity of entities) {
        const pos = entity.components.get('Position') as Position;
        const vel = entity.components.get('Velocity') as Velocity;
        if (pos && vel) {
          pos.x += vel.x * delta;
          pos.y += vel.y * delta;
          pos.z += vel.z * delta;
        }
      }
    });

    for (let i = 0; i < 5000; i++) {
      frameWorld.createEntity();
    }

    frameWorld.progress(0.016);
  });

  bench('Frame time @ 10000 entities (Target)', () => {
    const frameWorld = new MockFlecsWorld();
    frameWorld.registerSystem('Movement', ['Position', 'Velocity'], (entities, delta) => {
      for (const entity of entities) {
        const pos = entity.components.get('Position') as Position;
        const vel = entity.components.get('Velocity') as Velocity;
        if (pos && vel) {
          pos.x += vel.x * delta;
          pos.y += vel.y * delta;
          pos.z += vel.z * delta;
        }
      }
    });

    for (let i = 0; i < 10000; i++) {
      frameWorld.createEntity();
    }

    frameWorld.progress(0.016);
  });
});

// ============================================================================
// SUMMARY EXPORT
// ============================================================================

export const flecsBenchmarkResults: BenchmarkResult[] = [];

export function getFlecsTargets() {
  return FLECS_TARGETS;
}

export function analyzeFlecsResults(results: BenchmarkResult[]): {
  passed: string[];
  failed: string[];
  recommendations: string[];
} {
  const passed: string[] = [];
  const failed: string[] = [];
  const recommendations: string[] = [];

  for (const result of results) {
    let target = Infinity;

    if (result.name.includes('entity creation') || result.name.includes('Entity Creation')) {
      // Per entity creation time
      const perEntityTime = result.mean / 100; // Assuming batch of 100
      target = FLECS_TARGETS.entityCreation;
      if (perEntityTime <= target) {
        passed.push(result.name);
      } else {
        failed.push(result.name);
        recommendations.push(`Entity creation is slow (${perEntityTime.toFixed(3)}ms vs target ${target}ms). Consider batching.`);
      }
    } else if (result.name.includes('query') || result.name.includes('Query')) {
      target = FLECS_TARGETS.queryExecution;
      if (result.mean <= target) {
        passed.push(result.name);
      } else {
        failed.push(result.name);
        recommendations.push(`Query performance is below target. Consider indexing or archetypes optimization.`);
      }
    } else if (result.name.includes('Frame time') || result.name.includes('frame progression')) {
      target = FLECS_TARGETS.systemExecution;
      if (result.mean <= target) {
        passed.push(result.name);
      } else {
        failed.push(result.name);
        recommendations.push(`Frame time exceeds budget. Reduce system complexity or use multithreading.`);
      }
    }
  }

  return { passed, failed, recommendations };
}
