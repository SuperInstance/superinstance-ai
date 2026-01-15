/**
 * UltrasonicSensor - HC-SR04 ultrasonic distance sensor
 *
 * Simulates realistic ultrasonic distance measurement with
 * proper timing, beam width, and environmental effects
 */

import { SimulatedComponent, ComponentState } from '@superinstance/simulation-core';
import { Pin, PinMode, PinType } from '@superinstance/simulation-core';
import { Vector3 } from 'godot';

/**
 * HC-SR04 Ultrasonic Sensor
 */
export class UltrasonicSensor extends SimulatedComponent {
  private maxRange: number;
  private minRange: number;
  private beamAngle: number;
  private position: Vector3;
  private rotation: Vector3;
  private lastReading: number;
  private lastReadingTime: number;

  constructor(
    id: string,
    name: string = 'HC-SR04',
    maxRange: number = 4.0,
    minRange: number = 0.02
  ) {
    super(id, name, 'ultrasonic-sensor', {
      manufacturer: 'Various',
      version: 'HC-SR04',
      datasheet: 'https://www.electroschematics.com/8999/hc-sr04-datasheet/'
    });

    this.maxRange = maxRange;
    this.minRange = minRange;
    this.beamAngle = 15; // 15 degrees
    this.position = Vector3.ZERO;
    this.rotation = Vector3.ZERO;
    this.lastReading = Infinity;
    this.lastReadingTime = 0;

    this.initializePins();
  }

  /**
   * Initialize sensor pins
   */
  private initializePins(): void {
    this.addPin(new Pin('VCC', 'VCC', -1, PinType.POWER, this.id));
    this.addPin(new Pin('TRIG', 'TRIG', 0, PinType.DIGITAL, this.id));
    this.addPin(new Pin('ECHO', 'ECHO', 1, PinType.DIGITAL, this.id));
    this.addPin(new Pin('GND', 'GND', -1, PinType.GROUND, this.id));
  }

  /**
   * Update sensor state
   */
  update(deltaTime: number): void {
    if (!this.state.enabled) {
      return;
    }

    // Check for trigger pulse
    const trigPin = this.pins.get('TRIG');
    if (trigPin && trigPin.read() > 0) {
      this.performMeasurement();
    }
  }

  /**
   * Perform distance measurement
   */
  private performMeasurement(): void {
    // Cast ray in sensor direction
    const direction = this.getForwardDirection();
    const ray = {
      origin: this.position,
      direction: direction
    };

    // Simulate raycast (would integrate with Godot physics)
    const hit = this.simulateRaycast(ray, this.maxRange);

    if (hit && hit.distance >= this.minRange && hit.distance <= this.maxRange) {
      // Add realistic measurement noise
      const noise = this.gaussianRandom(0, 0.01); // 1cm std dev
      this.lastReading = hit.distance + noise;
    } else {
      this.lastReading = Infinity; // Out of range
    }

    this.lastReadingTime = performance.now();

    // Set echo pin pulse width (proportional to distance)
    const echoPin = this.pins.get('ECHO');
    if (echoPin) {
      // Speed of sound: 343 m/s
      // Echo pulse width = (2 * distance / 343) * 1e6 microseconds
      const pulseWidth = this.lastReading !== Infinity
        ? (2 * this.lastReading / 343) * 1e6
        : 0;

      // In real simulation, this would set pulse width
      // For now, we just update the state
      this.state.customData = {
        ...this.state.customData,
        pulseWidth,
        distance: this.lastReading
      };
    }
  }

  /**
   * Get forward direction vector
   */
  private getForwardDirection(): Vector3 {
    return new Vector3(0, 0, 1).rotated(Vector3.UP, this.rotation.y);
  }

  /**
   * Simulate raycast into game world
   */
  private simulateRaycast(ray: any, maxDistance: number): { distance: number } | null {
    // This would integrate with Godot's physics engine
    // For now, return a mock hit at a random distance for demonstration
    const mockDistance = Math.random() * maxDistance;
    return { distance: mockDistance };
  }

  /**
   * Gaussian random for realistic noise
   */
  private gaussianRandom(mean: number, stdDev: number): number {
    const u1 = Math.random();
    const u2 = Math.random();
    const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    return mean + z * stdDev;
  }

  /**
   * Get last distance reading
   */
  getDistance(): number {
    return this.lastReading;
  }

  /**
   * Get last reading time
   */
  getLastReadingTime(): number {
    return this.lastReadingTime;
  }

  /**
   * Set sensor position
   */
  setPosition(position: Vector3): void {
    this.position = position;
  }

  /**
   * Set sensor rotation
   */
  setRotation(rotation: Vector3): void {
    this.rotation = rotation;
  }

  /**
   * Get sensor state
   */
  getState(): ComponentState {
    return {
      ...this.state,
      customData: {
        ...this.state.customData,
        distance: this.lastReading,
        position: this.position,
        rotation: this.rotation,
        lastReadingTime: this.lastReadingTime
      }
    };
  }

  /**
   * Reset sensor
   */
  reset(): void {
    this.lastReading = Infinity;
    this.lastReadingTime = 0;
    this.state = this.getInitialState();
  }
}
