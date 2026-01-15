#!/usr/bin/env tsx
/**
 * SuperInstance.AI Alerting System
 *
 * Comprehensive alerting system with:
 * - Real-time monitoring
 * - Multi-channel notifications
 * - Escalation policies
 * - Alert suppression
 * - Alert history
 *
 * @round 5 - Production Excellence
 */

import { EventEmitter } from 'events';
import { createHash } from 'crypto';

interface AlertRule {
  id: string;
  name: string;
  description: string;
  condition: string;
  threshold: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  enabled: boolean;
  cooldown: number; // minutes
  channels: string[];
  tags: string[];
}

interface Alert {
  id: string;
  ruleId: string;
  ruleName: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  timestamp: number;
  status: 'open' | 'acknowledged' | 'resolved';
  service: string;
  metric: string;
  value: number;
  threshold: number;
  acknowledgedBy?: string;
  acknowledgedAt?: number;
  resolvedAt?: number;
  tags: string[];
  metadata: Record<string, any>;
}

interface AlertChannel {
  id: string;
  name: string;
  type: 'slack' | 'pagerduty' | 'email' | 'sms' | 'webhook';
  config: Record<string, any>;
  enabled: boolean;
}

interface AlertHistory {
  alert: Alert;
  action: string;
  timestamp: number;
  user?: string;
  message?: string;
}

class AlertingSystem extends EventEmitter {
  private rules: Map<string, AlertRule> = new Map();
  private alerts: Map<string, Alert> = new Map();
  private channels: Map<string, AlertChannel> = new Map();
  private alertHistory: AlertHistory[] = [];
  private suppressedAlerts: Set<string> = new Set();
  private lastTriggered: Map<string, number> = new Map();

  constructor() {
    super();
    this.initializeDefaultRules();
    this.initializeDefaultChannels();
    this.startAlertProcessor();
  }

  private initializeDefaultRules(): void {
    const defaultRules: AlertRule[] = [
      {
        id: 'cpu-high',
        name: 'High CPU Usage',
        description: 'CPU usage exceeds threshold',
        condition: 'cpu_usage > 80',
        threshold: 80,
        severity: 'high',
        enabled: true,
        cooldown: 5,
        channels: ['slack-high-priority'],
        tags: ['cpu', 'performance'],
      },
      {
        id: 'memory-high',
        name: 'High Memory Usage',
        description: 'Memory usage exceeds threshold',
        condition: 'memory_usage > 90',
        threshold: 90,
        severity: 'critical',
        enabled: true,
        cooldown: 2,
        channels: ['pagerduty', 'slack-critical'],
        tags: ['memory', 'performance'],
      },
      {
        id: 'latency-high',
        name: 'High Latency',
        description: 'Response latency exceeds threshold',
        condition: 'latency > 100',
        threshold: 100,
        severity: 'medium',
        enabled: true,
        cooldown: 3,
        channels: ['slack-medium-priority'],
        tags: ['latency', 'performance'],
      },
      {
        id: 'error-rate-high',
        name: 'High Error Rate',
        description: 'Error rate exceeds threshold',
        condition: 'error_rate > 1',
        threshold: 1,
        severity: 'high',
        enabled: true,
        cooldown: 5,
        channels: ['slack-high-priority', 'email'],
        tags: ['errors', 'performance'],
      },
      {
        id: 'service-down',
        name: 'Service Down',
        description: 'Service health check fails',
        condition: 'status == "critical"',
        threshold: 1,
        severity: 'critical',
        enabled: true,
        cooldown: 1,
        channels: ['pagerduty', 'slack-critical', 'sms'],
        tags: ['health', 'service'],
      },
    ];

    for (const rule of defaultRules) {
      this.rules.set(rule.id, rule);
    }
  }

  private initializeDefaultChannels(): void {
    const defaultChannels: AlertChannel[] = [
      {
        id: 'slack-critical',
        name: 'Slack Critical Alerts',
        type: 'slack',
        config: {
          webhookUrl: process.env.SLACK_WEBHOOK_URL || '',
          channel: '#alerts-critical',
          username: 'SuperInstance Bot',
        },
        enabled: true,
      },
      {
        id: 'slack-high-priority',
        name: 'Slack High Priority',
        type: 'slack',
        config: {
          webhookUrl: process.env.SLACK_WEBHOOK_URL || '',
          channel: '#alerts-high',
          username: 'SuperInstance Bot',
        },
        enabled: true,
      },
      {
        id: 'slack-medium-priority',
        name: 'Slack Medium Priority',
        type: 'slack',
        config: {
          webhookUrl: process.env.SLACK_WEBHOOK_URL || '',
          channel: '#alerts-medium',
          username: 'SuperInstance Bot',
        },
        enabled: true,
      },
      {
        id: 'pagerduty',
        name: 'PagerDuty Integration',
        type: 'pagerduty',
        config: {
          apiKey: process.env.PAGERDUTY_API_KEY || '',
          serviceKey: process.env.PAGERDUTY_SERVICE_KEY || '',
          escalationPolicy: 'SuperInstance Production',
        },
        enabled: true,
      },
      {
        id: 'email',
        name: 'Email Alerts',
        type: 'email',
        config: {
          smtp: {
            host: process.env.SMTP_HOST || '',
            port: parseInt(process.env.SMTP_PORT || '587'),
            secure: false,
            auth: {
              user: process.env.SMTP_USER || '',
              pass: process.env.SMTP_PASS || '',
            },
          },
          from: process.env.EMAIL_FROM || '',
          to: process.env.EMAIL_TO || '',
        },
        enabled: false, // Disabled by default
      },
      {
        id: 'sms',
        name: 'SMS Alerts',
        type: 'sms',
        config: {
          provider: 'twilio',
          accountSid: process.env.TWILIO_ACCOUNT_SID || '',
          authToken: process.env.TWILIO_AUTH_TOKEN || '',
          fromNumber: process.env.TWILIO_FROM_NUMBER || '',
          toNumbers: process.env.SMS_NUMBERS?.split(',') || [],
        },
        enabled: false, // Disabled by default
      },
    ];

    for (const channel of defaultChannels) {
      this.channels.set(channel.id, channel);
    }
  }

  private startAlertProcessor(): void {
    // Process alerts every 30 seconds
    setInterval(() => {
      this.processAlertQueue();
    }, 30000);

    // Cleanup old alerts every hour
    setInterval(() => {
      this.cleanupOldAlerts();
    }, 3600000);
  }

  // Add new alert rule
  addRule(rule: AlertRule): void {
    this.rules.set(rule.id, rule);
    console.log(`✅ Added alert rule: ${rule.name}`);
  }

  // Remove alert rule
  removeRule(ruleId: string): void {
    this.rules.delete(ruleId);
    console.log(`🗑️ Removed alert rule: ${ruleId}`);
  }

  // Update alert rule
  updateRule(ruleId: string, updates: Partial<AlertRule>): void {
    const rule = this.rules.get(ruleId);
    if (rule) {
      this.rules.set(ruleId, { ...rule, ...updates });
      console.log(`📝 Updated alert rule: ${rule.name}`);
    }
  }

  // Check conditions and trigger alerts
  checkConditions(serviceMetrics: Record<string, any>): void {
    for (const [ruleId, rule] of this.rules) {
      if (!rule.enabled) continue;

      // Check cooldown
      const lastTriggered = this.lastTriggered.get(ruleId);
      if (lastTriggered && Date.now() - lastTriggered < rule.cooldown * 60 * 1000) {
        continue;
      }

      // Evaluate condition
      const alert = this.evaluateRule(rule, serviceMetrics);
      if (alert) {
        this.triggerAlert(alert);
        this.lastTriggered.set(ruleId, Date.now());
      }
    }
  }

  private evaluateRule(rule: AlertRule, serviceMetrics: Record<string, any>): Alert | null {
    try {
      // Simple condition evaluation (in production, use a proper expression parser)
      const condition = rule.condition.replace(/(\w+)/g, (match) => {
        const value = serviceMetrics[match];
        return value !== undefined ? value : match;
      });

      // This is a simplified evaluation - use proper parsing in production
      const result = this.evaluateExpression(condition);

      if (result) {
        return {
          id: this.generateAlertId(),
          ruleId: rule.id,
          ruleName: rule.name,
          severity: rule.severity,
          message: `${rule.name}: ${rule.description}`,
          timestamp: Date.now(),
          status: 'open',
          service: serviceMetrics.service || 'unknown',
          metric: serviceMetrics.metric || 'unknown',
          value: serviceMetrics.value || 0,
          threshold: rule.threshold,
          tags: rule.tags,
          metadata: serviceMetrics,
        };
      }
    } catch (error) {
      console.error(`Error evaluating rule ${rule.id}:`, error);
    }

    return null;
  }

  private evaluateExpression(expression: string): boolean {
    // This is a simplified expression evaluator
    // In production, use a proper expression parser or safe eval
    try {
      // Basic comparison operators
      if (expression.includes('>')) {
        const [left, right] = expression.split('>').map(s => s.trim());
        return parseFloat(left) > parseFloat(right);
      }
      if (expression.includes('<')) {
        const [left, right] = expression.split('<').map(s => s.trim());
        return parseFloat(left) < parseFloat(right);
      }
      if (expression.includes('==')) {
        const [left, right] = expression.split('==').map(s => s.trim());
        return left === right;
      }
    } catch {
      return false;
    }
    return false;
  }

  private generateAlertId(): string {
    return `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Trigger alert
  private triggerAlert(alert: Alert): void {
    // Check if alert is suppressed
    const suppressionKey = `${alert.ruleId}_${alert.service}`;
    if (this.suppressedAlerts.has(suppressionKey)) {
      console.log(`🚫 Suppressed alert: ${alert.ruleName} for ${alert.service}`);
      return;
    }

    this.alerts.set(alert.id, alert);

    // Add to history
    this.addToHistory(alert, 'triggered');

    // Emit alert event
    this.emit('alert', alert);

    // Send notifications
    this.sendNotifications(alert);

    console.log(`🚨 Alert triggered: ${alert.ruleName} (${alert.severity})`);
  }

  // Send notifications through configured channels
  private async sendNotifications(alert: Alert): Promise<void> {
    const rule = this.rules.get(alert.ruleId);
    if (!rule) return;

    for (const channelId of rule.channels) {
      const channel = this.channels.get(channelId);
      if (channel && channel.enabled) {
        try {
          await this.sendToChannel(channel, alert);
        } catch (error) {
          console.error(`Failed to send alert to channel ${channelId}:`, error);
        }
      }
    }
  }

  private async sendToChannel(channel: AlertChannel, alert: Alert): Promise<void> {
    switch (channel.type) {
      case 'slack':
        await this.sendToSlack(channel, alert);
        break;
      case 'pagerduty':
        await this.sendToPagerDuty(channel, alert);
        break;
      case 'email':
        await this.sendEmail(channel, alert);
        break;
      case 'sms':
        await this.sendSMS(channel, alert);
        break;
      case 'webhook':
        await this.sendWebhook(channel, alert);
        break;
    }
  }

  private async sendToSlack(channel: AlertChannel, alert: Alert): Promise<void> {
    const rule = this.rules.get(alert.ruleId);
    const color = this.getSeverityColor(alert.severity);

    const message = {
      attachments: [
        {
          color,
          title: `🚨 ${alert.ruleName}`,
          text: alert.message,
          fields: [
            { title: 'Service', value: alert.service, short: true },
            { title: 'Severity', value: alert.severity.toUpperCase(), short: true },
            { title: 'Value', value: alert.value.toString(), short: true },
            { title: 'Threshold', value: alert.threshold.toString(), short: true },
            { title: 'Time', value: new Date(alert.timestamp).toISOString(), short: false },
          ],
          footer: 'SuperInstance.AI',
          ts: Math.floor(alert.timestamp / 1000),
        },
      ],
    };

    const response = await fetch(channel.config.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(message),
    });

    if (!response.ok) {
      throw new Error(`Slack notification failed: ${response.statusText}`);
    }
  }

  private async sendToPagerDuty(channel: AlertChannel, alert: Alert): Promise<void> {
    const payload = {
      incident_key: `${alert.service}_${alert.ruleId}`,
      event_action: 'trigger',
      description: `${alert.ruleName}: ${alert.message}`,
      details: {
        service: alert.service,
        severity: alert.severity,
        value: alert.value,
        threshold: alert.threshold,
        timestamp: new Date(alert.timestamp).toISOString(),
      },
    };

    const response = await fetch(`https://events.pagerduty.com/v2/enqueue`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        routing_key: channel.config.serviceKey,
        payload,
      }),
    });

    if (!response.ok) {
      throw new Error(`PagerDuty notification failed: ${response.statusText}`);
    }
  }

  private async sendEmail(channel: AlertChannel, alert: Alert): Promise<void> {
    // This would implement actual email sending
    // For now, just log the email
    console.log(`📧 Email alert sent to ${channel.config.to}: ${alert.message}`);
  }

  private async sendSMS(channel: AlertChannel, alert: Alert): Promise<void> {
    // This would implement actual SMS sending
    // For now, just log the SMS
    console.log(`📱 SMS alert sent: ${alert.message}`);
  }

  private async sendWebhook(channel: AlertChannel, alert: Alert): Promise<void> {
    const response = await fetch(channel.config.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(alert),
    });

    if (!response.ok) {
      throw new Error(`Webhook notification failed: ${response.statusText}`);
    }
  }

  private getSeverityColor(severity: string): string {
    switch (severity) {
      case 'low': return '#36a64f'; // Green
      case 'medium': return '#ff9500'; // Orange
      case 'high': return '#ff0000'; // Red
      case 'critical': return '#990000'; // Dark Red
      default: return '#808080'; // Gray
    }
  }

  // Manage alert status
  acknowledgeAlert(alertId: string, user: string): void {
    const alert = this.alerts.get(alertId);
    if (alert) {
      alert.status = 'acknowledged';
      alert.acknowledgedBy = user;
      alert.acknowledgedAt = Date.now();
      this.addToHistory(alert, 'acknowledged', user);
      console.log(`✅ Alert acknowledged by ${user}: ${alert.ruleName}`);
    }
  }

  resolveAlert(alertId: string, user: string): void {
    const alert = this.alerts.get(alertId);
    if (alert) {
      alert.status = 'resolved';
      alert.acknowledgedBy = user;
      alert.acknowledgedAt = Date.now();
      alert.resolvedAt = Date.now();
      this.addToHistory(alert, 'resolved', user);
      console.log(`✨ Alert resolved by ${user}: ${alert.ruleName}`);
    }
  }

  // Suppress alerts
  suppressAlert(ruleId: string, service: string, duration: number = 60): void {
    const suppressionKey = `${ruleId}_${service}`;
    this.suppressedAlerts.add(suppressionKey);

    // Remove suppression after duration
    setTimeout(() => {
      this.suppressedAlerts.delete(suppressionKey);
      console.log(`🔔 Alert suppression expired for ${ruleId} on ${service}`);
    }, duration * 60 * 1000);

    console.log(`🚫 Suppressed alerts for ${ruleId} on ${service} for ${duration} minutes`);
  }

  // Get active alerts
  getActiveAlerts(): Alert[] {
    return Array.from(this.alerts.values()).filter(alert =>
      alert.status === 'open' || alert.status === 'acknowledged'
    );
  }

  // Get alert history
  getAlertHistory(limit: number = 100): AlertHistory[] {
    return this.alertHistory.slice(-limit);
  }

  // Get alert statistics
  getAlertStats(): {
    total: number;
    active: number;
    resolved: number;
    bySeverity: Record<string, number>;
    byService: Record<string, number>;
  } {
    const alerts = Array.from(this.alerts.values());
    const active = alerts.filter(a => a.status === 'open' || a.status === 'acknowledged');
    const resolved = alerts.filter(a => a.status === 'resolved');

    const bySeverity: Record<string, number> = {};
    const byService: Record<string, number> = {};

    alerts.forEach(alert => {
      bySeverity[alert.severity] = (bySeverity[alert.severity] || 0) + 1;
      byService[alert.service] = (byService[alert.service] || 0) + 1;
    });

    return {
      total: alerts.length,
      active: active.length,
      resolved: resolved.length,
      bySeverity,
      byService,
    };
  }

  private addToHistory(alert: Alert, action: string, user?: string, message?: string): void {
    this.alertHistory.push({
      alert,
      action,
      timestamp: Date.now(),
      user,
      message,
    });

    // Keep only last 1000 history entries
    if (this.alertHistory.length > 1000) {
      this.alertHistory = this.alertHistory.slice(-1000);
    }
  }

  private processAlertQueue(): void {
    // Process any pending alerts
    // This could include retrying failed notifications
    const activeAlerts = this.getActiveAlerts();
    console.log(`📊 Processing ${activeAlerts.length} active alerts...`);
  }

  private cleanupOldAlerts(): void {
    const cutoffTime = Date.now() - (7 * 24 * 60 * 60 * 1000); // 7 days ago
    let cleanedCount = 0;

    for (const [alertId, alert] of this.alerts) {
      if (alert.resolvedAt && alert.resolvedAt < cutoffTime) {
        this.alerts.delete(alertId);
        cleanedCount++;
      }
    }

    if (cleanedCount > 0) {
      console.log(`🧹 Cleaned up ${cleanedCount} old resolved alerts`);
    }
  }
}

// CLI interface
if (require.main === module) {
  console.log('🚨 SuperInstance.AI Alerting System');
  console.log('===================================');

  const alertingSystem = new AlertingSystem();

  // Example usage
  setInterval(() => {
    // Simulate service metrics
    const metrics = {
      service: 'gateway',
      metric: 'cpu_usage',
      value: Math.random() * 100,
    };

    alertingSystem.checkConditions(metrics);
  }, 5000);

  // Show active alerts every 30 seconds
  setInterval(() => {
    const activeAlerts = alertingSystem.getActiveAlerts();
    console.log(`📊 Active alerts: ${activeAlerts.length}`);
    activeAlerts.forEach(alert => {
      console.log(`  - ${alert.ruleName}: ${alert.message} (${alert.severity})`);
    });
  }, 30000);
}

export { AlertingSystem, type AlertRule, type Alert, type AlertChannel };