/**
 * UsageStats - Usage statistics dashboard
 *
 * This component provides comprehensive usage statistics across all
 * providers with time-based filtering and detailed breakdowns.
 */

import * as React from 'react';
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  ProviderId,
  UsageStats as UsageStatsType,
  ProviderStats,
} from '../common/ProviderTypes';
import { getProviderConfig } from '../common/ProviderRegistry';
import '../style/multi-model.css';

interface UsageStatsProps {
  className?: string;
}

type Period = 'hour' | 'day' | 'week' | 'month' | 'all';

export const UsageStats: React.FC<UsageStatsProps> = ({
  className = '',
}) => {
  const [period, setPeriod] = useState<Period>('day');
  const [usageData, setUsageData] = useState<UsageStatsType | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<ProviderId | null>(null);
  const chartCanvasRef = useRef<HTMLCanvasElement>(null);
  const pieCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    loadUsageData();
  }, [period]);

  useEffect(() => {
    if (usageData && chartCanvasRef.current) {
      drawTimeSeriesChart();
    }
  }, [usageData, period]);

  useEffect(() => {
    if (usageData && pieCanvasRef.current) {
      drawProviderPieChart();
    }
  }, [usageData, selectedProvider]);

  const loadUsageData = useCallback(async () => {
    try {
      const stored = localStorage.getItem(`si-usage-stats-${period}`);
      if (stored) {
        const data = JSON.parse(stored);
        // Convert date strings back to Date objects
        data.startDate = new Date(data.startDate);
        data.endDate = new Date(data.endDate);
        data.costOverTime?.forEach((point: any) => {
          point.timestamp = new Date(point.timestamp);
        });
        setUsageData(data);
      } else {
        // Generate mock data
        generateMockData();
      }
    } catch (error) {
      console.error('Failed to load usage data:', error);
      generateMockData();
    }
  }, [period]);

  const generateMockData = useCallback(() => {
    const now = new Date();
    let startDate = new Date();
    let numPoints = 24;

    switch (period) {
      case 'hour':
        startDate = new Date(now.getTime() - 60 * 60 * 1000);
        numPoints = 60;
        break;
      case 'day':
        startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        numPoints = 24;
        break;
      case 'week':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        numPoints = 7;
        break;
      case 'month':
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        numPoints = 30;
        break;
      case 'all':
        startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        numPoints = 90;
        break;
    }

    const providerStats: ProviderStats[] = [];
    const costOverTime: Array<{ timestamp: Date; cost: number; tokens: number }> = [];

    // Generate data for each provider
    Object.keys(getProviderConfig).forEach((providerId, idx) => {
      const config = getProviderConfig(providerId as ProviderId);
      const baseRequests = Math.floor(Math.random() * 1000) + 100;
      const baseTokens = baseRequests * (Math.floor(Math.random() * 2000) + 500);
      const baseCost = baseTokens * (config.costPerToken.input + config.costPerToken.output) / 2;

      providerStats.push({
        providerId: providerId as ProviderId,
        totalRequests: baseRequests,
        successfulRequests: Math.floor(baseRequests * 0.95),
        failedRequests: Math.floor(baseRequests * 0.05),
        totalTokens: {
          input: Math.floor(baseTokens * 0.6),
          output: Math.floor(baseTokens * 0.4),
        },
        totalCost: baseCost,
        avgLatency: config.avgLatency,
        minLatency: config.avgLatency * 0.7,
        maxLatency: config.avgLatency * 1.5,
        p50Latency: config.avgLatency * 0.9,
        p95Latency: config.avgLatency * 1.2,
        p99Latency: config.avgLatency * 1.4,
        lastRequestTime: new Date(now.getTime() - Math.random() * 3600000),
      });
    });

    // Generate time series data
    for (let i = 0; i < numPoints; i++) {
      const timestamp = new Date(startDate.getTime() + (i / numPoints) * (now.getTime() - startDate.getTime()));
      const pointCost = providerStats.reduce((sum, p) => sum + (p.totalCost / numPoints) * (0.5 + Math.random()), 0);
      const pointTokens = providerStats.reduce((sum, p) => {
        const tokens = (p.totalTokens.input + p.totalTokens.output) / numPoints;
        return sum + tokens * (0.5 + Math.random());
      }, 0);

      costOverTime.push({ timestamp, cost: pointCost, tokens: Math.floor(pointTokens) });
    }

    const totalRequests = providerStats.reduce((sum, p) => sum + p.totalRequests, 0);
    const totalTokens = providerStats.reduce(
      (sum, p) => ({
        input: sum.input + p.totalTokens.input,
        output: sum.output + p.totalTokens.output,
        total: sum.total + p.totalTokens.input + p.totalTokens.output,
      }),
      { input: 0, output: 0, total: 0 }
    );
    const totalCost = providerStats.reduce((sum, p) => sum + p.totalCost, 0);

    const topModels = providerStats.flatMap(p => {
      const config = getProviderConfig(p.providerId);
      return config.models.slice(0, 2).map(m => ({
        modelId: m.id,
        requests: Math.floor(p.totalRequests / config.models.length),
        tokens: Math.floor((p.totalTokens.input + p.totalTokens.output) / config.models.length),
        cost: p.totalCost / config.models.length,
      }));
    }).sort((a, b) => b.cost - a.cost).slice(0, 5);

    const data: UsageStatsType = {
      period,
      startDate,
      endDate: now,
      totalRequests,
      totalTokens,
      totalCost,
      providerBreakdown: providerStats,
      topModels,
      costOverTime,
    };

    setUsageData(data);
    saveUsageData(data);
  }, [period]);

  const saveUsageData = useCallback((data: UsageStatsType) => {
    localStorage.setItem(`si-usage-stats-${period}`, JSON.stringify(data));
  }, [period]);

  const drawTimeSeriesChart = useCallback(() => {
    const canvas = chartCanvasRef.current;
    if (!canvas || !usageData) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = rect.height;
    const padding = { top: 20, right: 20, bottom: 40, left: 60 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    const data = usageData.costOverTime;
    if (!data || data.length === 0) return;

    const maxCost = Math.max(...data.map(d => d.cost)) * 1.1;
    const maxTokens = Math.max(...data.map(d => d.tokens)) * 1.1;

    // Draw grid
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);

    for (let i = 0; i <= 5; i++) {
      const y = padding.top + (chartHeight / 5) * i;
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(width - padding.right, y);
      ctx.stroke();

      // Y-axis labels (cost)
      const costValue = maxCost - (maxCost / 5) * i;
      ctx.fillStyle = '#9ca3af';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`$${costValue.toFixed(2)}`, padding.left - 10, y + 4);
    }

    ctx.setLineDash([]);

    // Draw cost line
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    ctx.beginPath();

    data.forEach((point, i) => {
      const x = padding.left + (i / (data.length - 1)) * chartWidth;
      const y = padding.top + chartHeight - (point.cost / maxCost) * chartHeight;

      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });

    ctx.stroke();

    // Draw area under cost line
    ctx.fillStyle = 'rgba(59, 130, 246, 0.1)';
    ctx.beginPath();
    ctx.moveTo(padding.left, padding.top + chartHeight);

    data.forEach((point, i) => {
      const x = padding.left + (i / (data.length - 1)) * chartWidth;
      const y = padding.top + chartHeight - (point.cost / maxCost) * chartHeight;
      ctx.lineTo(x, y);
    });

    ctx.lineTo(padding.left + chartWidth, padding.top + chartHeight);
    ctx.closePath();
    ctx.fill();

    // Draw data points
    data.forEach((point, i) => {
      const x = padding.left + (i / (data.length - 1)) * chartWidth;
      const y = padding.top + chartHeight - (point.cost / maxCost) * chartHeight;

      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // Draw X-axis labels
    const labelInterval = Math.ceil(data.length / 6);
    data.forEach((point, i) => {
      if (i % labelInterval === 0 || i === data.length - 1) {
        const x = padding.left + (i / (data.length - 1)) * chartWidth;
        ctx.fillStyle = '#9ca3af';
        ctx.font = '11px sans-serif';
        ctx.textAlign = 'center';

        let label = '';
        const hour = point.timestamp.getHours();
        const minute = point.timestamp.getMinutes().toString().padStart(2, '0');
        const month = point.timestamp.getMonth() + 1;
        const day = point.timestamp.getDate();

        if (period === 'hour' || period === 'day') {
          label = `${hour}:${minute}`;
        } else {
          label = `${month}/${day}`;
        }

        ctx.fillText(label, x, height - 10);
      }
    });

    // Draw title
    ctx.fillStyle = '#d1d5db';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Cost Over Time', width / 2, 12);
  }, [usageData, period]);

  const drawProviderPieChart = useCallback(() => {
    const canvas = pieCanvasRef.current;
    if (!canvas || !usageData) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = rect.height;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) / 2 - 20;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    let data = usageData.providerBreakdown;
    if (selectedProvider) {
      data = data.filter(p => p.providerId === selectedProvider);
    }

    if (data.length === 0) return;

    const total = data.reduce((sum, p) => sum + p.totalCost, 0);
    const colors = [
      '#3b82f6', '#10b981', '#f59e0b', '#ef4444',
      '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16',
    ];

    let startAngle = -Math.PI / 2;

    data.forEach((provider, i) => {
      const sliceAngle = (provider.totalCost / total) * Math.PI * 2;
      const color = colors[i % colors.length];

      // Draw slice
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, startAngle, startAngle + sliceAngle);
      ctx.closePath();
      ctx.fill();

      // Draw border
      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Draw percentage label
      const percentage = (provider.totalCost / total * 100).toFixed(1);
      if (parseFloat(percentage) >= 5) {
        const labelAngle = startAngle + sliceAngle / 2;
        const labelX = centerX + Math.cos(labelAngle) * (radius * 0.7);
        const labelY = centerY + Math.sin(labelAngle) * (radius * 0.7);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${percentage}%`, labelX, labelY);
      }

      startAngle += sliceAngle;
    });

    // Draw center circle (donut chart)
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius * 0.4, 0, Math.PI * 2);
    ctx.fill();

    // Draw total in center
    ctx.fillStyle = '#d1d5db';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Total', centerX, centerY - 10);
    ctx.fillText(`$${usageData.totalCost.toFixed(2)}`, centerX, centerY + 10);
  }, [usageData, selectedProvider]);

  const formatNumber = (num: number): string => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toFixed(0);
  };

  const getPeriodLabel = (period: Period): string => {
    switch (period) {
      case 'hour': return 'Last Hour';
      case 'day': return 'Last 24 Hours';
      case 'week': return 'Last 7 Days';
      case 'month': return 'Last 30 Days';
      case 'all': return 'All Time';
    }
  };

  return (
    <div className={`usage-stats ${className}`}>
      <div className="panel-header">
        <h2>Usage Statistics</h2>
        <p className="panel-description">
          Track your AI usage across all providers with detailed breakdowns.
        </p>
      </div>

      <div className="panel-controls">
        <div className="period-selector">
          {(['hour', 'day', 'week', 'month', 'all'] as Period[]).map(p => (
            <button
              key={p}
              className={`period-btn ${period === p ? 'active' : ''}`}
              onClick={() => setPeriod(p)}
            >
              {getPeriodLabel(p)}
            </button>
          ))}
        </div>
      </div>

      {usageData && (
        <div className="usage-content">
          {/* Summary Cards */}
          <div className="summary-cards">
            <div className="summary-card primary">
              <div className="card-icon">💰</div>
              <div className="card-content">
                <span className="card-label">Total Cost</span>
                <span className="card-value">${usageData.totalCost.toFixed(2)}</span>
                <span className="card-sublabel">{getPeriodLabel(period)}</span>
              </div>
            </div>

            <div className="summary-card success">
              <div className="card-icon">📊</div>
              <div className="card-content">
                <span className="card-label">Total Requests</span>
                <span className="card-value">{formatNumber(usageData.totalRequests)}</span>
                <span className="card-sublabel">Across all providers</span>
              </div>
            </div>

            <div className="summary-card info">
              <div className="card-icon">🔤</div>
              <div className="card-content">
                <span className="card-label">Total Tokens</span>
                <span className="card-value">{formatNumber(usageData.totalTokens.total)}</span>
                <span className="card-sublabel">
                  {formatNumber(usageData.totalTokens.input)} in / {formatNumber(usageData.totalTokens.output)} out
                </span>
              </div>
            </div>

            <div className="summary-card warning">
              <div className="card-icon">📈</div>
              <div className="card-content">
                <span className="card-label">Avg Cost/1K Tokens</span>
                <span className="card-value">
                  ${((usageData.totalCost / usageData.totalTokens.total) * 1000).toFixed(4)}
                </span>
                <span className="card-sublabel">Weighted average</span>
              </div>
            </div>
          </div>

          {/* Charts Row */}
          <div className="charts-row">
            <div className="chart-card time-series">
              <h3>Cost Over Time</h3>
              <canvas ref={chartCanvasRef} className="chart-canvas" />
            </div>

            <div className="chart-card pie-chart">
              <h3>Cost by Provider</h3>
              <canvas ref={pieCanvasRef} className="chart-canvas" />
              <div className="provider-legend">
                {usageData.providerBreakdown.map((p, i) => {
                  const config = getProviderConfig(p.providerId);
                  const colors = [
                    '#3b82f6', '#10b981', '#f59e0b', '#ef4444',
                    '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16',
                  ];
                  return (
                    <div
                      key={p.providerId}
                      className={`legend-item ${selectedProvider === p.providerId ? 'active' : ''}`}
                      onClick={() => setSelectedProvider(selectedProvider === p.providerId ? null : p.providerId)}
                    >
                      <span
                        className="legend-color"
                        style={{ backgroundColor: colors[i % colors.length] }}
                      />
                      <span className="legend-label">{config.displayName}</span>
                      <span className="legend-value">${p.totalCost.toFixed(2)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Provider Breakdown Table */}
          <div className="provider-breakdown-section">
            <h3>Provider Breakdown</h3>
            <table className="breakdown-table">
              <thead>
                <tr>
                  <th>Provider</th>
                  <th>Requests</th>
                  <th>Success Rate</th>
                  <th>Input Tokens</th>
                  <th>Output Tokens</th>
                  <th>Cost</th>
                  <th>Avg Latency</th>
                </tr>
              </thead>
              <tbody>
                {usageData.providerBreakdown.map((stats) => {
                  const config = getProviderConfig(stats.providerId);
                  const successRate = (stats.successfulRequests / stats.totalRequests * 100).toFixed(1);

                  return (
                    <tr key={stats.providerId}>
                      <td className="provider-cell">
                        <span className="provider-name">{config.displayName}</span>
                      </td>
                      <td>{formatNumber(stats.totalRequests)}</td>
                      <td>
                        <span className={`success-rate ${parseFloat(successRate) >= 95 ? 'good' : parseFloat(successRate) >= 90 ? 'warning' : 'bad'}`}>
                          {successRate}%
                        </span>
                      </td>
                      <td>{formatNumber(stats.totalTokens.input)}</td>
                      <td>{formatNumber(stats.totalTokens.output)}</td>
                      <td>${stats.totalCost.toFixed(2)}</td>
                      <td>{stats.avgLatency}ms</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Top Models */}
          <div className="top-models-section">
            <h3>Top Models by Cost</h3>
            <div className="top-models-list">
              {usageData.topModels.map((model, i) => {
                const parts = model.modelId.split('-');
                const providerId = parts[0] as ProviderId;
                const config = getProviderConfig(providerId);
                const modelConfig = config.models.find(m => m.id === model.modelId);

                return (
                  <div key={model.modelId} className="top-model-item">
                    <span className="model-rank">#{i + 1}</span>
                    <div className="model-info">
                      <span className="model-name">{modelConfig?.displayName || model.modelId}</span>
                      <span className="model-provider">{config.displayName}</span>
                    </div>
                    <div className="model-stats">
                      <span className="model-requests">{formatNumber(model.requests)} reqs</span>
                      <span className="model-cost">${model.cost.toFixed(2)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {!usageData && (
        <div className="empty-state">
          <p>No usage data available for the selected period.</p>
        </div>
      )}
    </div>
  );
};

export default UsageStats;
