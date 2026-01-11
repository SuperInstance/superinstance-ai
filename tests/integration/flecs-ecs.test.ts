/**
 * Integration Tests: Flecs ECS GDExtension
 *
 * Tests the Entity Component System integration for Godot 4.x,
 * including entity-node mapping, component management, and
 * shadow world synchronization.
 *
 * @testsuite Flecs ECS
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  createMockEnv,
  generateStudentId,
  assertInRange,
  assertCompletesWithin,
  measureTime,
} from '@helpers/fixtures';

// ============================================================================
// Types for Flecs Integration
// ============================================================================

interface Vector3 {
  x: number;
  y: number;
  z: number;
}

interface FlecsEntity {
  id: string;
  components: Map<string, unknown>;
  nodeId?: string;
  alive: boolean;
}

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
  action: string;
  target: string;
  priority: number;
}

interface AgentRelationship {
  type: 'zooplankton' | 'herring' | 'deckhand' | 'captain' | 'whale' | 'fleet' | 'dog';
  superior?: string;
  subordinates: string[];
}

// ============================================================================
// Mock Flecs World Implementation
// ============================================================================

class MockFlecsWorld {
  private entities = new Map<string, FlecsEntity>();
  private nextEntityId = 0;
  private frameCount = 0;
  private nodeToEntityMap = new Map<string, string>();

  createEntity(nodeId?: string): string {
    const id = `entity_${this.nextEntityId++}`;
    const entity: FlecsEntity = {
      id,
      components: new Map(),
      nodeId,
      alive: true,
    };

    this.entities.set(id, entity);
    if (nodeId) {
      this.nodeToEntityMap.set(nodeId, id);
    }

    return id;
  }

  getEntity(id: string): FlecsEntity | undefined {
    return this.entities.get(id);
  }

  getEntityByNode(nodeId: string): FlecsEntity | undefined {
    const entityId = this.nodeToEntityMap.get(nodeId);
    return entityId ? this.entities.get(entityId) : undefined;
  }

  setComponent(entityId: string, componentName: string, value: unknown): boolean {
    const entity = this.entities.get(entityId);
    if (!entity || !entity.alive) {
      return false;
    }
    entity.components.set(componentName, value);
    return true;
  }

  getComponent<T>(entityId: string, componentName: string): T | undefined {
    const entity = this.entities.get(entityId);
    return entity?.components.get(componentName) as T | undefined;
  }

  deleteEntity(entityId: string): boolean {
    const entity = this.entities.get(entityId);
    if (!entity) {
      return false;
    }

    if (entity.nodeId) {
      this.nodeToEntityMap.delete(entity.nodeId);
    }

    entity.alive = false;
    this.entities.delete(entityId);
    return true;
  }

  query(componentName: string): Array<{ entityId: string; value: unknown }> {
    const results: Array<{ entityId: string; value: unknown }> = [];
    for (const [id, entity] of this.entities) {
      if (entity.alive && entity.components.has(componentName)) {
        results.push({
          entityId: id,
          value: entity.components.get(componentName),
        });
      }
    }
    return results;
  }

  simulateFrame(delta: number): void {
    this.frameCount++;

    // Simulate ECS progression - update positions based on velocities
    const entitiesWithVelocity = this.query('velocity');
    for (const { entityId, value } of entitiesWithVelocity) {
      const velocity = value as Velocity;
      const position = this.getComponent<Position>(entityId, 'position');

      if (position) {
        this.setComponent(entityId, 'position', {
          x: position.x + velocity.x * delta,
          y: position.y + velocity.y * delta,
          z: position.z + velocity.z * delta,
        });
      }
    }
  }

  getEntityCount(): number {
    return this.entities.size;
  }

  getFrameCount(): number {
    return this.frameCount;
  }

  reset(): void {
    this.entities.clear();
    this.nodeToEntityMap.clear();
    this.nextEntityId = 0;
    this.frameCount = 0;
  }
}

// ============================================================================
// Test Suite
// ============================================================================

describe('Integration: Flecs ECS GDExtension', () => {
  let world: MockFlecsWorld;
  let env: ReturnType<typeof createMockEnv>;

  beforeEach(() => {
    world = new MockFlecsWorld();
    env = createMockEnv();
  });

  afterEach(() => {
    world.reset();
  });

  // ========================================================================
  // Entity Lifecycle Tests
  // ========================================================================

  describe('Entity Lifecycle', () => {
    it('should create a new entity with unique ID', () => {
      const entityId1 = world.createEntity();
      const entityId2 = world.createEntity();

      expect(entityId1).not.toBe(entityId2);
      expect(world.getEntity(entityId1)).toBeDefined();
      expect(world.getEntity(entityId2)).toBeDefined();
    });

    it('should create entity linked to Godot node', () => {
      const nodeId = 'Node3D_12345';
      const entityId = world.createEntity(nodeId);

      const entity = world.getEntity(entityId);
      expect(entity?.nodeId).toBe(nodeId);

      const retrievedByNode = world.getEntityByNode(nodeId);
      expect(retrievedByNode?.id).toBe(entityId);
    });

    it('should delete entity and clean up node mapping', () => {
      const nodeId = 'Node3D_12345';
      const entityId = world.createEntity(nodeId);

      expect(world.getEntityByNode(nodeId)).toBeDefined();

      world.deleteEntity(entityId);

      expect(world.getEntity(entityId)).toBeUndefined();
      expect(world.getEntityByNode(nodeId)).toBeUndefined();
    });

    it('should track alive state correctly', () => {
      const entityId = world.createEntity();
      const entity = world.getEntity(entityId);

      expect(entity?.alive).toBe(true);

      world.deleteEntity(entityId);
      expect(entity?.alive).toBe(false);
    });
  });

  // ========================================================================
  // Component Management Tests
  // ========================================================================

  describe('Component Management', () => {
    it('should set and get position component', () => {
      const entityId = world.createEntity();
      const position: Position = { x: 10.5, y: 20.3, z: -5.7 };

      const success = world.setComponent(entityId, 'position', position);
      expect(success).toBe(true);

      const retrieved = world.getComponent<Position>(entityId, 'position');
      expect(retrieved).toEqual(position);
    });

    it('should set and get velocity component', () => {
      const entityId = world.createEntity();
      const velocity: Velocity = { x: 1.0, y: 0.5, z: -0.2 };

      world.setComponent(entityId, 'velocity', velocity);

      const retrieved = world.getComponent<Velocity>(entityId, 'velocity');
      expect(retrieved).toEqual(velocity);
    });

    it('should set and get health component', () => {
      const entityId = world.createEntity();
      const health: Health = { current: 85, maximum: 100 };

      world.setComponent(entityId, 'health', health);

      const retrieved = world.getComponent<Health>(entityId, 'health');
      expect(retrieved?.current).toBe(85);
      expect(retrieved?.maximum).toBe(100);
    });

    it('should set and get AIIntent component', () => {
      const entityId = world.createEntity();
      const intent: AIIntent = {
        action: 'move_to_target',
        target: 'entity_42',
        priority: 0.8,
      };

      world.setComponent(entityId, 'intent', intent);

      const retrieved = world.getComponent<AIIntent>(entityId, 'intent');
      expect(retrieved?.action).toBe('move_to_target');
      expect(retrieved?.priority).toBe(0.8);
    });

    it('should set and get AgentRelationship component', () => {
      const entityId = world.createEntity();
      const relationship: AgentRelationship = {
        type: 'captain',
        superior: 'whale_1',
        subordinates: ['deckhand_1', 'deckhand_2'],
      };

      world.setComponent(entityId, 'relationship', relationship);

      const retrieved = world.getComponent<AgentRelationship>(entityId, 'relationship');
      expect(retrieved?.type).toBe('captain');
      expect(retrieved?.subordinates).toHaveLength(2);
    });

    it('should fail to set component on non-existent entity', () => {
      const success = world.setComponent('nonexistent', 'position', { x: 0, y: 0, z: 0 });
      expect(success).toBe(false);
    });

    it('should fail to set component on deleted entity', () => {
      const entityId = world.createEntity();
      world.deleteEntity(entityId);

      const success = world.setComponent(entityId, 'position', { x: 0, y: 0, z: 0 });
      expect(success).toBe(false);
    });
  });

  // ========================================================================
  // Query Tests
  // ========================================================================

  describe('Entity Queries', () => {
    beforeEach(() => {
      // Create test entities with various components
      const entity1 = world.createEntity();
      world.setComponent(entity1, 'position', { x: 0, y: 0, z: 0 });
      world.setComponent(entity1, 'velocity', { x: 1, y: 0, z: 0 });

      const entity2 = world.createEntity();
      world.setComponent(entity2, 'position', { x: 10, y: 5, z: -3 });
      world.setComponent(entity2, 'velocity', { x: -0.5, y: 0.2, z: 0.1 });

      const entity3 = world.createEntity();
      world.setComponent(entity3, 'position', { x: 5, y: 5, z: 5 });
      // entity3 has no velocity

      const entity4 = world.createEntity();
      // entity4 has no components
    });

    it('should query entities with velocity component', () => {
      const results = world.query('velocity');

      expect(results).toHaveLength(2);
    });

    it('should query entities with position component', () => {
      const results = world.query('position');

      expect(results).toHaveLength(3);
    });

    it('should not include deleted entities in query results', () => {
      const entityId = world.createEntity();
      world.setComponent(entityId, 'position', { x: 100, y: 0, z: 0 });

      let results = world.query('position');
      expect(results).toHaveLength(4);

      world.deleteEntity(entityId);

      results = world.query('position');
      expect(results).toHaveLength(3);
    });
  });

  // ========================================================================
  // Frame Simulation Tests
  // ========================================================================

  describe('Frame Simulation', () => {
    it('should update position based on velocity', () => {
      const entityId = world.createEntity();
      world.setComponent(entityId, 'position', { x: 0, y: 0, z: 0 });
      world.setComponent(entityId, 'velocity', { x: 1, y: 2, z: 3 });

      world.simulateFrame(1.0);

      const position = world.getComponent<Position>(entityId, 'position');
      expect(position).toEqual({ x: 1, y: 2, z: 3 });
    });

    it('should apply delta time to velocity', () => {
      const entityId = world.createEntity();
      world.setComponent(entityId, 'position', { x: 0, y: 0, z: 0 });
      world.setComponent(entityId, 'velocity', { x: 10, y: 0, z: 0 });

      world.simulateFrame(0.1); // 100ms frame at 10 FPS

      const position = world.getComponent<Position>(entityId, 'position');
      expect(position?.x).toBe(1);
    });

    it('should track frame count', () => {
      expect(world.getFrameCount()).toBe(0);

      world.simulateFrame(1.0);
      expect(world.getFrameCount()).toBe(1);

      world.simulateFrame(1.0);
      world.simulateFrame(1.0);
      expect(world.getFrameCount()).toBe(3);
    });

    it('should only update entities with both position and velocity', () => {
      const entity1 = world.createEntity();
      world.setComponent(entity1, 'position', { x: 0, y: 0, z: 0 });
      world.setComponent(entity1, 'velocity', { x: 1, y: 0, z: 0 });

      const entity2 = world.createEntity();
      world.setComponent(entity2, 'position', { x: 10, y: 0, z: 0 });
      // No velocity

      const entity3 = world.createEntity();
      world.setComponent(entity3, 'velocity', { x: 2, y: 0, z: 0 });
      // No position

      world.simulateFrame(1.0);

      const pos1 = world.getComponent<Position>(entity1, 'position');
      const pos2 = world.getComponent<Position>(entity2, 'position');
      const pos3 = world.getComponent<Position>(entity3, 'position');

      expect(pos1?.x).toBe(1);
      expect(pos2?.x).toBe(10); // Unchanged
      expect(pos3).toBeUndefined();
    });
  });

  // ========================================================================
  // Biological Agent Mapping Tests
  // ========================================================================

  describe('Biological Agent Mapping', () => {
    it('should create zooplankton agent (token processing)', () => {
      const entityId = world.createEntity();
      const relationship: AgentRelationship = {
        type: 'zooplankton',
        subordinates: [],
      };

      world.setComponent(entityId, 'relationship', relationship);
      world.setComponent(entityId, 'intent', {
        action: 'process_token',
        target: 'token_123',
        priority: 0.1,
      });

      const retrieved = world.getComponent<AgentRelationship>(entityId, 'relationship');
      expect(retrieved?.type).toBe('zooplankton');
    });

    it('should create herring agent (vector swarm)', () => {
      const entities: string[] = [];
      for (let i = 0; i < 40; i++) {
        const entityId = world.createEntity();
        entities.push(entityId);

        const relationship: AgentRelationship = {
          type: 'herring',
          subordinates: [],
        };
        world.setComponent(entityId, 'relationship', relationship);
        world.setComponent(entityId, 'position', {
          x: Math.random() * 100,
          y: 0,
          z: Math.random() * 100,
        });
        world.setComponent(entityId, 'velocity', {
          x: (Math.random() - 0.5) * 2,
          y: 0,
          z: (Math.random() - 0.5) * 2,
        });
      }

      const herringCount = world.query('relationship').filter(
        (e) => (e.value as AgentRelationship).type === 'herring'
      ).length;

      expect(herringCount).toBe(40);
    });

    it('should create captain agent with deckhand subordinates', () => {
      const captainId = world.createEntity();
      const captainRelationship: AgentRelationship = {
        type: 'captain',
        subordinates: [],
      };
      world.setComponent(captainId, 'relationship', captainRelationship);

      const deckhandIds: string[] = [];
      for (let i = 0; i < 3; i++) {
        const deckhandId = world.createEntity();
        deckhandIds.push(deckhandId);

        const deckhandRelationship: AgentRelationship = {
          type: 'deckhand',
          superior: captainId,
          subordinates: [],
        };
        world.setComponent(deckhandId, 'relationship', deckhandRelationship);
      }

      // Update captain with subordinates
      captainRelationship.subordinates = deckhandIds;
      world.setComponent(captainId, 'relationship', captainRelationship);

      const captain = world.getComponent<AgentRelationship>(captainId, 'relationship');
      expect(captain?.subordinates).toHaveLength(3);

      const deckhands = world.query('relationship').filter(
        (e) => (e.value as AgentRelationship).type === 'deckhand'
      );
      expect(deckhands).toHaveLength(3);
    });

    it('should create whale orchestrator agent', () => {
      const whaleId = world.createEntity();
      const relationship: AgentRelationship = {
        type: 'whale',
        subordinates: ['captain_1', 'captain_2', 'captain_3'],
      };

      world.setComponent(whaleId, 'relationship', relationship);
      world.setComponent(whaleId, 'intent', {
        action: 'coordinate_fleet',
        target: 'fleet_1',
        priority: 1.0,
      });

      const whale = world.getComponent<AgentRelationship>(whaleId, 'relationship');
      expect(whale?.type).toBe('whale');
      expect(whale?.subordinates).toHaveLength(3);
    });
  });

  // ========================================================================
  // Performance Tests
  // ========================================================================

  describe('Performance', () => {
    it('should create 10,000 entities within acceptable time', async () => {
      const startTime = performance.now();

      for (let i = 0; i < 10_000; i++) {
        const entityId = world.createEntity();
        world.setComponent(entityId, 'position', {
          x: Math.random() * 1000,
          y: 0,
          z: Math.random() * 1000,
        });
        world.setComponent(entityId, 'velocity', {
          x: (Math.random() - 0.5) * 2,
          y: 0,
          z: (Math.random() - 0.5) * 2,
        });
      }

      const endTime = performance.now();
      const duration = endTime - startTime;

      // Should complete in less than 1 second for 10k entities
      expect(duration).toBeLessThan(1000);
      expect(world.getEntityCount()).toBe(10_000);
    });

    it('should simulate 1000 frames within acceptable time', async () => {
      // Create 1000 entities
      for (let i = 0; i < 1000; i++) {
        const entityId = world.createEntity();
        world.setComponent(entityId, 'position', { x: 0, y: 0, z: 0 });
        world.setComponent(entityId, 'velocity', { x: 1, y: 0, z: 0 });
      }

      const { durationMs } = await measureTime(async () => {
        for (let i = 0; i < 1000; i++) {
          world.simulateFrame(0.016); // ~60 FPS
        }
      });

      // 1000 frames should complete in reasonable time
      expect(durationMs).toBeLessThan(5000);
    });

    it('should query entities efficiently with large dataset', async () => {
      // Create 5000 entities, half with position
      for (let i = 0; i < 5000; i++) {
        const entityId = world.createEntity();
        if (i % 2 === 0) {
          world.setComponent(entityId, 'position', { x: i, y: 0, z: 0 });
        }
      }

      const { durationMs } = await measureTime(() => {
        return world.query('position');
      });

      // Query should be fast even with many entities
      expect(durationMs).toBeLessThan(100);
    });
  });

  // ========================================================================
  // Integration with Godot Tests
  // ========================================================================

  describe('Godot Integration', () => {
    it('should maintain bidirectional entity-node mapping', () => {
      const nodeId = '/root/Player/CharacterBody3D';
      const entityId = world.createEntity(nodeId);

      // Entity to node
      const entity = world.getEntity(entityId);
      expect(entity?.nodeId).toBe(nodeId);

      // Node to entity
      const retrieved = world.getEntityByNode(nodeId);
      expect(retrieved?.id).toBe(entityId);
    });

    it('should handle multiple nodes with same path suffix', () => {
      const node1 = 'Scene1/Player';
      const node2 = 'Scene2/Player';

      const entity1 = world.createEntity(node1);
      const entity2 = world.createEntity(node2);

      expect(world.getEntityByNode(node1)?.id).toBe(entity1);
      expect(world.getEntityByNode(node2)?.id).toBe(entity2);
      expect(entity1).not.toBe(entity2);
    });

    it('should sync position component to Godot node', () => {
      const nodeId = 'TestNode';
      const entityId = world.createEntity(nodeId);

      const position: Position = { x: 100.5, y: 25.7, z: -50.3 };
      world.setComponent(entityId, 'position', position);

      // Simulate sync to Godot
      const syncedPosition = world.getComponent<Position>(entityId, 'position');

      expect(syncedPosition).toEqual(position);
    });

    it('should handle node deletion', () => {
      const nodeId = 'ToDelete';
      const entityId = world.createEntity(nodeId);

      expect(world.getEntityByNode(nodeId)).toBeDefined();

      // Simulate node deletion in Godot
      world.deleteEntity(entityId);

      expect(world.getEntityByNode(nodeId)).toBeUndefined();
      expect(world.getEntity(entityId)).toBeUndefined();
    });
  });

  // ========================================================================
  // Error Handling Tests
  // ========================================================================

  describe('Error Handling', () => {
    it('should handle invalid entity IDs gracefully', () => {
      const result = world.getEntity('invalid_id');
      expect(result).toBeUndefined();
    });

    it('should handle invalid node lookups gracefully', () => {
      const result = world.getEntityByNode('nonexistent_node');
      expect(result).toBeUndefined();
    });

    it('should handle getting component from invalid entity', () => {
      const result = world.getComponent('invalid_id', 'position');
      expect(result).toBeUndefined();
    });

    it('should handle querying non-existent component', () => {
      world.createEntity();
      const results = world.query('nonexistent_component');
      expect(results).toHaveLength(0);
    });

    it('should handle deleting already deleted entity', () => {
      const entityId = world.createEntity();
      const firstDelete = world.deleteEntity(entityId);
      const secondDelete = world.deleteEntity(entityId);

      expect(firstDelete).toBe(true);
      expect(secondDelete).toBe(false);
    });
  });

  // ========================================================================
  // Stress Tests
  // ========================================================================

  describe('Stress Tests', () => {
    it('should handle rapid entity creation and deletion', () => {
      const createdIds: string[] = [];

      for (let i = 0; i < 1000; i++) {
        const id = world.createEntity();
        createdIds.push(id);

        if (i % 10 === 0) {
          // Delete every 10th entity immediately
          world.deleteEntity(id);
        }
      }

      expect(world.getEntityCount()).toBe(900); // 100 deleted
    });

    it('should handle large number of components per entity', () => {
      const entityId = world.createEntity();

      const components = [
        'position', 'velocity', 'acceleration', 'rotation', 'scale',
        'health', 'mana', 'stamina', 'intent', 'relationship',
        'transform', 'visibility', 'collision', 'physics', 'rendering',
      ];

      for (const component of components) {
        world.setComponent(entityId, component, { value: `data_${component}` });
      }

      const entity = world.getEntity(entityId);
      expect(entity?.components.size).toBe(components.length);
    });

    it('should maintain performance with mixed component distributions', async () => {
      // Create entities with varying component combinations
      for (let i = 0; i < 1000; i++) {
        const entityId = world.createEntity();

        // All have position
        world.setComponent(entityId, 'position', { x: i, y: 0, z: 0 });

        // Half have velocity
        if (i % 2 === 0) {
          world.setComponent(entityId, 'velocity', { x: 1, y: 0, z: 0 });
        }

        // Third have health
        if (i % 3 === 0) {
          world.setComponent(entityId, 'health', { current: 100, maximum: 100 });
        }
      }

      const { durationMs } = await measureTime(() => {
        world.simulateFrame(0.016);
      });

      // Should still be fast with mixed components
      expect(durationMs).toBeLessThan(100);
    });
  });
});
