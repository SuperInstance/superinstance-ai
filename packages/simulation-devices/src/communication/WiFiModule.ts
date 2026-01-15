/**
 * WiFiModule - ESP8266 and WiFi communication simulation
 *
 * Simulates WiFi communication with realistic latency,
 * packet loss, and network conditions
 */

import { SimulatedComponent, ComponentState } from '@superinstance/simulation-core';
import { Pin, PinMode, PinType } from '@superinstance/simulation-core';

/**
 * WiFi module types
 */
export enum WiFiModuleType {
  ESP8266 = 'ESP8266',
  ESP32 = 'ESP32',
  NRF24L01 = 'NRF24L01',
  HC05 = 'HC05' // Bluetooth
}

/**
 * Connection status
 */
export enum ConnectionStatus {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  ERROR = 'error'
}

/**
 * Network packet
 */
export interface NetworkPacket {
  source: string;
  destination: string;
  data: any;
  timestamp: number;
  size: number;
}

/**
 * WiFi Module
 */
export class WiFiModule extends SimulatedComponent {
  private moduleType: WiFiModuleType;
  private connectionStatus: ConnectionStatus;
  private connectedSSID: string;
  private ipAddress: string;
  private signalStrength: number;
  private packetBuffer: NetworkPacket[];
  private maxBufferSize: number;
  private latency: number;
  private packetLoss: number;
  private bandwidth: number;
  private lastPacketTime: number;

  constructor(
    id: string,
    name: string = 'ESP8266',
    moduleType: WiFiModuleType = WiFiModuleType.ESP8266
  ) {
    super(id, name, 'wifi-module', {
      manufacturer: 'Espressif',
      version: moduleType,
      datasheet: 'https://www.espressif.com/sites/default/files/documentation/0a-esp8266_datasheet_en.pdf'
    });

    this.moduleType = moduleType;
    this.connectionStatus = ConnectionStatus.DISCONNECTED;
    this.connectedSSID = '';
    this.ipAddress = '';
    this.signalStrength = 0;
    this.packetBuffer = [];
    this.maxBufferSize = 100;
    this.latency = 20; // 20ms default
    this.packetLoss = 0.01; // 1% default
    this.bandwidth = 1000000; // 1 Mbps default
    this.lastPacketTime = 0;

    this.initializePins();
  }

  /**
   * Initialize module pins
   */
  private initializePins(): void {
    if (this.moduleType === WiFiModuleType.ESP8266) {
      // ESP8266 pins
      this.addPin(new Pin('VCC', 'VCC', -1, PinType.POWER, this.id));
      this.addPin(new Pin('GND', 'GND', -1, PinType.GROUND, this.id));
      this.addPin(new Pin('TX', 'TX', 1, PinType.TX, this.id));
      this.addPin(new Pin('RX', 'RX', 3, PinType.RX, this.id));
      this.addPin(new Pin('CH_PD', 'CH_PD', 0, PinType.DIGITAL, this.id));
      this.addPin(new Pin('RST', 'RST', 2, PinType.DIGITAL, this.id));
    } else if (this.moduleType === WiFiModuleType.NRF24L01)) {
      // NRF24L01 pins (SPI)
      this.addPin(new Pin('VCC', 'VCC', -1, PinType.POWER, this.id));
      this.addPin(new Pin('GND', 'GND', -1, PinType.GROUND, this.id));
      this.addPin(new Pin('CE', 'CE', 0, PinType.DIGITAL, this.id));
      this.addPin(new Pin('CSN', 'CSN', 1, PinType.DIGITAL, this.id));
      this.addPin(new Pin('SCK', 'SCK', 2, PinType.SCK, this.id));
      this.addPin(new Pin('MOSI', 'MOSI', 3, PinType.MOSI, this.id));
      this.addPin(new Pin('MISO', 'MISO', 4, PinType.MISO, this.id));
      this.addPin(new Pin('IRQ', 'IRQ', 5, PinType.DIGITAL, this.id));
    }
  }

  /**
   * Update module state
   */
  update(deltaTime: number): void {
    if (!this.state.enabled) {
      return;
    }

    // Process packet buffer
    this.processPackets();

    // Simulate signal fluctuation
    if (this.connectionStatus === ConnectionStatus.CONNECTED) {
      this.simulateSignalFluctuation(deltaTime);
    }
  }

  /**
   * Process packets in buffer
   */
  private processPackets(): void {
    const currentTime = performance.now();

    for (let i = this.packetBuffer.length - 1; i >= 0; i--) {
      const packet = this.packetBuffer[i];

      // Check if packet is ready to be delivered (after latency)
      if (currentTime - packet.timestamp >= this.latency) {
        // Check for packet loss
        if (Math.random() < this.packetLoss) {
          this.packetBuffer.splice(i, 1);
          this.emit('packetLost', packet);
          continue;
        }

        // Deliver packet
        this.emit('packetReceived', packet);
        this.packetBuffer.splice(i, 1);
      }
    }
  }

  /**
   * Simulate signal fluctuation
   */
  private simulateSignalFluctuation(deltaTime: number): void {
    // Signal fluctuates randomly
    this.signalStrength += (Math.random() - 0.5) * 2 * deltaTime;

    // Clamp to valid range
    this.signalStrength = Math.max(-100, Math.min(-30, this.signalStrength));
  }

  /**
   * Connect to WiFi network
   */
  connect(ssid: string, password: string, timeout: number = 10000): Promise<boolean> {
    return new Promise((resolve) => {
      this.connectionStatus = ConnectionStatus.CONNECTING;
      this.connectedSSID = ssid;

      // Simulate connection delay
      const connectionTime = 1000 + Math.random() * 2000;

      setTimeout(() => {
        // Simulate connection success/failure
        const success = Math.random() > 0.1; // 90% success rate

        if (success) {
          this.connectionStatus = ConnectionStatus.CONNECTED;
          this.ipAddress = `192.168.1.${Math.floor(Math.random() * 254 + 1)}`;
          this.signalStrength = -50 - Math.random() * 20;

          this.emit('connected', {
            ssid,
            ip: this.ipAddress,
            signalStrength: this.signalStrength
          });

          resolve(true);
        } else {
          this.connectionStatus = ConnectionStatus.ERROR;

          this.emit('connectionFailed', {
            ssid,
            error: 'Authentication failed'
          });

          resolve(false);
        }
      }, connectionTime);
    });
  }

  /**
   * Disconnect from WiFi
   */
  disconnect(): void {
    this.connectionStatus = ConnectionStatus.DISCONNECTED;
    this.connectedSSID = '';
    this.ipAddress = '';
    this.signalStrength = 0;

    this.emit('disconnected');
  }

  /**
   * Send data packet
   */
  send(destination: string, data: any): boolean {
    if (this.connectionStatus !== ConnectionStatus.CONNECTED) {
      return false;
    }

    // Check buffer size
    if (this.packetBuffer.length >= this.maxBufferSize) {
      this.emit('bufferFull');
      return false;
    }

    // Create packet
    const packet: NetworkPacket = {
      source: this.ipAddress,
      destination,
      data,
      timestamp: performance.now(),
      size: JSON.stringify(data).length
    };

    // Add to buffer
    this.packetBuffer.push(packet);

    this.emit('packetSent', packet);

    return true;
  }

  /**
   * Receive data packet
   */
  receive(): NetworkPacket | null {
    if (this.packetBuffer.length === 0) {
      return null;
    }

    const packet = this.packetBuffer.shift();
    this.lastPacketTime = performance.now();

    return packet || null;
  }

  /**
   * Get connection status
   */
  getConnectionStatus(): ConnectionStatus {
    return this.connectionStatus;
  }

  /**
   * Get IP address
   */
  getIPAddress(): string {
    return this.ipAddress;
  }

  /**
   * Get signal strength
   */
  getSignalStrength(): number {
    return this.signalStrength;
  }

  /**
   * Get latency
   */
  getLatency(): number {
    return this.latency;
  }

  /**
   * Set latency
   */
  setLatency(latency: number): void {
    this.latency = Math.max(0, latency);
  }

  /**
   * Get packet loss rate
   */
  getPacketLoss(): number {
    return this.packetLoss;
  }

  /**
   * Set packet loss rate
   */
  setPacketLoss(loss: number): void {
    this.packetLoss = Math.max(0, Math.min(1, loss));
  }

  /**
   * Get bandwidth
   */
  getBandwidth(): number {
    return this.bandwidth;
  }

  /**
   * Set bandwidth
   */
  setBandwidth(bandwidth: number): void {
    this.bandwidth = Math.max(0, bandwidth);
  }

  /**
   * Get module state
   */
  getState(): ComponentState {
    return {
      ...this.state,
      customData: {
        ...this.state.customData,
        moduleType: this.moduleType,
        connection: {
          status: this.connectionStatus,
          ssid: this.connectedSSID,
          ip: this.ipAddress,
          signalStrength: this.signalStrength
        },
        network: {
          latency: this.latency,
          packetLoss: this.packetLoss,
          bandwidth: this.bandwidth
        },
        buffer: {
          size: this.packetBuffer.length,
          max: this.maxBufferSize
        }
      }
    };
  }

  /**
   * Reset module
   */
  reset(): void {
    this.connectionStatus = ConnectionStatus.DISCONNECTED;
    this.connectedSSID = '';
    this.ipAddress = '';
    this.signalStrength = 0;
    this.packetBuffer = [];
    this.state = this.getInitialState();
    this.emit('reset');
  }
}
