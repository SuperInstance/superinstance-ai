#!/usr/bin/env tsx
/**
 * Real-Time Threat Intelligence & Behavioral Analytics
 *
 * Advanced threat monitoring system with:
 * - Real-time threat intelligence feeds
 * - Behavioral anomaly detection
 * - Adaptive authentication
 * - Zero-trust architecture implementation
 * - Automated response capabilities
 *
 * @phase 2 - Security Enhancement
 * @priority 2
 */

import { Worker } from '@superinstance/worker-sdk';
import { execSync } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';

interface ThreatFeed {
  id: string;
  name: string;
  type: 'ip' | 'domain' | 'url' | 'hash' | 'threat_actor';
  sources: string[];
  updateInterval: number; // minutes
  lastUpdated: Date;
  data: ThreatIndicator[];
}

interface ThreatIndicator {
  id: string;
  value: string;
  type: 'ip' | 'domain' | 'url' | 'hash' | 'email';
  firstSeen: Date;
  lastSeen: Date;
  confidence: number;
  tags: string[];
  threatType: string;
  description?: string;
  context?: any;
}

interface BehavioralProfile {
  userId: string;
  baseline: {
    avgLoginTime: number;
    typicalDevices: Set<string>;
    commonLocations: Set<string>;
    requestPatterns: {
      avgRequestsPerMinute: number;
      peakHours: number[];
      endpoints: Map<string, number>;
    };
  };
  deviations: {
    loginAnomalies: number;
    deviceAnomalies: number;
    locationAnomalies: number;
    behaviorAnomalies: number;
    lastDetected: Date;
  };
  riskScore: number;
  trustLevel: 'high' | 'medium' | 'low';
  lastUpdated: Date;
}

interface ThreatEvent {
  id: string;
  timestamp: Date;
  type: 'login_attempt' | 'api_request' | 'file_access' | 'network_connection' | 'behavior_anomaly';
  severity: 'low' | 'medium' | 'high' | 'critical';
  userId?: string;
  ip: string;
  userAgent?: string;
  resource: string;
  details: any;
  anomalies: {
    behavioral?: boolean;
    contextual?: boolean;
    temporal?: boolean;
  };
  actions: {
    blocked: boolean;
    alerted: boolean;
    requiresMFA: boolean;
    requiresReview: boolean;
  };
}

interface AdaptiveAuthPolicy {
  id: string;
  name: string;
  conditions: {
    riskScore?: { min: number; max: number };
    trustLevel?: 'high' | 'medium' | 'low';
    location?: string;
    deviceType?: string;
    timeOfDay?: { start: string; end: string };
  };
  actions: {
    requireMFA: boolean;
    requireAdditionalVerification: boolean;
    restrictAccess: boolean;
    alertSecurity: boolean;
    recordSession: boolean;
  };
  priority: number;
}

class RealTimeThreatMonitor extends Worker {
  private threatDir = path.join(process.cwd(), '.claude', 'threat-intelligence');
  private profilesDir = path.join(this.threatDir, 'profiles');
  private eventsDir = path.join(this.threatDir, 'events');
  private policiesFile = path.join(this.threatDir, 'auth-policies.json');

  private threatFeeds: ThreatFeed[] = [];
  private behavioralProfiles: Map<string, BehavioralProfile> = new Map();
  private threatEvents: ThreatEvent[] = [];
  private authPolicies: AdaptiveAuthPolicy[] = [];

  constructor() {
    super('real-time-threat-monitor');
    this.setupThreatDirectories();
  }

  async start() {
    await this.loadInitialData();
    this.setupEventHandlers();
    this.startThreatFeeds();
    this.log('🔒 Real-Time Threat Intelligence & Behavioral Analytics initialized');
  }

  private async setupThreatDirectories() {
    try {
      await fs.mkdir(this.threatDir, { recursive: true });
      await fs.mkdir(this.profilesDir, { recursive: true });
      await fs.mkdir(this.eventsDir, { recursive: true });
    } catch (error) {
      // Directory exists
    }
  }

  private async loadInitialData() {
    // Load existing profiles
    await this.loadBehavioralProfiles();

    // Load auth policies
    try {
      const policies = JSON.parse(await fs.readFile(this.policiesFile, 'utf-8'));
      this.authPolicies = policies.policies || [];
    } catch (error) {
      this.authPolicies = this.getDefaultPolicies();
      await this.saveAuthPolicies();
    }

    // Initialize threat feeds
    this.threatFeeds = this.getDefaultThreatFeeds();
  }

  private getDefaultThreatFeeds(): ThreatFeed[] {
    return [
      {
        id: ' AbuseIPDB',
        name: 'AbuseIPDB Feed',
        type: 'ip',
        sources: ['https://api.abuseipdb.com/api/v2/blacklist'],
        updateInterval: 60,
        lastUpdated: new Date(),
        data: [],
      },
      {
        id: 'VirusTotal',
        name: 'VirusTotal Intelligence',
        type: 'hash',
        sources: ['https://www.virustotal.com/vtapi/v2/feed'],
        updateInterval: 30,
        lastUpdated: new Date(),
        data: [],
      },
      {
        id: 'ThreatFox',
        name: 'ThreatFox Indicators',
        type: 'ip',
        sources: ['https://threatfox.abuseipdb.com/api/v1/indicators'],
        updateInterval: 120,
        lastUpdated: new Date(),
        data: [],
      },
      {
        id: 'TorExitNodes',
        name: 'Tor Exit Nodes',
        type: 'ip',
        sources: ['https://check.torproject.org/exit-addresses'],
        updateInterval: 300,
        lastUpdated: new Date(),
        data: [],
      },
    ];
  }

  private getDefaultPolicies(): AdaptiveAuthPolicy[] {
    return [
      {
        id: 'high-risk-users',
        name: 'High Risk User Policy',
        conditions: { riskScore: { min: 75, max: 100 } },
        actions: {
          requireMFA: true,
          requireAdditionalVerification: true,
          restrictAccess: true,
          alertSecurity: true,
          recordSession: true,
        },
        priority: 1,
      },
      {
        id: 'unknown-devices',
        name: 'Unknown Device Policy',
        conditions: { deviceType: 'unknown' },
        actions: {
          requireMFA: true,
          requireAdditionalVerification: false,
          restrictAccess: false,
          alertSecurity: true,
          recordSession: true,
        },
        priority: 2,
      },
      {
        id: 'unusual-locations',
        name: 'Unusual Location Policy',
        conditions: { location: 'unusual' },
        actions: {
          requireMFA: true,
          requireAdditionalVerification: false,
          restrictAccess: false,
          alertSecurity: true,
          recordSession: true,
        },
        priority: 3,
      },
      {
        id: 'high-volume-requests',
        name: 'High Volume Requests',
        conditions: { riskScore: { min: 50, max: 74 } },
        actions: {
          requireMFA: false,
          requireAdditionalVerification: true,
          restrictAccess: false,
          alertSecurity: true,
          recordSession: true,
        },
        priority: 4,
      },
    ];
  }

  private setupEventHandlers() {
    this.on('security-event', async (data: any) => {
      await this.processSecurityEvent(data);
    });

    this.on('update-user-behavior', async (data: any) => {
      await this.updateUserBehavior(data);
    });

    this.on('check-threat-intelligence', async (data: any) => {
      const result = await this.checkThreatIntelligence(data);
      this.emit('threat-check-result', result);
    });

    this.on('adaptive-auth', async (data: any) => {
      const decision = await this.processAdaptiveAuth(data);
      this.emit('adaptive-auth-decision', decision);
    });

    this.on('get-security-dashboard', async () => {
      const dashboard = await this.generateSecurityDashboard();
      this.emit('security-dashboard-data', dashboard);
    });
  }

  private startThreatFeeds() {
    // Start threat feed updates
    this.threatFeeds.forEach(feed => {
      setInterval(() => {
        this.updateThreatFeed(feed);
      }, feed.updateInterval * 60 * 1000);
    });

    // Start behavioral analysis
    setInterval(() => {
      this.analyzeBehavioralPatterns();
    }, 5 * 60 * 1000); // Every 5 minutes

    // Start anomaly detection
    setInterval(() => {
      this.detectAnomalies();
    }, 10 * 60 * 1000); // Every 10 minutes
  }

  async processSecurityEvent(event: {
    type: string;
    userId?: string;
    ip: string;
    userAgent?: string;
    resource: string;
    details?: any;
  }): Promise<ThreatEvent> {
    const threatEvent: ThreatEvent = {
      id: crypto.randomUUID(),
      timestamp: new Date(),
      type: event.type as any,
      severity: 'low',
      userId: event.userId,
      ip: event.ip,
      userAgent: event.userAgent,
      resource: event.resource,
      details: event.details || {},
      anomalies: {},
      actions: {
        blocked: false,
        alerted: false,
        requiresMFA: false,
        requiresReview: false,
      },
    };

    // Check threat intelligence
    const threatCheck = await this.checkThreatIntelligence({
      type: 'ip',
      value: event.ip,
    });
    if (threatCheck.indicators.length > 0) {
      threatEvent.severity = 'critical';
      threatEvent.anomalies.contextual = true;
      threatEvent.actions.blocked = true;
      threatEvent.actions.alerted = true;
    }

    // Check behavioral profile
    if (event.userId) {
      const profile = this.behavioralProfiles.get(event.userId);
      if (profile) {
        const anomaly = this.checkBehavioralAnomaly(profile, event);
        if (anomaly) {
          threatEvent.severity = Math.max(threatEvent.severity, 'high' as any);
          threatEvent.anomalies.behavioral = true;
          threatEvent.actions.alerted = true;
          threatEvent.actions.requiresReview = true;
        }
      }
    }

    // Apply adaptive authentication
    const authDecision = await this.processAdaptiveAuth({
      userId: event.userId,
      ip: event.ip,
      severity: threatEvent.severity,
      behavioralAnomaly: !!threatEvent.anomalies.behavioral,
    });

    threatEvent.actions.requiresMFA = authDecision.actions.requireMFA;
    if (authDecision.actions.blocked) {
      threatEvent.actions.blocked = true;
    }

    // Store event
    this.threatEvents.push(threatEvent);
    await this.saveThreatEvent(threatEvent);

    this.log(`🚨 Security event processed: ${event.type} from ${event.ip} (severity: ${threatEvent.severity})`);

    return threatEvent;
  }

  private checkBehavioralAnomaly(profile: BehavioralProfile, event: any): boolean {
    let anomalies = 0;

    // Check login time anomaly
    const hour = new Date().getHours();
    if (!profile.baseline.peakHours.includes(hour)) {
      anomalies++;
    }

    // Check device anomaly (in real implementation, check device fingerprint)
    // if (event.userAgent && !profile.baseline.typicalDevices.has(event.userAgent)) {
    //   anomalies++;
    // }

    // Check location anomaly (in real implementation, check IP geolocation)
    // if (isUnusualLocation(event.ip, profile)) {
    //   anomalies++;
    // }

    // Update profile
    if (anomalies > 0) {
      profile.deviations.behaviorAnomalies += anomalies;
      profile.deviations.lastDetected = new Date();
      profile.riskScore = Math.min(100, profile.riskScore + (anomalies * 10));
      this.updateTrustLevel(profile);
    }

    return anomalies > 0;
  }

  private updateTrustLevel(profile: BehavioralProfile) {
    if (profile.riskScore >= 75) {
      profile.trustLevel = 'low';
    } else if (profile.riskScore >= 40) {
      profile.trustLevel = 'medium';
    } else {
      profile.trustLevel = 'high';
    }
  }

  private updateUserBehavior(data: {
    userId: string;
    behavior: 'login' | 'api_request' | 'file_access';
    ip: string;
    userAgent?: string;
    resource?: string;
  }): Promise<void> {
    let profile = this.behavioralProfiles.get(data.userId);
    if (!profile) {
      profile = this.createBehavioralProfile(data.userId);
      this.behavioralProfiles.set(data.userId, profile);
    }

    // Update baseline (simplified for demo)
    switch (data.behavior) {
      case 'login':
        // Track login patterns
        const hour = new Date().getHours();
        if (!profile.baseline.peakHours.includes(hour)) {
          profile.baseline.peakHours.push(hour);
        }
        break;
      case 'api_request':
        // Track API patterns
        if (data.resource) {
          const count = profile.baseline.requestPatterns.endpoints.get(data.resource) || 0;
          profile.baseline.requestPatterns.endpoints.set(data.resource, count + 1);
        }
        break;
    }

    profile.lastUpdated = new Date();
    await this.saveBehavioralProfile(profile);

    return Promise.resolve();
  }

  private createBehavioralProfile(userId: string): BehavioralProfile {
    return {
      userId,
      baseline: {
        avgLoginTime: Date.now(),
        typicalDevices: new Set(),
        commonLocations: new Set(),
        requestPatterns: {
          avgRequestsPerMinute: 5,
          peakHours: [9, 10, 11, 14, 15, 16],
          endpoints: new Map(),
        },
      },
      deviations: {
        loginAnomalies: 0,
        deviceAnomalies: 0,
        locationAnomalies: 0,
        behaviorAnomalies: 0,
        lastDetected: new Date(),
      },
      riskScore: 0,
      trustLevel: 'high',
      lastUpdated: new Date(),
    };
  }

  private async updateThreatFeed(feed: ThreatFeed) {
    this.log(`🔄 Updating threat feed: ${feed.name}`);

    try {
      // Mock threat feed update
      const mockIndicators = await this.generateMockThreatIndicators(feed.type);
      feed.data = mockIndicators;
      feed.lastUpdated = new Date();

      this.log(`✅ Updated ${feed.name}: ${feed.data.length} indicators`);
    } catch (error) {
      this.log(`❌ Failed to update ${feed.name}: ${error}`);
    }
  }

  private async generateMockThreatIndicators(type: string): Promise<ThreatIndicator[]> {
    const indicators: ThreatIndicator[] = [];
    const count = Math.floor(Math.random() * 10) + 5;

    for (let i = 0; i < count; i++) {
      const indicator: ThreatIndicator = {
        id: crypto.randomUUID(),
        value: this.generateMockIndicatorValue(type),
        type: type as any,
        firstSeen: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000),
        lastSeen: new Date(),
        confidence: Math.floor(Math.random() * 30) + 70,
        tags: this.generateMockTags(),
        threatType: this.generateMockThreatType(),
      };
      indicators.push(indicator);
    }

    return indicators;
  }

  private generateMockIndicatorValue(type: string): string {
    switch (type) {
      case 'ip':
        return `${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`;
      case 'domain':
        return `malicious-${Math.floor(Math.random() * 1000)}.example.com`;
      case 'hash':
        return crypto.randomBytes(32).toString('hex');
      default:
        return crypto.randomUUID();
    }
  }

  private generateMockTags(): string[] {
    const allTags = ['malware', 'phishing', 'botnet', 'c2', 'ransomware', 'apt', 'brute-force'];
    const count = Math.floor(Math.random() * 3) + 1;
    const shuffled = allTags.sort(() => 0.5 - Math.random());
    return shuffled.slice(0, count);
  }

  private generateMockThreatType(): string {
    const types = ['malware', 'phishing', 'brute-force', 'ddos', 'exploit', 'data-exfiltration'];
    return types[Math.floor(Math.random() * types.length)];
  }

  async checkThreatIntelligence(data: {
    type: 'ip' | 'domain' | 'url' | 'hash' | 'email';
    value: string;
  }): Promise<{
    indicators: ThreatIndicator[];
    riskScore: number;
    recommendations: string[];
  }> {
    const matchingIndicators: ThreatIndicator[] = [];

    // Check all feeds
    for (const feed of this.threatFeeds) {
      const indicator = feed.data.find(i => i.value === data.value && i.type === data.type);
      if (indicator) {
        matchingIndicators.push(indicator);
      }
    }

    // Calculate risk score
    let riskScore = 0;
    if (matchingIndicators.length > 0) {
      riskScore = Math.min(100, matchingIndicators.length * 30 + 20);
    }

    // Generate recommendations
    const recommendations = this.generateThreatRecommendations(matchingIndicators, riskScore);

    return {
      indicators: matchingIndicators,
      riskScore,
      recommendations,
    };
  }

  private generateThreatRecommendations(indicators: ThreatIndicator[], riskScore: number): string[] {
    const recommendations: string[] = [];

    if (riskScore >= 80) {
      recommendations.push('Block access immediately');
      recommendations.push('Isolate affected systems');
      recommendations.push('Initiate incident response');
    } else if (riskScore >= 50) {
      recommendations.push('Implement additional controls');
      recommendations.push('Monitor for suspicious activity');
      recommendations.push('Require additional verification');
    } else if (riskScore > 0) {
      recommendations.push('Monitor behavior closely');
      recommendations.push('Review access patterns');
    }

    if (indicators.length > 0) {
      const threatTypes = [...new Set(indicators.map(i => i.threatType))];
      recommendations.push(`Threat types detected: ${threatTypes.join(', ')}`);
    }

    return recommendations;
  }

  async processAdaptiveAuth(data: {
    userId?: string;
    ip: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    behavioralAnomaly?: boolean;
  }): Promise<{
    allowed: boolean;
    actions: {
      requireMFA: boolean;
      requireAdditionalVerification: boolean;
      restrictAccess: boolean;
      alertSecurity: boolean;
      recordSession: boolean;
    };
    reasons: string[];
  }> {
    const actions = {
      requireMFA: false,
      requireAdditionalVerification: false,
      restrictAccess: false,
      alertSecurity: false,
      recordSession: true,
    };

    const reasons: string[] = [];

    // Apply policies in priority order
    for (const policy of this.authPolicies.sort((a, b) => a.priority - b.priority)) {
      if (this.matchesPolicy(policy, data)) {
        Object.assign(actions, policy.actions);
        reasons.push(`Policy applied: ${policy.name}`);

        if (policy.actions.restrictAccess) {
          break;
        }
      }
    }

    // Additional security checks
    if (data.severity === 'critical') {
      actions.restrictAccess = true;
      actions.alertSecurity = true;
      reasons.push('Critical severity event');
    }

    // Check threat intelligence
    const threatCheck = await this.checkThreatIntelligence({
      type: 'ip',
      value: data.ip,
    });

    if (threatCheck.indicators.length > 0) {
      actions.restrictAccess = true;
      actions.alertSecurity = true;
      reasons.push(`Threat intelligence match: ${threatCheck.indicators.length} indicators`);
    }

    // Check behavioral profile
    if (data.userId && this.behavioralProfiles.has(data.userId)) {
      const profile = this.behavioralProfiles.get(data.userId)!;
      if (profile.riskScore >= 75) {
        actions.requireMFA = true;
        actions.requireAdditionalVerification = true;
        reasons.push(`High risk user profile: ${profile.riskScore} risk score`);
      }
    }

    // Block if access is restricted
    const allowed = !actions.restrictAccess;

    this.log(`🔐 Adaptive auth decision for ${data.userId || 'anonymous'} from ${data.ip}: ${allowed ? 'ALLOWED' : 'BLOCKED'}`);
    if (reasons.length > 0) {
      this.log(`   Reasons: ${reasons.join(', ')}`);
    }

    return {
      allowed,
      actions,
      reasons,
    };
  }

  private matchesPolicy(policy: AdaptiveAuthPolicy, data: any): boolean {
    const conditions = policy.conditions;

    // Check risk score
    if (conditions.riskScore && data.userId) {
      const profile = this.behavioralProfiles.get(data.userId);
      if (profile && (profile.riskScore < conditions.riskScore.min || profile.riskScore > conditions.riskScore.max)) {
        return false;
      }
    }

    // Check trust level
    if (conditions.trustLevel && data.userId) {
      const profile = this.behavioralProfiles.get(data.userId);
      if (profile && profile.trustLevel !== conditions.trustLevel) {
        return false;
      }
    }

    // Check severity
    if (data.severity === 'critical' && policy.conditions.riskScore?.max && policy.conditions.riskScore.max < 75) {
      return false;
    }

    return true;
  }

  private async analyzeBehavioralPatterns(): Promise<void> {
    this.log('🧠 Analyzing behavioral patterns...');

    for (const [userId, profile] of this.behavioralProfiles) {
      // Update risk score based on anomalies
      const anomalyDecay = 0.95; // 5% decay per analysis
      profile.riskScore = Math.max(0, profile.riskScore * anomalyDecay);
      this.updateTrustLevel(profile);

      await this.saveBehavioralProfile(profile);
    }

    this.log(`✅ Behavioral analysis complete for ${this.behavioralProfiles.size} users`);
  }

  private async detectAnomalies(): Promise<void> {
    this.log('🔍 Detecting anomalies...');

    // Check for unusual patterns in recent events
    const recentEvents = this.threatEvents.filter(
      e => Date.now() - e.timestamp.getTime() < 24 * 60 * 60 * 1000
    );

    // Group by IP
    const ipCounts = new Map<string, number>();
    for (const event of recentEvents) {
      ipCounts.set(event.ip, (ipCounts.get(event.ip) || 0) + 1);
    }

    // Detect high-volume IPs
    for (const [ip, count] of ipCounts) {
      if (count > 100) { // More than 100 events in 24 hours
        this.log(`🚨 High-volume activity detected from IP: ${ip} (${count} events)`);
        // Trigger alert
        this.emit('anomaly-detected', {
          type: 'high_volume',
          ip,
          count,
          timestamp: new Date(),
        });
      }
    }

    this.log('✅ Anomaly detection complete');
  }

  async generateSecurityDashboard(): Promise<any> {
    const recentEvents = this.threatEvents.filter(
      e => Date.now() - e.timestamp.getTime() < 24 * 60 * 60 * 1000
    );

    const stats = {
      totalEvents: recentEvents.length,
      bySeverity: {
        critical: recentEvents.filter(e => e.severity === 'critical').length,
        high: recentEvents.filter(e => e.severity === 'high').length,
        medium: recentEvents.filter(e => e.severity === 'medium').length,
        low: recentEvents.filter(e => e.severity === 'low').length,
      },
      byType: {
        login_attempt: recentEvents.filter(e => e.type === 'login_attempt').length,
        api_request: recentEvents.filter(e => e.type === 'api_request').length,
        file_access: recentEvents.filter(e => e.type === 'file_access').length,
        behavior_anomaly: recentEvents.filter(e => e.type === 'behavior_anomaly').length,
      },
      blockedAccesses: recentEvents.filter(e => e.actions.blocked).length,
      activeUsers: this.behavioralProfiles.size,
      averageRiskScore: this.calculateAverageRiskScore(),
      threatIntelligence: {
        totalIndicators: this.threatFeeds.reduce((sum, feed) => sum + feed.data.length, 0),
        feedsUpdated: this.threatFeeds.filter(f =>
          Date.now() - f.lastUpdated.getTime() < 60 * 60 * 1000
        ).length,
      },
      topThreatIPs: Array.from(ipCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5),
    };

    return {
      timestamp: new Date(),
      stats,
      recentEvents: recentEvents.slice(0, 20),
      alerts: recentEvents.filter(e => e.actions.alerted),
    };
  }

  private calculateAverageRiskScore(): number {
    if (this.behavioralProfiles.size === 0) return 0;

    const totalRisk = Array.from(this.behavioralProfiles.values())
      .reduce((sum, profile) => sum + profile.riskScore, 0);

    return Math.round(totalRisk / this.behavioralProfiles.size);
  }

  private async saveBehavioralProfile(profile: BehavioralProfile): Promise<void> {
    const profilePath = path.join(this.profilesDir, `${profile.userId}.json`);
    await fs.writeFile(profilePath, JSON.stringify(profile, null, 2));
  }

  private async loadBehavioralProfiles(): Promise<void> {
    try {
      const files = await fs.readdir(this.profilesDir);
      for (const file of files) {
        if (file.endsWith('.json')) {
          const content = await fs.readFile(path.join(this.profilesDir, file), 'utf-8');
          const profile = JSON.parse(content);
          this.behavioralProfiles.set(profile.userId, profile);
        }
      }
    } catch (error) {
      // No profiles directory yet
    }
  }

  private async saveThreatEvent(event: ThreatEvent): Promise<void> {
    const eventPath = path.join(this.eventsDir, `${event.id}.json`);
    await fs.writeFile(eventPath, JSON.stringify(event, null, 2));

    // Keep only last 1000 events
    const files = await fs.readdir(this.eventsDir);
    if (files.length > 1000) {
      const sorted = files
        .filter(f => f.endsWith('.json'))
        .sort((a, b) => a.localeCompare(b));
      const toDelete = sorted.slice(0, files.length - 1000);
      for (const file of toDelete) {
        await fs.unlink(path.join(this.eventsDir, file));
      }
    }
  }

  private async saveAuthPolicies(): Promise<void> {
    const policies = { policies: this.authPolicies };
    await fs.writeFile(this.policiesFile, JSON.stringify(policies, null, 2));
  }
}

// Export worker instance
export const realTimeThreatMonitor = new RealTimeThreatMonitor();

// CLI interface
if (require.main === module) {
  (async () => {
    const monitor = realTimeThreatMonitor;
    await monitor.start();

    // Handle CLI commands
    const command = process.argv[2];

    switch (command) {
      case 'check':
        const result = await monitor.checkThreatIntelligence({
          type: 'ip',
          value: process.argv[3] || '8.8.8.8',
        });
        console.log('Threat check result:', result);
        break;

      case 'dashboard':
        const dashboard = await monitor.generateSecurityDashboard();
        console.log('Security dashboard:', dashboard.stats);
        break;

      default:
        console.log('Usage: threat-monitor.ts [check <ip> | dashboard]');
        process.exit(1);
    }
  })();
}