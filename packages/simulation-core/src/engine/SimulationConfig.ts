/**
 * SimulationConfig - Configuration for simulation engine
 */

import { PhysicsSettings } from './PhysicsIntegration';

/**
 * Simulation configuration
 */
export interface SimulationConfig {
  timeScale: number;
  updateFrequency: number;
  physicsSettings: PhysicsSettings;
}

/**
 * Default simulation configuration
 */
export const DEFAULT_SIMULATION_CONFIG: SimulationConfig = {
  timeScale: 1.0,
  updateFrequency: 60,
  physicsSettings: {
    gravity: 9.81,
    airResistance: 0.01,
    friction: 0.1
  }
};

/**
 * High precision simulation configuration (for accurate timing)
 */
export const HIGH_PRECISION_CONFIG: SimulationConfig = {
  timeScale: 1.0,
  updateFrequency: 120,
  physicsSettings: {
    gravity: 9.81,
    airResistance: 0.005,
    friction: 0.05
  }
};

/**
 * Fast simulation configuration (for testing)
 */
export const FAST_SIMULATION_CONFIG: SimulationConfig = {
  timeScale: 10.0,
  updateFrequency: 60,
  physicsSettings: {
    gravity: 9.81,
    airResistance: 0.01,
    friction: 0.1
  }
};
