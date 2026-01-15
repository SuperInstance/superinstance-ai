# Simulation Device Library Specifications

**Version**: 1.0.0
**Status**: Design Specification
**Last Updated**: 2026-01-15
**Component**: SuperInstance.AI Simulation System

---

## Executive Summary

This document defines the complete device library for the in-game simulation system - including microcontrollers, sensors, actuators, communication modules, and extension mechanisms for custom devices.

### Device Categories

1. **Microcontrollers** - Arduino, ESP32, Jetson, Raspberry Pi
2. **Sensors** - Distance, temperature, motion, environmental
3. **Actuators** - Motors, servos, steppers, solenoids
4. **Displays** - OLED, LCD, LED matrices
5. **Communication** - WiFi, Bluetooth, LoRa, RFID
6. **Power** - Batteries, regulators, solar panels
7. **Custom** - Extensible plugin system

---

## Table of Contents

1. [Microcontroller Boards](#microcontroller-boards)
2. [Sensor Library](#sensor-library)
3. [Actuator Library](#actuator-library)
4. [Communication Modules](#communication-modules)
5. [Display Devices](#display-devices)
6. [Power Management](#power-management)
7. [Extension System](#extension-system)
8. [Device Validation](#device-validation)
9. [Performance Specifications](#performance-specifications)

---

## 1. Microcontroller Boards

### 1.1 Arduino Family

#### Arduino Uno
```typescript
interface ArduinoUnoSpec {
  // Hardware specifications
  microcontroller: 'ATmega328P';
  operatingVoltage: 5; // Volts
  inputVoltage: 7-12; // Volts
  digitalPins: 14; // D0-D13
  analogPins: 6; // A0-A5
  pwmPins: [3, 5, 6, 9, 10, 11];
  flashMemory: 32; // KB
  sram: 2; // KB
  eeprom: 1; // KB
  clockSpeed: 16; // MHz

  // Pin capabilities
  pinCapabilities: {
    'D0-D1': ['RX', 'TX']; // UART
    'D2-D3': ['INTERRUPT']; // External interrupts
    'D10-D13': ['SPI']; // SPI interface
    'A4-A5': ['I2C']; // I2C (SDA, SCL)
  };

  // Timing specifications
  timing: {
    digitalReadDelay: 0.1; // microseconds
    digitalWriteDelay: 0.1;
    analogReadDelay: 100; // microseconds
    pwmFrequency: 490; // Hz (approx)
  };
}
```

#### Arduino Nano
```typescript
interface ArduinoNanoSpec {
  microcontroller: 'ATmega328P';
  formFactor: 'mini';
  digitalPins: 14;
  analogPins: 8;
  usbCommunication: true; // FTDI or CH340

  // Same capabilities as Uno, smaller form factor
}
```

#### Arduino Mega 2560
```typescript
interface ArduinoMegaSpec {
  microcontroller: 'ATmega2560';
  digitalPins: 54; // D0-D53
  analogPins: 16; // A0-A15
  pwmPins: [2-13, 44-46]; // 15 PWM pins
  flashMemory: 256; // KB
  sram: 8; // KB
  eeprom: 4; // KB

  // Additional hardware serial ports
  serialPorts: 4; // 0: USB, 1-3: hardware serial
}
```

### 1.2 ESP32 Family

#### ESP32 DevKit
```typescript
interface ESP32Spec {
  microcontroller: 'ESP32-WROOM-32';
  operatingVoltage: 3.3;
  inputVoltage: 7-12; // Via voltage regulator
  digitalPins: 30; // GPIO0-GPIO39 (excluding strapping pins)
  analogPins: 18; // 12-bit ADC, 0-3.3V
  pwmPins: 'all'; // All digital pins support PWM
  dacPins: [25, 26]; // 8-bit DAC
  touchPins: [0, 2, 4, 12, 13, 14, 15, 27, 32, 33];

  // Wireless capabilities
  wifi: {
    standards: ['802.11b', '802.11g', '802.11n'];
    frequency: 2.4; // GHz
    modes: ['STA', 'AP', 'STA+AP'];
  };
  bluetooth: {
    classic: true;
    ble: true; // Bluetooth Low Energy
  };

  // Memory
  flashMemory: 4; // MB
  sram: 520; // KB
  psram: 'optional'; // Up to 8MB

  // Timing
  clockSpeed: 240; // MHz (dual core)
  adcResolution: 12; // bits
  adcAttenuation: [0, 2.5, 6]; // dB
}
```

#### ESP8266 (NodeMCU)
```typescript
interface ESP8266Spec {
  microcontroller: 'ESP8266EX';
  digitalPins: 16; // GPIO0-GPIO15
  analogPins: 1; // A0 (10-bit ADC)
  pwmPins: 'all'; // All pins support PWM

  wifi: {
    standards: ['802.11b', '802.11g', '802.11n'];
    frequency: 2.4; // GHz
  };

  flashMemory: 4; // MB
  sram: 160; // KB (80KB instruction, 80KB data)
  clockSpeed: 80; // MHz
}
```

#### ESP32-CAM
```typescript
interface ESP32CAMSpec extends ESP32Spec {
  camera: {
    connector: 'camera connector';
    supportedModules: ['OV2640', 'OV5640', 'OV7670'];
    maxResolution: '1600x1200'; // With OV5640
    formats: ['JPEG', 'BMP', 'Grayscale'];
  };

  sdCard: {
    interface: 'SDIO';
    maxCapacity: '4GB'; // SDHC
  };

  pins: {
    // Camera-specific pins
    cameraPins: {
      XCLK: 0,
      PCLK: 22,
      VSYNC: 25,
      HREF: 23,
      D0-D7: [34, 35, 32, 25, 27, 26, 36, 39]
    }
  };
}
```

### 1.3 NVIDIA Jetson Family

#### Jetson Nano
```typescript
interface JetsonNanoSpec {
  cpu: 'ARM Cortex-A57';
  cpuCores: 4;
  cpuFrequency: 1.43; // GHz
  gpu: 'NVIDIA Maxwell (128 CUDA cores)';
  memory: 4; // GB LPDDR4
  storage: 'microSD (up to 256GB)';

  gpio: {
    digitalPins: 40; // Raspberry Pi compatible header
    pwmPins: 2; // PWM0, PWM1
    uart: 2; // UART0, UART1
    i2c: 1; // I2C1
    spi: 1; // SPI1
    gpioVoltage: 3.3;
  };

  ai: {
    tensorCores: 0;
    fp32Performance: 472; // GFLOPS
    int8Performance: 945; // GFLOPS
  };

  power: {
    mode5W: true; // 5V 4A barrel jack
    mode10W: true; // DC barrel jack
  };

  interfaces: {
    usb: ['4x USB 3.0', 'USB 2.0 micro-B'];
    ethernet: '10/100/1000 BASE-T';
    hdmi: 'HDMI 2.0';
    displayPort: 'DP 1.4';
  };
}
```

#### Jetson TX2
```typescript
interface JetsonTX2Spec {
  cpu: 'ARM Cortex-A57 + Denver 2';
  cpuCores: 6;
  gpu: 'NVIDIA Pascal (256 CUDA cores)';
  memory: 8; // GB
  ai: {
    tensorCores: 0;
    fp32Performance: 1500; // GFLOPS
    int8Performance: 3000; // GFLOPS
  };
}
```

#### Jetson Xavier NX
```typescript
interface JetsonXavierNXSpec {
  cpu: 'ARM Cortex-A78AE';
  cpuCores: 6;
  gpu: 'NVIDIA Turing (384 CUDA cores)';
  memory: 8; // GB
  ai: {
    tensorCores: 48;
    fp32Performance: 30; // TOPS
    int8Performance: 60; // TOPS
  };
}
```

### 1.4 Raspberry Pi Family

#### Raspberry Pi 4
```typescript
interface RaspberryPi4Spec {
  cpu: 'ARM Cortex-A72';
  cpuCores: 4;
  cpuFrequency: 1.5; // GHz
  memory: [2, 4, 8]; // GB options

  gpio: {
    digitalPins: 40;
    pwmPins: 'hardware'; // PWM0, PWM1 (alt functions)
    uart: 2;
    i2c: 3;
    spi: 2;
  };

  interfaces: {
    usb: ['2x USB 3.0', '2x USB 2.0'];
    ethernet: '10/100/1000 BASE-T';
    wifi: '802.11b/g/n/ac';
    bluetooth: 'Bluetooth 5.0 BLE';
    hdmi: '2x micro HDMI (4K60)';
  };

  video: {
    h264: '4K60 decode, 1080p60 encode';
    hevc: '4K60 decode';
  };
}
```

---

## 2. Sensor Library

### 2.1 Distance Sensors

#### HC-SR04 Ultrasonic Sensor
```typescript
interface UltrasonicSensorSpec {
  name: 'HC-SR04';
  type: 'ultrasonic';
  operatingVoltage: 5;
  current: 15; // mA
  measuringRange: [2, 400]; // cm
  accuracy: 3; // mm
  frequency: 40; // kHz
  beamAngle: 15; // degrees

  pins: {
    vcc: '5V';
    trig: 'digital output';
    echo: 'digital input';
    gnd: 'GND'
  };

  timing: {
    triggerPulse: 10; // microseconds
    measurementDelay: 60; // ms between readings
  };

  physics: {
    soundSpeed: 343; // m/s at 20°C
    temperatureCorrection: true; // Adjust for temperature
  };
}
```

#### VL53L0X ToF Laser Rangefinder
```typescript
interface ToFSensorSpec {
  name: 'VL53L0X';
  type: 'time-of-flight';
  operatingVoltage: [2.6, 5.5];
  measuringRange: [0.03, 2.0]; // meters
  accuracy: 5; // percent
  resolution: 1; // mm

  interface: 'I2C';
  i2cAddress: 0x29;

  timing: {
    measurementTime: [20, 33]; // ms (high/low accuracy)
    continuousMode: true;
    singleShotMode: true;
  };
}
```

### 2.2 Environmental Sensors

#### DHT11 Temperature & Humidity
```typescript
interface DHT11Spec {
  name: 'DHT11';
  type: 'digital_temperature_humidity';
  operatingVoltage: [3.5, 5.5];
  measuringRange: {
    temperature: [0, 50]; // Celsius
    humidity: [20, 90]; // Percent RH
  };
  accuracy: {
    temperature: 2; // Celsius
    humidity: 5; // Percent RH
  };
  resolution: {
    temperature: 1; // Celsius
    humidity: 1; // Percent RH
  };

  timing: {
    samplingPeriod: 1000; // ms (once per second max)
    responseTime: 2000; // ms (to reach accuracy)
  };

  communication: 'single-wire digital';
}
```

#### DHT22 (AM2302)
```typescript
interface DHT22Spec extends DHT11Spec {
  name: 'DHT22';
  measuringRange: {
    temperature: [-40, 80]; // Celsius
    humidity: [0, 100]; // Percent RH
  };
  accuracy: {
    temperature: 0.5; // Celsius
    humidity: 3; // Percent RH
  };
  resolution: {
    temperature: 0.1; // Celsius
    humidity: 0.1; // Percent RH
  };
}
```

#### BMP280 Pressure Sensor
```typescript
interface PressureSensorSpec {
  name: 'BMP280';
  type: 'barometric_pressure';
  operatingVoltage: [1.71, 3.6];
  measuringRange: [300, 1100]; // hPa
  accuracy: 1; // hPa (±1m altitude)
  resolution: 0.01; // hPa

  interface: 'I2C/SPI';
  i2cAddress: [0x76, 0x77];

  additionalSensors: ['temperature'];

  timing: {
    measurementTime: {
      ultraLow: 7; // ms
      low: 9;
      standard: 13;
      high: 23;
      ultraHigh: 44;
    };
  };
}
```

### 2.3 Motion Sensors

#### MPU-6050 IMU
```typescript
interface IMUSpec {
  name: 'MPU-6050';
  type: '6DOF_IMU';
  operatingVoltage: [3, 5];
  sensors: {
    accelerometer: {
      ranges: [±2, ±4, ±8, ±16]; // g
      resolution: 16; // bits
      noise: 400; // µg/√Hz
    };
    gyroscope: {
      ranges: [±250, ±500, ±1000, ±2000]; // °/s
      resolution: 16; // bits
      noise: 0.005; // °/s/√Hz
    };
  };

  interface: 'I2C';
  i2cAddress: 0x68;

  additional: {
    temperature: true;
    dmp: true; // Digital Motion Processor
    fifo: 1024; // bytes
  };

  timing: {
    sampleRate: [4, 1000]; // Hz
  };
}
```

#### HCSR501 PIR Motion Sensor
```typescript
interface PIRSensorSpec {
  name: 'HC-SR501';
  type: 'passive_infrared';
  operatingVoltage: [5, 20];
  detectionRange: [3, 7]; // meters
  detectionAngle: 110; // degrees
  delayTime: [5, 200]; // seconds (adjustable)
  triggerMode: ['single', 'repeat'];

  pins: {
    vcc: '5-20V';
    out: 'digital output (3.3V logic)';
    gnd: 'GND'
  };

  timing: {
    blockTime: 2.5; // seconds (output blocking)
    resetTime: 0.5; // seconds
  };
}
```

### 2.4 Light Sensors

#### Photoresistor (LDR)
```typescript
interface PhotoresistorSpec {
  name: 'Photoresistor';
  type: 'analog_light';
  resistance: {
    dark: 1; // Megaohm
    bright: 10; // kilohm
  };
  responseTime: [20, 30]; // ms
  spectralRange: [400, 1000]; // nm (visible + near IR)

  interface: 'analog voltage divider';
  circuit: 'voltage divider with 10K resistor';
}
```

#### TSL2561 Digital Light Sensor
```typescript
interface DigitalLightSensorSpec {
  name: 'TSL2561';
  type: 'digital_light_sensor';
  operatingVoltage: [2.7, 3.6];
  measuringRange: [0.1, 40000]; // lux
  resolution: 16; // bits

  interface: 'I2C';
  i2cAddress: [0x29, 0x39, 0x49];

  channels: {
    infrared: true;
    fullSpectrum: true;
    visible: 'calculated';
  };

  timing: {
    integrationTime: [13.7, 101, 402]; // ms
  };
}
```

---

## 3. Actuator Library

### 3.1 DC Motors

#### Standard DC Motor
```typescript
interface DCMotorSpec {
  type: 'brushed_dc';
  operatingVoltage: [3, 12]; // Volts
  noLoadSpeed: 10000; // RPM (at 12V)
  noLoadCurrent: 250; // mA
  stallCurrent: 2500; // mA
  stallTorque: 20; // g·cm

  specs: {
    ratedVoltage: 6; // Volts
    ratedSpeed: 6000; // RPM
    ratedTorque: 10; // g·cm
  };

  control: 'H-bridge PWM';
  pwmFrequency: [1000, 20000]; // Hz

  physics: {
    inertia: 0.001; // g·cm²
    friction: 0.01;
    efficiency: 0.85; // 85%
  };
}
```

#### N20 Gear Motor
```typescript
interface GearMotorSpec {
  type: 'geared_dc';
  operatingVoltage: [3, 6];
  gearRatio: [30, 50, 100, 200, 300, 500]; // Options
  outputSpeed: [30, 400]; // RPM (depends on ratio)
  outputTorque: [0.5, 5]; // kg·cm (depends on ratio)

  noLoadCurrent: 100; // mA
  stallCurrent: 1500; // mA

  shaft: {
    type: 'D-shaft';
    diameter: 3; // mm
    length: 10; // mm
  };

  mounting: 'M3 screw holes';
}
```

### 3.2 Servo Motors

#### SG90 Micro Servo
```typescript
interface MicroServoSpec {
  name: 'SG90';
  type: 'hobby_servo';
  operatingVoltage: [4.8, 6];
  speed: 0.1; // sec/60° (at 4.8V)
  torque: 1.8; // kg·cm (at 4.8V)
  deadBand: 4; // microseconds

  angleRange: [0, 180]; // degrees
  control: 'PWM (50Hz)';
  pulseWidth: [500, 2400]; // microseconds

  dimensions: {
    length: 22; // mm
    width: 11.5;
    height: 27;
  };

  weight: 9; // grams
}
```

#### MG996R High Torque Servo
```typescript
interface StandardServoSpec {
  name: 'MG996R';
  type: 'high_torque_servo';
  operatingVoltage: [4.8, 7.2];
  speed: [0.2, 0.17]; // sec/60° (at 4.8V/6V)
  torque: [9.4, 11]; // kg·cm (at 4.8V/6V)
  deadBand: 4; // microseconds

  angleRange: [0, 180]; // degrees
  control: 'PWM (50Hz)';
  pulseWidth: [500, 2500]; // microseconds

  gears: 'metal';
  bearings: 2; // ball bearings

  dimensions: {
    length: 40.7;
    width: 19.7;
    height: 36.5;
  };

  weight: 55; // grams
}
```

### 3.3 Stepper Motors

#### 28BYJ-48 Stepper
```typescript
interface StepperSpec {
  name: '28BYJ-48';
  type: 'unipolar_stepper';
  operatingVoltage: 5;
  phases: 4;
  stepsPerRevolution: 2048; // With gear reduction

  specs: {
    ratedVoltage: 5;
    ratedCurrent: 250; // mA per phase
    resistance: 20; // ohms per phase
  };

  speed: {
    max: 15; // RPM
    recommended: 10;
  };

  torque: {
    holding: 34.3; // mN·m
  };

  gears: 'plastic (32:1 reduction)';
}
```

#### NEMA 17 Stepper
```typescript
interface NEMA17Spec {
  name: 'NEMA 17';
  type: 'bipolar_stepper';
  operatingVoltage: [3, 12]; // Depends on driver
  phases: 2;
  stepsPerRevolution: 200; // 1.8° per step

  specs: {
    ratedCurrent: [1.2, 1.7, 2.0]; // A options
    resistance: [1.5, 2.5]; // ohms per phase
    inductance: [2.8, 4.0]; // mH per phase
  };

  torque: {
    holding: [0.4, 0.54]; // N·m options
  };

  dimensions: {
    faceplate: 42.3; // mm square (1.7 inches)
    shaftLength: 24;
    shaftDiameter: 5;
  };

  weight: 280; // grams
}
```

### 3.4 Other Actuators

#### 5V Relay Module
```typescript
interface RelaySpec {
  name: '5V Relay';
  type: 'electromechanical_relay';
  coilVoltage: 5;
  coilCurrent: 70; // mA

  contacts: {
    type: 'SPDT'; // Single Pole Double Throw
    maxVoltage: 250; // VAC or 30VDC
    maxCurrent: 10; // A
  };

  trigger: 'digital output (active low or high)';

  timing: {
    operateTime: 5; // ms
    releaseTime: 5;
  };

  indicators: 'LED (on when relay active)';
}
```

#### Buzzer
```typescript
interface BuzzerSpec {
  name: 'Active Buzzer';
  type: 'piezo_electric';
  operatingVoltage: [3.3, 5];
  current: 30; // mA
  frequency: [2500, 4500]; // Hz

  soundLevel: 85; // dB at 10cm

  control: 'digital output (on/off)';

  alternatives: {
    passive: {
      frequency: 'controlled by PWM (2-5kHz)',
      melody: 'can play melodies'
    }
  };
}
```

---

## 4. Communication Modules

### 4.1 WiFi Modules

#### ESP8266 (as WiFi module)
```typescript
interface WiFiModuleSpec {
  name: 'ESP8266';
  type: 'WiFi_transceiver';
  interface: 'UART (AT commands)';
  baudRate: [9600, 115200];
  wifiStandards: ['802.11b', '802.11g', '802.11n'];
  frequency: 2.4; // GHz

  modes: ['STA', 'AP', 'STA+AP'];

  security: ['WEP', 'WPA', 'WPA2'];

  power: {
    txPower: 20; // dBm
    current: {
      transmit: 170; // mA
      receive: 60;
      sleep: 0.5;
    };
  };
}
```

### 4.2 Bluetooth Modules

#### HC-05
```typescript
interface BluetoothClassicSpec {
  name: 'HC-05';
  type: 'bluetooth_classic';
  operatingVoltage: [3.3, 6];
  interface: 'UART';
  baudRate: [9600, 1382400];
  bluetoothVersion: '2.0 + EDR';

  profiles: ['SPP'];

  range: 10; // meters (class 2)

  power: {
    current: {
      transmit: 40; // mA
      receive: 20;
      sleep: 2;
    };
  };

  modes: ['master', 'slave', 'loopback'];
}
```

#### HM-10 (BLE)
```typescript
interface BLEModuleSpec {
  name: 'HM-10';
  type: 'bluetooth_low_energy';
  operatingVoltage: [2, 3.6];
  interface: 'UART';
  baudRate: [9600, 115200];
  bluetoothVersion: '4.0';

  profiles: ['BLE'];

  range: 50; // meters (line of sight)

  power: {
    txPower: [-23, 6]; // dBm (adjustable)
    current: {
      transmit: 10; // mA
      receive: 10;
      sleep: 0.5;
    };
  };
}
```

### 4.3 LoRa Modules

#### SX1278
```typescript
interface LoRaSpec {
  name: 'SX1278';
  type: 'LoRa_transceiver';
  operatingVoltage: [1.8, 3.7];
  interface: 'SPI';
  frequency: [410, 525]; // MHz

  range: [2000, 15000]; // meters (line of sight)

  dataRate: [18, 300]; // kbps

  power: {
    txPower: [-4, 20]; // dBm
    current: {
      transmit: 120; // mA
      receive: 12;
      sleep: 0.2;
    };
  };

  features: [
    'spreading_factor_6_12',
    'bandwidth_7_500kHz',
    'CRC',
    'forward_error_correction'
  ];
}
```

### 4.4 RFID Modules

#### RC522 (13.56 MHz)
```typescript
interface RFIDSpec {
  name: 'RC522';
  type: 'RFID_reader';
  operatingVoltage: [2.5, 3.3];
  interface: 'SPI';
  frequency: 13.56; // MHz

  supportedTags: [
    'MIFARE_1K',
    'MIFARE_4K',
    'MIFARE_ULTRALIGHT'
  ];

  readRange: 5; // cm

  communication: {
    speed: [106, 212, 424, 848]; // kbps
    protocol: 'ISO14443A/MIFARE'
  };

  current: {
    read: 15; // mA
    standby: 10;
    sleep: 1;
  };
}
```

---

## 5. Display Devices

### 5.1 OLED Displays

#### SSD1306 128x64 OLED
```typescript
interface OLEDDisplaySpec {
  name: 'SSD1306';
  type: 'OLED_display';
  interface: 'I2C/SPI';
  i2cAddress: [0x3C, 0x3D];
  resolution: {
    width: 128;
    height: 64;
  };
  pixelSize: 0.96; // inches (diagonal)
  pixelPitch: 0.17; // mm

  colors: ['monochrome', 'blue', 'white'];

  viewingAngle: 160; // degrees

  contrast: 10000; // 1

  power: {
    voltage: [3, 5];
    current: 20; // mA (typical)
  };

  controller: 'SSD1306';
  framebuffer: 1024; // bytes (128x64 / 8)
}
```

### 5.2 LCD Displays

#### 1602 LCD (Character)
```typescript
interface LCDCharacterSpec {
  name: '1602';
  type: 'character_LCD';
  interface: 'parallel';
  resolution: {
    characters: 16; // per line
    lines: 2;
  };
  characterSize: {
    width: 5; // pixels
    height: 8; // pixels
  };

  backlight: 'LED';

  controller: 'HD44780';

  interface: {
    parallel: 6; // data pins + RS + E
    i2c: 'I2C backpack adapter';
  };

  power: {
    voltage: 5;
    current: {
      module: 2; // mA
      backlight: 80;
    };
  };
}
```

---

## 6. Power Management

### 6.1 Battery Types

#### Li-Ion 18650
```typescript
interface BatterySpec {
  name: '18650';
  type: 'lithium_ion';
  nominalVoltage: 3.7; // V
  capacity: [1200, 3500]; // mAh
  dischargeCurrent: [0.5, 20]; // C (depending on cell)

  voltageRange: [3.0, 4.2]; // V

  protection: 'needs_protection_circuit';

  weight: 48; // grams
  dimensions: {
    diameter: 18;
    length: 65;
  };
}
```

#### LiPo Battery
```typescript
interface LiPoSpec {
  name: 'LiPo';
  type: 'lithium_polymer';
  cells: [1, 2, 3, 4]; // 1S-4S
  cellVoltage: 3.7; // V nominal
  capacity: [100, 5000]; // mAh

  dischargeRate: [10, 100]; // C

  voltageRange: {
    perCell: [3.0, 4.2];
    total: 'cells × 3.7V'
  };

  connector: 'JST-XH or XT60';

  protection: 'needs_balancing_circuit';
}
```

### 6.2 Voltage Regulators

#### LM7805 Linear Regulator
```typescript
interface LinearRegulatorSpec {
  name: 'LM7805';
  type: 'linear_voltage_regulator';
  inputVoltage: [7, 35]; // V
  outputVoltage: 5; // V ±0.2V
  maxCurrent: 1500; // mA

  dropoutVoltage: 2; // V (minimum input-output difference)

  efficiency: 50; // percent (at 5V output, 7V input)

  thermal: {
    thermalResistance: 50; // °C/W
    maxJunctionTemp: 125; // °C
    needsHeatsink: 'for >500mA';
  };
}
```

#### MP1584 Buck Converter
```typescript
interface BuckConverterSpec {
  name: 'MP1584';
  type: 'switching_buck_converter';
  inputVoltage: [4.5, 28]; // V
  outputVoltage: [0.8, 20]; // V (adjustable)
  maxCurrent: 3000; // mA

  switchingFrequency: 1500; // kHz

  efficiency: 95; // percent (typical)

  output: {
    ripple: 30; // mV pk-pk
    loadRegulation: 1; // percent
  };
}
```

### 6.3 Solar Panels

#### 5V 1W Solar Panel
```typescript
interface SolarPanelSpec {
  name: '5V_1W';
  type: 'solar_panel';
  openCircuitVoltage: 6; // V
  shortCircuitCurrent: 200; // mA
  maxPower: 1; // W
  maxPowerVoltage: 5; // V
  maxPowerCurrent: 200; // mA

  dimensions: {
    width: 70;
    length: 120;
    thickness: 3;
  };

  efficiency: 18; // percent

  requirements: 'needs_charging_controller';
}
```

---

## 7. Extension System

### 7.1 Custom Device Plugin Interface

```typescript
/**
 * Base interface for all device plugins
 */
interface DevicePlugin {
  metadata: {
    name: string;
    version: string;
    author: string;
    description: string;
  };

  /**
   * Validate device configuration
   */
  validate(config: any): ValidationResult;

  /**
   * Create device instance
   */
  create(config: any, context: SimulationContext): SimulatedDevice;

  /**
   * Generate code for target platform
   */
  generateCode(config: any, platform: Platform): GeneratedCode;

  /**
   * Get device documentation
   */
  getDocumentation(): DeviceDocumentation;
}

/**
 * Example: Custom sensor plugin
 */
class CustomSensorPlugin implements DevicePlugin {
  metadata = {
    name: 'custom_color_sensor',
    version: '1.0.0',
    author: 'Your Name',
    description: 'Custom RGB color sensor'
  };

  validate(config: any): ValidationResult {
    if (!config.i2cAddress) {
      return { valid: false, errors: ['Missing i2cAddress'] };
    }
    if (config.i2cAddress < 0x08 || config.i2cAddress > 0x77) {
      return { valid: false, errors: ['Invalid I2C address'] };
    }
    return { valid: true };
  }

  create(config: any, context: SimulationContext): SimulatedDevice {
    return new CustomColorSensor(
      config.i2cAddress,
      context.environment
    );
  }

  generateCode(config: any, platform: Platform): GeneratedCode {
    return {
      main: this.generateArduinoCode(config),
      files: []
    };
  }

  private generateArduinoCode(config: string): string {
    return `
#include <Wire.h>
#define COLOR_SENSOR_ADDR 0x${config.i2cAddress.toString(16)}

void setup() {
  Wire.begin();
  Serial.begin(9600);
}

void loop() {
  Wire.beginTransmission(COLOR_SENSOR_ADDR);
  Wire.write(0x03); // Read color register
  Wire.endTransmission();

  Wire.requestFrom(COLOR_SENSOR_ADDR, 3);
  if (Wire.available() >= 3) {
    int r = Wire.read();
    int g = Wire.read();
    int b = Wire.read();

    Serial.print("R: "); Serial.print(r);
    Serial.print(" G: "); Serial.print(g);
    Serial.print(" B: "); Serial.println(b);
  }

  delay(100);
}
`;
  }
}
```

### 7.2 Device Registration System

```typescript
/**
 * Device library registry
 */
class DeviceLibrary {
  private devices: Map<string, DevicePlugin>;

  /**
   * Register built-in device
   */
  registerDevice(plugin: DevicePlugin): void {
    this.devices.set(plugin.metadata.name, plugin);
  }

  /**
   * Get device by name
   */
  getDevice(name: string): DevicePlugin | undefined {
    return this.devices.get(name);
  }

  /**
   * List all available devices
   */
  listDevices(): DeviceMetadata[] {
    return Array.from(this.devices.values())
      .map(plugin => plugin.metadata);
  }

  /**
   * Search devices by capability
   */
  searchByCapability(capability: string): DevicePlugin[] {
    return Array.from(this.devices.values())
      .filter(plugin =>
        plugin.metadata.description.includes(capability)
      );
  }
}

/**
 * Initialize library with built-in devices
 */
function initializeLibrary(): DeviceLibrary {
  const library = new DeviceLibrary();

  // Microcontrollers
  library.registerDevice(new ArduinoUnoPlugin());
  library.registerDevice(new ESP32Plugin());
  library.registerDevice(new JetsonNanoPlugin());

  // Sensors
  library.registerDevice(new UltrasonicSensorPlugin());
  library.registerDevice(new DHTSensorPlugin());
  library.registerDevice(new IMUSensorPlugin());

  // Actuators
  library.registerDevice(new DCMotorPlugin());
  library.registerDevice(new ServoPlugin());
  library.registerDevice(new StepperPlugin());

  // Communication
  library.registerDevice(new WiFiModulePlugin());
  library.registerDevice(new BluetoothModulePlugin());

  return library;
}
```

---

## 8. Device Validation

### 8.1 Configuration Validation

```typescript
/**
 * Validate device configuration
 */
interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

class DeviceValidator {
  /**
   * Validate complete circuit configuration
   */
  validateCircuit(config: CircuitConfig): ValidationResult {
    const result: ValidationResult = {
      valid: true,
      errors: [],
      warnings: []
    };

    // Check for power conflicts
    const powerConflicts = this.checkPowerConflicts(config);
    if (powerConflicts.length > 0) {
      result.errors.push(...powerConflicts);
      result.valid = false;
    }

    // Check for pin conflicts
    const pinConflicts = this.checkPinConflicts(config);
    if (pinConflicts.length > 0) {
      result.errors.push(...pinConflicts);
      result.valid = false;
    }

    // Check for signal compatibility
    const signalWarnings = this.checkSignalCompatibility(config);
    result.warnings.push(...signalWarnings);

    // Check power budget
    const powerWarnings = this.checkPowerBudget(config);
    result.warnings.push(...powerWarnings);

    return result;
  }

  /**
   * Check for power conflicts
   */
  private checkPowerConflicts(config: CircuitConfig): string[] {
    const errors: string[] = [];
    const powerPins = config.connections.filter(c =>
      c.to.type === 'power' || c.to.type === 'ground'
    );

    for (const connection of powerPins) {
      if (connection.from.voltage !== connection.to.voltage) {
        errors.push(
          `Voltage mismatch: ${connection.from.name} (${connection.from.voltage}V) ` +
          `connected to ${connection.to.name} (${connection.to.voltage}V)`
        );
      }
    }

    return errors;
  }

  /**
   * Check power budget
   */
  private checkPowerBudget(config: CircuitConfig): string[] {
    const warnings: string[] = [];
    let totalCurrent = 0;

    for (const device of config.devices) {
      totalCurrent += device.specs.current.max;
    }

    const supply = config.powerSupply;
    if (totalCurrent > supply.currentCapacity * 0.9) {
      warnings.push(
        `High current draw: ${totalCurrent}mA / ${supply.currentCapacity}mA ` +
        `(90% capacity)`
      );
    }

    return warnings;
  }
}
```

---

## 9. Performance Specifications

### 9.1 Device Timing Accuracy

| Device Type | Update Rate | Accuracy | Latency |
|-------------|-------------|----------|---------|
| Digital Pin | Real-time | ±0.1ms | <1ms |
| Analog Pin | 10kHz | ±0.5% | 100µs |
| Ultrasonic | 20Hz | ±3mm | 50ms |
| IMU | 100Hz | ±1° | 10ms |
| Servo | 60Hz | ±1° | 16ms |
| Stepper | 1kHz | ±1 step | 1ms |

### 9.2 Memory Usage Per Device

| Device Type | Memory | Notes |
|-------------|--------|-------|
| Arduino Board | 2KB | Simulated SRAM |
| ESP32 | 520KB | Simulated SRAM |
| Simple Sensor | 100B | State + calibration |
| IMU | 1KB | FIFO buffer |
| Display | 2KB | Framebuffer |
| Camera | 5MB | Image buffer |

### 9.3 Simulation Performance

| Metric | Target | Notes |
|--------|--------|-------|
| Max Devices | 500 | With optimization |
| Max Pins | 2000 | Across all devices |
| Update Frequency | 60Hz | Real-time physics |
| Signal Propagation | <1ms | Per wire |
| Code Generation | <5s | Complex projects |

---

## Appendix A: Quick Reference

### Common Pin Configurations

```
Arduino Uno:
- Digital: D0-D13 (D0/D1 = UART, D13 = LED)
- PWM: D3, D5, D6, D9, D10, D11
- Analog: A0-A5 (can be used as D14-D19)
- I2C: A4 (SDA), A5 (SCL)
- SPI: D10 (SS), D11 (MOSI), D12 (MISO), D13 (SCK)

ESP32:
- GPIO: 0-39 (avoid strapping pins)
- ADC: 12-bit, 0-3.3V
- DAC: GPIO25, GPIO26 (8-bit, 0-3.3V)
- PWM: All pins
- I2C: Custom (default: SDA=21, SCL=22)
- SPI: Custom (default: MOSI=23, MISO=19, SCK=18, CS=5)
- UART: 3 hardware serial ports
```

---

## Appendix B: Troubleshooting Guide

### Common Issues

**Issue**: Servo jittering
**Cause**: Power supply insufficient
**Fix**: Use external 5V supply, decouple with capacitor

**Issue**: Sensor readings noisy
**Cause**: Electrical interference
**Fix**: Add decoupling capacitor, use shielded cable

**Issue**: WiFi connection unstable
**Cause**: Power brownout during transmission
**Fix**: Add bulk capacitor, use proper antenna

**Issue**: Stepper missing steps
**Cause**: Acceleration too fast
**Fix**: Reduce acceleration, check current limit

---

**Document Status**: ✅ Complete
**Dependencies**: IN_GAME_SIMULATION_ARCHITECTURE.md
**Next Steps**: Implement function-first workflow documentation
**Version History**:
- 1.0.0 (2026-01-15): Initial device library specification
