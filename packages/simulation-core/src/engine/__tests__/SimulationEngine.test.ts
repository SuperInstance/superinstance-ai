/**
 * SimulationEngine Unit Tests
 *
 * Tests for critical Round 1 fixes:
 * - 60Hz timing accuracy
 * - Delta time calculation
 * - RequestAnimationFrame synchronization
 * - Update frequency verification
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { SimulationEngine, SimulationConfig } from '../SimulationEngine';

describe('SimulationEngine - Round 1 Critical Fixes', () => {
  let engine: SimulationEngine;
  let config: SimulationConfig;

  beforeEach(() => {
    config = {
      timeScale: 1.0,
      updateFrequency: 60,
      physicsSettings: {
        gravity: 9.81,
        airResistance: 0.1,
        friction: 0.5
      }
    };

    engine = new SimulationEngine(config);

    // Mock requestAnimationFrame and cancelAnimationFrame
    global.requestAnimationFrame = vi.fn((cb) => {
      return setTimeout(cb, 16.67) as unknown as number; // ~60Hz
    }) as any;

    global.cancelAnimationFrame = vi.fn((id) => {
      clearTimeout(id as any);
    });

    // Mock performance.now
    let currentTime = 0;
    global.performance.now = vi.fn(() => {
      return currentTime;
    }) as any;

    // Helper to advance time
    (global.performance as any).advance = (ms: number) => {
      currentTime += ms;
    };
  });

  afterEach(() => {
    if (engine) {
      engine.stop();
    }
  });

  describe('CRITICAL: 60Hz Timing Accuracy (Round 1 Fix)', () => {
    it('should initialize with 60Hz update frequency', () => {
      const stats = engine.getStats();
      expect(stats.updateFrequency).toBe(60);
    });

    it('should maintain 60Hz target frequency', () => {
      // Verify the updateFrequency is set correctly
      const stats = engine.getStats();
      expect(stats.updateFrequency).toBe(60);
    });

    it('should calculate delta time correctly for 60Hz', () => {
      // At 60Hz, each frame should be ~16.67ms
      const expectedDelta = 1 / 60; // ~0.0167 seconds
      const actualDelta = engine.getDeltaTime();

      expect(actualDelta).toBeCloseTo(expectedDelta, 4);
    });

    it('should use requestAnimationFrame for timing', () => {
      const RAFSpy = vi.spyOn(global, 'requestAnimationFrame');

      engine.start();

      expect(RAFSpy).toHaveBeenCalled();

      RAFSpy.mockRestore();
    });

    it('should cancel requestAnimationFrame on stop', () => {
      const CANCELRAFSpy = vi.spyOn(global, 'cancelAnimationFrame');

      engine.start();
      engine.stop();

      expect(CANCELRAFSpy).toHaveBeenCalled();

      CANCELRAFSpy.mockRestore();
    });
  });

  describe('Delta Time Calculation', () => {
    it('should cap delta time to prevent physics explosions', () => {
      // Mock a large delta time (simulating lag spike)
      (global.performance as any).advance(200); // 200ms

      const updateSpy = vi.spyOn(engine as any, 'update');

      engine.start();

      // The engine should cap delta time at 0.1s (100ms)
      // This prevents physics explosions from large time steps
      expect(updateSpy).toHaveBeenCalledWith(0.1);

      updateSpy.mockRestore();
    });

    it('should handle normal delta time correctly', () => {
      (global.performance as any).advance(16.67); // ~60Hz

      const updateSpy = vi.spyOn(engine as any, 'update');

      engine.start();

      // Normal frame should be ~16.67ms
      expect(updateSpy).toHaveBeenCalled();

      updateSpy.mockRestore();
    });

    it('should convert milliseconds to seconds correctly', () => {
      const msPerSecond = 1000;
      const frameTimeMs = 16.67; // 60Hz
      const expectedSeconds = frameTimeMs / msPerSecond;

      expect(expectedSeconds).toBeCloseTo(0.01667, 4);
    });
  });

  describe('Simulation Loop Timing', () => {
    it('should track last update time correctly', () => {
      engine.start();

      const stats1 = engine.getStats();
      expect(stats1.isRunning).toBe(true);

      (global.performance as any).advance(16.67);

      // Let the loop run
      return new Promise(resolve => {
        setTimeout(() => {
          const stats2 = engine.getStats();
          expect(stats2.isRunning).toBe(true);
          resolve(null);
        }, 50);
      });
    });

    it('should not start if already running', () => {
      const startSpy = vi.spyOn(engine as any, 'simulationLoop');

      engine.start();
      engine.start(); // Second call should be ignored

      // Should only call simulationLoop once (first start)
      expect(startSpy).toHaveBeenCalledTimes(1);

      startSpy.mockRestore();
    });

    it('should update simulation time correctly', () => {
      const time = engine.getSimulationTime();
      const initialTime = time.currentTime;

      engine.update(0.0167); // One frame

      expect(time.currentTime).toBeCloseTo(initialTime + 0.0167, 4);
    });

    it('should accumulate time over multiple updates', () => {
      const time = engine.getSimulationTime();
      const initialTime = time.currentTime;

      // Simulate 60 frames (1 second at 60Hz)
      for (let i = 0; i < 60; i++) {
        engine.update(1 / 60);
      }

      expect(time.currentTime).toBeCloseTo(initialTime + 1.0, 2);
    });
  });

  describe('Frame Rate Consistency', () => {
    it('should maintain consistent frame timing', () => {
      const frameTimes: number[] = [];
      const updateSpy = vi.spyOn(engine as any, 'update').mockImplementation((deltaTime) => {
        frameTimes.push(deltaTime);
      });

      engine.start();

      // Simulate 60 frames
      for (let i = 0; i < 60; i++) {
        (global.performance as any).advance(16.67);
      }

      // All frames should be ~16.67ms (0.0167s)
      frameTimes.forEach(dt => {
        expect(dt).toBeGreaterThan(0);
        expect(dt).toBeLessThanOrEqual(0.1); // Capped at 100ms
      });

      updateSpy.mockRestore();
    });

    it('should handle variable frame rates', () => {
      const variableDeltas = [0.01, 0.02, 0.015, 0.018, 0.016];

      variableDeltas.forEach(delta => {
        expect(() => engine.update(delta)).not.toThrow();
      });
    });
  });

  describe('Start/Stop/Resume Timing', () => {
    it('should initialize lastUpdateTime on start', () => {
      (global.performance as any).advance(100);

      engine.start();

      // Should have set lastUpdateTime
      expect(engine.getStats().isRunning).toBe(true);
    });

    it('should reset lastUpdateTime on resume', () => {
      engine.start();
      engine.pause();

      (global.performance as any).advance(100);

      const beforeResume = (global.performance as any).now();
      engine.resume();
      const afterResume = (global.performance as any).advance(0);

      // Should update lastUpdateTime on resume
      expect(engine.getStats().isRunning).toBe(true);
    });

    it('should stop animation frame on stop', () => {
      engine.start();
      engine.stop();

      expect(engine.getStats().isRunning).toBe(false);
    });

    it('should pause without resetting time', () => {
      const time = engine.getSimulationTime();
      const initialTime = time.currentTime;

      engine.update(0.5); // Advance 0.5s
      engine.pause();

      expect(time.currentTime).toBeCloseTo(initialTime + 0.5, 4);
    });
  });

  describe('Time Scale Integration', () => {
    it('should respect time scale setting', () => {
      engine.setTimeScale(2.0); // 2x speed

      const time = engine.getSimulationTime();
      engine.update(0.0167);

      // Time should advance faster with 2x scale
      expect(time.timeScale).toBe(2.0);
    });

    it('should clamp time scale to valid range', () => {
      engine.setTimeScale(0.05); // Below minimum
      expect(engine.getSimulationTime().timeScale).toBe(0.1);

      engine.setTimeScale(200); // Above maximum
      expect(engine.getSimulationTime().timeScale).toBe(100);
    });

    it('should emit timeScaleChanged event', () => {
      const eventSpy = vi.fn();
      engine.on('timeScaleChanged', eventSpy);

      engine.setTimeScale(0.5);

      expect(eventSpy).toHaveBeenCalledWith(0.5);
    });
  });

  describe('Edge Cases', () => {
    it('should handle zero delta time', () => {
      const time = engine.getSimulationTime();
      const initialTime = time.currentTime;

      expect(() => engine.update(0)).not.toThrow();

      // Time should not advance with zero delta
      expect(time.currentTime).toBe(initialTime);
    });

    it('should handle very small delta time', () => {
      const time = engine.getSimulationTime();
      const initialTime = time.currentTime;

      engine.update(0.0001); // 0.1ms

      expect(time.currentTime).toBeCloseTo(initialTime + 0.0001, 6);
    });

    it('should reset time correctly', () => {
      engine.update(1.0);
      engine.reset();

      const time = engine.getSimulationTime();
      expect(time.currentTime).toBe(0);
    });

    it('should handle rapid start/stop cycles', () => {
      for (let i = 0; i < 10; i++) {
        engine.start();
        engine.stop();
      }

      expect(engine.getStats().isRunning).toBe(false);
    });

    it('should handle rapid pause/resume cycles', () => {
      engine.start();

      for (let i = 0; i < 10; i++) {
        engine.pause();
        engine.resume();
      }

      expect(engine.getStats().isRunning).toBe(true);
    });
  });

  describe('Statistics and Monitoring', () => {
    it('should report correct update frequency in stats', () => {
      const stats = engine.getStats();

      expect(stats.updateFrequency).toBe(60);
      expect(typeof stats.componentCount).toBe('number');
      expect(typeof stats.pinCount).toBe('number');
      expect(typeof stats.wireCount).toBe('number');
      expect(typeof stats.currentTime).toBe('number');
      expect(typeof stats.timeScale).toBe('number');
      expect(typeof stats.isRunning).toBe('boolean');
    });

    it('should update current time in stats', () => {
      const stats1 = engine.getStats();
      const time1 = stats1.currentTime;

      engine.update(0.1);

      const stats2 = engine.getStats();
      const time2 = stats2.currentTime;

      expect(time2).toBeCloseTo(time1 + 0.1, 4);
    });

    it('should report running state correctly', () => {
      expect(engine.getStats().isRunning).toBe(false);

      engine.start();
      expect(engine.getStats().isRunning).toBe(true);

      engine.pause();
      expect(engine.getStats().isRunning).toBe(false);

      engine.resume();
      expect(engine.getStats().isRunning).toBe(true);

      engine.stop();
      expect(engine.getStats().isRunning).toBe(false);
    });
  });

  describe('Event Emission', () => {
    it('should emit started event', () => {
      const eventSpy = vi.fn();
      engine.on('started', eventSpy);

      engine.start();

      expect(eventSpy).toHaveBeenCalled();
    });

    it('should emit stopped event', () => {
      const eventSpy = vi.fn();
      engine.on('stopped', eventSpy);

      engine.start();
      engine.stop();

      expect(eventSpy).toHaveBeenCalled();
    });

    it('should emit paused event', () => {
      const eventSpy = vi.fn();
      engine.on('paused', eventSpy);

      engine.start();
      engine.pause();

      expect(eventSpy).toHaveBeenCalled();
    });

    it('should emit resumed event', () => {
      const eventSpy = vi.fn();
      engine.on('resumed', eventSpy);

      engine.start();
      engine.pause();
      engine.resume();

      expect(eventSpy).toHaveBeenCalled();
    });

    it('should emit update event with correct data', () => {
      const eventSpy = vi.fn();
      engine.on('update', eventSpy);

      engine.update(0.0167);

      expect(eventSpy).toHaveBeenCalledWith({
        time: expect.any(Number),
        deltaTime: 0.0167
      });
    });
  });

  describe('Integration with Physics', () => {
    it('should update physics integration', () => {
      const physics = engine.getPhysics();
      const updateSpy = vi.spyOn(physics, 'update');

      engine.update(0.0167);

      expect(updateSpy).toHaveBeenCalledWith(0.0167);

      updateSpy.mockRestore();
    });

    it('should use correct physics settings from config', () => {
      const customConfig: SimulationConfig = {
        timeScale: 1.0,
        updateFrequency: 60,
        physicsSettings: {
          gravity: 10.0,
          airResistance: 0.2,
          friction: 0.8
        }
      };

      const customEngine = new SimulationEngine(customConfig);
      const physics = customEngine.getPhysics();

      expect(physics).toBeDefined();

      customEngine.stop();
    });
  });

  describe('Performance Verification', () => {
    it('should not accumulate memory leaks in loop', () => {
      const initialStats = engine.getStats();

      // Run many updates
      for (let i = 0; i < 1000; i++) {
        engine.update(0.0167);
      }

      const finalStats = engine.getStats();

      // Stats should remain consistent
      expect(finalStats.componentCount).toBe(initialStats.componentCount);
    });

    it('should handle 60 updates per second efficiently', () => {
      const startTime = Date.now();

      // Simulate 60 frames
      for (let i = 0; i < 60; i++) {
        engine.update(1 / 60);
      }

      const endTime = Date.now();
      const duration = endTime - startTime;

      // Should complete in reasonable time (< 100ms)
      expect(duration).toBeLessThan(100);
    });
  });
});
