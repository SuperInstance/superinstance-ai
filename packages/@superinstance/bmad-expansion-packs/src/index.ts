/**
 * BMAD Expansion Packs for SuperInstance.AI
 *
 * Integration of Breakthrough Method of Agile AI-Driven Development
 * with SuperInstance.AI's edge-native simulation platform
 */

// Core BMAD framework exports
export { BMADWorkflow } from './core/workflow.js';
export { BMADAgent } from './core/agent.js';
export { BMADExpansionPack } from './core/expansion-pack.js';
export { KnowledgeFederation } from './core/knowledge-federation.js';

// Expansion pack exports
export { DeviceSimulationPack } from './expansion-packs/device-simulation.js';
export { EducationalContentPack } from './expansion-packs/educational-content.js';
export { GameDevelopmentPack } from './expansion-packs/game-development.js';
export { MultiAgentCoordinationPack } from './expansion-packs/multi-agent-coordination.js';

// Specialized agent exports
export { DeviceSimulatorAgent } from './agents/device-simulator.js';
export { EducationalAIAssistant } from './agents/educational-ai.js';
export { LearningPathAgent } from './agents/learning-path.js';
export { PerformanceMonitorAgent } from './agents/performance-monitor.js';
export { TeamFormationAgent } from './agents/team-formation.js';

// Utility exports
export { createBMADConfig } from './config/index.js';
export { BMADLogger } from './utils/logger.js';
export { BMADMetrics } from './utils/metrics.js';

// Type definitions
export type {
  BMADConfig,
  ExpansionPackConfig,
  AgentConfig,
  WorkflowStep,
  KnowledgeGraph
} from './types/index.js';

// Factory functions for easy setup
export function createSuperInstanceBMAD(config: BMADConfig) {
  return new BMADWorkflow({
    name: 'SuperInstance.AI Platform',
    description: 'Complete simulation and learning platform with BMAD intelligence',

    // Apply configuration
    ...config,

    // Initialize with default expansion packs
    expansionPacks: [
      new DeviceSimulationPack(),
      new EducationalContentPack(),
      new GameDevelopmentPack(),
      new MultiAgentCoordinationPack()
    ],

    // Core agents for SuperInstance.AI
    agents: [
      new DeviceSimulatorAgent({
        deviceTypes: ['arduino', 'esp32', 'jetson', 'generic'],
        simulationMode: 'educational'
      }),
      new EducationalAIAssistant({
        learningStyles: ['visual', 'auditory', 'kinesthetic'],
        difficulty: 'adaptive'
      }),
      new LearningPathAgent({
        domain: 'simulation-education',
        personalization: true
      }),
      new PerformanceMonitorAgent({
        metrics: ['responseTime', 'engagement', 'learningProgress'],
        optimization: true
      }),
      new TeamFormationAgent({
        coordinationStrategy: 'loadBalancing',
        teamSize: 3
      })
    ]
  });
}

// Pre-configured workflows for common scenarios
export const PredefinedWorkflows = {
  // Arduino learning journey
  arduinoLearning: (difficulty: 'beginner' | 'intermediate' | 'advanced') =>
    new BMADWorkflow({
      name: `Arduino Learning Journey - ${difficulty}`,
      description: `Complete Arduino learning path for ${difficulty} students`,

      expansionPacks: [
        new DeviceSimulationPack(),
        new EducationalContentPack()
      ],

      agents: [
        new DeviceSimulatorAgent({ deviceType: 'arduino', difficulty }),
        new EducationalAIAssistant({ difficulty }),
        new LearningPathAgent({ difficulty })
      ],

      workflow: [
        {
          step: 'introduction',
          description: 'Welcome to Arduino programming',
          duration: '30 minutes',
          deliverables: ['Welcome video', 'Learning objectives']
        },
        {
          step: 'basics',
          description: 'Arduino basics and circuit design',
          duration: '2 hours',
          deliverables: ['Circuit diagrams', 'Basic code examples']
        },
        {
          step: 'projects',
          description: 'Hands-on projects',
          duration: '8 hours',
          deliverables: ['Working projects', 'Code files']
        }
      ]
    }),

  // ESP32 IoT learning
  esp32IoT: () =>
    new BMADWorkflow({
      name: 'ESP32 IoT Development',
      description: 'Learn IoT development with ESP32',

      expansionPacks: [
        new DeviceSimulationPack(),
        new EducationalContentPack()
      ],

      agents: [
        new DeviceSimulatorAgent({ deviceType: 'esp32', features: ['WiFi', 'sensors'] }),
        new EducationalAIAssistant({ domain: 'iot' })
      ],

      workflow: [
        {
          step: 'wifi_basics',
          description: 'WiFi connectivity basics',
          deliverables: ['WiFi connection code', 'Server integration']
        },
        {
          step: 'sensor_integration',
          description: 'Sensor data collection',
          deliverables: ['Sensor code', 'Data visualization']
        },
        {
          step: 'iot_project',
          description: 'Complete IoT project',
          deliverables: ['IoT device', 'Cloud integration']
        }
      ]
    }),

  // Jetson AI learning
  jetsonAI: () =>
    new BMADWorkflow({
      name: 'Jetson AI Development',
      description: 'AI development with NVIDIA Jetson',

      expansionPacks: [
        new DeviceSimulationPack(),
        new EducationalContentPack()
      ],

      agents: [
        new DeviceSimulatorAgent({ deviceType: 'jetson', features: ['AI', 'vision'] }),
        new EducationalAIAssistant({ domain: 'ai' })
      ],

      workflow: [
        {
          step: 'ai_basics',
          description: 'AI and machine learning basics',
          deliverables: ['AI models', 'Training code']
        },
        {
          step: 'computer_vision',
          description: 'Computer vision projects',
          deliverables: ['Vision pipeline', 'Object detection']
        },
        {
          step: 'ai_application',
          description: 'Complete AI application',
          deliverables: ['AI application', 'Performance metrics']
        }
      ]
    })
};

// Easy integration function for existing SuperInstance.AI projects
export function integrateBMAD(project: any) {
  return {
    ...project,

    // Add BMAD capabilities
    bmadEnabled: true,

    // Create BMAD workflow
    createWorkflow: (config: any) => {
      return createSuperInstanceBMAD({
        ...project.config,
        ...config
      });
    },

    // Access predefined workflows
    getWorkflow: (type: string) => {
      switch (type) {
        case 'arduino':
          return PredefinedWorkflows.arduinoLearning('beginner');
        case 'esp32':
          return PredefinedWorkflows.esp32IoT();
        case 'jetson':
          return PredefinedWorkflows.jetsonAI();
        default:
          throw new Error(`Unknown workflow type: ${type}`);
      }
    },

    // Execute BMAD workflow
    executeWorkflow: async (workflow: BMADWorkflow, input: any) => {
      const result = await workflow.execute(input);

      // Log performance metrics
      BMADLogger.log('Workflow execution completed', {
        duration: result.duration,
        success: result.success,
        metrics: result.metrics
      });

      return result;
    }
  };
}