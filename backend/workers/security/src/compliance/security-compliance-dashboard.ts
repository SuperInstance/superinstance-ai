#!/usr/bin/env tsx
/**
 * Security Compliance Dashboard
 *
 * Enterprise-grade compliance management with:
 * - Comprehensive compliance tracking
 * - Automated reporting
 * - Regulatory framework integration
 * - Security metrics KPIs
 * - Audit trail management
 *
 * @phase 2 - Security Enhancement
 * @priority 3
 */

import { Worker } from '@superinstance/worker-sdk';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';

interface ComplianceFramework {
  id: string;
  name: string;
  type: 'regulation' | 'standard' | 'policy';
  description: string;
  version: string;
  lastUpdated: Date;
  controls: ComplianceControl[];
}

interface ComplianceControl {
  id: string;
  title: string;
  description: string;
  category: string;
  requirement: string;
  implementation: {
    status: 'not_implemented' | 'partially_implemented' | 'implemented' | 'exceeds_requirements';
    evidence: string[];
    owner: string;
    lastReviewed: Date;
    nextReview: Date;
  };
  automated: boolean;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

interface ComplianceReport {
  id: string;
  frameworkId: string;
  period: {
    start: Date;
    end: Date;
  };
  status: 'draft' | 'in_progress' | 'review' | 'approved' | 'published';
  summary: {
    totalControls: number;
    implemented: number;
    partiallyImplemented: number;
    notImplemented: number;
    complianceScore: number;
    criticalGaps: number;
  };
  findings: ComplianceFinding[];
  recommendations: string[];
  auditor: string;
  reviewedAt?: Date;
  approvedBy?: string;
}

interface ComplianceFinding {
  id: string;
  controlId: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  impact: string;
  recommendation: string;
  remediation: {
    estimatedCost?: number;
    estimatedTime: string;
    priority: 'low' | 'medium' | 'high' | 'immediate';
  };
  evidence: {
    type: 'document' | 'test' | 'interview' | 'observation';
    description: string;
    source: string;
  }[];
  status: 'open' | 'in_progress' | 'resolved' | 'accepted_risk';
}

interface SecurityMetric {
  id: string;
  name: string;
  description: string;
  type: 'count' | 'percentage' | 'time' | 'score';
  value: number;
  target: number;
  trend: 'improving' | 'stable' | 'declining';
  timeframe: string;
  category: string;
  calculation: string;
  lastUpdated: Date;
}

interface AuditTrail {
  id: string;
  timestamp: Date;
  action: string;
  user: string;
  resource: string;
  details: any;
  ipAddress: string;
  userAgent: string;
}

const COMPLIANCE_FRAMEWORKS: ComplianceFramework[] = [
  {
    id: 'gdpr',
    name: 'General Data Protection Regulation',
    type: 'regulation',
    description: 'EU regulation on data protection and privacy',
    version: '2018-06-28',
    lastUpdated: new Date(),
    controls: [
      {
        id: 'gdpr-7.4.1',
        title: 'Data Processing Agreement',
        description: 'Implement data processing agreements with data processors',
        category: 'Data Governance',
        requirement: 'Controllers shall use only processors providing sufficient guarantees',
        implementation: {
          status: 'implemented',
          evidence: ['DPA signed with all processors', 'Processor inventory maintained'],
          owner: 'legal-team',
          lastReviewed: new Date(),
          nextReview: new Date(Date.now() + 6 * 30 * 24 * 60 * 60 * 1000),
        },
        automated: false,
        severity: 'high',
      },
      {
        id: 'gdpr-7.4.5',
        title: 'Data Subject Rights',
        description: 'Implement mechanisms for data subject rights',
        category: 'Individual Rights',
        requirement: 'Controllers shall facilitate exercise of data subject rights',
        implementation: {
          status: 'partially_implemented',
          evidence: ['Rights procedures documented', 'Automated systems in progress'],
          owner: 'privacy-team',
          lastReviewed: new Date(),
          nextReview: new Date(Date.now() + 3 * 30 * 24 * 60 * 60 * 1000),
        },
        automated: true,
        severity: 'critical',
      },
    ],
  },
  {
    id: 'soc2',
    name: 'SOC 2 Type II',
    type: 'standard',
    description: 'Service Organization Control 2 security principles',
    version: '2017-03-15',
    lastUpdated: new Date(),
    controls: [
      {
        id: 'soc2-CC6.1',
        title: 'Logical Access',
        description: 'Logical access to systems and data is restricted',
        category: 'Security',
        requirement: 'Logical access to systems and data is restricted',
        implementation: {
          status: 'implemented',
          evidence: ['Access controls implemented', 'Regular access reviews'],
          owner: 'security-team',
          lastReviewed: new Date(),
          nextReview: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        },
        automated: true,
        severity: 'high',
      },
    ],
  },
  {
    id: 'hipaa',
    name: 'Health Insurance Portability and Accountability Act',
    type: 'regulation',
    description: 'US healthcare data privacy and security regulation',
    version: '2013-01-17',
    lastUpdated: new Date(),
    controls: [
      {
        id: 'hipaa-164.306',
        title: 'Policies and Procedures',
        description: 'Implement policies and procedures for PHI',
        category: 'Administrative Safeguards',
        requirement: 'Policies and procedures must be implemented',
        implementation: {
          status: 'implemented',
          evidence: ['Policies documented', 'Training completed'],
          owner: 'compliance-team',
          lastReviewed: new Date(),
          nextReview: new Date(Date.now() + 12 * 30 * 24 * 60 * 60 * 1000),
        },
        automated: false,
        severity: 'critical',
      },
    ],
  },
];

class SecurityComplianceDashboard extends Worker {
  private complianceDir = path.join(process.cwd(), '.claude', 'compliance');
  private reportsDir = path.join(this.complianceDir, 'reports');
  private metricsDir = path.join(this.complianceDir, 'metrics');
  private auditDir = path.join(this.complianceDir, 'audit-trail');

  private frameworks: Map<string, ComplianceFramework> = new Map();
  private reports: Map<string, ComplianceReport> = new Map();
  private metrics: Map<string, SecurityMetric> = new Map();
  private auditTrail: AuditTrail[] = [];

  constructor() {
    super('security-compliance-dashboard');
    this.setupComplianceDirectories();
  }

  async start() {
    await this.loadComplianceFrameworks();
    await this.loadComplianceData();
    this.setupEventHandlers();
    this.initializeMetrics();
    this.log('📊 Security Compliance Dashboard initialized');
  }

  private async setupComplianceDirectories() {
    try {
      await fs.mkdir(this.complianceDir, { recursive: true });
      await fs.mkdir(this.reportsDir, { recursive: true });
      await fs.mkdir(this.metricsDir, { recursive: true });
      await fs.mkdir(this.auditDir, { recursive: true });
    } catch (error) {
      // Directory exists
    }
  }

  private setupEventHandlers() {
    this.on('generate-compliance-report', async (data: any) => {
      const report = await this.generateComplianceReport(data);
      this.emit('compliance-report-generated', report);
    });

    this.on('update-compliance-control', async (data: any) => {
      await this.updateComplianceControl(data);
    });

    this.on('schedule-compliance-audit', async (data: any) => {
      await this.scheduleComplianceAudit(data);
    });

    this.on('get-compliance-kpis', async () => {
      const kpis = await this.generateComplianceKPIs();
      this.emit('compliance-kpis', kpis);
    });

    this.on('export-compliance-data', async (data: any) => {
      const exportData = await this.exportComplianceData(data);
      this.emit('compliance-data-exported', exportData);
    });
  }

  private async loadComplianceFrameworks(): Promise<void> {
    for (const framework of COMPLIANCE_FRAMEWORKS) {
      this.frameworks.set(framework.id, framework);
    }
  }

  private async loadComplianceData(): Promise<void> {
    // Load existing reports
    try {
      const files = await fs.readdir(this.reportsDir);
      for (const file of files) {
        if (file.endsWith('.json')) {
          const content = await fs.readFile(path.join(this.reportsDir, file), 'utf-8');
          const report = JSON.parse(content);
          this.reports.set(report.id, report);
        }
      }
    } catch (error) {
      // No reports directory yet
    }

    // Load metrics
    await this.loadMetrics();

    // Load audit trail
    await this.loadAuditTrail();
  }

  private async loadMetrics(): Promise<void> {
    try {
      const files = await fs.readdir(this.metricsDir);
      for (const file of files) {
        if (file.endsWith('.json')) {
          const content = await fs.readFile(path.join(this.metricsDir, file), 'utf-8');
          const metric = JSON.parse(content);
          this.metrics.set(metric.id, metric);
        }
      }
    } catch (error) {
      // No metrics directory yet
    }
  }

  private async loadAuditTrail(): Promise<void> {
    try {
      const files = await fs.readdir(this.auditDir);
      for (const file of files) {
        if (file.endsWith('.json')) {
          const content = await fs.readFile(path.join(this.auditDir, file), 'utf-8');
          const entry = JSON.parse(content);
          this.auditTrail.push(entry);
        }
      }
    } catch (error) {
      // No audit directory yet
    }
  }

  private async initializeMetrics(): Promise<void> {
    if (this.metrics.size === 0) {
      const initialMetrics: SecurityMetric[] = [
        {
          id: 'compliance-score',
          name: 'Overall Compliance Score',
          description: 'Percentage of implemented controls across all frameworks',
          type: 'percentage',
          value: 0,
          target: 95,
          trend: 'stable',
          timeframe: 'monthly',
          category: 'Overall',
          calculation: 'Implemented / Total Controls * 100',
          lastUpdated: new Date(),
        },
        {
          id: 'vulnerability-response-time',
          name: 'Vulnerability Response Time',
          description: 'Average time to respond to critical vulnerabilities',
          type: 'time',
          value: 0,
          target: 24,
          trend: 'improving',
          timeframe: 'weekly',
          category: 'Security',
          calculation: 'Average response time in hours',
          lastUpdated: new Date(),
        },
        {
          id: 'audit-findings',
          name: 'Open Audit Findings',
          description: 'Number of unresolved audit findings',
          type: 'count',
          value: 0,
          target: 0,
          trend: 'stable',
          timeframe: 'quarterly',
          category: 'Audit',
          calculation: 'Count of findings with status=open',
          lastUpdated: new Date(),
        },
        {
          id: 'security-training-completion',
          name: 'Security Training Completion',
          description: 'Percentage of employees completing security training',
          type: 'percentage',
          value: 0,
          target: 100,
          trend: 'improving',
          timeframe: 'monthly',
          category: 'Awareness',
          calculation: 'Completed / Total Required * 100',
          lastUpdated: new Date(),
        },
      ];

      for (const metric of initialMetrics) {
        this.metrics.set(metric.id, metric);
        await this.saveMetric(metric);
      }
    }
  }

  async generateComplianceReport(data: {
    frameworkId: string;
    period: { start: Date; end: Date };
    auditor: string;
  }): Promise<ComplianceReport> {
    const framework = this.frameworks.get(data.frameworkId);
    if (!framework) {
      throw new Error(`Framework not found: ${data.frameworkId}`);
    }

    const report: ComplianceReport = {
      id: crypto.randomUUID(),
      frameworkId: data.frameworkId,
      period: data.period,
      status: 'draft',
      summary: {
        totalControls: framework.controls.length,
        implemented: 0,
        partiallyImplemented: 0,
        notImplemented: 0,
        complianceScore: 0,
        criticalGaps: 0,
      },
      findings: [],
      recommendations: [],
      auditor: data.auditor,
    };

    // Analyze controls
    for (const control of framework.controls) {
      const finding = await this.evaluateControl(control);
      report.findings.push(finding);

      // Update summary
      switch (control.implementation.status) {
        case 'implemented':
          report.summary.implemented++;
          break;
        case 'partially_implemented':
          report.summary.partiallyImplemented++;
          break;
        case 'not_implemented':
          report.summary.notImplemented++;
          break;
      }

      if (control.severity === 'critical' && control.implementation.status !== 'implemented') {
        report.summary.criticalGaps++;
      }
    }

    // Calculate compliance score
    const implemented = report.summary.implemented + (report.summary.partiallyImplemented * 0.5);
    report.summary.complianceScore = Math.round((implemented / report.summary.totalControls) * 100);

    // Generate recommendations
    report.recommendations = this.generateComplianceRecommendations(report.findings);

    // Add audit trail entry
    await this.addAuditTrail({
      action: 'generate-compliance-report',
      user: data.auditor,
      resource: `framework:${data.frameworkId}`,
      details: { reportId: report.id },
    });

    // Save report
    this.reports.set(report.id, report);
    await this.saveReport(report);

    this.log(`📋 Compliance report generated: ${report.frameworkId} (${report.summary.complianceScore}% compliant)`);

    return report;
  }

  private async evaluateControl(control: ComplianceControl): Promise<ComplianceFinding> {
    // Mock evaluation for demo
    const status = control.implementation.status;
    const severity = control.severity;

    const finding: ComplianceFinding = {
      id: crypto.randomUUID(),
      controlId: control.id,
      severity,
      title: control.title,
      description: control.description,
      impact: this.getControlImpact(control),
      recommendation: this.getControlRecommendation(control),
      remediation: {
        estimatedCost: severity === 'critical' ? 50000 : severity === 'high' ? 25000 : 10000,
        estimatedTime: severity === 'critical' ? '2-4 weeks' : severity === 'high' ? '1-2 weeks' : '1 week',
        priority: severity === 'critical' ? 'immediate' : severity === 'high' ? 'high' : 'medium',
      },
      evidence: [
        {
          type: 'test' as const,
          description: 'Control evaluation completed',
          source: 'Internal assessment',
        },
      ],
      status: 'open',
    };

    return finding;
  }

  private getControlImpact(control: ComplianceControl): string {
    switch (control.severity) {
      case 'critical':
        return 'Failure to implement this control could result in significant data breaches and regulatory fines';
      case 'high':
        return 'Significant compliance gaps that may lead to audit findings';
      case 'medium':
        return 'Moderate impact on compliance posture';
      case 'low':
        return 'Minor impact on overall compliance';
      default:
        return 'Unknown impact';
    }
  }

  private getControlRecommendation(control: ComplianceControl): string {
    switch (control.implementation.status) {
      case 'implemented':
        return 'Control is properly implemented. Continue regular monitoring.';
      case 'partially_implemented':
        return 'Complete implementation to achieve full compliance.';
      case 'not_implemented':
        return 'Implement control immediately to address compliance gap.';
      default:
        return 'Review control implementation and provide appropriate evidence.';
    }
  }

  private generateComplianceRecommendations(findings: ComplianceFinding[]): string[] {
    const recommendations: string[] = [];

    // Group by severity
    const bySeverity = findings.reduce((acc, finding) => {
      if (!acc[finding.severity]) acc[finding.severity] = [];
      acc[finding.severity].push(finding);
      return acc;
    }, {} as any);

    // Generate priority recommendations
    if (bySeverity.critical?.length > 0) {
      recommendations.push(`Address ${bySeverity.critical.length} critical findings immediately`);
    }

    if (bySeverity.high?.length > 0) {
      recommendations.push(`Resolve ${bySeverity.high.length} high-priority findings within 30 days`);
    }

    if (bySeverity.medium?.length > 0) {
      recommendations.push(`Address ${bySeverity.medium.length} medium-priority findings`);
    }

    // Process-specific recommendations
    const byCategory = findings.reduce((acc, finding) => {
      const control = COMPLIANCE_FRAMEWORKS
        .flatMap(f => f.controls)
        .find(c => c.id === finding.controlId);

      if (control) {
        if (!acc[control.category]) acc[control.category] = [];
        acc[control.category].push(finding);
      }
      return acc;
    }, {} as any);

    for (const [category, categoryFindings] of Object.entries(byCategory)) {
      recommendations.push(`Improve ${category.toLowerCase()} controls (${categoryFindings.length} findings)`);
    }

    return recommendations;
  }

  async updateComplianceControl(data: {
    controlId: string;
    frameworkId: string;
    status: 'not_implemented' | 'partially_implemented' | 'implemented' | 'exceeds_requirements';
    evidence: string[];
    notes?: string;
  }): Promise<void> {
    const framework = this.frameworks.get(data.frameworkId);
    if (!framework) {
      throw new Error(`Framework not found: ${data.frameworkId}`);
    }

    const control = framework.controls.find(c => c.id === data.controlId);
    if (!control) {
      throw new Error(`Control not found: ${data.controlId}`);
    }

    // Update control status
    control.implementation.status = data.status;
    control.implementation.evidence = data.evidence;
    control.implementation.lastReviewed = new Date();

    // Update compliance reports
    for (const report of this.reports.values()) {
      if (report.frameworkId === data.frameworkId) {
        // Re-generate report summary
        report.status = 'in_progress';
        await this.generateComplianceReport({
          frameworkId: data.frameworkId,
          period: report.period,
          auditor: 'system',
        });
      }
    }

    // Add audit trail
    await this.addAuditTrail({
      action: 'update-compliance-control',
      user: data.notes?.user || 'system',
      resource: `control:${data.controlId}`,
      details: { ...data, timestamp: new Date() },
    });

    this.log(`✅ Compliance control updated: ${control.title} - ${data.status}`);
  }

  private async addAuditTrail(entry: Partial<AuditTrail>): Promise<void> {
    const fullEntry: AuditTrail = {
      id: crypto.randomUUID(),
      timestamp: new Date(),
      action: entry.action || '',
      user: entry.user || '',
      resource: entry.resource || '',
      details: entry.details || {},
      ipAddress: entry.ipAddress || '127.0.0.1',
      userAgent: entry.userAgent || 'System',
    };

    this.auditTrail.push(fullEntry);
    await this.saveAuditTrailEntry(fullEntry);
  }

  private async saveAuditTrailEntry(entry: AuditTrail): Promise<void> {
    const entryPath = path.join(this.auditDir, `${entry.id}.json`);
    await fs.writeFile(entryPath, JSON.stringify(entry, null, 2));

    // Keep only last 5000 entries
    const files = await fs.readdir(this.auditDir);
    if (files.length > 5000) {
      const sorted = files
        .filter(f => f.endsWith('.json'))
        .sort((a, b) => a.localeCompare(b));
      const toDelete = sorted.slice(0, files.length - 5000);
      for (const file of toDelete) {
        await fs.unlink(path.join(this.auditDir, file));
      }
    }
  }

  async scheduleComplianceAudit(data: {
    frameworkId: string;
    frequency: 'monthly' | 'quarterly' | 'annually';
    startDate: Date;
    auditor: string;
  }): Promise<void> {
    const auditSchedule = {
      id: crypto.randomUUID(),
      ...data,
      createdAt: new Date(),
      nextAudit: data.startDate,
      lastAudit: null,
      status: 'active',
    };

    // Store schedule
    const schedulePath = path.join(this.complianceDir, 'audit-schedule.json');
    try {
      const existing = JSON.parse(await fs.readFile(schedulePath, 'utf-8'));
      existing.push(auditSchedule);
      await fs.writeFile(schedulePath, JSON.stringify(existing, null, 2));
    } catch (error) {
      await fs.writeFile(schedulePath, JSON.stringify([auditSchedule], null, 2));
    }

    // Add audit trail
    await this.addAuditTrail({
      action: 'schedule-compliance-audit',
      user: data.auditor,
      resource: `framework:${data.frameworkId}`,
      details: auditSchedule,
    });

    this.log(`📅 Compliance audit scheduled: ${data.frameworkId} (${data.frequency})`);
  }

  async generateComplianceKPIs(): Promise<any> {
    const kpis = {
      timestamp: new Date(),
      frameworks: [] as any[],
      overall: {
        totalFrameworks: this.frameworks.size,
        compliantFrameworks: 0,
        averageScore: 0,
      },
      metrics: Array.from(this.metrics.values()),
      trends: this.calculateMetricTrends(),
      upcomingAudits: await this.getUpcomingAudits(),
    };

    // Calculate framework compliance
    for (const [frameworkId, framework] of this.frameworks) {
      const report = Array.from(this.reports.values()).find(
        r => r.frameworkId === frameworkId && r.status === 'approved'
      );

      const frameworkKPI = {
        id: frameworkId,
        name: framework.name,
        complianceScore: report?.summary.complianceScore || 0,
        status: report?.status || 'not_assessed',
        lastAssessment: report?.period.end || null,
        criticalGaps: report?.summary.criticalGaps || 0,
      };

      kpi.frameworks.push(frameworkKPI);

      if (frameworkKPI.complianceScore >= 95) {
        kpi.overall.compliantFrameworks++;
      }
    }

    // Calculate average score
    if (kpi.frameworks.length > 0) {
      kpi.overall.averageScore = Math.round(
        kpi.frameworks.reduce((sum, f) => sum + f.complianceScore, 0) / kpi.frameworks.length
      );
    }

    return kpi;
  }

  private calculateMetricTrends(): any {
    const trends = {};

    for (const metric of this.metrics.values()) {
      const key = metric.category;
      if (!trends[key]) trends[key] = [];

      trends[key].push({
        name: metric.name,
        value: metric.value,
        target: metric.target,
        trend: metric.trend,
        timeframe: metric.timeframe,
      });
    }

    return trends;
  }

  private async getUpcomingAudits(): Promise<any[]> {
    const now = new Date();
    const schedulePath = path.join(this.complianceDir, 'audit-schedule.json');

    try {
      const schedule = JSON.parse(await fs.readFile(schedulePath, 'utf-8')) || [];
      return schedule
        .filter((s: any) => s.status === 'active' && new Date(s.nextAudit) > now)
        .sort((a: any, b: any) => new Date(a.nextAudit).getTime() - new Date(b.nextAudit).getTime())
        .slice(0, 5);
    } catch (error) {
      return [];
    }
  }

  async exportComplianceData(data: {
    format: 'pdf' | 'json' | 'csv';
    frameworks?: string[];
    dateRange?: { start: Date; end: Date };
  }): Promise<any> {
    const exportData = {
      timestamp: new Date(),
      format: data.format,
      frameworks: data.frameworks || Array.from(this.frameworks.keys()),
      reports: [] as any[],
      controls: [] as any[],
      metrics: Array.from(this.metrics.values()),
    };

    // Export reports
    for (const [reportId, report] of this.reports) {
      if (data.frameworks?.includes(report.frameworkId) || !data.frameworks) {
        if (!data.dateRange ||
            (report.period.start >= data.dateRange.start && report.period.end <= data.dateRange.end)) {
          exportData.reports.push({
            id: reportId,
            frameworkId: report.frameworkId,
            summary: report.summary,
            findingsCount: report.findings.length,
            auditor: report.auditor,
            status: report.status,
          });
        }
      }
    }

    // Export controls
    for (const [frameworkId, framework] of this.frameworks) {
      if (data.frameworks?.includes(frameworkId) || !data.frameworks) {
        for (const control of framework.controls) {
          exportData.controls.push({
            frameworkId,
            controlId: control.id,
            title: control.title,
            category: control.category,
            severity: control.severity,
            status: control.implementation.status,
            lastReviewed: control.implementation.lastReviewed,
          });
        }
      }
    }

    this.log(`📤 Compliance data exported: ${exportData.reports.length} reports, ${exportData.controls.length} controls`);

    return exportData;
  }

  private async saveReport(report: ComplianceReport): Promise<void> {
    const reportPath = path.join(this.reportsDir, `${report.id}.json`);
    await fs.writeFile(reportPath, JSON.stringify(report, null, 2));
  }

  private async saveMetric(metric: SecurityMetric): Promise<void> {
    const metricPath = path.join(this.metricsDir, `${metric.id}.json`);
    await fs.writeFile(metricPath, JSON.stringify(metric, null, 2));
  }
}

// Export worker instance
export const securityComplianceDashboard = new SecurityComplianceDashboard();

// CLI interface
if (require.main === module) {
  (async () => {
    const dashboard = securityComplianceDashboard;
    await dashboard.start();

    // Handle CLI commands
    const command = process.argv[2];

    switch (command) {
      case 'report':
        const report = await dashboard.generateComplianceReport({
          frameworkId: 'gdpr',
          period: {
            start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
            end: new Date(),
          },
          auditor: 'system',
        });
        console.log('Compliance report generated:', report.summary);
        break;

      case 'kpis':
        const kpis = await dashboard.generateComplianceKPIs();
        console.log('Compliance KPIs:', kpis.overall);
        break;

      case 'export':
        const exportData = await dashboard.exportComplianceData({
          format: 'json',
        });
        console.log('Export completed:', exportData.reports.length, 'reports');
        break;

      default:
        console.log('Usage: compliance-dashboard.ts [report | kpis | export]');
        process.exit(1);
    }
  })();
}