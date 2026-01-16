/**
 * SimulationEngine - Core simulation loop for device simulation
 *
 * Runs at 60Hz for real-time accuracy, synchronized with Godot physics
 * Handles component updates, signal propagation, and physics integration
 */

import { EventEmitter } from 'events';
import { SimulatedComponent } from '../components/SimulatedComponent';
import { Pin } from '../pins/Pin';
import { Wire } from '../wires/Wire';
import { SimulationTime } from './SimulationTime';
import { PhysicsIntegration } from './PhysicsIntegration';
import { SimulationConfig } from './SimulationConfig';

/**
 * Main simulation engine class
 */
export class SimulationEngine extends EventEmitter {
  private components: Map<string, SimulatedComponent>;
  private pins: Map<string, Pin>;
  private wires: Wire[];
  private time: SimulationTime;
  private physics: PhysicsIntegration;
  private isRunning: boolean;
  private updateFrequency: number;
  private lastUpdateTime: number;
  private animationFrameId: number | null;

  constructor(config: SimulationConfig) {
    super();
    this.components = new Map();
    this.pins = new Map();
    this.wires = [];
    this.time = new SimulationTime(config.timeScale);
    this.physics = new PhysicsIntegration(config.physicsSettings);
    this.isRunning = false;
    this.updateFrequency = 60; // 60Hz
    this.lastUpdateTime = 0;
    this.animationFrameId = null;
  }

  /**
   * Start the simulation
   */
  start(): void {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;
    this.lastUpdateTime = performance.now();
    this.emit('started');

    // Start simulation loop
    this.simulationLoop();
  }

  /**
   * Stop the simulation
   */
  stop(): void {
    this.isRunning = false;
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    this.emit('stopped');
  }

  /**
   * Reset the simulation to initial state
   */
  reset(): void {
    this.time.reset();
    this.components.forEach(component => component.reset());
    this.wires.forEach(wire => wire.reset());
    this.emit('reset');
  }

  /**
   * Main simulation loop - synchronized with Godot physics
   * Uses requestAnimationFrame for precise 60Hz timing
   */
  private simulationLoop(): void {
    if (!this.isRunning) {
      return;
    }

    const currentTime = performance.now();
    const deltaTime = (currentTime - this.lastUpdateTime) / 1000; // Convert to seconds

    // Cap delta time to prevent physics explosions
    const cappedDeltaTime = Math.min(deltaTime, 0.1);

    this.update(cappedDeltaTime);

    this.lastUpdateTime = currentTime;

    // Schedule next frame using requestAnimationFrame for precise 60Hz timing
    this.animationFrameId = requestAnimationFrame(() => this.simulationLoop());
  }

  /**
   * Update simulation state
   */
  update(deltaTime: number): void {
    // 1. Update all components
    for (const component of this.components.values()) {
      component.update(deltaTime);
    }

    // 2. Propagate signals through pins
    this.propagateSignals();

    // 3. Update physics interactions
    this.physics.update(deltaTime);

    // 4. Process communication protocols
    this.processCommunications();

    // 5. Advance simulation time
    this.time.advance(deltaTime);

    // Emit update event
    this.emit('update', {
      time: this.time.currentTime,
      deltaTime: deltaTime
    });
  }

  /**
   * Propagate signals through wires with realistic delays
   */
  private propagateSignals(): void {
    for (const wire of this.wires) {
      wire.propagate(this.time.currentTime);
    }
  }

  /**
   * Process communication protocols (I2C, SPI, UART)
   */
  private processCommunications(): void {
    // Communication processing is handled by individual components
    // This method can be used for global communication coordination
  }

  /**
   * Add a component to the simulation
   */
  addComponent(component: SimulatedComponent): void {
    this.components.set(component.id, component);

    // Register component's pins
    for (const pin of component.pins.values()) {
      this.pins.set(pin.id, pin);
    }

    this.emit('componentAdded', component);
  }

  /**
   * Remove a component from the simulation
   */
  removeComponent(componentId: string): void {
    const component = this.components.get(componentId);
    if (!component) {
      return;
    }

    // Remove component's pins
    for (const pin of component.pins.values()) {
      this.pins.delete(pin.id);
    }

    // Remove connected wires
    this.wires = this.wires.filter(wire => {
      const connectedToComponent =
        wire.from.componentId === componentId ||
        wire.to.componentId === componentId;

      if (connectedToComponent) {
        this.emit('wireRemoved', wire);
      }

      return !connectedToComponent;
    });

    this.components.delete(componentId);
    this.emit('componentRemoved', componentId);
  }

  /**
   * Add a wire connection between two pins
   */
  addWire(fromPinId: string, toPinId: string): Wire {
    const fromPin = this.pins.get(fromPinId);
    const toPin = this.pins.get(toPinId);

    if (!fromPin || !toPin) {
      throw new Error(`Pin not found: ${fromPinId} or ${toPinId}`);
    }

    // Check for compatibility
    if (!this.arePinsCompatible(fromPin, toPin)) {
      throw new Error(`Pins are not compatible: ${fromPinId} and ${toPinId}`);
    }

    const wire = new Wire(fromPin, toPin);
    this.wires.push(wire);

    this.emit('wireAdded', wire);
    return wire;
  }

  /**
   * Remove a wire connection
   */
  removeWire(wireId: string): void {
    this.wires = this.wires.filter(wire => {
      if (wire.id === wireId) {
        this.emit('wireRemoved', wire);
        return false;
      }
      return true;
    });
  }

  /**
   * Check if two pins are compatible for connection
   */
  private arePinsCompatible(pin1: Pin, pin2: Pin): boolean {
    // Can't connect a pin to itself
    if (pin1.id === pin2.id) {
      return false;
    }

    // Can't connect two outputs
    if (pin1.mode === 'output' && pin2.mode === 'output') {
      return false;
    }

    // Power pins only connect to power/ground
    if (pin1.type === 'power' && pin2.type !== 'power') {
      return false;
    }

    return true;
  }

  /**
   * Get component by ID
   */
  getComponent(componentId: string): SimulatedComponent | undefined {
    return this.components.get(componentId);
  }

  /**
   * Get all components
   */
  getAllComponents(): SimulatedComponent[] {
    return Array.from(this.components.values());
  }

  /**
   * Get all wires
   */
  getAllWires(): Wire[] {
    return this.wires;
  }

  /**
   * Get simulation time
   */
  getSimulationTime(): SimulationTime {
    return this.time;
  }

  /**
   * Get physics integration
   */
  getPhysics(): PhysicsIntegration {
    return this.physics;
  }

  /**
   * Pause the simulation
   */
  pause(): void {
    this.isRunning = false;
    this.emit('paused');
  }

  /**
   * Resume the simulation
   */
  resume(): void {
    if (!this.isRunning) {
      this.isRunning = true;
      this.lastUpdateTime = performance.now();
      this.emit('resumed');
      this.simulationLoop();
    }
  }

  /**
   * Set time scale (0.1x to 100x)
   */
  setTimeScale(scale: number): void {
    this.time.timeScale = Math.max(0.1, Math.min(100, scale));
    this.emit('timeScaleChanged', this.time.timeScale);
  }

  /**
   * Get simulation statistics
   */
  getStats(): SimulationStats {
    return {
      componentCount: this.components.size,
      pinCount: this.pins.size,
      wireCount: this.wires.length,
      currentTime: this.time.currentTime,
      timeScale: this.time.timeScale,
      isRunning: this.isRunning,
      updateFrequency: this.updateFrequency
    };
  }

  /**
   * Get current simulation time (alias for time.currentTime)
   * Required by SimulationBridgeServer
   */
  getCurrentTime(): number {
    return this.time.currentTime;
  }

  /**
   * Get delta time from last update
   * Required by SimulationBridgeServer
   */
  getDeltaTime(): number {
    // Estimate based on update frequency
    return 1.0 / this.updateFrequency;
  }

  /**
   * Export simulation state
   */
  exportState(): SimulationState {
    return {
      components: Array.from(this.components.values()).map(c => c.getState()),
      wires: this.wires.map(w => w.getState()),
      time: this.time.exportState(),
      physics: this.physics.exportState()
    };
  }

  /**
   * Import simulation state
   */
  importState(state: SimulationState): void {
    // Clear current state
    this.components.clear();
    this.pins.clear();
    this.wires = [];

    // Import components
    for (const componentState of state.components) {
      const component = SimulatedComponent.fromState(componentState);
      this.addComponent(component);
    }

    // Import wires
    for (const wireState of state.wires) {
      const fromPin = this.pins.get(wireState.fromPinId);
      const toPin = this.pins.get(wireState.toPinId);

      if (fromPin && toPin) {
        const wire = new Wire(fromPin, toPin);
        wire.importState(wireState);
        this.wires.push(wire);
      }
    }

    // Import time
    this.time.importState(state.time);

    // Import physics
    this.physics.importState(state.physics);

    this.emit('stateImported');
  }
}

/**
 * Simulation configuration
 */
export interface SimulationConfig {
  timeScale: number;
  updateFrequency: number;
  physicsSettings: PhysicsSettings;
}

/**
 * Physics settings
 */
export interface PhysicsSettings {
  gravity: number;
  airResistance: number;
  friction: number;
}

/**
 * Simulation statistics
 */
export interface SimulationStats {
  componentCount: number;
  pinCount: number;
  wireCount: number;
  currentTime: number;
  timeScale: number;
  isRunning: boolean;
  updateFrequency: number;
}

/**
 * Simulation state for export/import
 */
export interface SimulationState {
  components: any[];
  wires: any[];
  time: any;
  physics: any;
}
