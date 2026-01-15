/**
 * ESP32Board - Simulated ESP32 microcontroller with WiFi and Bluetooth
 *
 * Full simulation of ESP32 with dual-core Xtensa processor,
 * WiFi, Bluetooth, and extensive I/O capabilities
 */

import { SimulatedComponent, ComponentState } from '@superinstance/simulation-core';
import { Pin, PinMode, PinType } from '@superinstance/simulation-core';

/**
 * ESP32 pin modes
 */
export enum ESP32PinMode {
  INPUT = 'input',
  OUTPUT = 'output',
  INPUT_PULLUP = 'input_pullup',
  INPUT_PULLDOWN = 'input_pulldown',
  OUTPUT_OPENDRAIN = 'output_opendrain',
  ANALOG = 'analog',
  PWM = 'pwm'
}

/**
 * WiFi status
 */
export enum WiFiStatus {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  ERROR = 'error'
}

/**
 * Bluetooth status
 */
export enum BLEStatus {
  OFF = 'off',
  ADVERTISING = 'advertising',
  CONNECTED = 'connected',
  ERROR = 'error'
}

/**
 * ESP32 Board
 */
export class ESP32Board extends SimulatedComponent {
  private firmware: string;
  private wifiStatus: WiFiStatus;
  private wifiSSID: string;
  private wifiIP: string;
  private wifiSignal: number;
  private bleStatus: BLEStatus;
  private bleDeviceName: string;
  private cpuTemperature: number;
  private heapSize: number;
  private freeHeap: number;
  private deepSleepEnabled: boolean;
  private lightSleepEnabled: boolean;

  constructor(id: string, name: string = 'ESP32') {
    super(id, name, 'esp32', {
      manufacturer: 'Espressif',
      version: 'ESP32-WROOM-32',
      datasheet: 'https://www.espressif.com/sites/default/files/documentation/esp32-wroom-32_datasheet_en.pdf'
    });

    this.firmware = '';
    this.wifiStatus = WiFiStatus.DISCONNECTED;
    this.wifiSSID = '';
    this.wifiIP = '';
    this.wifiSignal = 0;
    this.bleStatus = BLEStatus.OFF;
    this.bleDeviceName = 'ESP32';
    this.cpuTemperature = 25.0;
    this.heapSize = 520000; // 520KB total heap
    this.freeHeap = 520000;
    this.deepSleepEnabled = false;
    this.lightSleepEnabled = false;

    this.initializePins();
  }

  /**
   * Initialize ESP32 pins
   */
  private initializePins(): void {
    // Strapping pins
    this.addPin(new Pin('GPIO0', 'GPIO0', 0, PinType.DIGITAL, this.id, { interrupt: true, pullup: true }));
    this.addPin(new Pin('GPIO2', 'GPIO2', 2, PinType.DIGITAL, this.id, { pullup: true }));
    this.addPin(new Pin('GPIO12', 'GPIO12', 12, PinType.DIGITAL, this.id, { pulldown: true }));
    this.addPin(new Pin('GPIO15', 'GPIO15', 15, PinType.DIGITAL, this.id, { pulldown: true }));

    // Digital I/O pins
    for (let i = 1; i <= 39; i++) {
      if ([0, 2, 12, 15].includes(i)) continue; // Already added

      const capabilities: any = {
        interrupt: true,
        pwm: [6, 7, 8, 9, 10, 11, 16, 17, 18, 19, 20, 21, 22, 23].includes(i)
      };

      if ([34, 35, 36, 39].includes(i)) {
        // Input only pins
        capabilities.inputOnly = true;
      }

      this.addPin(new Pin(`GPIO${i}`, `GPIO${i}`, i, PinType.DIGITAL, this.id, capabilities));
    }

    // Analog input pins (ADC1)
    this.addPin(new Pin('ADC1_CH0', 'ADC1_CH0', 36, PinType.ANALOG, this.id));
    this.addPin(new Pin('ADC1_CH1', 'ADC1_CH1', 37, PinType.ANALOG, this.id));
    this.addPin(new Pin('ADC1_CH2', 'ADC1_CH2', 38, PinType.ANALOG, this.id));
    this.addPin(new Pin('ADC1_CH3', 'ADC1_CH3', 39, PinType.ANALOG, this.id));
    this.addPin(new Pin('ADC1_CH4', 'ADC1_CH4', 32, PinType.ANALOG, this.id));
    this.addPin(new Pin('ADC1_CH5', 'ADC1_CH5', 33, PinType.ANALOG, this.id));
    this.addPin(new Pin('ADC1_CH6', 'ADC1_CH6', 34, PinType.ANALOG, this.id));
    this.addPin(new Pin('ADC1_CH7', 'ADC1_CH7', 35, PinType.ANALOG, this.id));

    // Analog output pins (DAC)
    this.addPin(new Pin('DAC1', 'DAC1', 25, PinType.ANALOG, this.id));
    this.addPin(new Pin('DAC2', 'DAC2', 26, PinType.ANALOG, this.id));

    // Touch pins
    for (let i = 0; i <= 9; i++) {
      this.addPin(new Pin(`TOUCH${i}`, `TOUCH${i}`, i, PinType.ANALOG, this.id));
    }

    // I2C
    this.addPin(new Pin('SDA', 'SDA', 21, PinType.SDA, this.id));
    this.addPin(new Pin('SCL', 'SCL', 22, PinType.SCL, this.id));

    // SPI
    this.addPin(new Pin('MOSI', 'MOSI', 23, PinType.MOSI, this.id));
    this.addPin(new Pin('MISO', 'MISO', 19, PinType.MISO, this.id));
    this.addPin(new Pin('SCK', 'SCK', 18, PinType.SCK, this.id));
    this.addPin(new Pin('CS', 'CS', 5, PinType.DIGITAL, this.id));

    // UART
    this.addPin(new Pin('TX0', 'TX0', 1, PinType.TX, this.id));
    this.addPin(new Pin('RX0', 'RX0', 3, PinType.RX, this.id));
    this.addPin(new Pin('TX1', 'TX1', 10, PinType.TX, this.id));
    this.addPin(new Pin('RX1', 'RX1', 11, PinType.RX, this.id));

    // PWM pins
    for (let i = 0; i <= 16; i++) {
      this.addPin(new Pin(`PWM${i}`, `PWM${i}`, i, PinType.DIGITAL, this.id, { pwm: true }));
    }

    // Power pins
    this.addPin(new Pin('VIN', 'VIN', -1, PinType.POWER, this.id));
    this.addPin('3V3', new Pin('3V3', '3V3', -1, PinType.POWER, this.id));
    this.addPin(new Pin('GND', 'GND', -1, PinType.GROUND, this.id));
    this.addPin(new Pin('EN', 'EN', -1, PinType.DIGITAL, this.id));
  }

  /**
   * Update ESP32 state
   */
  update(deltaTime: number): void {
    if (!this.state.enabled) {
      return;
    }

    // Execute firmware if loaded
    if (this.firmware) {
      this.executeFirmware();
    }

    // Simulate CPU temperature
    this.simulateTemperature(deltaTime);

    // Simulate heap usage
    this.simulateHeap(deltaTime);

    // Update WiFi signal
    this.simulateWiFi(deltaTime);
  }

  /**
   * Execute loaded firmware
   */
  private executeFirmware(): void {
    // This would execute the loaded MicroPython/C++ code
    // For now, it's a placeholder
  }

  /**
   * Simulate CPU temperature
   */
  private simulateTemperature(deltaTime: number): void {
    // Temperature slowly drifts
    const ambientTemp = 25.0;
    const heatGeneration = 2.0; // Degrees under load
    const coolingRate = 0.1;

    const targetTemp = ambientTemp + heatGeneration;
    this.cpuTemperature += (targetTemp - this.cpuTemperature) * coolingRate * deltaTime;
  }

  /**
   * Simulate heap usage
   */
  private simulateHeap(deltaTime: number): void {
    // Random allocation/deallocation simulation
    if (Math.random() < 0.01) {
      const allocation = Math.floor(Math.random() * 1000) - 500;
      this.freeHeap = Math.max(0, Math.min(this.heapSize, this.freeHeap - allocation));
    }
  }

  /**
   * Simulate WiFi connection
   */
  private simulateWiFi(deltaTime: number): void {
    if (this.wifiStatus === WiFiStatus.CONNECTED) {
      // Signal fluctuates slightly
      this.wifiSignal += (Math.random() - 0.5) * 5;
      this.wifiSignal = Math.max(-100, Math.min(-30, this.wifiSignal));
    }
  }

  /**
   * Load firmware (MicroPython or C++)
   */
  loadFirmware(code: string): void {
    this.firmware = code;
    this.emit('firmwareLoaded', code);
  }

  /**
   * Connect to WiFi
   */
  connectWiFi(ssid: string, password: string): void {
    this.wifiSSID = ssid;
    this.wifiStatus = WiFiStatus.CONNECTING;

    // Simulate connection delay
    setTimeout(() => {
      // Simulate connection success/failure
      const success = Math.random() > 0.1; // 90% success rate

      if (success) {
        this.wifiStatus = WiFiStatus.CONNECTED;
        this.wifiIP = '192.168.1.' + Math.floor(Math.random() * 254 + 1);
        this.wifiSignal = -50 - Math.random() * 20;
        this.emit('wifiConnected', { ssid, ip: this.wifiIP });
      } else {
        this.wifiStatus = WiFiStatus.ERROR;
        this.emit('wifiError', { ssid, error: 'Connection failed' });
      }
    }, 2000);
  }

  /**
   * Disconnect WiFi
   */
  disconnectWiFi(): void {
    this.wifiStatus = WiFiStatus.DISCONNECTED;
    this.wifiIP = '';
    this.wifiSignal = 0;
    this.emit('wifiDisconnected');
  }

  /**
   * Start BLE advertising
   */
  startBLEAdvertising(deviceName: string): void {
    this.bleDeviceName = deviceName;
    this.bleStatus = BLEStatus.ADVERTISING;
    this.emit('bleAdvertising', { deviceName });
  }

  /**
   * Stop BLE advertising
   */
  stopBLEAdvertising(): void {
    this.bleStatus = BLEStatus.OFF;
    this.emit('bleStopped');
  }

  /**
   * Enter deep sleep
   */
  deepSleep(microseconds: number): void {
    this.deepSleepEnabled = true;
    this.emit('deepSleep', { microseconds });
  }

  /**
   * Enter light sleep
   */
  lightSleep(microseconds: number): void {
    this.lightSleepEnabled = true;
    this.emit('lightSleep', { microseconds });
  }

  /**
   * Wake from sleep
   */
  wakeFromSleep(): void {
    this.deepSleepEnabled = false;
    this.lightSleepEnabled = false;
    this.emit('wokeFromSleep');
  }

  /**
   * Read digital pin
   */
  digitalRead(pin: number): number {
    const pinName = `GPIO${pin}`;
    return this.readPin(pinName);
  }

  /**
   * Write digital pin
   */
  digitalWrite(pin: number, value: number): void {
    const pinName = `GPIO${pin}`;
    this.writePin(pinName, value);
  }

  /**
   * Read analog pin
   */
  analogRead(pin: number): number {
    const pinName = `ADC1_CH${pin}`;
    return this.readPin(pinName);
  }

  /**
   * Write analog/PWM pin
   */
  analogWrite(pin: number, value: number): void {
    const pinName = `GPIO${pin}`;
    this.writePin(pinName, value);
  }

  /**
   * Set pin mode
   */
  pinMode(pin: number, mode: ESP32PinMode): void {
    const pinName = `GPIO${pin}`;
    const pinMode = mode === ESP32PinMode.INPUT ? PinMode.INPUT :
                    mode === ESP32PinMode.OUTPUT ? PinMode.OUTPUT :
                    mode === ESP32PinMode.INPUT_PULLUP ? PinMode.INPUT_PULLUP :
                    mode === ESP32PinMode.INPUT_PULLDOWN ? PinMode.INPUT_PULLDOWN :
                    mode === ESP32PinMode.OUTPUT_OPENDRAIN ? PinMode.OUTPUT_OPENDRAIN :
                    mode === ESP32PinMode.ANALOG ? PinMode.ANALOG : PinMode.PWM;
    this.setPinMode(pinName, pinMode);
  }

  /**
   * Get WiFi status
   */
  getWiFiStatus(): WiFiStatus {
    return this.wifiStatus;
  }

  /**
   * Get WiFi IP address
   */
  getWiFiIP(): string {
    return this.wifiIP;
  }

  /**
   * Get WiFi signal strength
   */
  getWiFiSignal(): number {
    return this.wifiSignal;
  }

  /**
   * Get BLE status
   */
  getBLEStatus(): BLEStatus {
    return this.bleStatus;
  }

  /**
   * Get CPU temperature
   */
  getCPUTemperature(): number {
    return this.cpuTemperature;
  }

  /**
   * Get free heap size
   */
  getFreeHeap(): number {
    return this.freeHeap;
  }

  /**
   * Get board state
   */
  getState(): ComponentState {
    return {
      ...this.state,
      customData: {
        firmware: this.firmware,
        wifi: {
          status: this.wifiStatus,
          ssid: this.wifiSSID,
          ip: this.wifiIP,
          signal: this.wifiSignal
        },
        ble: {
          status: this.bleStatus,
          deviceName: this.bleDeviceName
        },
        cpu: {
          temperature: this.cpuTemperature,
          freeHeap: this.freeHeap,
          totalHeap: this.heapSize
        },
        deepSleep: this.deepSleepEnabled,
        lightSleep: this.lightSleepEnabled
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
    this.wifiStatus = WiFiStatus.DISCONNECTED;
    this.bleStatus = BLEStatus.OFF;
    this.deepSleepEnabled = false;
    this.lightSleepEnabled = false;
    this.emit('reset');
  }
}
