/**
 * ServoMotor - Standard hobby servo motor (SG90, MG996R)
 *
 * Simulates realistic servo behavior with proper timing,
 * torque curves, and position control
 */

import { SimulatedComponent, ComponentState } from '@superinstance/simulation-core';
import { Pin, PinMode, PinType } from '@superinstance/simulation-core';

/**
 * Servo types
 */
export enum ServoType {
  SG90 = 'SG90',       // Small plastic gear
  MG90S = 'MG90S',     // Small metal gear
  MG996R = 'MG996R',   // Standard metal gear
  MG946R = 'MG946R'    // High torque metal gear
}

/**
 * Servo motor specifications
 */
interface ServoSpecs {
  minAngle: number;
  maxAngle: number;
  minPulse: number;
  maxPulse: number;
  maxTorque: number;
  maxSpeed: number;
  deadband: number;
}

/**
 * Servo specifications by type
 */
const SERVO_SPECS: Record<ServoType, ServoSpecs> = {
  [ServoType.SG90]: {
    minAngle: 0,
    maxAngle: 180,
    minPulse: 500,
    maxPulse: 2400,
    maxTorque: 1.6, // kg*cm
    maxSpeed: 0.1, // sec/60deg
    deadband: 4 // microseconds
  },
  [ServoType.MG90S]: {
    minAngle: 0,
    maxAngle: 180,
    minPulse: 500,
    maxPulse: 2400,
    maxTorque: 2.0,
    maxSpeed: 0.1,
    deadband: 4
  },
  [ServoType.MG996R]: {
    minAngle: 0,
    maxAngle: 180,
    minPulse: 500,
    maxPulse: 2500,
    maxTorque: 15, // kg*cm
    maxSpeed: 0.2, // sec/60deg
    deadband: 5
  },
  [ServoType.MG946R]: {
    minAngle: 0,
    maxAngle: 270,
    minPulse: 500,
    maxPulse: 2500,
    maxTorque: 13, // kg*cm
    maxSpeed: 0.18,
    deadband: 5
  }
};

/**
 * Servo Motor
 */
export class ServoMotor extends SimulatedComponent {
  private servoType: ServoType;
  private specs: ServoSpecs;
  private targetAngle: number;
  private currentAngle: number;
  private currentSpeed: number;
  private appliedTorque: number;
  private loadTorque: number;
  private isDetached: boolean;
  private lastPulseWidth: number;

  constructor(
    id: string,
    name: string = 'SG90 Servo',
    servoType: ServoType = ServoType.SG90
  ) {
    super(id, name, 'servo-motor', {
      manufacturer: 'Various',
      version: servoType,
      datasheet: 'https://www.servodatabase.com/servo/towerpro/sg90'
    });

    this.servoType = servoType;
    this.specs = SERVO_SPECS[servoType];
    this.targetAngle = 90;
    this.currentAngle = 90;
    this.currentSpeed = 0;
    this.appliedTorque = 0;
    this.loadTorque = 0;
    this.isDetached = true;
    this.lastPulseWidth = 1500;

    this.initializePins();
  }

  /**
   * Initialize servo pins
   */
  private initializePins(): void {
    this.addPin(new Pin('VCC', 'VCC', -1, PinType.POWER, this.id));
    this.addPin(new Pin('SIGNAL', 'SIGNAL', 0, PinType.DIGITAL, this.id));
    this.addPin(new Pin('GND', 'GND', -1, PinType.GROUND, this.id));
  }

  /**
   * Update servo state
   */
  update(deltaTime: number): void {
    if (!this.state.enabled || this.isDetached) {
      return;
    }

    // Read pulse width from signal pin
    const signalPin = this.pins.get('SIGNAL');
    if (signalPin && signalPin.value > 0) {
      this.processSignal(signalPin.value);
    }

    // Move towards target angle
    this.moveTowardsTarget(deltaTime);

    // Calculate applied torque
    this.calculateTorque();
  }

  /**
   * Process PWM signal and calculate target angle
   */
  private processSignal(pulseWidth: number): void {
    this.lastPulseWidth = pulseWidth;

    // Clamp pulse width to valid range
    const clampedPulse = Math.max(
      this.specs.minPulse,
      Math.min(this.specs.maxPulse, pulseWidth)
    );

    // Calculate target angle from pulse width
    const pulseRange = this.specs.maxPulse - this.specs.minPulse;
    const angleRange = this.specs.maxAngle - this.specs.minAngle;
    const pulseFraction = (clampedPulse - this.specs.minPulse) / pulseRange;

    this.targetAngle = this.specs.minAngle + (pulseFraction * angleRange);

    // Apply deadband (prevent jitter)
    if (Math.abs(this.targetAngle - this.currentAngle) < this.specs.deadband / 10) {
      this.targetAngle = this.currentAngle;
    }
  }

  /**
   * Move servo towards target angle
   */
  private moveTowardsTarget(deltaTime: number): void {
    const angleDiff = this.targetAngle - this.currentAngle;

    if (Math.abs(angleDiff) < 0.1) {
      this.currentAngle = this.targetAngle;
      this.currentSpeed = 0;
      return;
    }

    // Calculate max speed (degrees per second)
    const maxSpeedDegPerSec = 60 / this.specs.maxSpeed;

    // Calculate actual speed based on load
    const torqueAvailable = this.specs.maxTorque;
    const torqueRequired = Math.abs(this.loadTorque);
    const speedFactor = torqueRequired < torqueAvailable
      ? 1.0
      : torqueAvailable / torqueRequired;

    const actualSpeed = maxSpeedDegPerSec * speedFactor;
    const maxMove = actualSpeed * deltaTime;

    // Move towards target
    const moveAmount = Math.sign(angleDiff) * Math.min(Math.abs(angleDiff), maxMove);
    this.currentAngle += moveAmount;
    this.currentSpeed = moveAmount / deltaTime;

    // Clamp to valid range
    this.currentAngle = Math.max(
      this.specs.minAngle,
      Math.min(this.specs.maxAngle, this.currentAngle)
    );
  }

  /**
   * Calculate applied torque
   */
  private calculateTorque(): void {
    // Torque is proportional to error (proportional control)
    const angleError = this.targetAngle - this.currentAngle;

    // Base torque from position error
    const positionTorque = Math.abs(angleError) * 0.1;

    // Add torque for holding position
    const holdingTorque = Math.abs(this.loadTorque);

    // Total applied torque
    this.appliedTorque = Math.min(this.specs.maxTorque, positionTorque + holdingTorque);

    // Check if load is too heavy
    if (this.loadTorque > this.specs.maxTorque) {
      this.setError('Load exceeds maximum torque');
    }
  }

  /**
   * Write angle (0-180)
   */
  write(angle: number): void {
    this.isDetached = false;
    this.targetAngle = Math.max(
      this.specs.minAngle,
      Math.min(this.specs.maxAngle, angle)
    );
  }

  /**
   * Write microseconds
   */
  writeMicroseconds(microseconds: number): void {
    this.isDetached = false;
    this.processSignal(microseconds);
  }

  /**
   * Attach servo to pin
   */
  attach(): void {
    this.isDetached = false;
    this.emit('attached');
  }

  /**
   * Detach servo (stop holding position)
   */
  detach(): void {
    this.isDetached = true;
    this.emit('detached');
  }

  /**
   * Read current angle
   */
  read(): number {
    return this.currentAngle;
  }

  /**
   * Set load torque (for physics simulation)
   */
  setLoadTorque(torque: number): void {
    this.loadTorque = Math.abs(torque);
  }

  /**
   * Get current angle
   */
  getAngle(): number {
    return this.currentAngle;
  }

  /**
   * Get target angle
   */
  getTargetAngle(): number {
    return this.targetAngle;
  }

  /**
   * Get current speed (degrees per second)
   */
  getSpeed(): number {
    return this.currentSpeed;
  }

  /**
   * Get applied torque
   */
  getAppliedTorque(): number {
    return this.appliedTorque;
  }

  /**
   * Check if servo is moving
   */
  isMoving(): boolean {
    return Math.abs(this.targetAngle - this.currentAngle) > 0.1;
  }

  /**
   * Get servo state
   */
  getState(): ComponentState {
    return {
      ...this.state,
      customData: {
        ...this.state.customData,
        angle: this.currentAngle,
        targetAngle: this.targetAngle,
        speed: this.currentSpeed,
        torque: this.appliedTorque,
        isAttached: !this.isDetached,
        servoType: this.servoType
      }
    };
  }

  /**
   * Reset servo
   */
  reset(): void {
    this.targetAngle = 90;
    this.currentAngle = 90;
    this.currentSpeed = 0;
    this.appliedTorque = 0;
    this.loadTorque = 0;
    this.isDetached = true;
    this.state = this.getInitialState();
  }
}
