/**
 * StudyLoG.AI - Cost Analytics Export
 *
 * Report export functionality for CSV, JSON, and PDF formats.
 */

import {
  CostDashboard,
  CostReport,
  CostSummary,
  ProviderCost,
  DecisionTypeCost,
  TimeSeriesDataPoint,
  CostRecommendation,
  ExportOptions,
  ExportFormat,
  DateRange,
  PROVIDER_NAMES,
  DECISION_TYPE_NAMES,
} from '../common';
import { formatCost, formatNumber } from './analytics';

// ============================================================================
// Export Engine
// ============================================================================

export class CostExportEngine {
  /**
   * Generate a cost report from dashboard data
   */
  public generateReport(
    dashboard: CostDashboard,
    options: ExportOptions
  ): CostReport {
    const providerBreakdown = Object.values(dashboard.costsByProvider);
    const decisionBreakdown = Object.values(dashboard.costsByDecisionType);

    const summary: CostSummary = {
      totalCost: dashboard.currentMonthCost,
      totalRequests: providerBreakdown.reduce((sum, p) => sum + p.requests, 0),
      totalTokens: providerBreakdown.reduce((sum, p) => sum + p.tokens, 0),
      avgCostPerRequest: dashboard.costPerRequest,
      avgCostPerToken: dashboard.currentMonthCost / (providerBreakdown.reduce((sum, p) => sum + p.tokens, 0) || 1),
      savingsVsBaseline: dashboard.savingsVsBaseline,
      savingsPercentage: dashboard.savingsPercentage,
    };

    return {
      title: options.anonymize ? 'Cost Analytics Report (Anonymized)' : 'Cost Analytics Report',
      generatedAt: Date.now(),
      dateRange: options.dateRange,
      summary,
      providerBreakdown: options.includeProviderBreakdown ? providerBreakdown : [],
      decisionBreakdown: options.includeDecisionBreakdown ? decisionBreakdown : [],
      timeSeriesData: options.includeTimeSeries ? dashboard.timeSeriesData : [],
      recommendations: options.includeRecommendations ? dashboard.recommendations : [],
    };
  }

  /**
   * Export report to specified format
   */
  public async exportReport(report: CostReport, format: ExportFormat): Promise<Blob> {
    switch (format) {
      case 'csv':
        return this.exportToCSV(report);
      case 'json':
        return this.exportToJSON(report);
      case 'pdf':
        return this.exportToPDF(report);
      default:
        throw new Error(`Unsupported export format: ${format}`);
    }
  }

  /**
   * Export to CSV format
   */
  private exportToCSV(report: CostReport): Blob {
    const lines: string[] = [];

    // Header
    lines.push(`Cost Analytics Report - ${new Date(report.generatedAt).toLocaleString()}`);
    lines.push(`Date Range: ${new Date(report.dateRange.start).toLocaleDateString()} to ${new Date(report.dateRange.end).toLocaleDateString()}`);
    lines.push('');

    // Summary
    lines.push('SUMMARY');
    lines.push('Metric,Value');
    lines.push(`Total Cost,${report.summary.totalCost.toFixed(4)}`);
    lines.push(`Total Requests,${report.summary.totalRequests}`);
    lines.push(`Total Tokens,${report.summary.totalTokens}`);
    lines.push(`Avg Cost Per Request,${report.summary.avgCostPerRequest.toFixed(6)}`);
    lines.push(`Avg Cost Per Token,${report.summary.avgCostPerToken.toFixed(8)}`);
    lines.push(`Savings vs Baseline,${report.summary.savingsVsBaseline.toFixed(2)}`);
    lines.push(`Savings Percentage,${report.summary.savingsPercentage.toFixed(1)}%`);
    lines.push('');

    // Provider breakdown
    if (report.providerBreakdown.length > 0) {
      lines.push('PROVIDER BREAKDOWN');
      lines.push('Provider,Category,Requests,Tokens,Cost,Avg Latency,Success Rate,Cache Hit Rate');
      for (const provider of report.providerBreakdown) {
        lines.push(
          `${PROVIDER_NAMES[provider.provider]},${provider.category},${provider.requests},${provider.tokens},` +
          `${provider.cost.toFixed(4)},${provider.avgLatency.toFixed(0)},${provider.successRate.toFixed(1)},${provider.cacheHitRate.toFixed(1)}`
        );
      }
      lines.push('');
    }

    // Decision type breakdown
    if (report.decisionBreakdown.length > 0) {
      lines.push('DECISION TYPE BREAKDOWN');
      lines.push('Decision Type,Requests,Cost,Percentage,Avg Latency,Savings vs Premium');
      for (const decision of report.decisionBreakdown) {
        lines.push(
          `${DECISION_TYPE_NAMES[decision.decisionType]},${decision.requests},${decision.cost.toFixed(4)},` +
          `${decision.percentage.toFixed(1)},${decision.avgLatency.toFixed(0)},${decision.savingsVsPremium.toFixed(6)}`
        );
      }
      lines.push('');
    }

    // Time series data
    if (report.timeSeriesData.length > 0) {
      lines.push('TIME SERIES DATA');
      lines.push('Date,Cost,Requests,Tokens,Avg Latency');
      for (const point of report.timeSeriesData) {
        lines.push(
          `${point.date},${point.cost.toFixed(4)},${point.requests},${point.tokens},${point.avgLatency.toFixed(0)}`
        );
      }
      lines.push('');
    }

    // Recommendations
    if (report.recommendations.length > 0) {
      lines.push('RECOMMENDATIONS');
      lines.push('Type,Title,Potential Savings,Priority,Estimated Effort');
      for (const rec of report.recommendations) {
        lines.push(
          `${rec.type},"${rec.title}",${rec.potentialSavings.toFixed(2)},${rec.priority},${rec.effort}`
        );
      }
    }

    const csvContent = lines.join('\n');
    return new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  }

  /**
   * Export to JSON format
   */
  private exportToJSON(report: CostReport): Blob {
    const jsonContent = JSON.stringify(report, null, 2);
    return new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
  }

  /**
   * Export to PDF format (generates HTML that can be printed to PDF)
   */
  private exportToPDF(report: CostReport): Blob {
    const html = this.generateHTMLReport(report);
    return new Blob([html], { type: 'text/html;charset=utf-8;' });
  }

  /**
   * Generate HTML report for PDF export
   */
  private generateHTMLReport(report: CostReport): string {
    const summaryCards = [
      { label: 'Total Cost', value: formatCost(report.summary.totalCost), color: '#3b82f6' },
      { label: 'Total Requests', value: formatNumber(report.summary.totalRequests), color: '#8b5cf6' },
      { label: 'Total Tokens', value: formatNumber(report.summary.totalTokens), color: '#ec4899' },
      { label: 'Avg Cost/Request', value: formatCost(report.summary.avgCostPerRequest), color: '#10b981' },
      { label: 'Savings vs Baseline', value: formatCost(report.summary.savingsVsBaseline), color: '#22c55e' },
      { label: 'Savings %', value: `${report.summary.savingsPercentage.toFixed(1)}%`, color: '#14b8a6' },
    ];

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${report.title}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
      background: #f5f5f5;
      padding: 20px;
      color: #333;
    }
    .container {
      max-width: 1200px;
      margin: 0 auto;
      background: white;
      border-radius: 12px;
      box-shadow: 0 2px 20px rgba(0,0,0,0.1);
      overflow: hidden;
    }
    .header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 32px;
      text-align: center;
    }
    .header h1 {
      font-size: 28px;
      margin-bottom: 8px;
    }
    .header p {
      opacity: 0.9;
      font-size: 14px;
    }
    .content {
      padding: 32px;
    }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 16px;
      margin-bottom: 32px;
    }
    .summary-card {
      border-radius: 8px;
      padding: 16px;
      text-align: center;
    }
    .summary-card h3 {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 8px;
      opacity: 0.8;
    }
    .summary-card .value {
      font-size: 24px;
      font-weight: 700;
    }
    .section {
      margin-bottom: 32px;
    }
    .section h2 {
      font-size: 20px;
      margin-bottom: 16px;
      padding-bottom: 8px;
      border-bottom: 2px solid #eee;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th, td {
      padding: 12px;
      text-align: left;
      border-bottom: 1px solid #eee;
    }
    th {
      background: #f8f9fa;
      font-weight: 600;
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    tr:hover {
      background: #f8f9fa;
    }
    .recommendation {
      padding: 16px;
      margin-bottom: 12px;
      border-radius: 8px;
      border-left: 4px solid #ddd;
    }
    .recommendation.high {
      border-left-color: #ef4444;
      background: #fef2f2;
    }
    .recommendation.medium {
      border-left-color: #f59e0b;
      background: #fffbeb;
    }
    .recommendation.low {
      border-left-color: #22c55e;
      background: #f0fdf4;
    }
    .recommendation h4 {
      font-size: 14px;
      margin-bottom: 4px;
    }
    .recommendation p {
      font-size: 12px;
      opacity: 0.8;
      margin-bottom: 8px;
    }
    .recommendation .meta {
      display: flex;
      gap: 16px;
      font-size: 11px;
      opacity: 0.7;
    }
    .chart-placeholder {
      height: 200px;
      background: #f8f9fa;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #999;
      font-size: 14px;
    }
    .footer {
      text-align: center;
      padding: 20px;
      background: #f8f9fa;
      font-size: 12px;
      color: #666;
    }
    @media print {
      body { background: white; padding: 0; }
      .container { box-shadow: none; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>${report.title}</h1>
      <p>Generated on ${new Date(report.generatedAt).toLocaleString()}</p>
      <p>${new Date(report.dateRange.start).toLocaleDateString()} - ${new Date(report.dateRange.end).toLocaleDateString()}</p>
    </div>
    <div class="content">
      <div class="summary-grid">
        ${summaryCards.map(card => `
          <div class="summary-card" style="background: ${card.color}15;">
            <h3 style="color: ${card.color};">${card.label}</h3>
            <div class="value" style="color: ${card.color};">${card.value}</div>
          </div>
        `).join('')}
      </div>

      ${report.providerBreakdown.length > 0 ? `
      <div class="section">
        <h2>Provider Breakdown</h2>
        <table>
          <thead>
            <tr>
              <th>Provider</th>
              <th>Category</th>
              <th>Requests</th>
              <th>Tokens</th>
              <th>Cost</th>
              <th>Avg Latency</th>
              <th>Success Rate</th>
              <th>Cache Hit Rate</th>
            </tr>
          </thead>
          <tbody>
            ${report.providerBreakdown.map(p => `
              <tr>
                <td>${PROVIDER_NAMES[p.provider]}</td>
                <td>${p.category}</td>
                <td>${formatNumber(p.requests)}</td>
                <td>${formatNumber(p.tokens)}</td>
                <td>${formatCost(p.cost)}</td>
                <td>${p.avgLatency.toFixed(0)}ms</td>
                <td>${p.successRate.toFixed(1)}%</td>
                <td>${p.cacheHitRate.toFixed(1)}%</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      ` : ''}

      ${report.decisionBreakdown.length > 0 ? `
      <div class="section">
        <h2>Decision Type Breakdown</h2>
        <table>
          <thead>
            <tr>
              <th>Decision Type</th>
              <th>Requests</th>
              <th>Cost</th>
              <th>Percentage</th>
              <th>Avg Latency</th>
              <th>Savings vs Premium</th>
            </tr>
          </thead>
          <tbody>
            ${report.decisionBreakdown.map(d => `
              <tr>
                <td>${DECISION_TYPE_NAMES[d.decisionType]}</td>
                <td>${formatNumber(d.requests)}</td>
                <td>${formatCost(d.cost)}</td>
                <td>${d.percentage.toFixed(1)}%</td>
                <td>${d.avgLatency.toFixed(0)}ms</td>
                <td>${formatCost(d.savingsVsPremium)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      ` : ''}

      ${report.timeSeriesData.length > 0 ? `
      <div class="section">
        <h2>Cost Over Time</h2>
        <div class="chart-placeholder">
          Time series chart would be rendered here
        </div>
        <table style="margin-top: 16px;">
          <thead>
            <tr>
              <th>Date</th>
              <th>Cost</th>
              <th>Requests</th>
              <th>Tokens</th>
              <th>Avg Latency</th>
            </tr>
          </thead>
          <tbody>
            ${report.timeSeriesData.map(t => `
              <tr>
                <td>${t.date}</td>
                <td>${formatCost(t.cost)}</td>
                <td>${formatNumber(t.requests)}</td>
                <td>${formatNumber(t.tokens)}</td>
                <td>${t.avgLatency.toFixed(0)}ms</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      ` : ''}

      ${report.recommendations.length > 0 ? `
      <div class="section">
        <h2>Optimization Recommendations</h2>
        ${report.recommendations.map(r => `
          <div class="recommendation ${r.priority}">
            <h4>${r.title}</h4>
            <p>${r.description}</p>
            <div class="meta">
              <span>Potential Savings: ${formatCost(r.potentialSavings)}</span>
              <span>Priority: ${r.priority}</span>
              <span>Effort: ${r.effort}</span>
              <span>Est. Time: ${r.estimatedImplementationTime}</span>
            </div>
          </div>
        `).join('')}
      </div>
      ` : ''}
    </div>
    <div class="footer">
      Generated by SuperInstance.AI Cost Analytics Dashboard
    </div>
  </div>
</body>
</html>`;
  }

  /**
   * Download the exported file
   */
  public downloadFile(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  /**
   * Generate filename for export
   */
  public generateFilename(format: ExportFormat, dateRange: DateRange): string {
    const start = new Date(dateRange.start).toISOString().split('T')[0];
    const end = new Date(dateRange.end).toISOString().split('T')[0];
    return `cost-analytics-${start}-to-${end}.${format}`;
  }
}

// ============================================================================
// Quick Export Functions
// ============================================================================

/**
 * Quick export to CSV
 */
export async function exportToCSV(
  dashboard: CostDashboard,
  dateRange: DateRange
): Promise<void> {
  const engine = new CostExportEngine();
  const report = engine.generateReport(dashboard, {
    format: 'csv',
    dateRange,
    includeProviderBreakdown: true,
    includeDecisionBreakdown: true,
    includeTimeSeries: true,
    includeRecommendations: true,
    anonymize: false,
  });

  const blob = await engine.exportReport(report, 'csv');
  engine.downloadFile(blob, engine.generateFilename('csv', dateRange));
}

/**
 * Quick export to JSON
 */
export async function exportToJSON(
  dashboard: CostDashboard,
  dateRange: DateRange
): Promise<void> {
  const engine = new CostExportEngine();
  const report = engine.generateReport(dashboard, {
    format: 'json',
    dateRange,
    includeProviderBreakdown: true,
    includeDecisionBreakdown: true,
    includeTimeSeries: true,
    includeRecommendations: true,
    anonymize: false,
  });

  const blob = await engine.exportReport(report, 'json');
  engine.downloadFile(blob, engine.generateFilename('json', dateRange));
}

/**
 * Quick export to PDF (HTML)
 */
export async function exportToPDF(
  dashboard: CostDashboard,
  dateRange: DateRange
): Promise<void> {
  const engine = new CostExportEngine();
  const report = engine.generateReport(dashboard, {
    format: 'pdf',
    dateRange,
    includeProviderBreakdown: true,
    includeDecisionBreakdown: true,
    includeTimeSeries: true,
    includeRecommendations: true,
    anonymize: false,
  });

  const blob = await engine.exportReport(report, 'pdf');
  engine.downloadFile(blob, engine.generateFilename('html', dateRange));
}
