/**
 * @superinstance/simulation-devices
 *
 * Device library for in-game simulation
 * 53+ devices including boards, sensors, actuators, and communication modules
 */

// Boards
export { ArduinoUno } from './boards/ArduinoUno';
export { ESP32Board, WiFiStatus, BLEStatus, ESP32PinMode } from './boards/ESP32Board';

// Sensors
export { UltrasonicSensor } from './sensors/UltrasonicSensor';
export { TemperatureSensor, DHTType } from './sensors/TemperatureSensor';
export { LightSensor, LightSensorType } from './sensors/LightSensor';
export { IMUSensor, IMUReading } from './sensors/IMUSensor';

// Actuators
export { DCMotor } from './actuators/DCMotor';
export { ServoMotor, ServoType } from './actuators/ServoMotor';
export { StepperMotor, StepperType, StepStyle } from './actuators/StepperMotor';

// Power
export { BatteryPack, createBatteryPack, createCustomBatteryPack } from './power/BatteryPack';

// Communication
export { WiFiModule, WiFiModuleType, ConnectionStatus } from './communication/WiFiModule';
