/**
 * SimulatedComponent - Base class for all simulated components
 *
 * Provides common functionality for all devices including
 * state management, update lifecycle, and pin management
 */

import { EventEmitter } from 'events';
import { Pin, PinMode, PinType } from '../pins/Pin';

/**
 * Base class for all simulated components
 */
export abstract class SimulatedComponent extends EventEmitter {
  id: string;
  name: string;
  type: string;
  pins: Map<string, Pin>;
  state: ComponentState;
  metadata: ComponentMetadata;

  constructor(
    id: string,
    name: string,
    type: string,
    metadata: ComponentMetadata
  ) {
    super();
    this.id = id;
    this.name = name;
    this.type = type;
    this.pins = new Map();
    this.state = this.getInitialState();
    this.metadata = metadata;
  }

  /**
   * Update component state each frame
   */
  abstract update(deltaTime: number): void;

  /**
   * Get component state for debugging
   */
  abstract getState(): ComponentState;

  /**
   * Reset component to initial state
   */
  abstract reset(): void;

  /**
   * Get initial state
   */
  protected getInitialState(): ComponentState {
    return {
      enabled: true,
      error: null,
      customData: {}
    };
  }

  /**
   * Add a pin to this component
   */
  addPin(pin: Pin): void {
    this.pins.set(pin.id, pin);
    this.emit('pinAdded', pin);
  }

  /**
   * Remove a pin from this component
   */
  removePin(pinId: string): void {
    const pin = this.pins.get(pinId);
    if (pin) {
      this.pins.delete(pinId);
      this.emit('pinRemoved', pin);
    }
  }

  /**
   * Get pin by ID
   */
  getPin(pinId: string): Pin | undefined {
    return this.pins.get(pinId);
  }

  /**
   * Get pin by name
   */
  getPinByName(pinName: string): Pin | undefined {
    for (const pin of this.pins.values()) {
      if (pin.name === pinName) {
        return pin;
      }
    }
    return undefined;
  }

  /**
   * Read pin value
   */
  readPin(pinId: string): number {
    const pin = this.pins.get(pinId);
    if (!pin) {
      throw new Error(`Pin not found: ${pinId}`);
    }
    return pin.read();
  }

  /**
   * Write pin value
   */
  writePin(pinId: string, value: number): void {
    const pin = this.pins.get(pinId);
    if (!pin) {
      throw new Error(`Pin not found: ${pinId}`);
    }

    if (pin.mode !== PinMode.OUTPUT && pin.mode !== PinMode.PWM) {
      throw new Error(`Cannot write to input pin: ${pinId}`);
    }

    pin.write(value);
    this.emit('pinChanged', { pinId, value });
  }

  /**
   * Set pin mode
   */
  setPinMode(pinId: string, mode: PinMode): void {
    const pin = this.pins.get(pinId);
    if (!pin) {
      throw new Error(`Pin not found: ${pinId}`);
    }
    pin.mode = mode;
    this.emit('pinModeChanged', { pinId, mode });
  }

  /**
   * Enable or disable component
   */
  setEnabled(enabled: boolean): void {
    this.state.enabled = enabled;
    this.emit('enabledChanged', enabled);
  }

  /**
   * Check if component is enabled
   */
  isEnabled(): boolean {
    return this.state.enabled;
  }

  /**
   * Set error state
   */
  setError(error: string | null): void {
    this.state.error = error;
    this.emit('errorChanged', error);
  }

  /**
   * Get error state
   */
  getError(): string | null {
    return this.state.error;
  }

  /**
   * Check if component has error
   */
  hasError(): boolean {
    return this.state.error !== null;
  }

  /**
   * Get component info
   */
  getInfo(): ComponentInfo {
    return {
      id: this.id,
      name: this.name,
      type: this.type,
      state: this.getState(),
      metadata: this.metadata
    };
  }

  /**
   * Export component state
   */
  exportState(): any {
    return {
      id: this.id,
      name: this.name,
      type: this.type,
      state: this.getState(),
      pins: Array.from(this.pins.values()).map(p => p.exportState())
    };
  }

  /**
   * Import component state
   */
  importState(state: any): void {
    this.state = state.state;
    for (const pinState of state.pins) {
      const pin = this.pins.get(pinState.id);
      if (pin) {
        pin.importState(pinState);
      }
    }
  }

  /**
   * Create component from state
   */
  static fromState(state: any): SimulatedComponent {
    // This would be implemented by concrete classes
    throw new Error('Not implemented');
  }
}

/**
 * Component state
 */
export interface ComponentState {
  enabled: boolean;
  error: string | null;
  customData: any;
}

/**
 * Component metadata
 */
export interface ComponentMetadata {
  manufacturer?: string;
  version?: string;
  datasheet?: string;
  documentation?: string;
  tags?: string[];
}

/**
 * Component info
 */
export interface ComponentInfo {
  id: string;
  name: string;
  type: string;
  state: ComponentState;
  metadata: ComponentMetadata;
}
