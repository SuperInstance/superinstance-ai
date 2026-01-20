/**
 * Edge-Native Test Types
 *
 * Complete type definitions for edge-native testing infrastructure
 */

// ============================================================================
// Core Test Types
// ============================================================================

export interface TestResult {
  id: string;
  name: string;
  status: 'passed' | 'failed' | 'skipped' | 'pending';
  error?: string;
  duration: number;
  metadata?: TestMetadata;
}

export interface TestSuite {
  name: string;
  description: string;
  testCases: TestCase[];
}

export interface TestCase {
  id: string;
  name: string;
  setup?: () => Promise<void>;
  test: () => Promise<boolean>;
  teardown?: () => Promise<void>;
  metadata?: TestMetadata;
}

export interface TestMetadata {
  category: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  device?: string;
  channels?: number;
  iterations?: number;
  messages?: number;
  targets?: Record<string, number>;
  tags?: string[];
}

// ============================================================================
// Performance Types
// ============================================================================

export interface PerformanceMetrics {
  hotReload: {
    avgTime: number;
    maxTime: number;
    minTime: number;
    p95: number;
    successRate: number;
  };
  deviceSimulation: {
    startupTime: number;
    avgUpdateLatency: number;
    maxUpdateLatency: number;
    memoryUsage: number;
    cpuUsage: number;
  };
  messageThroughput: {
    messagesPerSecond: number;
    avgLatency: number;
    errorRate: number;
  };
  memoryBridge: {
    injectionTime: number;
    signalTime: number;
    memoryEfficiency: number;
    throughput: number;
  };
}

export interface LoadTestConfig {
  deviceCount: number;
  messageCount: number;
  duration: number;
  rampUpTime: number;
  thinkTime: number;
  concurrencyLevel: number;
}

export interface LoadTestResult {
  totalDevices: number;
  totalMessages: number;
  successRate: number;
  avgResponseTime: number;
  p95ResponseTime: number;
  p99ResponseTime: number;
  throughput: number;
  errorRate: number;
  memoryUsage: number;
  cpuUsage: number;
  timestamp: number;
}

// ============================================================================
// Stress Test Types
// ============================================================================

export interface StressTestConfig {
  duration: number;
  deviceCount: number;
  messageRate: number;
  failureScenarios: FailureScenario[];
  monitoringInterval: number;
}

export interface FailureScenario {
  type: 'network' | 'memory' | 'cpu' | 'timeout' | 'random';
  probability: number;
  severity: 'low' | 'medium' | 'high';
  description: string;
}

export interface StressTestResult {
  duration: number;
  devicesCreated: number;
  devicesAlive: number;
  messagesSent: number;
  messagesDelivered: number;
  successRate: number;
  avgResponseTime: number;
  maxResponseTime: number;
  minResponseTime: number;
  memoryPeak: number;
  cpuPeak: number;
  errors: StressTestError[];
  recoverySuccessRate: number;
  timestamp: number;
}

export interface StressTestError {
  type: string;
  message: string;
  timestamp: number;
  severity: 'low' | 'medium' | 'high';
  scenario?: string;
  recoveryAttempted: boolean;
  recoverySuccess: boolean;
}

// ============================================================================
// Error Recovery Test Types
// ============================================================================

export interface ErrorScenario {
  type: 'timeout' | 'network_failure' | 'memory_exhaustion' | 'device_crash';
  probability: number;
  description: string;
  expectedRecovery: boolean;
}

export interface ErrorRecoveryResult {
  scenario: string;
  recoveryAttempted: boolean;
  recoverySuccess: boolean;
  recoveryTime: number;
  dataLoss: boolean;
  systemState: 'operational' | 'degraded' | 'failed';
  timestamp: number;
}

// ============================================================================
// Regression Test Types
// ============================================================================

export interface RegressionBaseline {
  performance: {
    hotReloadTime: number;
    deviceStartup: number;
    messageThroughput: number;
  };
  memory: {
    maxUsage: number;
    fragmentation: number;
  };
  reliability: {
    successRate: number;
    errorRate: number;
  };
}

export interface RegressionTestResult {
  baseline: RegressionBaseline;
  current: PerformanceMetrics;
  deviations: RegressionDeviation[];
  overallStatus: 'pass' | 'fail' | 'warning';
  timestamp: number;
}

export interface RegressionDeviation {
  metric: string;
  baselineValue: number;
  currentValue: number;
  deviation: number;
  threshold: number;
  severity: 'low' | 'medium' | 'high';
  message: string;
}

// ============================================================================
// Test Configuration Types
// ============================================================================

export interface TestConfiguration {
  environment: 'development' | 'staging' | 'production';
  timeout: number;
  retryCount: number;
  parallelism: number;
  reportFormat: 'json' | 'html' | 'markdown';
  performanceThresholds: {
    hotReload: number;
    deviceStartup: number;
    messageThroughput: number;
    memoryUsage: number;
  };
  coverage: {
    minimumPercentage: number;
    criticalPaths: string[];
  };
}

export interface TestRun {
  id: string;
  configuration: TestConfiguration;
  startTime: number;
  endTime?: number;
  status: 'running' | 'completed' | 'failed' | 'cancelled';
  suites: Map<string, TestResult[]>;
  metrics: PerformanceMetrics;
  coverage: TestCoverage;
  artifacts: TestArtifact[];
}

export interface TestCoverage {
  statements: number;
  branches: number;
  functions: number;
  lines: number;
  total: number;
  percentage: number;
  uncoveredLines: number[];
  criticalPaths: TestPath[];
}

export interface TestPath {
  component: string;
  path: string[];
  coverage: number;
  critical: boolean;
}

export interface TestArtifact {
  name: string;
  type: 'report' | 'log' | 'data' | 'screenshot';
  path: string;
  size: number;
  timestamp: number;
}

// ============================================================================
// Test Report Types
// ============================================================================

export interface TestReport {
  summary: TestSummary;
  suites: TestSuiteReport[];
  performance: PerformanceReport;
  coverage: CoverageReport;
  recommendations: TestRecommendation[];
  artifacts: TestArtifact[];
  timestamp: number;
}

export interface TestSummary {
  totalSuites: number;
  executedSuites: number;
  passedSuites: number;
  failedSuites: number;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  skippedTests: number;
  passRate: number;
  duration: number;
  status: 'success' | 'warning' | 'failure';
}

export interface TestSuiteReport {
  name: string;
  description: string;
  status: 'success' | 'warning' | 'failure';
  testResults: TestResult[];
  performanceMetrics?: PerformanceMetrics;
  coverage: number;
  duration: number;
  recommendations: string[];
}

export interface PerformanceReport {
  overall: PerformanceMetrics;
  trends: PerformanceTrend[];
  baselines: RegressionBaseline;
  deviations: RegressionDeviation[];
  recommendations: string[];
}

export interface PerformanceTrend {
  metric: string;
  values: number[];
  timestamps: number[];
  trend: 'improving' | 'declining' | 'stable';
  changeRate: number;
}

export interface CoverageReport {
  overall: number;
  byComponent: Map<string, number>;
  uncoveredLines: Map<string, number[]>;
  recommendations: string[];
}

export interface TestRecommendation {
  type: 'performance' | 'reliability' | 'maintenance' | 'architecture';
  priority: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  impact: string;
  effort: 'low' | 'medium' | 'high';
  estimatedDays?: number;
}

// ============================================================================
// Test Execution Types
// ============================================================================

export interface TestExecutionOptions {
  parallelism: number;
  timeout: number;
  retryCount: number;
  stopOnFailure: boolean;
  progressCallback?: (progress: TestProgress) => void;
  resultCallback?: (result: TestResult) => void;
}

export interface TestProgress {
  current: number;
  total: number;
  percentage: number;
  currentSuite: string;
  currentTest: string;
  elapsed: number;
  estimated: number;
  status: 'running' | 'completed' | 'failed';
}

// ============================================================================
// Mock and Stub Types
// ============================================================================

export interface MockDeviceWorker {
  id: string;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  processMessage: (message: any) => Promise<any>;
  getState: () => any;
  getConfig: () => any;
  simulateFailure: (type: string) => void;
  recover: () => Promise<boolean>;
}

export interface MockMemoryBridge {
  injectCode: (channel: number, code: string) => Promise<void>;
  getState: () => any;
  isReady: () => boolean;
  shutdown: () => Promise<void>;
  simulateLatency: (ms: number) => void;
  simulateError: (type: string) => void;
}

// ============================================================================
// Test Constants
// ============================================================================

export const PERFORMANCE_THRESHOLDS = {
  HOT_RELOAD_TARGET: 100, // ms
  DEVICE_STARTUP_TARGET: 50, // ms
  MESSAGE_THROUGHPUT_TARGET: 100, // msg/s
  MEMORY_USAGE_TARGET: 512 * 1024 * 1024, // 512MB
  CPU_USAGE_TARGET: 80, // 80%
} as const;

export const TEST_CATEGORIES = {
  UNIT: 'unit',
  INTEGRATION: 'integration',
  PERFORMANCE: 'performance',
  LOAD: 'load',
  STRESS: 'stress',
  ERROR_RECOVERY: 'error-recovery',
  REGRESSION: 'regression',
} as const;

export const TEST_PRIORITIES = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical',
} as const;

export const TEST_STATUS = {
  PASSED: 'passed',
  FAILED: 'failed',
  SKIPPED: 'skipped',
  PENDING: 'pending',
} as const;