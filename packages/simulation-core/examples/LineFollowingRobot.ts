/**
 * Line-Following Robot - Complete Proof of Concept
 *
 * Demonstrates the function-first development workflow:
 * 1. Simulate the robot working
 * 2. See it follow the line
 * 3. Adjust parameters
 * 4. Generate code for real Arduino
 *
 * This example showcases the revolutionary approach where
 * students see results in minutes, not hours.
 */

import { SimulationEngine, DEFAULT_SIMULATION_CONFIG } from '@superinstance/simulation-core';
import { ArduinoUno } from '@superinstance/simulation-devices';
import { UltrasonicSensor } from '@superinstance/simulation-devices';
import { DCMotor } from '@superinstance/simulation-devices';
import { CodeGenerator, Platform } from '@superinstance/simulation-visual';
import { Vector3 } from 'godot';

/**
 * Line-Following Robot Example
 */
export class LineFollowingRobot {
  private engine: SimulationEngine;
  private arduino: ArduinoUno;
  private leftSensor: UltrasonicSensor;
  private rightSensor: UltrasonicSensor;
  private leftMotor: DCMotor;
  private rightMotor: DCMotor;

  constructor() {
    // Initialize simulation engine
    this.engine = new SimulationEngine(DEFAULT_SIMULATION_CONFIG);

    // Create components
    this.createComponents();

    // Wire connections
    this.createConnections();

    // Setup control logic
    this.setupControlLogic();

    // Start simulation
    this.engine.start();
  }

  /**
   * Create robot components
   */
  private createComponents(): void {
    // Create Arduino Uno
    this.arduino = new ArduinoUno('arduino', 'Arduino Uno');
    this.engine.addComponent(this.arduino);

    // Create ultrasonic sensors for line detection
    this.leftSensor = new UltrasonicSensor('left-sensor', 'Left Sensor');
    this.leftSensor.setPosition(new Vector3(-0.1, 0, 0.2));
    this.engine.addComponent(this.leftSensor);

    this.rightSensor = new UltrasonicSensor('right-sensor', 'Right Sensor');
    this.rightSensor.setPosition(new Vector3(0.1, 0, 0.2));
    this.engine.addComponent(this.rightSensor);

    // Create DC motors
    this.leftMotor = new DCMotor('left-motor', 'Left Motor');
    this.engine.addComponent(this.leftMotor);

    this.rightMotor = new DCMotor('right-motor', 'Right Motor');
    this.engine.addComponent(this.rightMotor);

    console.log('✅ Components created');
  }

  /**
   * Create wire connections
   */
  private createConnections(): void {
    // Connect sensors to analog inputs
    this.engine.addWire('left-sensor.ECHO', 'arduino.A0');
    this.engine.addWire('right-sensor.ECHO', 'arduino.A1');

    // Connect motors to PWM outputs
    this.engine.addWire('arduino.D5', 'left-motor.PWM');
    this.engine.addWire('arduino.D6', 'right-motor.PWM');

    // Connect motor direction pins
    this.engine.addWire('arduino.D7', 'left-motor.DIR');
    this.engine.addWire('arduino.D8', 'right-motor.DIR');

    console.log('✅ Connections made');
  }

  /**
   * Setup control logic
   */
  private setupControlLogic(): void {
    // Update loop for robot control
    this.engine.on('update', () => {
      this.updateRobotControl();
    });

    console.log('✅ Control logic setup');
  }

  /**
   * Update robot control logic
   */
  private updateRobotControl(): void {
    // Read sensor values
    const leftDist = this.leftSensor.getDistance();
    const rightDist = this.rightSensor.getDistance();

    // Line following logic
    const threshold = 10; // cm

    if (leftDist < threshold && rightDist < threshold) {
      // Line detected on both sides - go straight
      this.setMotorSpeeds(0.7, 0.7);
    } else if (leftDist < threshold) {
      // Line on left - turn left
      this.setMotorSpeeds(-0.3, 0.5);
    } else if (rightDist < threshold) {
      // Line on right - turn right
      this.setMotorSpeeds(0.5, -0.3);
    } else {
      // No line detected - stop
      this.setMotorSpeeds(0, 0);
    }
  }

  /**
   * Set motor speeds
   */
  private setMotorSpeeds(left: number, right: number): void {
    // Left motor
    const leftPWM = Math.abs(left) * 255;
    const leftDir = left > 0 ? 1 : 0;
    this.arduino.writePinByName('D5', leftPWM);
    this.arduino.writePinByName('D7', leftDir);

    // Right motor
    const rightPWM = Math.abs(right) * 255;
    const rightDir = right > 0 ? 1 : 0;
    this.arduino.writePinByName('D6', rightPWM);
    this.arduino.writePinByName('D8', rightDir);
  }

  /**
   * Generate Arduino code
   */
  generateCode(): string {
    const generator = new CodeGenerator(this.engine);
    const code = generator.generate(Platform.ARDUINO);

    return code.main;
  }

  /**
   * Get simulation statistics
   */
  getStats(): any {
    return this.engine.getStats();
  }

  /**
   * Stop simulation
   */
  stop(): void {
    this.engine.stop();
  }
}

/**
 * Main demonstration
 */
export async function demonstrateLineFollowingRobot(): Promise<void> {
  console.log('🤖 Line-Following Robot Demonstration');
  console.log('=====================================\n');

  // Step 1: Create and setup robot
  console.log('Step 1: Creating robot...');
  const robot = new LineFollowingRobot();
  console.log('✅ Robot created\n');

  // Step 2: Run simulation
  console.log('Step 2: Running simulation...');
  console.log('Watch the robot follow the line!\n');

  // Let simulation run for 10 seconds
  await new Promise(resolve => setTimeout(resolve, 10000));

  // Step 3: Show statistics
  console.log('\nStep 3: Simulation Statistics');
  const stats = robot.getStats();
  console.log(JSON.stringify(stats, null, 2));

  // Step 4: Generate code
  console.log('\nStep 4: Generated Arduino Code');
  console.log('================================\n');
  const code = robot.generateCode();
  console.log(code);

  // Step 5: Cleanup
  console.log('\n✅ Demonstration complete!');
  robot.stop();
}

/**
 * Run the demonstration if executed directly
 */
if (require.main === module) {
  demonstrateLineFollowingRobot().catch(console.error);
}
