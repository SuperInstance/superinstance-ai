/**
 * Basic Usage Example for Flecs ECS Simulation Engine
 *
 * This example demonstrates how to use the Flecs ECS simulation engine
 * to create and manage devices, sensors, and actuators at 60Hz performance.
 */

import { FlecsSimulation } from '../src/index.js';
import { createECSSimulationEngine } from '../src/index.js';

async function basicUsageExample() {
    console.log('🚀 Starting Basic Usage Example');

    // Create simulation engine
    const engine = createECSSimulationEngine({
        targetFrameRate: 60,
        enablePhysics: true,
        enableAI: true,
        enableNetwork: true,
        performanceMode: 'performance'
    });

    // Initialize the engine
    await engine.initialize();

    try {
        // Example 1: Create a simple device
        console.log('\n📱 Creating a simple ESP32 device...');
        const esp32Device = await engine.addDevice('esp32', 'my-esp32');
        console.log('✅ ESP32 device created:', esp32Device);

        // Add sensors
        console.log('📊 Adding sensors...');
        await engine.addSensor('my-esp32', 'temp-sensor', 'temperature');
        await engine.addSensor('my-esp32', 'humidity-sensor', 'humidity');
        console.log('✅ Sensors added');

        // Add actuators
        console.log('🔧 Adding actuators...');
        await engine.addActuator('my-esp32', 'led', 'led');
        await engine.addActuator('my-esp32', 'buzzer', 'buzzer');
        console.log('✅ Actuators added');

        // Example 2: Create a physics-based device
        console.log('\n🤖 Creating a physics-based robot...');
        const robot = await FlecsSimulation.SimulationUtils.createPhysicsDevice(
            engine,
            'jetson',
            'educational-robot',
            { x: 0, y: 0, z: 0 }
        );
        console.log('✅ Physics robot created');

        // Example 3: Create a network-connected device
        console.log('\n🌐 Creating a network-connected device...');
        const networkDevice = await FlecsSimulation.SimulationUtils.createNetworkDevice(
            engine,
            'esp32',
            'smart-thermostat',
            'http://api.smarthome.local/thermostat',
            'http'
        );
        console.log('✅ Network device created');

        // Example 4: Create a predefined scenario
        console.log('\n🏠 Creating smart home scenario...');
        await FlecsSimulation.SimulationScenarios.createSmartHomeScenario(engine);
        console.log('✅ Smart home scenario created');

        // Example 5: Simulate device interaction
        console.log('\n🎮 Simulating device interaction...');
        await simulateDeviceInteraction(engine);

        // Example 6: Monitor performance
        console.log('\n📊 Monitoring performance...');
        await monitorPerformance(engine);

        // Example 7: Performance optimization
        console.log('\n🚀 Optimizing performance...');
        FlecsSimulation.PerformanceOptimizer.optimizeForPerformance(engine);
        console.log('✅ Performance optimization complete');

        // Example 8: Generate performance report
        console.log('\n📈 Generating performance report...');
        const report = FlecsSimulation.SimulationAnalytics.generatePerformanceReport(engine);
        console.log(report);

    } finally {
        // Shutdown the engine
        await engine.shutdown();
        console.log('\n🔄 Simulation engine shutdown');
    }
}

async function simulateDeviceInteraction(engine: any) {
    console.log('  🔍 Starting device interaction simulation...');

    const interactions = [
        { device: 'my-esp32', actuator: 'led', value: 100 },
        { device: 'smart-thermostat', actuator: 'led', value: 50 },
        { device: 'educational-robot', actuator: 'motor-left', value: 75 }
    ];

    for (const interaction of interactions) {
        console.log(`    📡 Setting ${interaction.actuator} to ${interaction.value}%`);
        await engine.setActuatorValue(interaction.actuator, interaction.value);

        // Read sensor values
        const tempValue = await engine.getSensorValue('temp-sensor');
        const humidityValue = await engine.getSensorValue('humidity-sensor');

        console.log(`    📊 Sensor readings - Temp: ${tempValue?.toFixed(1)}°C, Humidity: ${humidityValue?.toFixed(1)}%`);

        // Wait for simulation to process
        await new Promise(resolve => setTimeout(resolve, 1000));
    }

    console.log('  ✅ Device interaction simulation complete');
}

async function monitorPerformance(engine: any) {
    console.log('  🔍 Starting performance monitoring...');

    const monitorCount = 10;
    const metrics = [];

    for (let i = 0; i < monitorCount; i++) {
        const simMetrics = engine.getMetrics();
        metrics.push(simMetrics);

        console.log(`    📊 Frame ${i + 1}: ${simMetrics.frameRate.toFixed(1)} FPS, ${(simMetrics.memoryUsage / 1024 / 1024).toFixed(2)} MB memory`);

        // Check performance targets
        const targets = FlecsSimulation.SimulationAnalytics.checkPerformanceTargets(engine);
        const metCount = Object.values(targets).filter(t => t.met).length;
        const totalTargets = Object.keys(targets).length;

        console.log(`    🎯 Performance: ${metCount}/${totalTargets} targets met`);

        await new Promise(resolve => setTimeout(resolve, 500));
    }

    // Calculate averages
    const avgFrameRate = metrics.reduce((sum, m) => sum + m.frameRate, 0) / metrics.length;
    const avgMemory = metrics.reduce((sum, m) => sum + m.memoryUsage, 0) / metrics.length;

    console.log(`  📈 Average Performance:`);
    console.log(`    Frame Rate: ${avgFrameRate.toFixed(1)} FPS`);
    console.log(`    Memory Usage: ${(avgMemory / 1024 / 1024).toFixed(2)} MB`);

    console.log('  ✅ Performance monitoring complete');
}

// Run the example
if (require.main === module) {
    basicUsageExample().catch(console.error);
}

export { basicUsageExample };