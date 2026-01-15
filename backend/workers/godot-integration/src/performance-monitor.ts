/**
 * Performance Monitoring and Benchmarking
 *
 * Comprehensive performance tracking with:
 * - Real-time metrics collection
 * - Latency tracking (P50, P95, P99)
 * - Throughput monitoring
 * - Memory usage tracking
 * - Performance alerts
 * - Benchmark suite
 *
 * Targets: <50ms scene updates, <100ms sync, 80% size reduction
 */

// ============================================================================
// Type Definitions
// ============================================================================

export interface PerformanceMetric {
  name: string;
  value: number;
  unit: string;
  timestamp: number;
  tags?: Record<string, string>;
}

export interface LatencyMetrics {
  p50: number;
  p95: number;
  p99: number;
  avg: number;
  min: number;
  max: number;
  count: number;
}

export interface ThroughputMetrics {
  requestsPerSecond: number;
  bytesPerSecond: number;
  averageSize: number;
}

export interface MemoryMetrics {
  used: number;
  total: number;
  percentage: number;
  heapUsed?: number;
  heapTotal?: number;
}

export interface PerformanceAlert {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  metric: string;
  message: string;
  timestamp: number;
  value: number;
  threshold: number;
}

export interface BenchmarkResult {
  name: string;
  duration: number;
  operations: number;
  opsPerSecond: number;
  metrics: Record<string, number>;
  success: boolean;
  error?: string;
}

// ============================================================================
// Metrics Collector
// ============================================================================

export class MetricsCollector {
  private metrics: Map<string, number[]> = new Map();
  private maxSamples: number;
  private callbacks: Set<(metric: PerformanceMetric) => void> = new Set();

  constructor(maxSamples: number = 1000) {
    this.maxSamples = maxSamples;
  }

  /**
   * Record metric value
   */
  record(name: string, value: number, tags?: Record<string, string>): void {
    if (!this.metrics.has(name)) {
      this.metrics.set(name, []);
    }

    const samples = this.metrics.get(name)!;
    samples.push(value);

    // Keep only recent samples
    if (samples.length > this.maxSamples) {
      samples.shift();
    }

    // Notify callbacks
    const metric: PerformanceMetric = {
      name,
      value,
      unit: this.inferUnit(name),
      timestamp: Date.now(),
      tags,
    };

    for (const callback of this.callbacks) {
      try {
        callback(metric);
      } catch (error) {
        console.error('[MetricsCollector] Callback error:', error);
      }
    }
  }

  /**
   * Record operation duration
   */
  recordDuration(name: string, duration: number, tags?: Record<string, string>): void {
    this.record(`${name}_duration_ms`, duration, tags);
  }

  /**
   * Record operation size
   */
  recordSize(name: string, size: number, tags?: Record<string, string>): void {
    this.record(`${name}_size_bytes`, size, tags);
  }

  /**
   * Get metric statistics
   */
  getStats(name: string): LatencyMetrics | null {
    const samples = this.metrics.get(name);
    if (!samples || samples.length === 0) return null;

    const sorted = [...samples].sort((a, b) => a - b);
    const count = sorted.length;

    return {
      p50: sorted[Math.floor(count * 0.5)],
      p95: sorted[Math.floor(count * 0.95)],
      p99: sorted[Math.floor(count * 0.99)],
      avg: sorted.reduce((a, b) => a + b, 0) / count,
      min: sorted[0],
      max: sorted[count - 1],
      count,
    };
  }

  /**
   * Get all metric names
   */
  getMetricNames(): string[] {
    return Array.from(this.metrics.keys());
  }

  /**
   * Clear metric samples
   */
  clear(name: string): void {
    this.metrics.delete(name);
  }

  /**
   * Clear all metrics
   */
  clearAll(): void {
    this.metrics.clear();
  }

  /**
   * Subscribe to metric updates
   */
  subscribe(callback: (metric: PerformanceMetric) => void): () => void {
    this.callbacks.add(callback);
    return () => this.callbacks.delete(callback);
  }

  private inferUnit(name: string): string {
    if (name.includes('duration') || name.includes('latency')) return 'ms';
    if (name.includes('size') || name.includes('bytes')) return 'bytes';
    if (name.includes('rate') || name.includes('throughput')) return 'ops/s';
    if (name.includes('memory') || name.includes('heap')) return 'bytes';
    if (name.includes('percentage') || name.includes('ratio')) return '%';
    return 'count';
  }
}

// ============================================================================
// Performance Monitor
// ============================================================================

export class PerformanceMonitor {
  private metrics: MetricsCollector;
  private alerts: Set<PerformanceAlert> = new Set();
  private alertCallbacks: Set<(alert: PerformanceAlert) => void> = new Set();
  private thresholds: Map<string, { warning: number; critical: number }> = new Map();

  constructor() {
    this.metrics = new MetricsCollector();
    this.setupDefaultThresholds();
  }

  /**
   * Monitor operation performance
   */
  async monitor<T>(
    name: string,
    operation: () => Promise<T>,
    tags?: Record<string, string>
  ): Promise<T> {
    const startTime = performance.now();
    let result: T;
    let success = true;
    let error: Error | undefined;

    try {
      result = await operation();
      return result;
    } catch (e) {
      success = false;
      error = e as Error;
      throw e;
    } finally {
      const duration = performance.now() - startTime;
      this.metrics.recordDuration(name, duration, { ...tags, success: success.toString() });

      if (error) {
        this.metrics.record(`${name}_errors`, 1, tags);
      }

      this.checkAlerts(name, duration);
    }
  }

  /**
   * Monitor synchronous operation
   */
  monitorSync<T>(
    name: string,
    operation: () => T,
    tags?: Record<string, string>
  ): T {
    const startTime = performance.now();
    let result: T;
    let success = true;
    let error: Error | undefined;

    try {
      result = operation();
      return result;
    } catch (e) {
      success = false;
      error = e as Error;
      throw e;
    } finally {
      const duration = performance.now() - startTime;
      this.metrics.recordDuration(name, duration, { ...tags, success: success.toString() });

      if (error) {
        this.metrics.record(`${name}_errors`, 1, tags);
      }

      this.checkAlerts(name, duration);
    }
  }

  /**
   * Get latency metrics
   */
  getLatencyMetrics(name: string): LatencyMetrics | null {
    return this.metrics.getStats(`${name}_duration_ms`);
  }

  /**
   * Get all metrics
   */
  getAllMetrics(): Map<string, LatencyMetrics> {
    const result = new Map<string, LatencyMetrics>();

    for (const metricName of this.metrics.getMetricNames()) {
      if (metricName.includes('duration_ms')) {
        const name = metricName.replace('_duration_ms', '');
        const stats = this.metrics.getStats(metricName);
        if (stats) {
          result.set(name, stats);
        }
      }
    }

    return result;
  }

  /**
   * Set alert threshold
   */
  setThreshold(name: string, warning: number, critical: number): void {
    this.thresholds.set(name, { warning, critical });
  }

  /**
   * Get current alerts
   */
  getAlerts(): PerformanceAlert[] {
    return Array.from(this.alerts);
  }

  /**
   * Clear alerts
   */
  clearAlerts(): void {
    this.alerts.clear();
  }

  /**
   * Subscribe to alerts
   */
  onAlert(callback: (alert: PerformanceAlert) => void): () => void {
    this.alertCallbacks.add(callback);
    return () => this.alertCallbacks.delete(callback);
  }

  private setupDefaultThresholds(): void {
    // Scene update thresholds
    this.setThreshold('scene_update', 30, 50); // Warning at 30ms, critical at 50ms
    this.setThreshold('hot_reload', 300, 500); // Warning at 300ms, critical at 500ms
    this.setThreshold('websocket_message', 10, 20); // Warning at 10ms, critical at 20ms
    this.setThreshold('sync_operation', 50, 100); // Warning at 50ms, critical at 100ms
  }

  private checkAlerts(name: string, value: number): void {
    const threshold = this.thresholds.get(name);
    if (!threshold) return;

    if (value >= threshold.critical) {
      this.createAlert('critical', name, value, threshold.critical);
    } else if (value >= threshold.warning) {
      this.createAlert('warning', name, value, threshold.warning);
    }
  }

  private createAlert(
    severity: 'info' | 'warning' | 'critical',
    metric: string,
    value: number,
    threshold: number
  ): void {
    const alert: PerformanceAlert = {
      id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      severity,
      metric,
      message: `${metric} exceeded threshold: ${value.toFixed(2)}ms > ${threshold}ms`,
      timestamp: Date.now(),
      value,
      threshold,
    };

    this.alerts.add(alert);

    // Notify callbacks
    for (const callback of this.alertCallbacks) {
      try {
        callback(alert);
      } catch (error) {
        console.error('[PerformanceMonitor] Alert callback error:', error);
      }
    }
  }

  /**
   * Get performance summary
   */
  getSummary(): {
    metrics: Map<string, LatencyMetrics>;
    alerts: PerformanceAlert[];
    health: 'healthy' | 'degraded' | 'critical';
  } {
    const metrics = this.getAllMetrics();
    const alerts = this.getAlerts();

    // Determine health status
    let health: 'healthy' | 'degraded' | 'critical' = 'healthy';
    const criticalAlerts = alerts.filter(a => a.severity === 'critical');
    const warningAlerts = alerts.filter(a => a.severity === 'warning');

    if (criticalAlerts.length > 0) {
      health = 'critical';
    } else if (warningAlerts.length > 3) {
      health = 'degraded';
    }

    return { metrics, alerts, health };
  }
}

// ============================================================================
// Benchmark Suite
// ============================================================================

export interface BenchmarkCase {
  name: string;
  setup?: () => void | Promise<void>;
  operation: () => void | Promise<void>;
  teardown?: () => void | Promise<void>;
  iterations?: number;
  warmupIterations?: number;
}

export class BenchmarkSuite {
  private cases: Map<string, BenchmarkCase> = new Map();
  private results: Map<string, BenchmarkResult> = new Map();

  /**
   * Add benchmark case
   */
  add(benchmark: BenchmarkCase): void {
    this.cases.set(benchmark.name, benchmark);
  }

  /**
   * Run specific benchmark
   */
  async run(name: string): Promise<BenchmarkResult> {
    const benchmark = this.cases.get(name);
    if (!benchmark) {
      throw new Error(`Benchmark not found: ${name}`);
    }

    const iterations = benchmark.iterations ?? 100;
    const warmupIterations = benchmark.warmupIterations ?? 10;

    // Warmup
    for (let i = 0; i < warmupIterations; i++) {
      if (benchmark.setup) await benchmark.setup();
      await benchmark.operation();
      if (benchmark.teardown) await benchmark.teardown();
    }

    // Actual benchmark
    const durations: number[] = [];

    for (let i = 0; i < iterations; i++) {
      if (benchmark.setup) await benchmark.setup();

      const startTime = performance.now();
      await benchmark.operation();
      const duration = performance.now() - startTime;

      durations.push(duration);

      if (benchmark.teardown) await benchmark.teardown();
    }

    // Calculate results
    const totalDuration = durations.reduce((a, b) => a + b, 0);
    const avgDuration = totalDuration / durations.length;
    const opsPerSecond = 1000 / avgDuration;

    const result: BenchmarkResult = {
      name: benchmark.name,
      duration: totalDuration,
      operations: iterations,
      opsPerSecond,
      metrics: {
        avgDuration,
        minDuration: Math.min(...durations),
        maxDuration: Math.max(...durations),
        p50: durations.sort((a, b) => a - b)[Math.floor(durations.length * 0.5)],
        p95: durations.sort((a, b) => a - b)[Math.floor(durations.length * 0.95)],
        p99: durations.sort((a, b) => a - b)[Math.floor(durations.length * 0.99)],
      },
      success: true,
    };

    this.results.set(name, result);
    return result;
  }

  /**
   * Run all benchmarks
   */
  async runAll(): Promise<Map<string, BenchmarkResult>> {
    const results = new Map<string, BenchmarkResult>();

    for (const name of this.cases.keys()) {
      const result = await this.run(name);
      results.set(name, result);
    }

    return results;
  }

  /**
   * Get benchmark results
   */
  getResults(): Map<string, BenchmarkResult> {
    return new Map(this.results);
  }

  /**
   * Clear results
   */
  clearResults(): void {
    this.results.clear();
  }
}

// ============================================================================
// Memory Monitor
// ============================================================================

export class MemoryMonitor {
  private samples: MemoryMetrics[] = [];
  private maxSamples = 100;
  private interval: ReturnType<typeof setInterval> | null = null;

  /**
   * Start monitoring
   */
  start(sampleInterval: number = 1000): void {
    this.stop();

    this.interval = setInterval(() => {
      this.sample();
    }, sampleInterval);
  }

  /**
   * Stop monitoring
   */
  stop(): void {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }

  /**
   * Take memory sample
   */
  sample(): MemoryMetrics {
    const memory = this.getMemoryMetrics();

    this.samples.push(memory);

    // Keep only recent samples
    if (this.samples.length > this.maxSamples) {
      this.samples.shift();
    }

    return memory;
  }

  /**
   * Get current memory metrics
   */
  getMemoryMetrics(): MemoryMetrics {
    // Check if performance.memory is available
    if ('memory' in performance && (performance as any).memory) {
      const mem = (performance as any).memory;

      return {
        used: mem.usedJSHeapSize,
        total: mem.totalJSHeapSize,
        percentage: (mem.usedJSHeapSize / mem.jsHeapSizeLimit) * 100,
        heapUsed: mem.usedJSHeapSize,
        heapTotal: mem.totalJSHeapSize,
      };
    }

    // Fallback for environments without memory API
    return {
      used: 0,
      total: 0,
      percentage: 0,
    };
  }

  /**
   * Get memory statistics
   */
  getStats(): {
    current: MemoryMetrics;
    average: MemoryMetrics;
    peak: MemoryMetrics;
  } {
    if (this.samples.length === 0) {
      const current = this.getMemoryMetrics();
      return {
        current,
        average: current,
        peak: current,
      };
    }

    const current = this.samples[this.samples.length - 1];

    const average: MemoryMetrics = {
      used: this.samples.reduce((a, b) => a + b.used, 0) / this.samples.length,
      total: this.samples.reduce((a, b) => a + b.total, 0) / this.samples.length,
      percentage: this.samples.reduce((a, b) => a + b.percentage, 0) / this.samples.length,
    };

    const peak: MemoryMetrics = {
      used: Math.max(...this.samples.map(s => s.used)),
      total: Math.max(...this.samples.map(s => s.total)),
      percentage: Math.max(...this.samples.map(s => s.percentage)),
    };

    return { current, average, peak };
  }

  /**
   * Clear samples
   */
  clear(): void {
    this.samples = [];
  }
}

// ============================================================================
// Godot-Theia Performance Monitor
// ============================================================================

export class GodotTheiaPerformanceMonitor {
  private performance: PerformanceMonitor;
  private memory: MemoryMonitor;
  private benchmarks: BenchmarkSuite;
  private metrics: MetricsCollector;

  constructor() {
    this.performance = new PerformanceMonitor();
    this.memory = new MemoryMonitor();
    this.benchmarks = new BenchmarkSuite();
    this.metrics = new MetricsCollector();

    this.setupDefaultBenchmarks();
  }

  /**
   * Monitor scene update
   */
  async monitorSceneUpdate(
    scenePath: string,
    operation: () => Promise<void>
  ): Promise<void> {
    return await this.performance.monitor('scene_update', operation, {
      scene: scenePath,
    });
  }

  /**
   * Monitor hot reload
   */
  async monitorHotReload(
    files: string[],
    operation: () => Promise<void>
  ): Promise<void> {
    return await this.performance.monitor('hot_reload', operation, {
      files: files.join(','),
    });
  }

  /**
   * Monitor WebSocket message
   */
  async monitorWebSocketMessage(
    messageType: string,
    operation: () => Promise<void>
  ): Promise<void> {
    return await this.performance.monitor('websocket_message', operation, {
      message_type: messageType,
    });
  }

  /**
   * Monitor sync operation
   */
  async monitorSyncOperation(
    syncType: string,
    operation: () => Promise<void>
  ): Promise<void> {
    return await this.performance.monitor('sync_operation', operation, {
      sync_type: syncType,
    });
  }

  /**
   * Get performance summary
   */
  getPerformanceSummary() {
    return this.performance.getSummary();
  }

  /**
   * Get memory statistics
   */
  getMemoryStats() {
    return this.memory.getStats();
  }

  /**
   * Run benchmarks
   */
  async runBenchmarks(): Promise<Map<string, BenchmarkResult>> {
    return await this.benchmarks.runAll();
  }

  /**
   * Record custom metric
   */
  recordMetric(name: string, value: number, tags?: Record<string, string>): void {
    this.metrics.record(name, value, tags);
  }

  /**
   * Get metric statistics
   */
  getMetricStats(name: string): LatencyMetrics | null {
    return this.metrics.getStats(name);
  }

  /**
   * Start monitoring
   */
  start(): void {
    this.memory.start();
  }

  /**
   * Stop monitoring
   */
  stop(): void {
    this.memory.stop();
  }

  /**
   * Get comprehensive report
   */
  getReport(): {
    performance: ReturnType<typeof this.performance.getSummary>;
    memory: ReturnType<typeof this.memory.getStats>;
    benchmarks: Map<string, BenchmarkResult>;
    timestamp: number;
  } {
    return {
      performance: this.performance.getSummary(),
      memory: this.memory.getStats(),
      benchmarks: this.benchmarks.getResults(),
      timestamp: Date.now(),
    };
  }

  private setupDefaultBenchmarks(): void {
    // Scene diff benchmark
    this.benchmarks.add({
      name: 'scene_diff',
      iterations: 100,
      operation: async () => {
        // Simulate scene diff operation
        const scene = this.generateMockScene(100);
        // Simulate diff computation
        await new Promise(resolve => setTimeout(resolve, 1));
      },
    });

    // Binary encoding benchmark
    this.benchmarks.add({
      name: 'binary_encode',
      iterations: 1000,
      operation: async () => {
        // Simulate binary encoding
        const data = new ArrayBuffer(1024);
        await new Promise(resolve => setTimeout(resolve, 0.1));
      },
    });

    // Cache lookup benchmark
    this.benchmarks.add({
      name: 'cache_lookup',
      iterations: 10000,
      operation: async () => {
        // Simulate cache lookup
        const map = new Map<string, unknown>();
        map.set('test', { data: 'value' });
        map.get('test');
      },
    });
  }

  private generateMockScene(nodeCount: number): any {
    const nodes: any[] = [];

    for (let i = 0; i < nodeCount; i++) {
      nodes.push({
        id: `node_${i}`,
        type: 'Node',
        properties: {
          position: { x: Math.random() * 100, y: Math.random() * 100, z: Math.random() * 100 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        children: [],
      });
    }

    return {
      root: {
        id: 'root',
        type: 'Node',
        properties: {},
        children: nodes,
      },
    };
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

export function createMetricsCollector(maxSamples?: number): MetricsCollector {
  return new MetricsCollector(maxSamples);
}

export function createPerformanceMonitor(): PerformanceMonitor {
  return new PerformanceMonitor();
}

export function createBenchmarkSuite(): BenchmarkSuite {
  return new BenchmarkSuite();
}

export function createMemoryMonitor(): MemoryMonitor {
  return new MemoryMonitor();
}

export function createGodotTheiaPerformanceMonitor(): GodotTheiaPerformanceMonitor {
  return new GodotTheiaPerformanceMonitor();
}
