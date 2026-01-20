/**
 * MCP Function Calling for SuperInstance.AI
 *
 * Integration with Model Context Protocol for AI tool-based operations
 */

export { MCPServer } from './server/mcp-server.js';
export { FunctionRegistry } from './core/function-registry.js';
export { FunctionExecutor } from './core/function-executor.js';
export { ConnectionManager } from './core/connection-manager.js';
export { ErrorHandler } from './core/error-handler.js';

// Pre-built function handlers
export { DeviceFunctions } from './functions/device-functions.js';
export { SimulationFunctions } from './functions/simulation-functions.js';
export { EducationalFunctions } from './functions/educational-functions.js';
export { PerformanceFunctions } from './functions/performance-functions.js';

// Utilities and helpers
export { FunctionValidator } from './utils/function-validator.js';
export { RateLimiter } from './utils/rate-limiter.js';
export { FunctionCache } from './utils/function-cache.js';
export { PerformanceMonitor } from './utils/performance-monitor.js';

// Types and interfaces
export type {
  MCPConfig,
  FunctionSchema,
  FunctionHandler,
  FunctionResult,
  FunctionError,
  ConnectionConfig,
  PerformanceMetrics
} from './types/index.js';

// Constants
export const DEFAULT_CONFIG = {
  port: 8080,
  host: 'localhost',
  timeout: 30000,
  maxRequests: 1000,
  enableWebSocket: true,
  enableREST: true,
  enableGraphQL: true,
  enableMetrics: true,
  enableLogging: true,
  logLevel: 'info' as 'debug' | 'info' | 'warn' | 'error'
};

// Quick start factory function
export function createMCPServer(config?: Partial<MCPConfig>) {
  const finalConfig = { ...DEFAULT_CONFIG, ...config };
  return new MCPServer(finalConfig);
}

// Pre-configured server for SuperInstance.AI
export function createSuperInstanceMCPServer() {
  const server = createMCPServer({
    name: 'superinstance-ai',
    version: '1.0.0',
    port: 8080,
    host: 'localhost'
  });

  // Register built-in functions
  server.registerFunction('create_device', {
    description: 'Create a new simulation device',
    parameters: {
      type: 'object',
      properties: {
        deviceType: {
          type: 'string',
          enum: ['arduino', 'esp32', 'jetson', 'generic'],
          description: 'Type of device to create'
        },
        deviceId: {
          type: 'string',
          description: 'Unique identifier for the device'
        },
        scenario: {
          type: 'string',
          description: 'Initial scenario for the device'
        },
        enablePhysics: {
          type: 'boolean',
          default: false,
          description: 'Enable physics simulation for the device'
        },
        enableNetwork: {
          type: 'boolean',
          default: false,
          description: 'Enable network connectivity for the device'
        }
      },
      required: ['deviceType', 'deviceId']
    }
  }, async (params) => {
    return await DeviceFunctions.createDevice(params);
  });

  server.registerFunction('control_actuator', {
    description: 'Control device actuator',
    parameters: {
      type: 'object',
      properties: {
        actuatorId: {
          type: 'string',
          description: 'Identifier of the actuator to control'
        },
        value: {
          type: 'number',
          minimum: 0,
          maximum: 100,
          description: 'Value to set the actuator to (0-100)'
        },
        duration: {
          type: 'number',
          minimum: 0,
          description: 'Duration in milliseconds to maintain the value'
        }
      },
      required: ['actuatorId', 'value']
    }
  }, async (params) => {
    return await DeviceFunctions.controlActuator(params);
  });

  server.registerFunction('create_scenario', {
    description: 'Create simulation scenario from natural language',
    parameters: {
      type: 'object',
      properties: {
        description: {
          type: 'string',
          description: 'Natural language description of the scenario'
        },
        devices: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              type: { type: 'string' },
              count: { type: 'number', default: 1 }
            }
          },
          description: 'List of devices to include in the scenario'
        },
        duration: {
          type: 'number',
          default: 300,
          description: 'Duration of the scenario in seconds'
        },
        complexity: {
          type: 'string',
          enum: ['simple', 'medium', 'complex'],
          default: 'medium',
          description: 'Complexity level of the scenario'
        }
      },
      required: ['description']
    }
  }, async (params) => {
    return await SimulationFunctions.createScenario(params);
  });

  server.registerFunction('run_simulation', {
    description: 'Run simulation with specific parameters',
    parameters: {
      type: 'object',
      properties: {
        scenarioId: {
          type: 'string',
          description: 'Identifier of the scenario to run'
        },
        speed: {
          type: 'number',
          minimum: 0.1,
          maximum: 10,
          default: 1.0,
          description: 'Simulation speed multiplier'
        },
        iterations: {
          type: 'number',
          minimum: 1,
          description: 'Number of simulation iterations to run'
        },
        record: {
          type: 'boolean',
          default: false,
          description: 'Record simulation data for analysis'
        }
      },
      required: ['scenarioId']
    }
  }, async (params) => {
    return await SimulationFunctions.runSimulation(params);
  });

  server.registerFunction('create_learning_path', {
    description: 'Create personalized learning path',
    parameters: {
      type: 'object',
      properties: {
        studentLevel: {
          type: 'string',
          enum: ['beginner', 'intermediate', 'advanced'],
          description: 'Current skill level of the student'
        },
        interests: {
          type: 'array',
          items: { type: 'string' },
          description: 'Areas of interest for the student'
        },
        goals: {
          type: 'array',
          items: { type: 'string' },
          description: 'Learning goals for the student'
        },
        duration: {
          type: 'string',
          description: 'Duration of the learning path (e.g., "4-weeks", "1-month")'
        },
        preferredLearningStyle: {
          type: 'string',
          enum: ['visual', 'auditory', 'kinesthetic', 'mixed'],
          default: 'mixed',
          description: 'Preferred learning style of the student'
        }
      }
    }
  }, async (params) => {
    return await EducationalFunctions.createLearningPath(params);
  });

  server.registerFunction('assess_progress', {
    description: 'Assess student progress and provide feedback',
    parameters: {
      type: 'object',
      properties: {
        studentId: {
          type: 'string',
          description: 'Unique identifier for the student'
        },
        activities: {
          type: 'array',
          items: { type: 'string' },
          description: 'List of activities completed'
        },
        performance: {
          type: 'array',
          items: { type: 'number' },
          description: 'Performance scores for each activity (0-100)'
        },
        feedback: {
          type: 'string',
          description: 'Additional feedback from the instructor'
        }
      },
      required: ['studentId', 'activities', 'performance']
    }
  }, async (params) => {
    return await EducationalFunctions.assessProgress(params);
  });

  server.registerFunction('optimize_performance', {
    description: 'Optimize system performance',
    parameters: {
      type: 'object',
      properties: {
        target: {
          type: 'string',
          enum: ['frame-rate', 'memory-usage', 'cpu-usage', 'network-latency'],
          description: 'Performance target to optimize'
        },
        goal: {
          type: 'number',
          description: 'Target value for the optimization'
        },
        constraints: {
          type: 'array',
          items: { type: 'string' },
          description: 'Constraints to consider during optimization'
        },
        method: {
          type: 'string',
          enum: ['auto', 'aggressive', 'conservative'],
          default: 'auto',
          description: 'Optimization method to use'
        }
      },
      required: ['target', 'goal']
    }
  }, async (params) => {
    return await PerformanceFunctions.optimizePerformance(params);
  });

  server.registerFunction('monitor_metrics', {
    description: 'Monitor system metrics',
    parameters: {
      type: 'object',
      properties: {
        metrics: {
          type: 'array',
          items: {
            type: 'string',
            enum: ['frame-rate', 'memory-usage', 'cpu-usage', 'network-latency', 'device-count']
          },
          description: 'List of metrics to monitor'
        },
        interval: {
          type: 'number',
          minimum: 100,
          maximum: 60000,
          default: 1000,
          description: 'Monitoring interval in milliseconds'
        },
        duration: {
          type: 'number',
          description: 'Duration to monitor in milliseconds (optional)'
        }
      },
      required: ['metrics']
    }
  }, async (params) => {
    return await PerformanceFunctions.monitorMetrics(params);
  });

  // Setup middleware for security and performance
  server.use(async (request, next) => {
    // Log function calls
    console.log(`🤖 AI Function Call: ${request.name}`, {
      params: request.params,
      timestamp: new Date().toISOString()
    });

    return next();
  });

  // Setup error handling
  server.setErrorHandler((error, context) => {
    console.error('❌ AI Function Error:', {
      error: error.message,
      function: context.function,
      params: context.params,
      timestamp: new Date().toISOString()
    });

    return {
      error: 'function_execution_error',
      message: error.message,
      context,
      timestamp: new Date().toISOString()
    };
  });

  return server;
}

// Default export
export default {
  createMCPServer,
  createSuperInstanceMCPServer,
  MCPServer,
  FunctionRegistry,
  FunctionExecutor,
  ConnectionManager,
  ErrorHandler,
  DeviceFunctions,
  SimulationFunctions,
  EducationalFunctions,
  PerformanceFunctions,
  FunctionValidator,
  RateLimiter,
  FunctionCache,
  PerformanceMonitor
};