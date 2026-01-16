/**
 * BatteryPack - Simulated battery pack for powering devices
 *
 * 4x AA battery pack (6V, 2000mAh) with realistic discharge modeling
 * Essential for the 60-second robot tutorial
 */

import { SimulatedComponent } from '@superinstance/simulation-core';
import { Pin, PinType } from '@superinstance/simulation-core';

/**
 * Battery specifications
 */
interface BatterySpecs {
  voltage: number;           // Nominal voltage (V)
  capacity: number;          // Capacity (mAh)
  maxCurrent: number;        // Maximum current draw (A)
  internalResistance: number; // Internal resistance (Ω)
}

/**
 * Battery state
 */
interface BatteryState {
  currentCharge: number;     // Current charge (mAh)
  voltage: number;           // Current voltage (V)
  currentDraw: number;       // Current draw (mA)
  temperature: number;       // Battery temperature (°C)
  cycleCount: number;        // Charge/discharge cycles
}

/**
 * Battery pack component
 */
export class BatteryPack extends SimulatedComponent {
  private specs: BatterySpecs;
  private batteryState: BatteryState;
  private initialVoltage: number;

  constructor(id: string, name: string = 'Battery Pack (4x AA)') {
    super(id, name, 'battery-pack', {
      manufacturer: 'Generic',
      version: '4x AA',
      datasheet: 'https://learningresources.com/docs/battery-specs.pdf'
    });

    // 4x AA battery specifications
    this.specs = {
      voltage: 6.0,           // 4 × 1.5V = 6V nominal
      capacity: 2000,         // 2000mAh at 6V
      maxCurrent: 2.0,        // 2A maximum continuous draw
      internalResistance: 0.3 // 0.3Ω internal resistance
    };

    this.initialVoltage = this.specs.voltage;
    this.batteryState = {
      currentCharge: this.specs.capacity,
      voltage: this.specs.voltage,
      currentDraw: 0,
      temperature: 25,        // Room temperature (25°C)
      cycleCount: 0
    };

    this.initializePins();
  }

  /**
   * Initialize battery pins
   */
  private initializePins(): void {
    // Positive terminal (6V output)
    this.addPin(new Pin('6V', '6V', 0, PinType.POWER, this.id, {
      description: 'Positive terminal (6V output)',
      maxCurrent: this.specs.maxCurrent
    }));

    // Ground
    this.addPin(new Pin('GND', 'GND', 1, PinType.GROUND, this.id, {
      description: 'Negative terminal (ground)',
      maxCurrent: this.specs.maxCurrent
    }));
  }

  /**
   * Update battery state
   */
  update(deltaTime: number): void {
    if (!this.state.enabled) {
      return;
    }

    // Validate deltaTime
    if (deltaTime < 0 || !isFinite(deltaTime)) {
      console.warn(`BatteryPack (${this.id}): Invalid deltaTime: ${deltaTime}`);
      return;
    }

    // Calculate voltage drop under load
    // V = V_nominal - (I × R_internal)
    const voltageDrop = (this.batteryState.currentDraw / 1000) * this.specs.internalResistance;
    this.batteryState.voltage = Math.max(
      0,
      this.initialVoltage - voltageDrop
    );

    // Update remaining capacity
    if (this.batteryState.currentDraw > 0) {
      const chargeUsed = (this.batteryState.currentDraw * deltaTime) / 3600; // mAh used (mA * seconds / 3600 = mAh)
      this.batteryState.currentCharge = Math.max(
        0,
        this.batteryState.currentCharge - chargeUsed
      );

      // Check if battery is depleted
      if (this.batteryState.currentCharge <= 0) {
        this.state.enabled = false;
        this.emit('batteryDepleted', {
          voltage: this.batteryState.voltage,
          charge: this.batteryState.currentCharge
        });
      }
    }

    // Simulate temperature changes based on load
    const targetTemp = 25 + (this.batteryState.currentDraw / 1000) * 10;
    this.batteryState.temperature += (targetTemp - this.batteryState.temperature) * 0.1;
  }

  /**
   * Set current draw (for connected devices)
   */
  setCurrentDraw(current: number): void {
    // Validate input
    if (!isFinite(current) || current < 0) {
      console.warn(`BatteryPack (${this.id}): Invalid current draw: ${current}`);
      this.batteryState.currentDraw = 0;
      return;
    }

    this.batteryState.currentDraw = Math.min(
      current,
      this.specs.maxCurrent * 1000 // Convert to mA
    );
  }

  /**
   * Get current voltage
   */
  getVoltage(): number {
    return this.batteryState.voltage;
  }

  /**
   * Get remaining capacity (percentage)
   */
  getRemainingCapacity(): number {
    if (this.specs.capacity <= 0) {
      console.warn(`BatteryPack (${this.id}): Invalid capacity: ${this.specs.capacity}`);
      return 0;
    }
    return (this.batteryState.currentCharge / this.specs.capacity) * 100;
  }

  /**
   * Get remaining charge (mAh)
   */
  getRemainingCharge(): number {
    return Math.max(0, this.batteryState.currentCharge);
  }

  /**
   * Get estimated runtime at current load (hours)
   */
  getEstimatedRuntime(): number {
    if (this.batteryState.currentDraw <= 0) {
      return Infinity;
    }
    return this.batteryState.currentCharge / this.batteryState.currentDraw;
  }

  /**
   * Recharge battery
   */
  recharge(): void {
    this.batteryState.currentCharge = this.specs.capacity;
    this.batteryState.voltage = this.initialVoltage;
    this.batteryState.temperature = 25;
    this.state.enabled = true;
    this.emit('batteryRecharged', {
      capacity: this.batteryState.currentCharge
    });
  }

  /**
   * Get battery state
   */
  getState(): Readonly<BatteryState> {
    return { ...this.batteryState };
  }

  /**
   * Get battery specifications
   */
  getSpecs(): Readonly<BatterySpecs> {
    return { ...this.specs };
  }

  /**
   * Export state for save/load
   */
  exportState(): Record<string, any> {
    return {
      ...super.exportState(),
      batteryState: this.batteryState,
      specs: this.specs
    };
  }

  /**
   * Import state for save/load
   */
  importState(data: Record<string, any>): void {
    super.importState(data);

    if (data.batteryState) {
      this.batteryState = data.batteryState;
    }

    if (data.specs) {
      this.specs = data.specs;
    }
  }
}

/**
 * Create battery pack with default configuration
 */
export function createBatteryPack(id: string): BatteryPack {
  return new BatteryPack(id);
}

/**
 * Create custom battery pack
 */
export function createCustomBatteryPack(
  id: string,
  specs: Partial<BatterySpecs>
): BatteryPack {
  const battery = new BatteryPack(id);

  // Override specs if provided
  if (specs.voltage !== undefined) {
    battery.specs.voltage = specs.voltage;
    battery.initialVoltage = specs.voltage;
  }
  if (specs.capacity !== undefined) {
    battery.specs.capacity = specs.capacity;
  }
  if (specs.maxCurrent !== undefined) {
    battery.specs.maxCurrent = specs.maxCurrent;
  }
  if (specs.internalResistance !== undefined) {
    battery.specs.internalResistance = specs.internalResistance;
  }

  return battery;
}
