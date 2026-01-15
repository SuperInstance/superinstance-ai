/**
 * Pin - Universal pin system supporting all pin types
 *
 * Handles digital, analog, PWM, and communication pins
 * with realistic noise and signal characteristics
 */

export enum PinMode {
  INPUT,
  OUTPUT,
  INPUT_PULLUP,
  INPUT_PULLDOWN,
  OUTPUT_OPENDRAIN,
  ANALOG,
  PWM
}

export enum PinType {
  DIGITAL,
  ANALOG,
  POWER,
  GROUND,
  TX,
  RX,
  SDA,
  SCL,
  MOSI,
  MISO,
  SCK,
  CS
}

/**
 * Pin class
 */
export class Pin {
  id: string;
  name: string;
  number: number;
  mode: PinMode;
  type: PinType;
  value: number;
  lastChangeTime: number;
  componentId: string;
  capabilities: PinCapabilities;

  constructor(
    id: string,
    name: string,
    number: number,
    type: PinType,
    componentId: string,
    capabilities: PinCapabilities = {}
  ) {
    this.id = id;
    this.name = name;
    this.number = number;
    this.type = type;
    this.componentId = componentId;
    this.mode = PinMode.INPUT;
    this.value = 0;
    this.lastChangeTime = 0;
    this.capabilities = {
      pwm: false,
      interrupt: false,
      pullup: false,
      pulldown: false,
      opendrain: false,
      ...capabilities
    };
  }

  /**
   * Read pin value with noise simulation
   */
  read(): number {
    if (this.mode === PinMode.ANALOG) {
      // Add realistic sensor noise
      return this.value + this.getNoise();
    }
    return this.value;
  }

  /**
   * Write pin value
   */
  write(value: number): void {
    this.value = this.clampValue(value);
    this.lastChangeTime = performance.now();
  }

  /**
   * Clamp value to valid range
   */
  private clampValue(value: number): number {
    if (this.type === PinType.ANALOG) {
      return Math.max(0, Math.min(1023, value)); // 10-bit ADC
    } else if (this.mode === PinMode.PWM) {
      return Math.max(0, Math.min(255, value)); // 8-bit PWM
    } else {
      return Math.max(0, Math.min(1, value)); // Digital
    }
  }

  /**
   * Get realistic noise for analog pins
   */
  private getNoise(): number {
    // Gaussian noise: 95% within ±2 units
    return (Math.random() + Math.random() - 1) * 2;
  }

  /**
   * Check if pin is high
   */
  isHigh(): boolean {
    return this.value > 0.5;
  }

  /**
   * Check if pin is low
   */
  isLow(): boolean {
    return this.value <= 0.5;
  }

  /**
   * Toggle pin value
   */
  toggle(): void {
    this.value = this.value > 0.5 ? 0 : 1;
    this.lastChangeTime = performance.now();
  }

  /**
   * Export pin state
   */
  exportState(): PinState {
    return {
      id: this.id,
      name: this.name,
      number: this.number,
      mode: this.mode,
      type: this.type,
      value: this.value,
      lastChangeTime: this.lastChangeTime,
      componentId: this.componentId
    };
  }

  /**
   * Import pin state
   */
  importState(state: PinState): void {
    this.mode = state.mode;
    this.type = state.type;
    this.value = state.value;
    this.lastChangeTime = state.lastChangeTime;
  }
}

/**
 * Pin capabilities
 */
export interface PinCapabilities {
  pwm?: boolean;
  interrupt?: boolean;
  pullup?: boolean;
  pulldown?: boolean;
  opendrain?: boolean;
}

/**
 * Pin state
 */
export interface PinState {
  id: string;
  name: string;
  number: number;
  mode: PinMode;
  type: PinType;
  value: number;
  lastChangeTime: number;
  componentId: string;
}
