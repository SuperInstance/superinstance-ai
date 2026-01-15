/**
 * User Experience Performance Monitor for SuperInstance.AI
 *
 * Tracks performance metrics that users actually care about:
 * - Time to first interaction (<3s target)
 * - Response time (<100ms target)
 * - Loading satisfaction
 * - Error rate (<0.1% target)
 * - Memory usage
 * - Core Web Vitals
 *
 * @priority 4: Performance Monitoring for Delight
 */

import { injectable, inject } from '@theia/core';
import { PreferenceService } from '@theia/core/lib/browser/preferences/preference-service';
import { Emitter, Event } from '@theia/core';

export interface UserExperienceMetrics {
  // Core performance metrics
  timeToFirstInteraction: number;
  interactionLatency: number;
  responseTime: number;
  loadingSatisfaction: number; // 0-100 scale

  // Error and reliability metrics
  errorRate: number;
  crashRate: number;
  recoveryRate: number;

  // Memory and resource metrics
  memoryUsage: number;
  memoryLimit: number;
  cpuUsage: number;

  // User satisfaction metrics
  userSatisfaction: number; // 0-100 scale
  frictionScore: number; // 0-100 (lower is better)
  smoothnessScore: number; // 0-100

  // Timing metrics
  loadTime: number;
  firstContentfulPaint: number;
  largestContentfulPaint: number;
  firstInputDelay: number;
}

export interface InteractionEvent {
  type: 'click' | 'keypress' | 'scroll' | 'drag' | 'gesture';
  timestamp: number;
  duration?: number;
  element?: string;
  success: boolean;
}

export interface UserJourney {
  steps: InteractionEvent[];
  startTime: number;
  endTime: number;
  satisfaction: number;
  issues: string[];
}

@injectable()
export class UserExperienceMonitor {

  private metricsEmitter = new Emitter<UserExperienceMetrics>();
  private journeyEmitter = new Emitter<UserJourney>();

  private metrics: UserExperienceMetrics;
  private interactionEvents: InteractionEvent[] = [];
  private userJourneys: UserJourney[] = [];

  private targets = {
    timeToFirstInteraction: 3000, // 3 seconds
    interactionLatency: 100, // 100ms
    responseTime: 100, // 100ms
    loadingSatisfaction: 90, // 90%
    errorRate: 0.001, // 0.1%
    crashRate: 0.0001, // 0.01%
    memoryUsage: 500 * 1024 * 1024, // 500MB
    userSatisfaction: 95, // 95%
    frictionScore: 10, // 10%
    smoothnessScore: 90 // 90%
  };

  private monitoringInterval: NodeJS.Timeout | null = null;
  private isMonitoring = false;

  private interactionObserver: PerformanceObserver | null = null;
  private paintObserver: PerformanceObserver | null = null;
  private layoutObserver: PerformanceObserver | null = null;

  constructor(@inject(PreferenceService) private preferenceService: PreferenceService) {
    this.initializeMetrics();
    this.initializeMonitoring();
  }

  get onMetricsUpdate(): Event<UserExperienceMetrics> {
    return this.metricsEmitter.event;
  }

  get onJourneyComplete(): Event<UserJourney> {
    return this.journeyEmitter.event;
  }

  private initializeMetrics(): void {
    this.metrics = {
      timeToFirstInteraction: 0,
      interactionLatency: 0,
      responseTime: 0,
      loadingSatisfaction: 0,
      errorRate: 0,
      crashRate: 0,
      recoveryRate: 0,
      memoryUsage: 0,
      memoryLimit: 0,
      cpuUsage: 0,
      userSatisfaction: 0,
      frictionScore: 0,
      smoothnessScore: 0,
      loadTime: 0,
      firstContentfulPaint: 0,
      largestContentfulPaint: 0,
      firstInputDelay: 0
    };
  }

  private initializeMonitoring(): void {
    console.log('📊 Initializing User Experience Monitor');

    // Setup performance observers
    this.setupPerformanceObservers();

    // Setup interaction tracking
    this.setupInteractionTracking();

    // Setup error tracking
    this.setupErrorTracking();

    // Setup periodic monitoring
    this.startPeriodicMonitoring();

    // Setup user satisfaction tracking
    this.setupSatisfactionTracking();
  }

  private setupPerformanceObservers(): void {
    // Navigation timing for page load metrics
    const navigationObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.entryType === 'navigation') {
          this.metrics.loadTime = entry.loadEventEnd - entry.fetchStart;
          this.metrics.firstContentfulPaint = entry.domContentLoadedEventEnd - entry.fetchStart;
        }
      }
      this.calculateMetrics();
    });

    navigationObserver.observe({ entryTypes: ['navigation'] });

    // Paint timing
    this.paintObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.name === 'first-contentful-paint') {
          this.metrics.firstContentfulPaint = entry.startTime;
        } else if (entry.name === 'largest-contentful-paint') {
          this.metrics.largestContentfulPaint = entry.startTime;
        }
      }
      this.calculateMetrics();
    });

    this.paintObserver.observe({ entryTypes: ['paint'] });

    // Layout shifts (CLS)
    this.layoutObserver = new PerformanceObserver((list) => {
      let cls = 0;
      for (const entry of list.getEntries()) {
        if (entry.entryType === 'layout-shift' && !entry.hadRecentInput) {
          cls += entry.value;
        }
      }
      // Convert CLS to score (lower CLS is better)
      this.metrics.smoothnessScore = Math.max(0, 100 - cls * 1000);
      this.calculateMetrics();
    });

    this.layoutObserver.observe({ entryTypes: ['layout-shift'] });

    // First input delay
    const fidObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        this.metrics.firstInputDelay = entry.processingStart - entry.startTime;
      }
      this.calculateMetrics();
    });

    fidObserver.observe({ entryTypes: ['first-input'] });
  }

  private setupInteractionTracking(): void {
    // Track all user interactions
    document.addEventListener('click', (event) => {
      this.trackInteraction('click', event);
    }, { capture: true });

    document.addEventListener('keypress', (event) => {
      this.trackInteraction('keypress', event);
    }, { capture: true });

    document.addEventListener('scroll', (event) => {
      this.trackInteraction('scroll', event);
    }, { capture: true });

    // Track touch interactions for mobile
    document.addEventListener('touchstart', (event) => {
      this.trackInteraction('gesture', event);
    }, { capture: true });

    document.addEventListener('touchmove', (event) => {
      this.trackInteraction('drag', event);
    }, { capture: true });

    // Track drag operations
    document.addEventListener('dragstart', (event) => {
      this.trackInteraction('drag', event);
    }, { capture: true });
  }

  private trackInteraction(type: InteractionEvent['type'], event: Event): void {
    const interaction: InteractionEvent = {
      type,
      timestamp: performance.now(),
      success: true
    };

    // Add element info for debugging
    if (event.target instanceof HTMLElement) {
      interaction.element = event.target.className || event.target.tagName;
    }

    // Track duration if this is the first interaction
    if (this.metrics.timeToFirstInteraction === 0) {
      this.metrics.timeToFirstInteraction = interaction.timestamp;
    }

    this.interactionEvents.push(interaction);

    // Calculate interaction latency
    if (this.interactionEvents.length > 1) {
      const previous = this.interactionEvents[this.interactionEvents.length - 2];
      const latency = interaction.timestamp - previous.timestamp;
      this.metrics.interactionLatency = latency;
    }

    // Start a new user journey if this is the first interaction
    if (this.userJourneys.length === 0 || this.userJourneys[this.userJourneys.length - 1].endTime > 0) {
      this.startNewJourney(interaction);
    }

    // Add to current journey
    const currentJourney = this.userJourneys[this.userJourneys.length - 1];
    if (currentJourney) {
      currentJourney.steps.push(interaction);
    }

    this.calculateMetrics();
  }

  private startNewJourney(firstInteraction: InteractionEvent): void {
    const journey: UserJourney = {
      steps: [firstInteraction],
      startTime: firstInteraction.timestamp,
      endTime: 0,
      satisfaction: 0,
      issues: []
    };

    this.userJourneys.push(journey);
  }

  private setupErrorTracking(): void {
    // Track global errors
    window.addEventListener('error', (event) => {
      this.handleError({
        type: 'error',
        message: event.error?.message || event.message,
        timestamp: Date.now(),
        element: event.filename
      });
    });

    // Track unhandled promise rejections
    window.addEventListener('unhandledrejection', (event) => {
      this.handleError({
        type: 'promise',
        message: event.reason instanceof Error ? event.reason.message : String(event.reason),
        timestamp: Date.now()
      });
    });
  }

  private handleError(error: { type: string; message: string; timestamp: number; element?: string }): void {
    // Update error rate
    this.metrics.errorRate += 0.001;

    // Check if this was a crash
    if (error.type === 'uncaught exception' || error.message.includes('crash')) {
      this.metrics.crashRate += 0.0001;
    }

    // Log to current journey
    const currentJourney = this.userJourneys[this.userJourneys.length - 1];
    if (currentJourney) {
      currentJourney.issues.push(`${error.type}: ${error.message}`);
    }

    this.calculateMetrics();
  }

  private setupSatisfactionTracking(): void {
    // Simple satisfaction based on performance metrics
    setInterval(() => {
      this.calculateUserSatisfaction();
    }, 30000);
  }

  private calculateMetrics(): void {
    // Calculate derived metrics
    this.calculateResponseTime();
    this.calculateMemoryUsage();
    this.calculateFrictionScore();
    this.calculateSmoothnessScore();
    this.calculateLoadingSatisfaction();

    // Emit updated metrics
    this.metricsEmitter.fire(this.metrics);
  }

  private calculateResponseTime(): void {
    // Calculate average response time from interactions
    if (this.interactionEvents.length > 0) {
      const recentInteractions = this.interactionEvents.slice(-10); // Last 10 interactions
      const totalLatency = recentInteractions.reduce((sum, interaction) => {
        const latency = this.metrics.interactionLatency || 0;
        return sum + latency;
      }, 0);

      this.metrics.responseTime = totalLatency / recentInteractions.length;
    }
  }

  private calculateMemoryUsage(): void {
    if ('memory' in performance) {
      const memory = (performance as any).memory;
      this.metrics.memoryUsage = memory.usedJSHeapSize;
      this.metrics.memoryLimit = memory.jsHeapSizeLimit;
      this.metrics.cpuUsage = this.estimateCPUUsage();
    }
  }

  private estimateCPUUsage(): number {
    // Simple CPU usage estimation based on interaction frequency
    const recentInteractions = this.interactionEvents.filter(
      interaction => Date.now() - interaction.timestamp < 10000
    );

    // More interactions = higher estimated CPU usage
    return Math.min(100, recentInteractions.length * 5);
  }

  private calculateFrictionScore(): void {
    // Calculate friction based on errors, slow interactions, and high memory usage
    let friction = 0;

    // Add friction for errors
    friction += this.metrics.errorRate * 1000;

    // Add friction for slow interactions
    if (this.metrics.interactionLatency > 200) {
      friction += (this.metrics.interactionLatency - 100) / 10;
    }

    // Add friction for high memory usage
    if (this.metrics.memoryUsage > this.targets.memoryUsage * 0.8) {
      const memoryRatio = this.metrics.memoryUsage / this.targets.memoryUsage;
      friction += (memoryRatio - 1) * 50;
    }

    this.metrics.frictionScore = Math.min(100, friction);
  }

  private calculateSmoothnessScore(): void {
    // Smoothness is influenced by various factors
    let smoothness = 100;

    // Reduce score for high interaction latency
    if (this.metrics.interactionLatency > 50) {
      smoothness -= (this.metrics.interactionLatency - 50) / 2;
    }

    // Reduce score for errors
    smoothness -= this.metrics.errorRate * 5000;

    // Reduce score for high memory usage
    if (this.metrics.memoryUsage > this.targets.memoryUsage * 0.7) {
      const memoryRatio = this.metrics.memoryUsage / this.targets.memoryUsage;
      smoothness -= (memoryRatio - 1) * 20;
    }

    this.metrics.smoothnessScore = Math.max(0, smoothness);
  }

  private calculateLoadingSatisfaction(): void {
    // Calculate loading satisfaction based on load time and first interaction
    let satisfaction = 100;

    // Reduce satisfaction for slow load time
    if (this.metrics.loadTime > 2000) {
      satisfaction -= (this.metrics.loadTime - 2000) / 20;
    }

    // Reduce satisfaction for slow first interaction
    if (this.metrics.timeToFirstInteraction > 3000) {
      satisfaction -= (this.metrics.timeToFirstInteraction - 3000) / 30;
    }

    // Reduce satisfaction for high first input delay
    if (this.metrics.firstInputDelay > 100) {
      satisfaction -= (this.metrics.firstInputDelay - 100) / 2;
    }

    this.metrics.loadingSatisfaction = Math.max(0, satisfaction);
  }

  private calculateUserSatisfaction(): void {
    // Overall user satisfaction based on all metrics
    let satisfaction = 100;

    // Weight different factors
    satisfaction -= this.metrics.frictionScore * 0.3;
    satisfaction -= (100 - this.metrics.smoothnessScore) * 0.2;
    satisfaction -= (100 - this.metrics.loadingSatisfaction) * 0.2;
    satisfaction -= this.metrics.errorRate * 1000;
    satisfaction -= this.metrics.crashRate * 5000;

    this.metrics.userSatisfaction = Math.max(0, Math.min(100, satisfaction));

    // Complete current journey
    this.completeCurrentJourney();
  }

  private completeCurrentJourney(): void {
    const currentJourney = this.userJourneys[this.userJourneys.length - 1];
    if (currentJourney) {
      currentJourney.endTime = Date.now();
      currentJourney.satisfaction = this.metrics.userSatisfaction;
      this.journeyEmitter.fire(currentJourney);

      // Keep only recent journeys
      if (this.userJourneys.length > 50) {
        this.userJourneys = this.userJourneys.slice(-50);
      }
    }
  }

  private startPeriodicMonitoring(): void {
    this.isMonitoring = true;

    // Update metrics every 5 seconds
    this.monitoringInterval = setInterval(() => {
      this.calculateMetrics();
    }, 5000);

    // Report to analytics if available
    setInterval(() => {
      this.reportToAnalytics();
    }, 60000);
  }

  private reportToAnalytics(): void {
    // Send metrics to analytics service
    const metricsToReport = {
      // Core metrics
      ttfi: this.metrics.timeToFirstInteraction,
      response_time: this.metrics.responseTime,
      error_rate: this.metrics.errorRate,
      satisfaction: this.metrics.userSatisfaction,

      // Web vitals
      fcp: this.metrics.firstContentfulPaint,
      lcp: this.metrics.largestContentfulPaint,
      fid: this.metrics.firstInputDelay,

      // Custom metrics
      friction: this.metrics.frictionScore,
      smoothness: this.metrics.smoothnessScore,
      loading_satisfaction: this.metrics.loadingSatisfaction
    };

    // Send to Google Analytics or custom service
    if (window.gtag) {
      window.gtag('event', 'ux_metrics', metricsToReport);
    }
  }

  // Public API
  getMetrics(): UserExperienceMetrics {
    return { ...this.metrics };
  }

  getJourneyHistory(): UserJourney[] {
    return [...this.userJourneys];
  }

  getCurrentJourney(): UserJourney | null {
    if (this.userJourneys.length > 0) {
      return this.userJourneys[this.userJourneys.length - 1];
    }
    return null;
  }

  recordCustomEvent(event: { type: string; data: any; timestamp?: number }): void {
    // Record custom user events for better insights
    console.log('Custom event recorded:', event);
  }

  async generateReport(): Promise<{
    summary: UserExperienceMetrics;
    trends: {
      responseTime: number[];
      satisfaction: number[];
      errorRate: number[];
    };
    recommendations: string[];
  }> {
    // Generate comprehensive UX report
    const trends = {
      responseTime: this.extractTrend('responseTime'),
      satisfaction: this.extractTrend('userSatisfaction'),
      errorRate: this.extractTrend('errorRate')
    };

    const recommendations = this.generateRecommendations();

    return {
      summary: this.metrics,
      trends,
      recommendations
    };
  }

  private extractTrend(metric: keyof UserExperienceMetrics): number[] {
    // Extract trend data from recent history
    // This would typically track metrics over time
    return [this.metrics[metric] as number];
  }

  private generateRecommendations(): string[] {
    const recommendations: string[] = [];

    // Check against targets
    if (this.metrics.timeToFirstInteraction > this.targets.timeToFirstInteraction) {
      recommendations.push('Improve time to first interaction by optimizing resource loading');
    }

    if (this.metrics.responseTime > this.targets.responseTime) {
      recommendations.push('Optimize response time by improving code efficiency');
    }

    if (this.metrics.errorRate > this.targets.errorRate) {
      recommendations.push('Reduce error rate by implementing better error handling');
    }

    if (this.metrics.frictionScore > 20) {
      recommendations.push('Reduce user friction by simplifying workflows');
    }

    if (this.metrics.smoothnessScore < 80) {
      recommendations.push('Improve smoothness by optimizing animations and transitions');
    }

    return recommendations;
  }

  isMeetingTargets(): boolean {
    return (
      this.metrics.timeToFirstInteraction <= this.targets.timeToFirstInteraction &&
      this.metrics.responseTime <= this.targets.responseTime &&
      this.metrics.errorRate <= this.targets.errorRate &&
      this.metrics.userSatisfaction >= this.targets.userSatisfaction
    );
  }

  getPerformanceScore(): number {
    // Calculate overall performance score (0-100)
    const weights = {
      timeToFirstInteraction: 0.2,
      responseTime: 0.2,
      userSatisfaction: 0.3,
      errorRate: 0.2,
      smoothnessScore: 0.1
    };

    let score = 0;

    // Time to first interaction (lower is better)
    const ttfiScore = Math.max(0, 100 - (this.metrics.timeToFirstInteraction / this.targets.timeToFirstInteraction) * 100);
    score += ttfiScore * weights.timeToFirstInteraction;

    // Response time (lower is better)
    const responseScore = Math.max(0, 100 - (this.metrics.responseTime / this.targets.responseTime) * 100);
    score += responseScore * weights.responseTime;

    // User satisfaction (higher is better)
    score += this.metrics.userSatisfaction * weights.userSatisfaction;

    // Error rate (lower is better)
    const errorScore = Math.max(0, 100 - (this.metrics.errorRate / this.targets.errorRate) * 100);
    score += errorScore * weights.errorRate;

    // Smoothness (higher is better)
    score += this.metrics.smoothnessScore * weights.smoothnessScore;

    return Math.round(score);
  }

  stopMonitoring(): void {
    this.isMonitoring = false;
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
    }
  }

  startMonitoring(): void {
    if (!this.isMonitoring) {
      this.startPeriodicMonitoring();
    }
  }
}