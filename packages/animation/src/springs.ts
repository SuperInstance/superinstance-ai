/**
 * SuperInstance.AI - Spring Physics System
 *
 * Natural spring physics for organic, responsive animations.
 * Based on react-spring and mass-spring-damper physics.
 */

/**
 * Spring configuration
 */
export interface SpringConfig {
  /** Mass of the object (default: 1) */
  mass?: number;
  /** Tension/stiffness (default: 170) */
  tension?: number;
  /** Friction/damping (default: 26) */
  friction?: number;
  /** Initial velocity (default: 0) */
  velocity?: number;
  /** Precision threshold (default: 0.001) */
  precision?: number;
}

/**
 * Default spring presets
 */
export const springPresets: Record<string, SpringConfig> = {
  /** Gentle, bouncy spring */
  gentle: { mass: 1, tension: 120, friction: 14 },
  /** Default spring */
  default: { mass: 1, tension: 170, friction: 26 },
  /** Stiff, quick spring */
  stiff: { mass: 1, tension: 300, friction: 32 },
  /** Slow, heavy spring */
  heavy: { mass: 5, tension: 200, friction: 40 },
  /** Very bouncy */
  bouncy: { mass: 1, tension: 200, friction: 10 },
  /** Wobbly spring */
  wobbly: { mass: 1, tension: 120, friction: 10 },
};

/**
 * Spring state
 */
export interface SpringState {
  value: number;
  velocity: number;
}

/**
 * Create a new spring state
 */
export function createSpringState(initialValue: number): SpringState {
  return { value: initialValue, velocity: 0 };
}

/**
 * Step spring physics forward by delta time
 * Returns true when spring has settled
 */
export function stepSpring(
  state: SpringState,
  targetValue: number,
  config: SpringConfig,
  dt: number
): boolean {
  const {
    mass = 1,
    tension = 170,
    friction = 26,
    precision = 0.001,
  } = config;

  // Calculate spring force (Hooke's Law)
  const displacement = targetValue - state.value;
  const springForce = tension * displacement;

  // Calculate damping force
  const dampingForce = -friction * state.velocity;

  // Calculate acceleration (F = ma, so a = F/m)
  const acceleration = (springForce + dampingForce) / mass;

  // Update velocity
  state.velocity += acceleration * dt;

  // Update position
  state.value += state.velocity * dt;

  // Check if settled (close to target with low velocity)
  const isSettled =
    Math.abs(displacement) < precision &&
    Math.abs(state.velocity) < precision;

  if (isSettled) {
    state.value = targetValue;
    state.velocity = 0;
  }

  return isSettled;
}

/**
 * Simulate spring and return array of values
 * Useful for pre-calculating animations
 */
export function simulateSpring(
  from: number,
  to: number,
  config: SpringConfig,
  maxSteps: number = 1000,
  dt: number = 1 / 60
): number[] {
  const state = createSpringState(from);
  const values: number[] = [from];

  for (let i = 0; i < maxSteps; i++) {
    const settled = stepSpring(state, to, config, dt);
    values.push(state.value);
    if (settled) break;
  }

  return values;
}

/**
 * Estimate spring duration (time to settle)
 */
export function estimateSpringDuration(
  from: number,
  to: number,
  config: SpringConfig,
  dt: number = 1 / 60
): number {
  const values = simulateSpring(from, to, config, 2000, dt);
  return values.length * dt;
}

/**
 * Spring animation class
 */
export class Spring {
  private state: SpringState;
  private target: number;
  private config: SpringConfig;
  private onUpdate?: (value: number) => void;
  private isRunning: boolean = false;
  private startTime: number = 0;

  constructor(initialValue: number, config: SpringConfig = {}) {
    this.state = createSpringState(initialValue);
    this.target = initialValue;
    this.config = { ...springPresets.default, ...config };
  }

  /**
   * Set new target value
   */
  setTarget(value: number): void {
    this.target = value;
  }

  /**
   * Update spring configuration
   */
  setConfig(config: Partial<SpringConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Start spring animation
   */
  start(onUpdate: (value: number) => void): void {
    this.onUpdate = onUpdate;
    this.isRunning = true;
    this.startTime = performance.now();
    this.tick();
  }

  /**
   * Stop spring animation
   */
  stop(): void {
    this.isRunning = false;
  }

  /**
   * Get current value
   */
  getValue(): number {
    return this.state.value;
  }

  /**
   * Manually set value
   */
  setValue(value: number): void {
    this.state.value = value;
  }

  private tick = (): void => {
    if (!this.isRunning) return;

    const now = performance.now();
    const elapsed = (now - this.startTime) / 1000;
    const dt = 1 / 60; // Fixed timestep for consistency

    const settled = stepSpring(this.state, this.target, this.config, dt);

    if (this.onUpdate) {
      this.onUpdate(this.state.value);
    }

    if (settled) {
      this.isRunning = false;
    } else {
      requestAnimationFrame(this.tick);
    }
  };
}

/**
 * Vector spring state
 */
export interface VectorSpringState {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/**
 * Create vector spring state
 */
export function createVectorSpringState(x: number, y: number): VectorSpringState {
  return { x, y, vx: 0, vy: 0 };
}

/**
 * Step vector spring physics
 */
export function stepVectorSpring(
  state: VectorSpringState,
  targetX: number,
  targetY: number,
  config: SpringConfig,
  dt: number
): boolean {
  const {
    mass = 1,
    tension = 170,
    friction = 26,
    precision = 0.001,
  } = config;

  // X axis
  const dx = targetX - state.x;
  const fx = tension * dx - friction * state.vx;
  const ax = fx / mass;
  state.vx += ax * dt;
  state.x += state.vx * dt;

  // Y axis
  const dy = targetY - state.y;
  const fy = tension * dy - friction * state.vy;
  const ay = fy / mass;
  state.vy += ay * dt;
  state.y += state.vy * dt;

  // Check settled
  const dist = Math.sqrt(dx * dx + dy * dy);
  const speed = Math.sqrt(state.vx * state.vx + state.vy * state.vy);

  const isSettled = dist < precision && speed < precision;

  if (isSettled) {
    state.x = targetX;
    state.y = targetY;
    state.vx = 0;
    state.vy = 0;
  }

  return isSettled;
}

/**
 * React hook for spring animation (simplified version)
 */
export function useSpring(initialValue: number, config?: SpringConfig) {
  const spring = new Spring(initialValue, config);
  return spring;
}
