/**
 * @superinstance/simulation-core
 *
 * Core simulation engine for in-game device simulation
 */

// Engine
export { SimulationEngine } from './engine/SimulationEngine';
export { SimulationTime } from './engine/SimulationTime';
export { PhysicsIntegration, PhysicsBody } from './engine/PhysicsIntegration';
export {
  SimulationConfig,
  DEFAULT_SIMULATION_CONFIG,
  HIGH_PRECISION_CONFIG,
  FAST_SIMULATION_CONFIG
} from './engine/SimulationConfig';

// Components
export { SimulatedComponent } from './components/SimulatedComponent';

// Pins
export { Pin, PinMode, PinType } from './pins/Pin';

// Wires
export { Wire } from './wires/Wire';

// Types
export type {
  SimulationStats,
  SimulationState
} from './engine/SimulationEngine';

export type {
  ComponentState,
  ComponentMetadata,
  ComponentInfo
} from './components/SimulatedComponent';

export type {
  PinState,
  PinCapabilities
} from './pins/Pin';

export type {
  WireState
} from './wires/Wire';
