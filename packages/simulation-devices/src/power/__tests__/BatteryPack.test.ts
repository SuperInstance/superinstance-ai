/**
 * BatteryPack Unit Tests
 *
 * Tests for critical Round 1 fixes:
 * - Battery discharge math calculation (mA * s / 3600 = mAh)
 * - Voltage drop under load
 * - Capacity tracking
 * - Edge cases and validation
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BatteryPack, createBatteryPack, createCustomBatteryPack } from '../BatteryPack';

describe('BatteryPack - Round 1 Critical Fixes', () => {
  let battery: BatteryPack;

  beforeEach(() => {
    battery = new BatteryPack('test-battery');
    // Enable the battery for testing
    battery.state.enabled = true;
  });

  describe('CRITICAL: Battery Discharge Math (Round 1 Fix)', () => {
    it('should correctly calculate charge usage using formula: mA * s / 3600 = mAh', () => {
      // Setup: 2000mAh battery, 1000mA (1A) draw
      battery.setCurrentDraw(1000);

      // Get initial charge
      const initialCharge = battery.getRemainingCharge();
      expect(initialCharge).toBe(2000);

      // Simulate 1 second at 1000mA
      // Formula: 1000mA * 1s / 3600 = 0.2778mAh
      battery.update(1.0);

      const chargeAfter1s = battery.getRemainingCharge();
      const expectedUsage1s = (1000 * 1) / 3600; // 0.2778mAh
      const expectedCharge1s = 2000 - expectedUsage1s;

      // Verify calculation with tolerance for floating point
      expect(chargeAfter1s).toBeCloseTo(expectedCharge1s, 4);
      expect(initialCharge - chargeAfter1s).toBeCloseTo(expectedUsage1s, 4);
    });

    it('should correctly calculate charge for 60 seconds (1 minute)', () => {
      battery.setCurrentDraw(1000);

      const initialCharge = battery.getRemainingCharge();

      // Simulate 60 seconds at 1000mA
      // Formula: 1000mA * 60s / 3600 = 16.6667mAh
      battery.update(60.0);

      const chargeAfter60s = battery.getRemainingCharge();
      const expectedUsage60s = (1000 * 60) / 3600; // 16.6667mAh
      const expectedCharge60s = 2000 - expectedUsage60s;

      expect(chargeAfter60s).toBeCloseTo(expectedCharge60s, 4);
      expect(initialCharge - chargeAfter60s).toBeCloseTo(expectedUsage60s, 4);
    });

    it('should correctly calculate charge for 3600 seconds (1 hour)', () => {
      battery.setCurrentDraw(1000);

      const initialCharge = battery.getRemainingCharge();

      // Simulate 3600 seconds (1 hour) at 1000mA
      // Formula: 1000mA * 3600s / 3600 = 1000mAh
      battery.update(3600.0);

      const chargeAfter1h = battery.getRemainingCharge();
      const expectedUsage1h = (1000 * 3600) / 3600; // 1000mAh
      const expectedCharge1h = 2000 - expectedUsage1h; // 1000mAh remaining

      expect(chargeAfter1h).toBeCloseTo(expectedCharge1h, 4);
      expect(initialCharge - chargeAfter1h).toBeCloseTo(expectedUsage1h, 4);
    });

    it('should correctly calculate charge for 7200 seconds (2 hours)', () => {
      battery.setCurrentDraw(1000);

      const initialCharge = battery.getRemainingCharge();

      // Simulate 7200 seconds (2 hours) at 1000mA
      // Formula: 1000mA * 7200s / 3600 = 2000mAh (full discharge)
      battery.update(7200.0);

      const chargeAfter2h = battery.getRemainingCharge();
      const expectedUsage2h = (1000 * 7200) / 3600; // 2000mAh

      expect(chargeAfter2h).toBeLessThanOrEqual(0.01); // Should be ~0
      expect(initialCharge - chargeAfter2h).toBeCloseTo(expectedUsage2h, 1);
      expect(battery.state.enabled).toBe(false); // Should be disabled
    });

    it('should handle different current values correctly', () => {
      const testCases = [
        { current: 500, time: 3600, expectedUsage: 500 }, // 500mA for 1h = 500mAh
        { current: 2000, time: 1800, expectedUsage: 1000 }, // 2000mA for 0.5h = 1000mAh
        { current: 100, time: 7200, expectedUsage: 200 }, // 100mA for 2h = 200mAh
      ];

      testCases.forEach(({ current, time, expectedUsage }) => {
        const testBattery = new BatteryPack(`test-${current}mA`);
        testBattery.state.enabled = true;
        testBattery.setCurrentDraw(current);

        const initialCharge = testBattery.getRemainingCharge();
        testBattery.update(time);
        const actualUsage = initialCharge - testBattery.getRemainingCharge();

        expect(actualUsage).toBeCloseTo(expectedUsage, 2);
      });
    });

    it('should handle fractional deltaTime values', () => {
      battery.setCurrentDraw(1000);

      // Test fractional seconds (60Hz simulation: 1/60 = 0.0167s)
      const deltaTime = 1 / 60; // ~0.0167 seconds
      const expectedUsage = (1000 * deltaTime) / 3600; // ~0.0046mAh

      battery.update(deltaTime);

      const actualUsage = 2000 - battery.getRemainingCharge();
      expect(actualUsage).toBeCloseTo(expectedUsage, 6);
    });

    it('should handle multiple updates correctly', () => {
      battery.setCurrentDraw(1000);

      // Simulate 60 updates of 1 second each (60 total seconds)
      for (let i = 0; i < 60; i++) {
        battery.update(1.0);
      }

      const finalCharge = battery.getRemainingCharge();
      const expectedTotalUsage = (1000 * 60) / 3600; // 16.6667mAh
      const expectedCharge = 2000 - expectedTotalUsage;

      expect(finalCharge).toBeCloseTo(expectedCharge, 4);
    });
  });

  describe('Voltage Drop Under Load', () => {
    it('should calculate voltage drop correctly: V = V_nominal - (I × R_internal)', () => {
      const specs = battery.getSpecs();

      // No load: voltage should be nominal
      expect(battery.getVoltage()).toBeCloseTo(specs.voltage, 2);

      // 1A load: V = 6V - (1A × 0.3Ω) = 5.7V
      battery.setCurrentDraw(1000);
      battery.update(0.016); // One frame
      const voltageAt1A = battery.getVoltage();
      const expectedVoltage1A = 6.0 - (1.0 * 0.3);

      expect(voltageAt1A).toBeCloseTo(expectedVoltage1A, 2);

      // 2A load: V = 6V - (2A × 0.3Ω) = 5.4V
      battery.setCurrentDraw(2000);
      battery.update(0.016);
      const voltageAt2A = battery.getVoltage();
      const expectedVoltage2A = 6.0 - (2.0 * 0.3);

      expect(voltageAt2A).toBeCloseTo(expectedVoltage2A, 2);
    });

    it('should not drop voltage below zero', () => {
      // Extreme load beyond specs
      battery.setCurrentDraw(5000); // 5A (way above 2A max)
      battery.update(0.016);

      expect(battery.getVoltage()).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Capacity Tracking', () => {
    it('should return correct remaining capacity percentage', () => {
      expect(battery.getRemainingCapacity()).toBeCloseTo(100, 2);

      battery.setCurrentDraw(1000);
      battery.update(3600); // Use 1000mAh

      expect(battery.getRemainingCapacity()).toBeCloseTo(50, 1); // 50%
    });

    it('should return zero capacity when depleted', () => {
      battery.setCurrentDraw(1000);
      battery.update(7200); // Use all 2000mAh

      expect(battery.getRemainingCapacity()).toBeLessThanOrEqual(0.1);
    });

    it('should estimate runtime correctly', () => {
      battery.setCurrentDraw(1000);

      // 2000mAh / 1000mA = 2 hours
      const runtime = battery.getEstimatedRuntime();
      expect(runtime).toBeCloseTo(2.0, 2);

      // After using some charge
      battery.update(3600); // Use 1000mAh
      const runtimeAfter = battery.getEstimatedRuntime();

      // 1000mAh / 1000mA = 1 hour
      expect(runtimeAfter).toBeCloseTo(1.0, 2);
    });

    it('should return infinite runtime when no current draw', () => {
      battery.setCurrentDraw(0);
      expect(battery.getEstimatedRuntime()).toBe(Infinity);
    });
  });

  describe('Edge Cases and Validation', () => {
    it('should reject negative deltaTime', () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      battery.setCurrentDraw(1000);
      const chargeBefore = battery.getRemainingCharge();

      battery.update(-1.0);

      expect(consoleSpy).toHaveBeenCalled();
      expect(battery.getRemainingCharge()).toBe(chargeBefore); // No change

      consoleSpy.mockRestore();
    });

    it('should reject infinite deltaTime', () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      battery.setCurrentDraw(1000);
      const chargeBefore = battery.getRemainingCharge();

      battery.update(Infinity);

      expect(consoleSpy).toHaveBeenCalled();
      expect(battery.getRemainingCharge()).toBe(chargeBefore); // No change

      consoleSpy.mockRestore();
    });

    it('should reject negative current draw', () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      battery.setCurrentDraw(-100);

      expect(consoleSpy).toHaveBeenCalled();
      expect(battery.getSpecs().maxCurrent * 1000).toBeGreaterThan(0);

      consoleSpy.mockRestore();
    });

    it('should reject infinite current draw', () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      battery.setCurrentDraw(Infinity);

      expect(consoleSpy).toHaveBeenCalled();

      consoleSpy.mockRestore();
    });

    it('should clamp current to maxCurrent', () => {
      battery.setCurrentDraw(5000); // 5A (above 2A max)
      const state = battery.getState();

      expect(state.currentDraw).toBeLessThanOrEqual(2000); // Clamped to 2A
    });

    it('should not discharge when disabled', () => {
      battery.state.enabled = false;
      battery.setCurrentDraw(1000);

      const chargeBefore = battery.getRemainingCharge();
      battery.update(1.0);
      const chargeAfter = battery.getRemainingCharge();

      expect(chargeAfter).toBe(chargeBefore); // No discharge
    });

    it('should not discharge when current draw is zero', () => {
      battery.setCurrentDraw(0);

      const chargeBefore = battery.getRemainingCharge();
      battery.update(3600); // 1 hour
      const chargeAfter = battery.getRemainingCharge();

      expect(chargeAfter).toBe(chargeBefore); // No discharge
    });

    it('should emit batteryDepleted event when empty', () => {
      const depletedSpy = vi.fn();
      battery.on('batteryDepleted', depletedSpy);

      battery.setCurrentDraw(1000);
      battery.update(7200); // Use all charge

      expect(depletedSpy).toHaveBeenCalled();
      expect(battery.state.enabled).toBe(false);
    });

    it('should emit batteryRecharged event when recharged', () => {
      const rechargedSpy = vi.fn();
      battery.on('batteryRecharged', rechargedSpy);

      // Deplete battery
      battery.setCurrentDraw(1000);
      battery.update(7200);

      // Recharge
      battery.recharge();

      expect(rechargedSpy).toHaveBeenCalled();
      expect(battery.getRemainingCharge()).toBe(2000);
      expect(battery.state.enabled).toBe(true);
    });
  });

  describe('Factory Functions', () => {
    it('should create battery pack with defaults', () => {
      const battery = createBatteryPack('factory-test');
      const specs = battery.getSpecs();

      expect(specs.voltage).toBe(6.0);
      expect(specs.capacity).toBe(2000);
      expect(specs.maxCurrent).toBe(2.0);
    });

    it('should create custom battery pack', () => {
      const customBattery = createCustomBatteryPack('custom-test', {
        voltage: 12.0,
        capacity: 5000,
        maxCurrent: 5.0,
        internalResistance: 0.1
      });

      const specs = customBattery.getSpecs();

      expect(specs.voltage).toBe(12.0);
      expect(specs.capacity).toBe(5000);
      expect(specs.maxCurrent).toBe(5.0);
      expect(specs.internalResistance).toBe(0.1);
    });
  });

  describe('State Export/Import', () => {
    it('should export and import state correctly', () => {
      battery.setCurrentDraw(1000);
      battery.update(3600); // Use some charge

      const exportedState = battery.exportState();
      const newBattery = new BatteryPack('imported');
      newBattery.importState(exportedState);

      expect(newBattery.getRemainingCharge()).toBeCloseTo(battery.getRemainingCharge(), 4);
      expect(newBattery.getVoltage()).toBeCloseTo(battery.getVoltage(), 2);
    });
  });
});
