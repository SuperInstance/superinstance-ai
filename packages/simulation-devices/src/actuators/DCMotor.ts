/**
 * DCMotor - Simulated DC motor with realistic physics
 *
 * Simulates motor behavior including back-EMF, friction,
 * load response, and PWM control
 */

import { SimulatedComponent, ComponentState } from '@superinstance/simulation-core';
import { Pin, PinMode, PinType } from '@superinstance/simulation-core';

/**
 * DC Motor
 */
export class DCMotor extends SimulatedComponent {
  private voltage: number;
  private rpm: number;
  private torque: number;
  private inertia: number;
  private friction: number;
  private loadTorque: number;
  private torqueConstant: number;
  private backEMFConstant: number;
  private maxRPM: number;

  constructor(
    id: string,
    name: string = 'DC Motor',
    maxRPM: number = 10000
  ) {
    super(id, name, 'dc-motor', {
      manufacturer: 'Various',
      version: 'Standard DC Motor',
      datasheet: ''
    });

    this.voltage = 0;
    this.rpm = 0;
    this.torque = 0;
    this.inertia = 0.001; // g·cm²
    this.friction = 0.01;
    this.loadTorque = 0;
    this.torqueConstant = 0.01; // N·m/A
    this.backEMFConstant = 0.001; // V/(rad/s)
    this.maxRPM = maxRPM;

    this.initializePins();
  }

  /**
   * Initialize motor pins
   */
  private initializePins(): void {
    this.addPin(new Pin('+', '+', -1, PinType.POWER, this.id));
    this.addPin(new Pin('-', '-', -1, PinType.GROUND, this.id));
    this.addPin(new Pin('PWM', 'PWM', 0, PinType.DIGITAL, this.id));
    this.addPin(new Pin('DIR', 'DIR', 1, PinType.DIGITAL, this.id));
  }

  /**
   * Update motor physics
   */
  update(deltaTime: number): void {
    if (!this.state.enabled) {
      return;
    }

    // Read PWM value (0-255)
    const pwmPin = this.pins.get('PWM');
    const dirPin = this.pins.get('DIR');

    if (!pwmPin || !dirPin) {
      return;
    }

    const pwmValue = pwmPin.read();
    const direction = dirPin.read() > 0.5 ? 1 : -1;

    // Calculate voltage from PWM
    this.voltage = (pwmValue / 255) * direction;

    // Calculate torque based on voltage
    const electricalTorque = this.voltage * this.torqueConstant;

    // Apply back-EMF
    const angularVelocity = (this.rpm * 2 * Math.PI) / 60; // rad/s
    const backEMF = angularVelocity * this.backEMFConstant;
    const effectiveVoltage = this.voltage - backEMF;

    // Calculate acceleration
    const netTorque = effectiveVoltage * this.torqueConstant - this.loadTorque;
    const acceleration = netTorque / this.inertia;

    // Update RPM
    this.rpm += acceleration * deltaTime * 60 / (2 * Math.PI);

    // Apply friction
    this.rpm *= (1 - this.friction * deltaTime);

    // Clamp to max RPM
    this.rpm = Math.max(-this.maxRPM, Math.min(this.maxRPM, this.rpm));

    // Update torque
    this.torque = netTorque;

    // Update state
    this.state.customData = {
      ...this.state.customData,
      rpm: this.rpm,
      torque: this.torque,
      voltage: this.voltage,
      speed: this.rpm * 2 * Math.PI / 60 // angular velocity in rad/s
    };
  }

  /**
   * Get motor speed in RPM
   */
  getSpeed(): number {
    return this.rpm;
  }

  /**
   * Get motor torque
   */
  getTorque(): number {
    return this.torque;
  }

  /**
   * Set load torque
   */
  setLoadTorque(torque: number): void {
    this.loadTorque = torque;
  }

  /**
   * Get motor state
   */
  getState(): ComponentState {
    return {
      ...this.state,
      customData: {
        rpm: this.rpm,
        torque: this.torque,
        voltage: this.voltage,
        loadTorque: this.loadTorque
      }
    };
  }

  /**
   * Reset motor
   */
  reset(): void {
    this.rpm = 0;
    this.torque = 0;
    this.voltage = 0;
    this.loadTorque = 0;
    this.state = this.getInitialState();
  }
}
