/**
 * Auto-Scaler Types
 *
 * Shared types for auto-scaling components
 */

export interface Region {
  id: string;
  name: string;
  capacity: {
    maxRequestsPerSecond: number;
    currentRequestsPerSecond: number;
    maxConnections: number;
    currentConnections: number;
    cpuLimit: number;
    currentCpu: number;
    memoryLimit: number;
    currentMemory: number;
  };
  healthStatus: {
    status: 'healthy' | 'degraded' | 'unhealthy';
    responseTime: number;
    errorRate: number;
  };
}

export interface AutoScalingConfig {
  enabled: boolean;
  scaleUpThreshold: number;
  scaleDownThreshold: number;
  cooldownPeriod: number;
  minInstances: number;
  maxInstances: number;
  targetCPU: number;
  targetMemory: number;
  targetResponseTime: number;
  predictionEnabled: boolean;
  predictionHorizon: number;
}

export interface ScalingEvent {
  region: string;
  action: 'scale-up' | 'scale-down';
  reason: string;
  fromInstances: number;
  toInstances: number;
  timestamp: number;
  metrics: ScalingMetrics;
}

export interface ScalingMetrics {
  cpu: number;
  memory: number;
  requestsPerSecond: number;
  avgResponseTime: number;
  errorRate: number;
  predictedLoad?: number;
}
