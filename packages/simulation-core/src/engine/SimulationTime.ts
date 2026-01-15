/**
 * SimulationTime - Realistic time management for accurate simulation
 *
 * Handles conversion between real and simulated time, time scaling,
 * and provides microcontroller-style timing functions (micros, millis, delay)
 */

export class SimulationTime {
  private realTime: number;
  private simTime: number;
  private startTime: number;
  public timeScale: number;

  constructor(timeScale: number = 1.0) {
    this.realTime = 0;
    this.simTime = 0;
    this.startTime = performance.now();
    this.timeScale = Math.max(0.1, Math.min(100, timeScale));
  }

  /**
   * Get current simulation time in seconds
   */
  get currentTime(): number {
    return this.simTime;
  }

  /**
   * Advance simulation time
   */
  advance(deltaTime: number): void {
    this.realTime += deltaTime;
    this.simTime += deltaTime * this.timeScale;
  }

  /**
   * Reset simulation time
   */
  reset(): void {
    this.realTime = 0;
    this.simTime = 0;
    this.startTime = performance.now();
  }

  /**
   * Convert real time to simulated time
   */
  toSimTime(realMs: number): number {
    return realMs * this.timeScale;
  }

  /**
   * Convert simulated time to real time
   */
  toRealTime(simMs: number): number {
    return simMs / this.timeScale;
  }

  /**
   * Get microseconds - common in microcontrollers
   */
  micros(): number {
    return this.simTime * 1000000;
  }

  /**
   * Get milliseconds
   */
  millis(): number {
    return this.simTime * 1000;
  }

  /**
   * Delay simulation (blocks current component)
   * Returns a promise that resolves after the delay
   */
  delay(ms: number): Promise<void> {
    return new Promise(resolve => {
      const realDelay = this.toRealTime(ms);
      setTimeout(() => resolve(), realDelay);
    });
  }

  /**
   * Delay microseconds
   */
  delayMicroseconds(us: number): Promise<void> {
    return this.delay(us / 1000);
  }

  /**
   * Export time state
   */
  exportState(): TimeState {
    return {
      realTime: this.realTime,
      simTime: this.simTime,
      timeScale: this.timeScale,
      startTime: this.startTime
    };
  }

  /**
   * Import time state
   */
  importState(state: TimeState): void {
    this.realTime = state.realTime;
    this.simTime = state.simTime;
    this.timeScale = state.timeScale;
    this.startTime = state.startTime;
  }
}

/**
 * Time state for export/import
 */
export interface TimeState {
  realTime: number;
  simTime: number;
  timeScale: number;
  startTime: number;
}
