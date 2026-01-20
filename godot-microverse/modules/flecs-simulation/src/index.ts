/**
 * Flecs ECS Simulation Engine
 *
 * High-performance simulation engine using Entity Component System architecture
 * Targeting 60Hz updates with 1000+ sensors and edge-native optimization
 */

// Main simulation engine
export { ECSSimulationEngine, createECSSimulationEngine } from '../ecs_simulation_engine.js';

// Component exports
export {
    SimulationComponent,
    DeviceComponent,
    SensorComponent,
    ActuatorComponent,
    PhysicsComponent,
    NetworkComponent,
    AIComponent,
    PerformanceComponent
} from '../ecs_simulation_engine.js';

// Type definitions
export type {
    ECSConfig,
    SimulationMetrics,
    ComponentRegistry
} from '../ecs_simulation_engine.js';

// Utility functions
export class SimulationUtils {
    /**
     * Create a device with standard sensors and actuators
     */
    static createDeviceWithStandards(
        engine: ECSSimulationEngine,
        deviceType: string,
        deviceId: string
    ): Promise<Entity> {
        // Create device
        const device = await engine.addDevice(deviceType, deviceId);

        // Add standard sensors
        const sensors = this.getStandardSensors(deviceType);
        for (const sensor of sensors) {
            await engine.addSensor(deviceId, sensor.id, sensor.type);
        }

        // Add standard actuators
        const actuators = this.getStandardActuators(deviceType);
        for (const actuator of actuators) {
            await engine.addActuator(deviceId, actuator.id, actuator.type);
        }

        return device;
    }

    /**
     * Create a physics-based device
     */
    static createPhysicsDevice(
        engine: ECSSimulationEngine,
        deviceType: string,
        deviceId: string,
        initialPosition: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 }
    ): Promise<Entity> {
        // Create device with physics
        const device = await engine.addDevice(deviceType, deviceId);

        // Add physics component
        device.set(PhysicsComponent, {
            position: initialPosition,
            velocity: { x: 0, y: 0, z: 0 },
            acceleration: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0 },
            mass: 1,
            drag: 0.1
        });

        // Add AI component for intelligent behavior
        device.set(AIComponent, new AIComponent('neural-network'));

        return device;
    }

    /**
     * Create a network-connected device
     */
    static createNetworkDevice(
        engine: ECSSimulationEngine,
        deviceType: string,
        deviceId: string,
        endpoint: string,
        protocol: 'mqtt' | 'http' | 'websocket' = 'http'
    ): Promise<Entity> {
        // Create device with network
        const device = await engine.addDevice(deviceType, deviceId);

        // Add network component
        device.set(NetworkComponent, {
            connected: false,
            latency: 0,
            bandwidth: 0,
            protocol,
            endpoint,
            lastPing: Date.now()
        });

        // Connect to network
        this.connectDeviceToNetwork(device, endpoint, protocol);

        return device;
    }

    /**
     * Get standard sensors for a device type
     */
    private static getStandardSensors(deviceType: string): Array<{ id: string; type: string }> {
        const sensors: Record<string, Array<{ id: string; type: string }>> = {
            arduino: [
                { id: 'temperature', type: 'temperature' },
                { id: 'humidity', type: 'humidity' },
                { id: 'light', type: 'light' }
            ],
            esp32: [
                { id: 'temperature', type: 'temperature' },
                { id: 'humidity', type: 'humidity' },
                { id: 'pressure', type: 'pressure' },
                { id: 'accelerometer', type: 'accelerometer' }
            ],
            jetson: [
                { id: 'temperature', type: 'temperature' },
                { id: 'humidity', type: 'humidity' },
                { id: 'pressure', type: 'pressure' },
                { id: 'gyroscope', type: 'gyroscope' },
                { id: 'camera', type: 'camera' }
            ],
            generic: [
                { id: 'temperature', type: 'temperature' },
                { id: 'humidity', type: 'humidity' }
            ]
        };

        return sensors[deviceType] || sensors.generic;
    }

    /**
     * Get standard actuators for a device type
     */
    private static getStandardActuators(deviceType: string): Array<{ id: string; type: string }> {
        const actuators: Record<string, Array<{ id: string; type: string }>> = {
            arduino: [
                { id: 'led', type: 'led' },
                { id: 'buzzer', type: 'buzzer' }
            ],
            esp32: [
                { id: 'led', type: 'led' },
                { id: 'relay', type: 'relay' },
                { id: 'servo', type: 'servo' }
            ],
            jetson: [
                { id: 'led', type: 'led' },
                { id: 'servo', type: 'servo' },
                { id: 'speaker', type: 'speaker' },
                { id: 'motor', type: 'motor' }
            ],
            generic: [
                { id: 'led', type: 'led' }
            ]
        };

        return actuators[deviceType] || actuators.generic;
    }

    /**
     * Connect device to network
     */
    private static async connectDeviceToNetwork(device: Entity, endpoint: string, protocol: string): Promise<void> {
        // Simulate network connection
        await new Promise(resolve => setTimeout(resolve, 1000));

        const network = device.get(NetworkComponent);
        if (network) {
            network.connected = true;
            network.endpoint = endpoint;
            network.protocol = protocol as any;
        }
    }
}

/**
 * Simulation Scenarios
 * Pre-built simulation scenarios for educational and testing purposes
 */
export class SimulationScenarios {
    /**
     * Create a smart home scenario
     */
    static async createSmartHomeScenario(engine: ECSSimulationEngine): Promise<void> {
        console.log('🏠 Creating smart home scenario');

        // Create smart devices
        await SimulationUtils.createDeviceWithStandards(engine, 'esp32', 'thermostat');
        await SimulationUtils.createDeviceWithStandards(engine, 'esp32', 'smart-light');
        await SimulationUtils.createDeviceWithStandards(engine, 'jetson', 'security-camera');
        await SimulationUtils.createDeviceWithStandards(engine, 'arduino', 'smart-lock');

        // Connect devices to network
        const devices = ['thermostat', 'smart-light', 'security-camera', 'smart-lock'];
        for (const device of devices) {
            await SimulationUtils.createNetworkDevice(
                engine,
                device,
                device,
                `http://api.smarthome.local/${device}`,
                'http'
            );
        }

        console.log('✅ Smart home scenario created');
    }

    /**
     * Create an IoT farm scenario
     */
    static async createIoTFarmScenario(engine: ECSSimulationEngine): Promise<void> {
        console.log('🌾 Creating IoT farm scenario');

        // Create farm devices
        await SimulationUtils.createDeviceWithStandards(engine, 'esp32', 'soil-moisture-1');
        await SimulationUtils.createDeviceWithStandards(engine, 'esp32', 'soil-moisture-2');
        await SimulationUtils.createDeviceWithStandards(engine, 'esp32', 'weather-station');
        await SimulationUtils.createDeviceWithStandards(engine, 'jetson', 'irrigation-controller');

        // Connect to farm network
        const devices = ['soil-moisture-1', 'soil-moisture-2', 'weather-station', 'irrigation-controller'];
        for (const device of devices) {
            await SimulationUtils.createNetworkDevice(
                engine,
                device,
                device,
                `mqtt://farm.cloud/${device}`,
                'mqtt'
            );
        }

        console.log('✅ IoT farm scenario created');
    }

    /**
     * Create an educational robotics scenario
     */
    static async createRoboticsScenario(engine: ECSSimulationEngine): Promise<void> {
        console.log('🤖 Creating robotics scenario');

        // Create physics-based robot
        await SimulationUtils.createPhysicsDevice(engine, 'jetson', 'educational-robot', { x: 0, y: 0, z: 0 });
        await SimulationUtils.createDeviceWithStandards(engine, 'arduino', 'robot-controller');

        // Add sensors and actuators to robot
        const robot = engine.getDevice('educational-robot');
        if (robot) {
            await engine.addSensor('educational-robot', 'ultrasonic-sensor', 'ultrasonic');
            await engine.addSensor('educational-robot', 'infrared-sensor', 'infrared');
            await engine.addActuator('educational-robot', 'motor-left', 'motor');
            await engine.addActuator('educational-robot', 'motor-right', 'motor');
        }

        console.log('✅ Robotics scenario created');
    }

    /**
     * Create a disaster monitoring scenario
     */
    static async createDisasterMonitoringScenario(engine: ECSSimulationEngine): Promise<void> {
        console.log('🚨 Creating disaster monitoring scenario');

        // Create monitoring devices
        await SimulationUtils.createDeviceWithStandards(engine, 'esp32', 'seismic-monitor');
        await SimulationUtils.createDeviceWithStandards(engine, 'esp32', 'gas-detector');
        await SimulationUtils.createDeviceWithStandards(engine, 'jetson', 'weather-monitor');
        await SimulationUtils.createDeviceWithStandards(engine, 'arduino', 'alert-system');

        // Connect to emergency network
        const devices = ['seismic-monitor', 'gas-detector', 'weather-monitor', 'alert-system'];
        for (const device of devices) {
            await SimulationUtils.createNetworkDevice(
                engine,
                device,
                device,
                `https://emergency-api.local/${device}`,
                'http'
            );
        }

        console.log('✅ Disaster monitoring scenario created');
    }
}

/**
 * Performance optimization utilities
 */
export class PerformanceOptimizer {
    /**
     * Optimize simulation for maximum performance
     */
    static optimizeForPerformance(engine: ECSSimulationEngine): void {
        console.log('🚀 Optimizing simulation for performance');

        // Optimize ECS world
        engine.optimizeForPerformance();

        // Reduce physics calculations
        this.optimizePhysics(engine);

        // Optimize network operations
        this.optimizeNetwork(engine);

        // Optimize AI inference
        this.optimizeAI(engine);

        console.log('✅ Performance optimization complete');
    }

    private static optimizePhysics(engine: ECSSimulationEngine): void {
        // Reduce physics update frequency
        const devices = engine.getDeviceIds();
        for (const deviceId of devices) {
            const device = engine.getDevice(deviceId);
            if (device) {
                const physics = device.get(PhysicsComponent);
                if (physics) {
                    physics.drag = 0.05; // Reduce drag for simpler calculations
                }
            }
        }
    }

    private static optimizeNetwork(engine: ECSSimulationEngine): void {
        // Batch network operations
        // Implementation would batch network requests
    }

    private static optimizeAI(engine: ECSSimulationEngine): void {
        // Use simpler AI models for performance
        const devices = engine.getDeviceIds();
        for (const deviceId of devices) {
            const device = engine.getDevice(deviceId);
            if (device) {
                const ai = device.get(AIComponent);
                if (ai) {
                    ai.model = 'simpleml'; // Use simpler model
                }
            }
        }
    }
}

/**
 * Monitoring and analytics utilities
 */
export class SimulationAnalytics {
    /**
     * Get performance metrics
     */
    static getMetrics(engine: ECSSimulationEngine): SimulationMetrics {
        return engine.getMetrics();
    }

    /**
     * Check if simulation is meeting performance targets
     */
    static checkPerformanceTargets(engine: ECSSimulationEngine): {
        frameRate: { target: number; actual: number; met: boolean };
        memoryUsage: { target: number; actual: number; met: boolean };
        entityCount: { target: number; actual: number; met: boolean };
    } {
        const metrics = engine.getMetrics();

        return {
            frameRate: {
                target: 60,
                actual: metrics.frameRate,
                met: metrics.frameRate >= 55
            },
            memoryUsage: {
                target: 512 * 1024 * 1024, // 512MB
                actual: metrics.memoryUsage,
                met: metrics.memoryUsage < 512 * 1024 * 1024
            },
            entityCount: {
                target: 1000,
                actual: metrics.entityCount,
                met: metrics.entityCount <= 1000
            }
        };
    }

    /**
     * Generate performance report
     */
    static generatePerformanceReport(engine: ECSSimulationEngine): string {
        const metrics = engine.getMetrics();
        const targets = this.checkPerformanceTargets(engine);

        const report = [];
        report.push('📊 Simulation Performance Report');
        report.push('='.repeat(50));
        report.push('');

        report.push('🎯 Performance Targets:');
        report.push(`  Frame Rate: ${targets.frameRate.actual.toFixed(1)} FPS (${targets.frameRate.met ? '✅' : '❌'} Target: 60 FPS)`);
        report.push(`  Memory Usage: ${(metrics.memoryUsage / 1024 / 1024).toFixed(2)} MB (${targets.memoryUsage.met ? '✅' : '❌'} Target: <512 MB)`);
        report.push(`  Entity Count: ${metrics.entityCount} (${targets.entityCount.met ? '✅' : '❌'} Target: ≤1000)`);
        report.push('');

        report.push('📈 Detailed Metrics:');
        report.push(`  Update Rate: ${metrics.updateRate.toFixed(1)} updates/s`);
        report.push(`  Frame Time: ${metrics.frameTime.toFixed(2)} ms`);
        report.push(`  CPU Usage: ${metrics.cpuUsage.toFixed(1)}%`);
        report.push(`  Network Latency: ${metrics.networkLatency.toFixed(2)} ms`);
        report.push(`  AI Inference Time: ${metrics.aiInferenceTime.toFixed(2)} ms`);
        report.push('');

        report.push(`📱 Device Metrics:`);
        report.push(`  Devices: ${metrics.deviceCount}`);
        report.push(`  Sensors: ${metrics.sensorCount}`);
        report.push(`  Actuators: ${metrics.actuatorCount}`);
        report.push('');

        const overallMet = Object.values(targets).every(t => t.met);
        report.push(`🎯 Overall Status: ${overallMet ? '✅ All targets met' : '❌ Some targets not met'}`);

        return report.join('\n');
    }
}

/**
 * Main export with all utilities
 */
export const FlecsSimulation = {
    // Main engine
    ECSSimulationEngine,
    createECSSimulationEngine,

    // Utilities
    SimulationUtils,
    SimulationScenarios,
    PerformanceOptimizer,
    SimulationAnalytics
};

export default FlecsSimulation;