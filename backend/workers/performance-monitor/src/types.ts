/**
 * Performance Monitor Types
 */

export interface SLAMonitor {
  uptimeTarget: number; // 99.9%, 99.99%, etc.
  responseTimeTarget: number; // milliseconds
  errorRateTarget: number; // percentage
  dataFreshnessTarget: number; // replication lag in ms
  currentUptime: number;
  currentResponseTime: number;
  currentErrorRate: number;
  currentDataFreshness: number;
  violations: SLAViolation[];
}

export interface SLAViolation {
  type: 'uptime' | 'response_time' | 'error_rate' | 'data_freshness';
  severity: 'warning' | 'critical';
  threshold: number;
  actual: number;
  timestamp: number;
  duration: number;
}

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
