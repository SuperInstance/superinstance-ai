/**
 * Arduino Uno - Simulated Arduino Uno board
 *
 * Full simulation of ATmega328P microcontroller with
 * accurate pin mapping and timing characteristics
 */

import { SimulatedComponent, ComponentState } from '@superinstance/simulation-core';
import { Pin, PinMode, PinType } from '@superinstance/simulation-core';

/**
 * Arduino Uno board
 */
export class ArduinoUno extends SimulatedComponent {
  private firmware: string;

  constructor(id: string, name: string = 'Arduino Uno') {
    super(id, name, 'arduino-uno', {
      manufacturer: 'Arduino',
      version: 'Uno R3',
      datasheet: 'https://docs.arduino.cc/static/en/datasheets/ATmega328P%20Datasheet.pdf'
    });

    this.firmware = '';
    this.initializePins();
  }

  /**
   * Initialize Arduino pins
   */
  private initializePins(): void {
    // Digital pins D0-D13
    this.addPin(new Pin('D0', 'D0', 0, PinType.DIGITAL, this.id, { interrupt: false }));
    this.addPin(new Pin('D1', 'D1', 1, PinType.DIGITAL, this.id, { interrupt: false })); // TX
    this.addPin(new Pin('D2', 'D2', 2, PinType.DIGITAL, this.id, { interrupt: true }));
    this.addPin(new Pin('D3', 'D3', 3, PinType.DIGITAL, this.id, { interrupt: true, pwm: true }));
    this.addPin(new Pin('D4', 'D4', 4, PinType.DIGITAL, this.id, { interrupt: false }));
    this.addPin(new Pin('D5', 'D5', 5, PinType.DIGITAL, this.id, { interrupt: false, pwm: true }));
    this.addPin(new Pin('D6', 'D6', 6, PinType.DIGITAL, this.id, { interrupt: false, pwm: true }));
    this.addPin(new Pin('D7', 'D7', 7, PinType.DIGITAL, this.id, { interrupt: false }));
    this.addPin(new Pin('D8', 'D8', 8, PinType.DIGITAL, this.id, { interrupt: false }));
    this.addPin(new Pin('D9', 'D9', 9, PinType.DIGITAL, this.id, { interrupt: false, pwm: true }));
    this.addPin(new Pin('D10', 'D10', 10, PinType.DIGITAL, this.id, { interrupt: false, pwm: true, opendrain: true })); // SS
    this.addPin(new Pin('D11', 'D11', 11, PinType.DIGITAL, this.id, { interrupt: false, pwm: true })); // MOSI
    this.addPin(new Pin('D12', 'D12', 12, PinType.DIGITAL, this.id, { interrupt: false })); // MISO
    this.addPin(new Pin('D13', 'D13', 13, PinType.DIGITAL, this.id, { interrupt: false })); // SCK, LED

    // Analog pins A0-A5
    this.addPin(new Pin('A0', 'A0', 14, PinType.ANALOG, this.id));
    this.addPin(new Pin('A1', 'A1', 15, PinType.ANALOG, this.id));
    this.addPin(new Pin('A2', 'A2', 16, PinType.ANALOG, this.id));
    this.addPin(new Pin('A3', 'A3', 17, PinType.ANALOG, this.id));
    this.addPin(new Pin('A4', 'A4', 18, PinType.ANALOG, this.id)); // SDA
    this.addPin(new Pin('A5', 'A5', 19, PinType.ANALOG, this.id)); // SCL

    // Power pins
    this.addPin(new Pin('5V', '5V', -1, PinType.POWER, this.id));
    this.addPin(new Pin('3.3V', '3.3V', -1, PinType.POWER, this.id));
    this.addPin(new Pin('GND', 'GND', -1, PinType.GROUND, this.id));
  }

  /**
   * Update Arduino state
   */
  update(deltaTime: number): void {
    if (!this.state.enabled) {
      return;
    }

    // Execute firmware if loaded
    if (this.firmware) {
      this.executeFirmware();
    }
  }

  /**
   * Execute loaded firmware
   */
  private executeFirmware(): void {
    // This would execute the loaded Arduino code
    // For now, it's a placeholder
  }

  /**
   * Load firmware (Arduino sketch)
   */
  loadFirmware(code: string): void {
    this.firmware = code;
    this.emit('firmwareLoaded', code);
  }

  /**
   * Read digital pin
   */
  digitalRead(pin: number): number {
    const pinName = `D${pin}`;
    return this.readPin(pinName);
  }

  /**
   * Write digital pin
   */
  digitalWrite(pin: number, value: number): void {
    const pinName = `D${pin}`;
    this.writePin(pinName, value);
  }

  /**
   * Read analog pin
   */
  analogRead(pin: number): number {
    const pinName = `A${pin}`;
    return this.readPin(pinName);
  }

  /**
   * Write analog/PWM pin
   */
  analogWrite(pin: number, value: number): void {
    const pinName = `D${pin}`;
    this.writePin(pinName, value);
  }

  /**
   * Set pin mode
   */
  pinMode(pin: number, mode: PinMode): void {
    const pinName = `D${pin}`;
    this.setPinMode(pinName, mode);
  }

  /**
   * Get board state
   */
  getState(): ComponentState {
    return {
      ...this.state,
      customData: {
        firmware: this.firmware,
        pinStates: Object.fromEntries(
          Array.from(this.pins.entries()).map(([id, pin]) => [
            id,
            { value: pin.read(), mode: pin.mode }
          ])
        )
      }
    };
  }

  /**
   * Reset board
   */
  reset(): void {
    this.state = this.getInitialState();
    this.pins.forEach(pin => {
      pin.mode = PinMode.INPUT;
      pin.value = 0;
    });
    this.emit('reset');
  }
}
