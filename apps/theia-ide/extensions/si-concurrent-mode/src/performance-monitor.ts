/**
 * Performance Monitor for Theia Concurrent Mode
 *
 * Real-time performance monitoring and optimization for edge-native development
 */

import { injectable } from '@theia/core/shared/inversify';
import { Event, Emitter } from '@theia/core/lib/common/event';

export interface PerformanceMetrics {
    timestamp: number;
    cpu: number;
    memory: number;
    gpu?: number;
    network: {
        latency: number;
        bandwidth: number;
        connections: number;
    };
    workers: {
        active: number;
        total: number;
        averageCpu: number;
        averageMemory: number;
    };
    editor: {
        activeTabs: number;
        averageLatency: number;
        concurrentEditors: number;
    };
    memoryBridge: {
        connected: boolean;
        activeChannels: number;
        bufferSize: number;
        throughput: number;
    };
    optimization: {
        enabled: boolean;
        lastOptimization: number;
        improvements: number;
    };
}

export interface PerformanceAlert {
    id: string;
    type: 'warning' | 'error' | 'info';
    category: string;
    message: string;
    timestamp: number;
    metrics: Partial<PerformanceMetrics>;
    suggestions: string[];
}

@injectable()
export class PerformanceMonitor {

    private readonly onMetricsChangeEmitter = new Emitter<PerformanceMetrics>();
    private readonly onAlertEmitter = new Emitter<PerformanceAlert>();

    private metrics: PerformanceMetrics;
    private alerts: PerformanceAlert[] = [];
    private metricsHistory: PerformanceMetrics[] = [];
    private maxHistorySize = 1000;

    private monitoringInterval: number | null = null;
    private lastMetricsUpdate = 0;

    get onMetricsChange(): Event<PerformanceMetrics> {
        return this.onMetricsChangeEmitter.event;
    }

    get onAlert(): Event<PerformanceAlert> {
        return this.onAlertEmitter.event;
    }

    constructor() {
        this.initializeMetrics();
    }

    async start(): Promise<void> {
        console.log('📊 Starting performance monitoring');

        // Start monitoring interval
        this.monitoringInterval = window.setInterval(() => {
            this.collectMetrics();
        }, 1000); // Collect metrics every second

        // Initial metrics collection
        await this.collectMetrics();
    }

    stop(): void {
        console.log('📊 Stopping performance monitoring');

        if (this.monitoringInterval) {
            window.clearInterval(this.monitoringInterval);
            this.monitoringInterval = null;
        }
    }

    // Metrics collection

    async collectMetrics(): Promise<void> {
        const startTime = performance.now();

        // Collect system metrics
        const systemMetrics = await this.collectSystemMetrics();

        // Collect editor metrics
        const editorMetrics = await this.collectEditorMetrics();

        // Collect worker metrics
        const workerMetrics = await this.collectWorkerMetrics();

        // Collect memory bridge metrics
        const memoryBridgeMetrics = await this.collectMemoryBridgeMetrics();

        // Combine all metrics
        this.metrics = {
            timestamp: Date.now(),
            cpu: systemMetrics.cpu,
            memory: systemMetrics.memory,
            gpu: systemMetrics.gpu,
            network: systemMetrics.network,
            workers: workerMetrics,
            editor: editorMetrics,
            memoryBridge: memoryBridgeMetrics,
            optimization: {
                enabled: true,
                lastOptimization: this.metrics?.optimization?.lastOptimization || 0,
                improvements: this.metrics?.optimization?.improvements || 0
            }
        };

        // Check for performance issues
        await this.checkForIssues();

        // Store in history
        this.storeMetrics();

        // Update last metrics time
        this.lastMetricsUpdate = performance.now();

        // Fire event
        this.onMetricsChangeEmitter.fire(this.metrics);
    }

    private async collectSystemMetrics(): Promise<{
        cpu: number;
        memory: number;
        gpu?: number;
        network: {
            latency: number;
            bandwidth: number;
            connections: number;
        };
    }> {
        return new Promise((resolve) => {
            // Collect CPU usage
            const cpu = this.collectCpuUsage();

            // Collect memory usage
            const memory = this.collectMemoryUsage();

            // Collect GPU usage (if available)
            const gpu = this.collectGpuUsage();

            // Collect network metrics
            const network = this.collectNetworkMetrics();

            resolve({
                cpu,
                memory,
                gpu,
                network
            });
        });
    }

    private collectCpuUsage(): number {
        // Mock CPU usage collection
        // In real implementation, this would use Performance API
        return Math.random() * 100;
    }

    private collectMemoryUsage(): number {
        // Mock memory usage collection
        if ((window as any).performance?.memory) {
            const memory = (window as any).performance.memory;
            return memory.usedJSHeapSize / memory.totalJSHeapSize * 100;
        }
        return Math.random() * 100;
    }

    private collectGpuUsage(): number | undefined {
        // Mock GPU usage collection
        // In real implementation, this would use WebGL or WebGPU
        if (Math.random() > 0.7) {
            return Math.random() * 100;
        }
        return undefined;
    }

    private collectNetworkMetrics(): {
        latency: number;
        bandwidth: number;
        connections: number;
    } {
        return {
            latency: Math.random() * 100,
            bandwidth: Math.random() * 1000,
            connections: Math.floor(Math.random() * 50)
        };
    }

    private async collectEditorMetrics(): Promise<{
        activeTabs: number;
        averageLatency: number;
        concurrentEditors: number;
    }> {
        return new Promise((resolve) => {
            // Mock editor metrics collection
            resolve({
                activeTabs: Math.floor(Math.random() * 10),
                averageLatency: Math.random() * 10,
                concurrentEditors: Math.floor(Math.random() * 20)
            });
        });
    }

    private async collectWorkerMetrics(): Promise<{
        active: number;
        total: number;
        averageCpu: number;
        averageMemory: number;
    }> {
        return new Promise((resolve) => {
            // Mock worker metrics collection
            resolve({
                active: Math.floor(Math.random() * 4),
                total: 4,
                averageCpu: Math.random() * 25,
                averageMemory: Math.random() * 50
            });
        });
    }

    private async collectMemoryBridgeMetrics(): Promise<{
        connected: boolean;
        activeChannels: number;
        bufferSize: number;
        throughput: number;
    }> {
        return new Promise((resolve) => {
            // Mock memory bridge metrics collection
            resolve({
                connected: Math.random() > 0.1,
                activeChannels: Math.floor(Math.random() * 4),
                bufferSize: 1024 * 1024, // 1MB
                throughput: Math.random() * 1000
            });
        });
    }

    // Performance analysis

    private async checkForIssues(): Promise<void> {
        // Check for CPU issues
        if (this.metrics.cpu > 80) {
            this.createAlert({
                type: 'warning',
                category: 'cpu',
                message: `High CPU usage: ${this.metrics.cpu.toFixed(1)}%`,
                suggestions: [
                    'Consider reducing worker count',
                    'Enable CPU optimization',
                    'Close unnecessary tabs'
                ]
            });
        }

        // Check for memory issues
        if (this.metrics.memory > 85) {
            this.createAlert({
                type: 'error',
                category: 'memory',
                message: `High memory usage: ${this.metrics.memory.toFixed(1)}%`,
                suggestions: [
                    'Clear memory cache',
                    'Restart IDE',
                    'Increase memory allocation'
                ]
            });
        }

        // Check for network issues
        if (this.metrics.network.latency > 100) {
            this.createAlert({
                type: 'warning',
                category: 'network',
                message: `High network latency: ${this.metrics.network.latency.toFixed(1)}ms`,
                suggestions: [
                    'Check network connection',
                    'Restart network services',
                    'Use local development mode'
                ]
            });
        }

        // Check for worker issues
        if (this.metrics.workers.averageCpu > 90) {
            this.createAlert({
                type: 'warning',
                category: 'worker',
                message: `High worker CPU usage: ${this.metrics.workers.averageCpu.toFixed(1)}%`,
                suggestions: [
                    'Balance worker load',
                    'Optimize worker tasks',
                    'Consider worker scaling'
                ]
            });
        }

        // Check for editor issues
        if (this.metrics.editor.averageLatency > 50) {
            this.createAlert({
                type: 'warning',
                category: 'editor',
                message: `High editor latency: ${this.metrics.editor.averageLatency.toFixed(1)}ms`,
                suggestions: [
                    'Enable concurrent editing optimization',
                    'Close unnecessary editors',
                    'Increase editor timeout'
                ]
            });
        }
    }

    private createAlert(alert: Omit<PerformanceAlert, 'id' | 'timestamp'>): void {
        const newAlert: PerformanceAlert = {
            ...alert,
            id: `alert-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            timestamp: Date.now(),
            metrics: { ...this.metrics }
        };

        this.alerts.push(newAlert);
        this.onAlertEmitter.fire(newAlert);

        // Keep only last 100 alerts
        if (this.alerts.length > 100) {
            this.alerts.shift();
        }
    }

    // Metrics storage

    private storeMetrics(): void {
        this.metricsHistory.push({ ...this.metrics });

        // Keep history size limited
        if (this.metricsHistory.length > this.maxHistorySize) {
            this.metricsHistory.shift();
        }
    }

    // Public API

    getCurrentMetrics(): PerformanceMetrics {
        return { ...this.metrics };
    }

    getMetricsHistory(): PerformanceMetrics[] {
        return [...this.metricsHistory];
    }

    getAlerts(): PerformanceAlert[] {
        return [...this.alerts];
    }

    getAlertsByType(type: PerformanceAlert['type']): PerformanceAlert[] {
        return this.alerts.filter(alert => alert.type === type);
    }

    getAlertsByCategory(category: string): PerformanceAlert[] {
        return this.alerts.filter(alert => alert.category === category);
    }

    clearAlerts(): void {
        this.alerts = [];
    }

    // Performance analysis

    getTrend(metric: keyof PerformanceMetrics, window: number = 60): 'increasing' | 'decreasing' | 'stable' {
        const recentMetrics = this.metricsHistory.slice(-window);
        if (recentMetrics.length < 2) return 'stable';

        const values = recentMetrics.map(m => m[metric] as number);
        const firstHalf = values.slice(0, Math.floor(values.length / 2));
        const secondHalf = values.slice(Math.floor(values.length / 2));

        const firstAvg = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
        const secondAvg = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;

        const change = ((secondAvg - firstAvg) / firstAvg) * 100;

        if (Math.abs(change) < 5) return 'stable';
        return change > 0 ? 'increasing' : 'decreasing';
    }

    getOptimizationSuggestions(): string[] {
        const suggestions: string[] = [];

        // CPU suggestions
        if (this.metrics.cpu > 80) {
            suggestions.push('Reduce CPU usage by limiting active workers');
        }

        // Memory suggestions
        if (this.metrics.memory > 85) {
            suggestions.push('Clear memory cache and restart services');
        }

        // Network suggestions
        if (this.metrics.network.latency > 100) {
            suggestions.push('Optimize network connections and reduce latency');
        }

        // Worker suggestions
        if (this.metrics.workers.averageCpu > 90) {
            suggestions.push('Balance worker load and optimize task distribution');
        }

        // Editor suggestions
        if (this.metrics.editor.averageLatency > 50) {
            suggestions.push('Enable editor optimization for better performance');
        }

        // Memory bridge suggestions
        if (!this.metrics.memoryBridge.connected) {
            suggestions.push('Connect memory bridge for enhanced performance');
        }

        return suggestions;
    }

    // Performance recording

    recordMetric(name: string, value: number): void {
        // Record custom metric
        console.log(`📊 Metric recorded: ${name} = ${value}`);
    }

    recordEvent(event: string, data?: any): void {
        // Record performance event
        console.log(`📊 Event recorded: ${event}`, data);
    }

    // Cleanup

    dispose(): void {
        this.stop();
        this.metricsHistory = [];
        this.alerts = [];
    }

    // Initialization

    private initializeMetrics(): void {
        this.metrics = {
            timestamp: Date.now(),
            cpu: 0,
            memory: 0,
            gpu: undefined,
            network: {
                latency: 0,
                bandwidth: 0,
                connections: 0
            },
            workers: {
                active: 0,
                total: 0,
                averageCpu: 0,
                averageMemory: 0
            },
            editor: {
                activeTabs: 0,
                averageLatency: 0,
                concurrentEditors: 0
            },
            memoryBridge: {
                connected: false,
                activeChannels: 0,
                bufferSize: 0,
                throughput: 0
            },
            optimization: {
                enabled: true,
                lastOptimization: 0,
                improvements: 0
            }
        };
    }
}