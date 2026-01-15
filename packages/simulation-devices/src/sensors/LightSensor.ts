/**
 * LightSensor - Photoresistor (LDR) and digital light sensors
 *
 * Simulates realistic light sensing with proper resistance curves,
 * dark adaptation, and spectral response
 */

import { SimulatedComponent, ComponentState } from '@superinstance/simulation-core';
import { Pin, PinMode, PinType } from '@superinstance/simulation-core';

/**
 * Light sensor types
 */
export enum LightSensorType {
  PHOTORESISTOR = 'photoresistor',
  BH1750 = 'bh1750',
  TSL2561 = 'tsl2561'
}

/**
 * Light Sensor
 */
export class LightSensor extends SimulatedComponent {
  private sensorType: LightSensorType;
  private illuminance: number;
  private lastReadingTime: number;
  private environmentLight: number;
  private darkAdaptation: number;
  private spectralResponse: number;

  constructor(
    id: string,
    name: string = 'Photoresistor',
    sensorType: LightSensorType = LightSensorType.PHOTORESISTOR
  ) {
    super(id, name, 'light-sensor', {
      manufacturer: 'Various',
      version: sensorType,
      datasheet: 'https://www.electroschematics.com/9799/photoresistor-datasheet/'
    });

    this.sensorType = sensorType;
    this.illuminance = 100.0;
    this.lastReadingTime = 0;
    this.environmentLight = 100.0;
    this.darkAdaptation = 0.0;
    this.spectralResponse = 1.0;

    this.initializePins();
  }

  /**
   * Initialize sensor pins
   */
  private initializePins(): void {
    if (this.sensorType === LightSensorType.PHOTORESISTOR) {
      // Photoresistor uses voltage divider
      this.addPin(new Pin('VCC', 'VCC', -1, PinType.POWER, this.id));
      this.addPin(new Pin('SIGNAL', 'SIGNAL', 0, PinType.ANALOG, this.id));
      this.addPin(new Pin('GND', 'GND', -1, PinType.GROUND, this.id));
    } else {
      // Digital sensors use I2C
      this.addPin(new Pin('VCC', 'VCC', -1, PinType.POWER, this.id));
      this.addPin(new Pin('SDA', 'SDA', 0, PinType.SDA, this.id));
      this.addPin(new Pin('SCL', 'SCL', 1, PinType.SCL, this.id));
      this.addPin(new Pin('GND', 'GND', -1, PinType.GROUND, this.id));
    }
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

    // Simulate dark adaptation
    this.simulateAdaptation(deltaTime);
  }

  /**
   * Perform light reading
   */
  private performReading(): void {
    // Add realistic measurement noise
    const noise = this.gaussianRandom(0, 2.0);

    // Calculate reading based on sensor type
    let reading: number;

    switch (this.sensorType) {
      case LightSensorType.PHOTORESISTOR:
        reading = this.readPhotoresistor();
        break;
      case LightSensorType.BH1750:
        reading = this.readBH1750();
        break;
      case LightSensorType.TSL2561:
        reading = this.readTSL2561();
        break;
      default:
        reading = this.environmentLight;
    }

    this.illuminance = Math.max(0, reading + noise);
    this.lastReadingTime = performance.now();

    // Update state
    this.state.customData = {
      ...this.state.customData,
      illuminance: this.illuminance,
      timestamp: this.lastReadingTime
    };

    this.emit('reading', { illuminance: this.illuminance });
  }

  /**
   * Read photoresistor (analog voltage divider)
   */
  private readPhotoresistor(): number {
    // Photoresistor resistance decreases with light
    // R = R_min * (L_max / L)^k

    const darkResistance = 1000000; // 1M ohm in dark
    const lightResistance = 100; // 100 ohm in bright light
    const gamma = 0.7; // Resistance curve exponent

    // Calculate resistance based on illuminance
    const resistance = darkResistance * Math.pow(10, gamma * Math.log10(this.environmentLight));

    // Voltage divider: V_out = V_in * R_fixed / (R_photo + R_fixed)
    const R_fixed = 10000; // 10K fixed resistor
    const V_in = 5.0;
    const V_out = V_in * R_fixed / (resistance + R_fixed);

    // Convert to analog reading (0-1023 for 10-bit ADC)
    const analogReading = (V_out / V_in) * 1023;

    // Convert back to illuminance approximation
    return (analogReading / 1023) * 1000;
  }

  /**
   * Read BH1750 digital sensor
   */
  private readBH1750(): number {
    // BH1750 has high accuracy: 1-65535 lux
    const accuracy = 0.05; // 5% accuracy
    const noise = this.gaussianRandom(0, this.environmentLight * accuracy);

    return this.environmentLight + noise;
  }

  /**
   * Read TSL2561 digital sensor
   */
  private readTSL2561(): number {
    // TSL2561 has separate infrared and full-spectrum photodiodes
    const IR = this.environmentLight * 0.3; // 30% infrared
    const fullSpectrum = this.environmentLight;

    // Calculate lux with infrared compensation
    const lux = this.calculateLux(fullSpectrum, IR);

    return lux;
  }

  /**
   * Calculate lux from TSL2561 readings
   */
  private calculateLux(fullSpectrum: number, IR: number): number {
    // Simplified TSL2561 lux calculation
    const ratio = IR / fullSpectrum;

    if (ratio <= 0.52) {
      return 0.0315 * fullSpectrum - 0.0583 * IR;
    } else if (ratio <= 0.65) {
      return 0.0229 * fullSpectrum - 0.0414 * IR;
    } else if (ratio <= 0.80) {
      return 0.0157 * fullSpectrum - 0.0282 * IR;
    } else if (ratio <= 1.3) {
      return 0.00338 * fullSpectrum - 0.0026 * IR;
    } else {
      return 0;
    }
  }

  /**
   * Simulate dark adaptation (eyes/sensor adjusting to light level)
   */
  private simulateAdaptation(deltaTime: number): void {
    const targetAdaptation = Math.min(1.0, this.environmentLight / 100.0);

    // Adaptation time constant
    const adaptationRate = 0.5; // Per second

    if (this.darkAdaptation < targetAdaptation) {
      this.darkAdaptation += adaptationRate * deltaTime;
    } else {
      this.darkAdaptation -= adaptationRate * deltaTime;
    }

    this.darkAdaptation = Math.max(0.0, Math.min(1.0, this.darkAdaptation));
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
   * Get current illuminance
   */
  getIlluminance(): number {
    return this.illuminance;
  }

  /**
   * Get lux value (for digital sensors)
   */
  getLux(): number {
    return this.illuminance;
  }

  /**
   * Set environmental light level (for testing)
   */
  setEnvironmentLight(lux: number): void {
    this.environmentLight = Math.max(0, lux);
  }

  /**
   * Get sensor state
   */
  getState(): ComponentState {
    return {
      ...this.state,
      customData: {
        ...this.state.customData,
        illuminance: this.illuminance,
        sensorType: this.sensorType,
        darkAdaptation: this.darkAdaptation
      }
    };
  }

  /**
   * Reset sensor
   */
  reset(): void {
    this.illuminance = 100.0;
    this.lastReadingTime = 0;
    this.darkAdaptation = 0.0;
    this.state = this.getInitialState();
  }
}
