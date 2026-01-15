/**
 * Wire - Connection between pins with signal propagation
 *
 * Handles realistic signal propagation with delays,
 * resistance, and capacitance effects
 */

import { Pin } from '../pins/Pin';

/**
 * Wire connection between pins
 */
export class Wire {
  id: string;
  from: Pin;
  to: Pin;
  length: number;
  resistance: number;
  capacitance: number;
  isActive: boolean;
  signals: Signal[];
  mesh: any; // Godot mesh for visualization

  constructor(from: Pin, to: Pin, length: number = 0.1) {
    this.id = this.generateId();
    this.from = from;
    this.to = to;
    this.length = length;
    this.resistance = 0.1; // 0.1 ohms per meter
    this.capacitance = 100e-12; // 100 pF per meter
    this.isActive = false;
    this.signals = [];
    this.mesh = null;
  }

  /**
   * Propagate signal with realistic delay
   */
  propagate(currentTime: number): void {
    const fromValue = this.from.read();
    const toValue = this.to.read();

    // Check if signal changed
    if (fromValue !== toValue) {
      // Calculate signal propagation delay
      const delay = this.calculateDelay();

      // Schedule value change
      this.signals.push({
        value: fromValue,
        time: currentTime + delay
      });

      this.isActive = true;
    }

    // Process scheduled signals
    this.processSignals(currentTime);
  }

  /**
   * Process scheduled signal changes
   */
  private processSignals(currentTime: number): void {
    const pendingSignals = this.signals.filter(s => s.time <= currentTime);

    for (const signal of pendingSignals) {
      this.to.write(signal.value);
      this.signals = this.signals.filter(s => s !== signal);
    }

    if (this.signals.length === 0) {
      this.isActive = false;
    }
  }

  /**
   * Calculate signal delay based on wire properties
   */
  private calculateDelay(): number {
    // Speed of light in wire: ~2e8 m/s
    const speed = 2e8;
    const propagationDelay = (this.length / speed) * 1000; // ms

    // RC time constant
    const rcDelay = this.resistance * this.capacitance * 1000;

    return propagationDelay + rcDelay;
  }

  /**
   * Get wire color based on signal state
   */
  getColor(): string {
    if (this.from.type === 'power') return '#ff0000';
    if (this.from.type === 'ground') return '#000000';
    if (this.isActive) return '#00ff00';
    return '#888888';
  }

  /**
   * Generate unique ID
   */
  private generateId(): string {
    return `wire_${this.from.id}_to_${this.to.id}_${Date.now()}`;
  }

  /**
   * Export wire state
   */
  exportState(): WireState {
    return {
      id: this.id,
      fromPinId: this.from.id,
      toPinId: this.to.id,
      length: this.length,
      resistance: this.resistance,
      capacitance: this.capacitance
    };
  }

  /**
   * Import wire state
   */
  importState(state: WireState): void {
    this.length = state.length;
    this.resistance = state.resistance;
    this.capacitance = state.capacitance;
  }

  /**
   * Reset wire state
   */
  reset(): void {
    this.signals = [];
    this.isActive = false;
  }
}

/**
 * Signal traveling through wire
 */
interface Signal {
  value: number;
  time: number;
}

/**
 * Wire state
 */
export interface WireState {
  id: string;
  fromPinId: string;
  toPinId: string;
  length: number;
  resistance: number;
  capacitance: number;
}
