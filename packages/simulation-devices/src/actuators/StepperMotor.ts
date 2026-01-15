/**
 * StepperMotor - Bipolar and unipolar stepper motors
 *
 * Simulates realistic stepper behavior with microstepping,
 * torque curves, and step loss detection
 */

import { SimulatedComponent, ComponentState } from '@superinstance/simulation-core';
import { Pin, PinMode, PinType } from '@superinstance/simulation-core';

/**
 * Stepper motor types
 */
export enum StepperType {
  NEMA17 = 'NEMA17',         // Standard bipolar
  NEMA23 = 'NEMA23',         // Larger bipolar
  ULN2003 = 'ULN2003',       // Small unipolar (28BYJ-48)
  A4988 = 'A4988'            // With driver
}

/**
 * Step styles
 */
export enum StepStyle {
  FULL = 'full',
  HALF = 'half',
  QUARTER = 'quarter',
  EIGHTH = 'eighth',
  SIXTEENTH = 'sixteenth'
}

/**
 * Stepper motor specifications
 */
interface StepperSpecs {
  stepsPerRevolution: number;
  maxTorque: number;
  holdingTorque: number;
  maxSpeed: number;
  voltage: number;
  current: number;
  inductance: number;
}

/**
 * Stepper specifications by type
 */
const STEPPER_SPECS: Record<StepperType, StepperSpecs> = {
  [StepperType.NEMA17]: {
    stepsPerRevolution: 200,
    maxTorque: 0.4, // Nm
    holdingTorque: 0.26, // Nm
    maxSpeed: 1000, // steps per second
    voltage: 12,
    current: 1.7,
    inductance: 2.8 // mH
  },
  [StepperType.NEMA23]: {
    stepsPerRevolution: 200,
    maxTorque: 1.9, // Nm
    holdingTorque: 1.26, // Nm
    maxSpeed: 800,
    voltage: 24,
    current: 2.8,
    inductance: 3.6
  },
  [StepperType.ULN2003]: {
    stepsPerRevolution: 2048,
    maxTorque: 0.01, // Nm
    holdingTorque: 0.01,
    maxSpeed: 500,
    voltage: 5,
    current: 0.5,
    inductance: 0.5
  },
  [StepperType.A4988]: {
    stepsPerRevolution: 200,
    maxTorque: 0.4,
    holdingTorque: 0.26,
    maxSpeed: 10000, // With microstepping
    voltage: 12,
    current: 2.0,
    inductance: 2.8
  }
};

/**
 * Stepper Motor
 */
export class StepperMotor extends SimulatedComponent {
  private stepperType: StepperType;
  private specs: StepperSpecs;
  private currentStep: number;
  private targetStep: number;
  private currentSpeed: number;
  private stepStyle: StepStyle;
  private acceleration: number;
  private appliedTorque: number;
  private loadTorque: number;
  private isMoving: boolean;
  private stepsLost: number;
  private coilStates: number[];

  constructor(
    id: string,
    name: string = 'NEMA17 Stepper',
    stepperType: StepperType = StepperType.NEMA17
  ) {
    super(id, name, 'stepper-motor', {
      manufacturer: 'Various',
      version: stepperType,
      datasheet: 'https://www.omc-stepperonline.com/download/nema17-17hs4401-datasheet.pdf'
    });

    this.stepperType = stepperType;
    this.specs = STEPPER_SPECS[stepperType];
    this.currentStep = 0;
    this.targetStep = 0;
    this.currentSpeed = 0;
    this.stepStyle = StepStyle.FULL;
    this.acceleration = 1000; // steps per second squared
    this.appliedTorque = 0;
    this.loadTorque = 0;
    this.isMoving = false;
    this.stepsLost = 0;
    this.coilStates = [0, 0, 0, 0];

    this.initializePins();
  }

  /**
   * Initialize stepper pins
   */
  private initializePins(): void {
    if (this.stepperType === StepperType.ULN2003) {
      // 4-wire unipolar
      this.addPin(new Pin('IN1', 'IN1', 0, PinType.DIGITAL, this.id));
      this.addPin(new Pin('IN2', 'IN2', 1, PinType.DIGITAL, this.id));
      this.addPin(new Pin('IN3', 'IN3', 2, PinType.DIGITAL, this.id));
      this.addPin(new Pin('IN4', 'IN4', 3, PinType.DIGITAL, this.id));
      this.addPin(new Pin('VCC', 'VCC', -1, PinType.POWER, this.id));
      this.addPin(new Pin('GND', 'GND', -1, PinType.GROUND, this.id));
    } else {
      // Bipolar with driver
      this.addPin(new Pin('STEP', 'STEP', 0, PinType.DIGITAL, this.id));
      this.addPin(new Pin('DIR', 'DIR', 1, PinType.DIGITAL, this.id));
      this.addPin(new Pin('EN', 'EN', 2, PinType.DIGITAL, this.id));
      this.addPin(new Pin('VCC', 'VCC', -1, PinType.POWER, this.id));
      this.addPin(new Pin('GND', 'GND', -1, PinType.GROUND, this.id));
    }
  }

  /**
   * Update stepper state
   */
  update(deltaTime: number): void {
    if (!this.state.enabled) {
      return;
    }

    // Check if moving
    if (this.currentStep !== this.targetStep) {
      this.isMoving = true;
      this.moveTowardsTarget(deltaTime);
    } else {
      this.isMoving = false;
      this.currentSpeed = 0;
    }

    // Calculate torque
    this.calculateTorque();

    // Update coil states
    this.updateCoilStates();
  }

  /**
   * Move towards target step
   */
  private moveTowardsTarget(deltaTime: number): void {
    const stepDiff = this.targetStep - this.currentStep;
    const stepsToMove = Math.abs(stepDiff);

    // Calculate max speed based on torque
    const torqueAvailable = this.specs.maxTorque;
    const torqueRequired = Math.abs(this.loadTorque);
    const speedFactor = torqueRequired < torqueAvailable
      ? 1.0
      : Math.max(0.1, torqueAvailable / torqueRequired);

    const maxSpeed = this.specs.maxSpeed * speedFactor;

    // Accelerate or decelerate
    if (stepsToMove > 10) {
      // Ramp up/down speed
      const speedDiff = maxSpeed - this.currentSpeed;
      this.currentSpeed += Math.sign(speedDiff) * this.acceleration * deltaTime;
      this.currentSpeed = Math.max(0, Math.min(maxSpeed, this.currentSpeed));
    } else {
      // Decelerate for final steps
      this.currentSpeed = Math.max(0, this.currentSpeed - this.acceleration * deltaTime);
    }

    // Calculate steps to take this frame
    const stepsToTake = Math.min(stepsToMove, this.currentSpeed * deltaTime);
    const direction = Math.sign(stepDiff);

    // Check for step loss
    if (torqueRequired > torqueAvailable) {
      this.stepsLost += Math.abs(stepsToTake) * 0.1;
    }

    this.currentStep += direction * stepsToTake;
  }

  /**
   * Calculate applied torque
   */
  private calculateTorque(): void {
    // Holding torque when stopped
    if (!this.isMoving) {
      this.appliedTorque = Math.min(this.specs.holdingTorque, this.specs.maxTorque);
      return;
    }

    // Torque decreases with speed (inductance limit)
    const speedFactor = Math.max(0, 1 - (this.currentSpeed / this.specs.maxSpeed) * 0.5);
    this.appliedTorque = this.specs.maxTorque * speedFactor;
  }

  /**
   * Update coil states based on current step
   */
  private updateCoilStates(): void {
    if (this.stepperType === StepperType.ULN2003) {
      // Unipolar step sequence
      const stepSequence = [
        [1, 0, 0, 0],
        [1, 1, 0, 0],
        [0, 1, 0, 0],
        [0, 1, 1, 0],
        [0, 0, 1, 0],
        [0, 0, 1, 1],
        [0, 0, 0, 1],
        [1, 0, 0, 1]
      ];

      const sequenceIndex = Math.floor(this.currentStep % 8);
      this.coilStates = stepSequence[sequenceIndex];

      // Update pins
      this.writePin('IN1', this.coilStates[0]);
      this.writePin('IN2', this.coilStates[1]);
      this.writePin('IN3', this.coilStates[2]);
      this.writePin('IN4', this.coilStates[3]);
    }
  }

  /**
   * Step motor
   */
  step(steps: number): void {
    this.targetStep += steps;
  }

  /**
   * Move to absolute step position
   */
  moveTo(step: number): void {
    this.targetStep = step;
  }

  /**
   * Set motor speed (steps per second)
   */
  setSpeed(speed: number): void {
    this.currentSpeed = Math.max(0, Math.min(this.specs.maxSpeed, speed));
  }

  /**
   * Set step style
   */
  setStepStyle(style: StepStyle): void {
    this.stepStyle = style;
  }

  /**
   * Set load torque
   */
  setLoadTorque(torque: number): void {
    this.loadTorque = Math.abs(torque);
  }

  /**
   * Get current step position
   */
  getCurrentStep(): number {
    return Math.floor(this.currentStep);
  }

  /**
   * Get target step position
   */
  getTargetStep(): number {
    return this.targetStep;
  }

  /**
   * Get current angle (degrees)
   */
  getAngle(): number {
    const microsteps = this.getMicrostepFactor();
    const effectiveSteps = this.specs.stepsPerRevolution * microsteps;
    return (this.currentStep / effectiveSteps) * 360;
  }

  /**
   * Get microstep factor
   */
  private getMicrostepFactor(): number {
    switch (this.stepStyle) {
      case StepStyle.FULL:
        return 1;
      case StepStyle.HALF:
        return 2;
      case StepStyle.QUARTER:
        return 4;
      case StepStyle.EIGHTH:
        return 8;
      case StepStyle.SIXTEENTH:
        return 16;
      default:
        return 1;
    }
  }

  /**
   * Check if motor is moving
   */
  getIsMoving(): boolean {
    return this.isMoving;
  }

  /**
   * Get steps lost
   */
  getStepsLost(): number {
    return this.stepsLost;
  }

  /**
   * Reset steps lost counter
   */
  resetStepsLost(): void {
    this.stepsLost = 0;
  }

  /**
   * Get stepper state
   */
  getState(): ComponentState {
    return {
      ...this.state,
      customData: {
        ...this.state.customData,
        currentStep: this.currentStep,
        targetStep: this.targetStep,
        angle: this.getAngle(),
        speed: this.currentSpeed,
        torque: this.appliedTorque,
        isMoving: this.isMoving,
        stepsLost: this.stepsLost,
        stepStyle: this.stepStyle,
        stepperType: this.stepperType
      }
    };
  }

  /**
   * Reset stepper
   */
  reset(): void {
    this.currentStep = 0;
    this.targetStep = 0;
    this.currentSpeed = 0;
    this.appliedTorque = 0;
    this.loadTorque = 0;
    this.isMoving = false;
    this.stepsLost = 0;
    this.state = this.getInitialState();
  }
}
