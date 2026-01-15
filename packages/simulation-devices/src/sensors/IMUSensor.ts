/**
 * IMUSensor - MPU-6050 6-axis IMU (gyroscope + accelerometer)
 *
 * Simulates realistic inertial measurement with proper noise,
 * bias, drift, and temperature effects
 */

import { SimulatedComponent, ComponentState } from '@superinstance/simulation-core';
import { Pin, PinMode, PinType } from '@superinstance/simulation-core';
import { Vector3 } from 'godot';

/**
 * IMU reading
 */
export interface IMUReading {
  accelerometer: Vector3;
  gyroscope: Vector3;
  temperature: number;
}

/**
 * MPU-6050 IMU Sensor
 */
export class IMUSensor extends SimulatedComponent {
  private accelerometer: Vector3;
  private gyroscope: Vector3;
  private temperature: number;
  private accelBias: Vector3;
  private gyroBias: Vector3;
  private accelNoise: number;
  private gyroNoise: number;
  private lastReadingTime: number;
  private orientation: Vector3;
  private angularVelocity: Vector3;
  private linearAcceleration: Vector3;

  constructor(
    id: string,
    name: string = 'MPU-6050'
  ) {
    super(id, name, 'imu-sensor', {
      manufacturer: 'InvenSense',
      version: 'MPU-6050',
      datasheet: 'https://www.invensense.com/wp-content/uploads/2015/02/MPU-6000-Datasheet1.pdf'
    });

    this.accelerometer = Vector3.ZERO;
    this.gyroscope = Vector3.ZERO;
    this.temperature = 25.0;
    this.accelBias = new Vector3(0.01, 0.01, 0.01);
    this.gyroBias = new Vector3(0.02, 0.02, 0.02);
    this.accelNoise = 0.05;
    this.gyroNoise = 0.01;
    this.lastReadingTime = 0;
    this.orientation = Vector3.ZERO;
    this.angularVelocity = Vector3.ZERO;
    this.linearAcceleration = Vector3.ZERO;

    this.initializePins();
  }

  /**
   * Initialize sensor pins
   */
  private initializePins(): void {
    this.addPin(new Pin('VCC', 'VCC', -1, PinType.POWER, this.id));
    this.addPin(new Pin('GND', 'GND', -1, PinType.GROUND, this.id));
    this.addPin(new Pin('SCL', 'SCL', 0, PinType.SCL, this.id));
    this.addPin(new Pin('SDA', 'SDA', 1, PinType.SDA, this.id));
    this.addPin(new Pin('XDA', 'XDA', 2, PinType.SDA, this.id));
    this.addPin(new Pin('XCL', 'XCL', 3, PinType.SCL, this.id));
    this.addPin(new Pin('AD0', 'AD0', 4, PinType.DIGITAL, this.id));
    this.addPin(new Pin('INT', 'INT', 5, PinType.DIGITAL, this.id));
  }

  /**
   * Update sensor state
   */
  update(deltaTime: number): void {
    if (!this.state.enabled) {
      return;
    }

    // Perform reading
    this.performReading();

    // Simulate sensor drift
    this.simulateDrift(deltaTime);

    // Update temperature effect
    this.simulateTemperatureEffect(deltaTime);
  }

  /**
   * Perform IMU reading
   */
  private performReading(): void {
    // Add realistic noise and bias
    this.accelerometer = new Vector3(
      this.linearAcceleration.x + this.accelBias.x + this.gaussianRandom(0, this.accelNoise),
      this.linearAcceleration.y + this.accelBias.y + this.gaussianRandom(0, this.accelNoise),
      this.linearAcceleration.z + this.accelBias.z + this.gaussianRandom(0, this.accelNoise)
    );

    this.gyroscope = new Vector3(
      this.angularVelocity.x + this.gyroBias.x + this.gaussianRandom(0, this.gyroNoise),
      this.angularVelocity.y + this.gyroBias.y + this.gaussianRandom(0, this.gyroNoise),
      this.angularVelocity.z + this.gyroBias.z + this.gaussianRandom(0, this.gyroNoise)
    );

    this.lastReadingTime = performance.now();

    // Update state
    this.state.customData = {
      ...this.state.customData,
      accelerometer: {
        x: this.accelerometer.x,
        y: this.accelerometer.y,
        z: this.accelerometer.z
      },
      gyroscope: {
        x: this.gyroscope.x,
        y: this.gyroscope.y,
        z: this.gyroscope.z
      },
      temperature: this.temperature,
      timestamp: this.lastReadingTime
    };

    this.emit('reading', {
      accelerometer: this.accelerometer,
      gyroscope: this.gyroscope,
      temperature: this.temperature
    });
  }

  /**
   * Simulate sensor drift (random walk)
   */
  private simulateDrift(deltaTime: number): void {
    // Accelerometer drift (slow)
    const accelDriftRate = 0.0001;
    this.accelBias.x += this.gaussianRandom(0, accelDriftRate) * deltaTime;
    this.accelBias.y += this.gaussianRandom(0, accelDriftRate) * deltaTime;
    this.accelBias.z += this.gaussianRandom(0, accelDriftRate) * deltaTime;

    // Gyroscope drift (faster)
    const gyroDriftRate = 0.001;
    this.gyroBias.x += this.gaussianRandom(0, gyroDriftRate) * deltaTime;
    this.gyroBias.y += this.gaussianRandom(0, gyroDriftRate) * deltaTime;
    this.gyroBias.z += this.gaussianRandom(0, gyroDriftRate) * deltaTime;
  }

  /**
   * Simulate temperature effects on bias
   */
  private simulateTemperatureEffect(deltaTime: number): void {
    // Temperature slowly drifts towards ambient
    const ambientTemp = 25.0;
    const thermalTimeConstant = 0.01;
    this.temperature += (ambientTemp - this.temperature) * thermalTimeConstant * deltaTime;

    // Temperature affects bias (temperature coefficient)
    const tempCoefficient = 0.001;
    const tempDelta = this.temperature - 25.0;

    this.gyroBias.x += tempCoefficient * tempDelta * deltaTime;
    this.gyroBias.y += tempCoefficient * tempDelta * deltaTime;
    this.gyroBias.z += tempCoefficient * tempDelta * deltaTime;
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
   * Get accelerometer reading (in g)
   */
  getAccelerometer(): Vector3 {
    return this.accelerometer;
  }

  /**
   * Get gyroscope reading (in degrees/second)
   */
  getGyroscope(): Vector3 {
    return this.gyroscope;
  }

  /**
   * Get temperature reading (in Celsius)
   */
  getTemperature(): number {
    return this.temperature;
  }

  /**
   * Get complete IMU reading
   */
  getReading(): IMUReading {
    return {
      accelerometer: this.accelerometer,
      gyroscope: this.gyroscope,
      temperature: this.temperature
    };
  }

  /**
   * Set physical orientation and motion (for testing)
   */
  setPhysicalState(orientation: Vector3, angularVelocity: Vector3, linearAcceleration: Vector3): void {
    this.orientation = orientation;
    this.angularVelocity = angularVelocity;
    this.linearAcceleration = linearAcceleration;
  }

  /**
   * Calibrate sensor (remove bias)
   */
  calibrate(): void {
    this.accelBias = Vector3.ZERO;
    this.gyroBias = Vector3.ZERO;
    this.emit('calibrated');
  }

  /**
   * Get sensor state
   */
  getState(): ComponentState {
    return {
      ...this.state,
      customData: {
        ...this.state.customData,
        accelerometer: {
          x: this.accelerometer.x,
          y: this.accelerometer.y,
          z: this.accelerometer.z
        },
        gyroscope: {
          x: this.gyroscope.x,
          y: this.gyroscope.y,
          z: this.gyroscope.z
        },
        temperature: this.temperature,
        orientation: {
          x: this.orientation.x,
          y: this.orientation.y,
          z: this.orientation.z
        }
      }
    };
  }

  /**
   * Reset sensor
   */
  reset(): void {
    this.accelerometer = Vector3.ZERO;
    this.gyroscope = Vector3.ZERO;
    this.temperature = 25.0;
    this.lastReadingTime = 0;
    this.state = this.getInitialState();
  }
}
