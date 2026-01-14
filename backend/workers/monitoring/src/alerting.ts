import { EventEmitter } from 'events'
import { LoggingHandler } from './logging'

export interface Alert {
  id: string
  title: string
  message: string
  severity: AlertSeverity
  service: string
  metric?: string
  value?: number
  threshold?: number
  timestamp: number
  lastUpdated: number
  acknowledged: boolean
  resolved: boolean
  acknowledgedBy?: string
  resolvedAt?: number
  tags: string[]
  metadata?: any
}

export interface AlertRule {
  id: string
  name: string
  description: string
  severity: AlertSeverity
  service: string
  metric: string
  condition: 'greater_than' | 'less_than' | 'equals' | 'not_equals' | 'change'
  threshold: number
  duration: number // Duration in milliseconds
  enabled: boolean
  cooldown: number // Cooldown period in milliseconds
  notificationChannels: string[]
  tags: string[]
  metadata?: any
}

export interface AlertNotification {
  id: string
  alertId: string
  channel: string
  status: 'pending' | 'sent' | 'failed'
  sentAt?: number
  errorMessage?: string
  metadata?: any
}

export class AlertingHandler extends EventEmitter {
  private alerts = new Map<string, Alert>()
  private rules = new Map<string, AlertRule>()
  private notifications: AlertNotification[] = []
  private lastEvaluation = new Map<string, number>()
  private logging: LoggingHandler
  
  private readonly DEFAULT_RULES: AlertRule[] = [
    {
      id: 'high-error-rate',
      name: 'High Error Rate',
      description: 'Service error rate exceeds 5%',
      severity: AlertSeverity.WARNING,
      service: 'api',
      metric: 'error_rate',
      condition: 'greater_than',
      threshold: 5,
      duration: 300000, // 5 minutes
      enabled: true,
      cooldown: 600000, // 10 minutes
      notificationChannels: ['slack', 'email'],
      tags: ['performance', 'errors']
    },
    {
      id: 'high-response-time',
      name: 'High Response Time',
      description: 'API response time exceeds 5 seconds',
      severity: AlertSeverity.WARNING,
      service: 'api',
      metric: 'response_time',
      condition: 'greater_than',
      threshold: 5000,
      duration: 300000, // 5 minutes
      enabled: true,
      cooldown: 600000, // 10 minutes
      notificationChannels: ['slack', 'email'],
      tags: ['performance', 'latency']
    },
    {
      id: 'high-cpu-usage',
      name: 'High CPU Usage',
      description: 'CPU usage exceeds 90%',
      severity: AlertSeverity.CRITICAL,
      service: 'system',
      metric: 'cpu_usage',
      condition: 'greater_than',
      threshold: 90,
      duration: 60000, // 1 minute
      enabled: true,
      cooldown: 300000, // 5 minutes
      notificationChannels: ['slack', 'email', 'pagerduty'],
      tags: ['system', 'performance']
    },
    {
      id: 'high-memory-usage',
      name: 'High Memory Usage',
      description: 'Memory usage exceeds 85%',
      severity: AlertSeverity.WARNING,
      service: 'system',
      metric: 'memory_usage',
      condition: 'greater_than',
      threshold: 85,
      duration: 300000, // 5 minutes
      enabled: true,
      cooldown: 600000, // 10 minutes
      notificationChannels: ['slack', 'email'],
      tags: ['system', 'performance']
    },
    {
      id: 'service-down',
      name: 'Service Down',
      description: 'Service is not responding',
      severity: AlertSeverity.CRITICAL,
      service: 'system',
      metric: 'service_health',
      condition: 'equals',
      threshold: 0, // 0 = unhealthy
      duration: 120000, // 2 minutes
      enabled: true,
      cooldown: 300000, // 5 minutes
      notificationChannels: ['slack', 'email', 'pagerduty'],
      tags: ['system', 'availability']
    }
  ]
  
  constructor(logging: LoggingHandler) {
    super()
    this.logging = logging
    this.initializeDefaultRules()
  }
  
  initializeDefaultRules(): void {
    this.DEFAULT_RULES.forEach(rule => {
      this.rules.set(rule.id, rule)
    })
  }
  
  checkAlerts(options: {
    status: number
    path: string
    duration: number
    traceId: string
    [key: string]: any
  }): void {
    const now = new Date().getTime()
    
    // Check error rate alerts
    if (options.status >= 500) {
      this.evaluateMetric({
        metric: 'error_rate',
        value: 100, // 100% error for 5xx
        service: this.extractService(options.path),
        timestamp: now
      })
    }
    
    // Check response time alerts
    if (options.duration > 5000) {
      this.evaluateMetric({
        metric: 'response_time',
        value: options.duration,
        service: this.extractService(options.path),
        timestamp: now
      })
    }
    
    // Evaluate all active rules
    this.evaluateActiveRules(now)
  }
  
  evaluateMetric(options: {
    metric: string
    value: number
    service: string
    timestamp: number
  }): void {
    const now = options.timestamp
    const key = `${options.service}.${options.metric}`
    
    // Get the last value for this metric
    const lastValue = this.lastEvaluation.get(key)
    this.lastEvaluation.set(key, now)
    
    // Find rules for this metric
    for (const rule of this.rules.values()) {
      if (!rule.enabled) continue
      if (rule.service !== options.service) continue
      if (rule.metric !== options.metric) continue
      
      // Check condition
      let conditionMet = false
      switch (rule.condition) {
        case 'greater_than':
          conditionMet = options.value > rule.threshold
          break
        case 'less_than':
          conditionMet = options.value < rule.threshold
          break
        case 'equals':
          conditionMet = options.value === rule.threshold
          break
        case 'not_equals':
          conditionMet = options.value !== rule.threshold
          break
        case 'change':
          if (lastValue !== undefined) {
            const change = Math.abs(options.value - lastValue)
            conditionMet = change > rule.threshold
          }
          break
      }
      
      if (conditionMet) {
        this.checkRuleDuration(rule, now)
      }
    }
  }
  
  private checkRuleDuration(rule: AlertRule, now: number): void {
    const alertId = rule.id
    const lastAlert = this.alerts.get(alertId)
    
    // Check if rule is in cooldown
    if (lastAlert && !lastAlert.resolved && now - lastAlert.timestamp < rule.cooldown) {
      return
    }
    
    // Create new alert if duration threshold is met
    const timeSinceLastAlert = lastAlert ? now - lastAlert.timestamp : Infinity
    
    if (timeSinceLastAlert >= rule.duration) {
      this.createAlert(rule)
    }
  }
  
  private createAlert(rule: AlertRule): void {
    const now = new Date().getTime()
    
    // Check if alert already exists and is not resolved
    const existingAlert = this.alerts.get(rule.id)
    if (existingAlert && !existingAlert.resolved) {
      // Update existing alert
      existingAlert.lastUpdated = now
      existingAlert.acknowledged = false
      return
    }
    
    // Create new alert
    const alert: Alert = {
      id: rule.id,
      title: rule.name,
      message: rule.description,
      severity: rule.severity,
      service: rule.service,
      metric: rule.metric,
      threshold: rule.threshold,
      timestamp: now,
      lastUpdated: now,
      acknowledged: false,
      resolved: false,
      tags: rule.tags,
      metadata: rule.metadata
    }
    
    this.alerts.set(alert.id, alert)
    
    // Log alert
    this.logging.error('Alert triggered: ' + alert.title, {
      alertId: alert.id,
      service: alert.service,
      severity: alert.severity,
      metric: alert.metric,
      value: alert.value,
      threshold: alert.threshold
    })
    
    // Emit alert event
    this.emit('alert', alert)
    
    // Send notifications
    this.sendNotifications(alert, rule.notificationChannels)
  }
  
  sendNotifications(alert: Alert, channels: string[]): void {
    channels.forEach(channel => {
      const notification: AlertNotification = {
        id: 'notification_' + new Date().getTime() + '_' + Math.random().toString(36).substring(2, 11),
        alertId: alert.id,
        channel,
        status: 'pending'
      }
      
      this.notifications.push(notification)
      
      // Send notification
      this.sendNotification(notification, alert).catch(error => {
        this.logging.error('Failed to send notification', {
          error: error instanceof Error ? error.message : error,
          alertId: alert.id,
          channel
        })
      })
    })
  }
  
  private async sendNotification(notification: AlertNotification, alert: Alert): Promise<void> {
    // Simulate sending notification
    // In a real implementation, this would integrate with:
    // - Slack API
    // - Email service
    // - PagerDuty
    // - SMS services
    // - Webhooks
    
    await new Promise(resolve => setTimeout(resolve, 100)) // Simulate delay
    
    notification.status = 'sent'
    notification.sentAt = new Date().getTime()
    
    this.logging.info('Notification sent', {
      alertId: alert.id,
      channel: notification.channel,
      status: notification.status
    })
  }
  
  acknowledgeAlert(alertId: string, user: string = 'system'): boolean {
    const alert = this.alerts.get(alertId)
    
    if (!alert) {
      return false
    }
    
    alert.acknowledged = true
    alert.acknowledgedBy = user
    alert.lastUpdated = new Date().getTime()
    
    this.logging.info('Alert acknowledged', {
      alertId: alert.id,
      acknowledgedBy: user,
      severity: alert.severity
    })
    
    return true
  }
  
  resolveAlert(alertId: string, user: string = 'system'): boolean {
    const alert = this.alerts.get(alertId)
    
    if (!alert) {
      return false
    }
    
    alert.resolved = true
    alert.resolvedAt = new Date().getTime()
    alert.acknowledgedBy = user
    alert.lastUpdated = new Date().getTime()
    
    this.logging.info('Alert resolved', {
      alertId: alert.id,
      resolvedBy: user,
      severity: alert.severity,
      duration: alert.resolvedAt - alert.timestamp
    })
    
    return true
  }
  
  getActiveAlerts(): Alert[] {
    return Array.from(this.alerts.values()).filter(alert => !alert.resolved)
  }
  
  getAllAlerts(): Alert[] {
    return Array.from(this.alerts.values()).sort((a, b) => b.timestamp - a.timestamp)
  }
  
  getAlert(id: string): Alert | undefined {
    return this.alerts.get(id)
  }
  
  addRule(rule: AlertRule): void {
    this.rules.set(rule.id, rule)
    this.logging.info('Alert rule added', { ruleId: rule.id, name: rule.name })
  }
  
  removeRule(ruleId: string): boolean {
    const removed = this.rules.delete(ruleId)
    
    if (removed) {
      this.logging.info('Alert rule removed', { ruleId })
    }
    
    return removed
  }
  
  enableRule(ruleId: string): boolean {
    const rule = this.rules.get(ruleId)
    if (rule) {
      rule.enabled = true
      this.logging.info('Alert rule enabled', { ruleId })
      return true
    }
    return false
  }
  
  disableRule(ruleId: string): boolean {
    const rule = this.rules.get(ruleId)
    if (rule) {
      rule.enabled = false
      this.logging.info('Alert rule disabled', { ruleId })
      return true
    }
    return false
  }
  
  getRules(): AlertRule[] {
    return Array.from(this.rules.values())
  }
  
  getAlertStatistics(): any {
    const allAlerts = Array.from(this.alerts.values())
    const activeAlerts = allAlerts.filter(a => !a.resolved)
    
    const bySeverity = {
      critical: allAlerts.filter(a => a.severity === AlertSeverity.CRITICAL).length,
      warning: allAlerts.filter(a => a.severity === AlertSeverity.WARNING).length,
      info: allAlerts.filter(a => a.severity === AlertSeverity.INFO).length
    }
    
    const byService = {}
    allAlerts.forEach(alert => {
      byService[alert.service] = (byService[alert.service] || 0) + 1
    })
    
    const resolvedAlerts = allAlerts.filter(a => a.resolved)
    const avgResolutionTime = resolvedAlerts.length > 0 ?
      resolvedAlerts.reduce((sum, alert) => sum + (alert.resolvedAt! - alert.timestamp), 0) / resolvedAlerts.length : 0
    
    return {
      total: allAlerts.length,
      active: activeAlerts.length,
      resolved: allAlerts.length - activeAlerts.length,
      bySeverity,
      byService,
      avgResolutionTime
    }
  }
  
  private extractService(path: string): string {
    // Extract service name from path
    if (path.startsWith('/api/')) {
      const parts = path.split('/')
      return parts[2] || 'api'
    }
    
    return 'unknown'
  }
}

export enum AlertSeverity {
  INFO = 'info',
  WARNING = 'warning',
  CRITICAL = 'critical',
  FATAL = 'fatal'
}
