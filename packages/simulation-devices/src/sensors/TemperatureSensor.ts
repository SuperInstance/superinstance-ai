/**
 * TemperatureSensor - DHT11/DHT22 temperature and humidity sensor
 *
 * Simulates realistic temperature and humidity readings with
 * proper timing, accuracy, and environmental effects
 */

import { SimulatedComponent, ComponentState } from '@superinstance/simulation-core';
import { Pin, PinMode, PinType } from '@superinstance/simulation-core';

/**
 * DHT sensor types
 */
export enum DHTType {
  DHT11 = 'DHT11',
  DHT22 = 'DHT22',
  DHT21 = 'DHT21'
}

/**
 * DHT Temperature and Humidity Sensor
 */
export class TemperatureSensor extends SimulatedComponent {
  private dhtType: DHTType;
  private temperature: number;
  private humidity: number;
  private lastReadingTime: number;
  private readingInterval: number;
  private environmentTemp: number;
  private environmentHumidity: number;

  constructor(
    id: string,
    name: string = 'DHT22',
    dhtType: DHTType = DHTType.DHT22
  ) {
    super(id, name, 'temperature-sensor', {
      manufacturer: 'Various',
      version: dhtType,
      datasheet: 'https://www.mouser.com/datasheet/2/758/DHT22-1357734.pdf'
    });

    this.dhtType = dhtType;
    this.temperature = 20.0;
    this.humidity = 50.0;
    this.lastReadingTime = 0;
    this.readingInterval = this.getReadingInterval();
    this.environmentTemp = 20.0;
    this.environmentHumidity = 50.0;

    this.initializePins();
  }

  /**
   * Get reading interval based on sensor type
   */
  private getReadingInterval(): number {
    switch (this.dhtType) {
      case DHTType.DHT11:
        return 1000; // 1 second
      case DHTType.DHT22:
      case DHTType.DHT21:
        return 2000; // 2 seconds
      default:
        return 2000;
    }
  }

  /**
   * Get sensor accuracy
   */
  private getAccuracy(): { temp: number; humidity: number } {
    switch (this.dhtType) {
      case DHTType.DHT11:
        return { temp: 2.0, humidity: 5.0 };
      case DHTType.DHT22:
      case DHTType.DHT21:
        return { temp: 0.5, humidity: 3.0 };
      default:
        return { temp: 1.0, humidity: 4.0 };
    }
  }

  /**
   * Get measurement range
   */
  private getRange(): { temp: [number, number]; humidity: [number, number] } {
    switch (this.dhtType) {
      case DHTType.DHT11:
        return { temp: [0, 50], humidity: [20, 90] };
      case DHTType.DHT22:
      case DHTType.DHT21:
        return { temp: [-40, 80], humidity: [0, 100] };
      default:
        return { temp: [-40, 80], humidity: [0, 100] };
    }
  }

  /**
   * Initialize sensor pins
   */
  private initializePins(): void {
    this.addPin(new Pin('VCC', 'VCC', -1, PinType.POWER, this.id));
    this.addPin(new Pin('DATA', 'DATA', 0, PinType.DIGITAL, this.id));
    this.addPin(new Pin('GND', 'GND', -1, PinType.GROUND, this.id));
  }

  /**
   * Update sensor state
   */
  update(deltaTime: number): void {
    if (!this.state.enabled) {
      return;
    }

    const currentTime = performance.now();

    // Check if enough time has passed for new reading
    if (currentTime - this.lastReadingTime >= this.readingInterval) {
      this.performReading();
      this.lastReadingTime = currentTime;
    }

    // Simulate environmental changes
    this.simulateEnvironment(deltaTime);
  }

  /**
   * Perform temperature and humidity reading
   */
  private performReading(): void {
    const accuracy = this.getAccuracy();
    const range = this.getRange();

    // Add realistic measurement noise
    const tempNoise = this.gaussianRandom(0, accuracy.temp / 3);
    const humidityNoise = this.gaussianRandom(0, accuracy.humidity / 3);

    // Clamp to valid range
    this.temperature = Math.max(
      range.temp[0],
      Math.min(range.temp[1], this.environmentTemp + tempNoise)
    );

    this.humidity = Math.max(
      range.humidity[0],
      Math.min(range.humidity[1], this.environmentHumidity + humidityNoise)
    );

    // Update state
    this.state.customData = {
      ...this.state.customData,
      temperature: this.temperature,
      humidity: this.humidity,
      timestamp: this.lastReadingTime
    };

    this.emit('reading', {
      temperature: this.temperature,
      humidity: this.humidity
    });
  }

  /**
   * Simulate environmental changes
   */
  private simulateEnvironment(deltaTime: number): void {
    // Slowly drift towards ambient conditions
    const ambientTemp = 22.0;
    const ambientHumidity = 45.0;

    // Thermal mass simulation (slow changes)
    const thermalTimeConstant = 0.001; // Very slow
    this.environmentTemp += (ambientTemp - this.environmentTemp) * thermalTimeConstant * deltaTime;
    this.environmentHumidity += (ambientHumidity - this.environmentHumidity) * thermalTimeConstant * deltaTime;

    // Add small random fluctuations
    this.environmentTemp += this.gaussianRandom(0, 0.01) * deltaTime;
    this.environmentHumidity += this.gaussianRandom(0, 0.02) * deltaTime;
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
   * Get current temperature
   */
  getTemperature(): number {
    return this.temperature;
  }

  /**
   * Get current humidity
   */
  getHumidity(): number {
    return this.humidity;
  }

  /**
   * Get heat index (feels like temperature)
   */
  getHeatIndex(): number {
    // Rothfusz regression equation
    const T = this.temperature * 9 / 5 + 32; // Convert to Fahrenheit
    const RH = this.humidity;

    if (T < 80) {
      return this.temperature; // Heat index only valid above 80°F
    }

    const HI = -42.379 +
      2.04901523 * T +
      10.14333127 * RH -
      0.22475541 * T * RH -
      0.00683783 * T * T -
      0.05481717 * RH * RH +
      0.00122874 * T * T * RH +
      0.00085282 * T * RH * RH -
      0.00000199 * T * T * RH * RH;

    return (HI - 32) * 5 / 9; // Convert back to Celsius
  }

  /**
   * Set environmental conditions (for testing)
   */
  setEnvironment(temperature: number, humidity: number): void {
    this.environmentTemp = temperature;
    this.environmentHumidity = Math.max(0, Math.min(100, humidity));
  }

  /**
   * Get sensor state
   */
  getState(): ComponentState {
    return {
      ...this.state,
      customData: {
        ...this.state.customData,
        temperature: this.temperature,
        humidity: this.humidity,
        heatIndex: this.getHeatIndex(),
        dhtType: this.dhtType
      }
    };
  }

  /**
   * Reset sensor
   */
  reset(): void {
    this.temperature = 20.0;
    this.humidity = 50.0;
    this.lastReadingTime = 0;
    this.state = this.getInitialState();
  }
}
