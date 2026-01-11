/**
 * LatencyMonitor - Real-time latency monitoring with graphs
 *
 * This component provides live monitoring of provider latency with
 * historical data visualization and performance metrics.
 */

import * as React from 'react';
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  ProviderId,
  LatencyDataPoint,
  ProviderHealthStatus,
} from '../common/ProviderTypes';
import { getProviderConfig } from '../common/ProviderRegistry';
import '../style/multi-model.css';

interface LatencyMonitorProps {
  className?: string;
  refreshInterval?: number;
}

type TimeRange = '1h' | '6h' | '24h' | '7d' | '30d';
type Aggregation = 'raw' | 'minute' | 'hour' | 'day';

interface ProviderLatencyStats {
  providerId: ProviderId;
  current: number;
  average: number;
  p50: number;
  p95: number;
  p99: number;
  min: number;
  max: number;
  trend: 'improving' | 'stable' | 'degrading';
  dataPoints: LatencyDataPoint[];
}

export const LatencyMonitor: React.FC<LatencyMonitorProps> = ({
  className = '',
  refreshInterval = 5000,
}) => {
  const [timeRange, setTimeRange] = useState<TimeRange>('1h');
  const [aggregation, setAggregation] = useState<Aggregation>('minute');
  const [selectedProviders, setSelectedProviders] = useState<Set<ProviderId>>(new Set());
  const [providerStats, setProviderStats] = useState<Record<ProviderId, ProviderLatencyStats>>({});
  const [isLive, setIsLive] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    loadLatencyData();
    // Initialize with all providers selected
    const allProviders = Object.keys(getProviderConfig) as ProviderId[];
    setSelectedProviders(new Set(allProviders));
  }, []);

  useEffect(() => {
    if (!isLive) return;

    const interval = setInterval(() => {
      simulateLatencyUpdate();
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [isLive, refreshInterval, selectedProviders]);

  useEffect(() => {
    if (canvasRef.current) {
      drawChart();
    }
  }, [providerStats, timeRange, selectedProviders]);

  const loadLatencyData = useCallback(async () => {
    try {
      const stored = localStorage.getItem('si-latency-data');
      if (stored) {
        const data: Record<ProviderId, LatencyDataPoint[]> = JSON.parse(stored);
        const stats: Record<ProviderId, ProviderLatencyStats> = {};

        Object.entries(data).forEach(([providerId, points]) => {
          stats[providerId as ProviderId] = calculateStats(points);
        });

        setProviderStats(stats);
      } else {
        // Generate initial mock data
        generateMockData();
      }
    } catch (error) {
      console.error('Failed to load latency data:', error);
      generateMockData();
    }
  }, []);

  const generateMockData = useCallback(() => {
    const stats: Record<ProviderId, ProviderLatencyStats> = {};
    const now = Date.now();

    Object.keys(getProviderConfig).forEach((providerId) => {
      const config = getProviderConfig(providerId as ProviderId);
      const baseLatency = config.avgLatency;
      const points: LatencyDataPoint[] = [];

      // Generate 100 data points over the last hour
      for (let i = 0; i < 100; i++) {
        const variance = baseLatency * 0.3;
        const latency = baseLatency + (Math.random() - 0.5) * variance;
        points.push({
          timestamp: new Date(now - (100 - i) * 36000),
          providerId: providerId as ProviderId,
          modelId: config.models[0]?.id || 'default',
          latency: Math.max(0, latency),
          success: Math.random() > 0.05,
        });
      }

      stats[providerId as ProviderId] = calculateStats(points);
    });

    setProviderStats(stats);
    saveData(stats);
  }, []);

  const calculateStats = (points: LatencyDataPoint[]): ProviderLatencyStats => {
    const successfulPoints = points.filter(p => p.success);
    const latencies = successfulPoints.map(p => p.latency).sort((a, b) => a - b);

    if (latencies.length === 0) {
      return {
        providerId: points[0]?.providerId || ProviderId.OPENAI,
        current: 0,
        average: 0,
        p50: 0,
        p95: 0,
        p99: 0,
        min: 0,
        max: 0,
        trend: 'stable',
        dataPoints: points,
      };
    }

    const sum = latencies.reduce((a, b) => a + b, 0);
    const avg = sum / latencies.length;
    const p50 = latencies[Math.floor(latencies.length * 0.5)];
    const p95 = latencies[Math.floor(latencies.length * 0.95)];
    const p99 = latencies[Math.floor(latencies.length * 0.99)];
    const min = latencies[0];
    const max = latencies[latencies.length - 1];

    // Calculate trend based on recent vs overall average
    const recentPoints = latencies.slice(-10);
    const recentAvg = recentPoints.reduce((a, b) => a + b, 0) / recentPoints.length;
    let trend: 'improving' | 'stable' | 'degrading' = 'stable';
    if (recentAvg < avg * 0.9) trend = 'improving';
    else if (recentAvg > avg * 1.1) trend = 'degrading';

    return {
      providerId: points[0].providerId,
      current: latencies[latencies.length - 1],
      average: avg,
      p50,
      p95,
      p99,
      min,
      max,
      trend,
      dataPoints: points,
    };
  };

  const simulateLatencyUpdate = useCallback(() => {
    setProviderStats(prev => {
      const updated = { ...prev };
      const now = Date.now();

      Object.keys(updated).forEach((providerId) => {
        const config = getProviderConfig(providerId as ProviderId);
        const baseLatency = config.avgLatency;
        const variance = baseLatency * 0.3;
        const latency = Math.max(0, baseLatency + (Math.random() - 0.5) * variance);

        const newPoint: LatencyDataPoint = {
          timestamp: new Date(now),
          providerId: providerId as ProviderId,
          modelId: config.models[0]?.id || 'default',
          latency,
          success: Math.random() > 0.05,
        };

        // Keep only last 1000 points
        updated[providerId as ProviderId] = calculateStats([
          ...updated[providerId as ProviderId].dataPoints.slice(-999),
          newPoint,
        ]);
      });

      saveData(updated);
      return updated;
    });
  }, []);

  const saveData = useCallback((stats: Record<ProviderId, ProviderLatencyStats>) => {
    const data: Record<ProviderId, LatencyDataPoint[]> = {};
    Object.entries(stats).forEach(([id, stat]) => {
      data[id as ProviderId] = stat.dataPoints;
    });
    localStorage.setItem('si-latency-data', JSON.stringify(data));
  }, []);

  const drawChart = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = rect.height;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Get filtered data points
    const now = Date.now();
    const timeRangeMs = getTimeRangeMs(timeRange);
    const filteredData: Array<{ providerId: ProviderId; points: LatencyDataPoint[]; color: string }> = [];

    const colors = [
      '#3b82f6', '#10b981', '#f59e0b', '#ef4444',
      '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16',
    ];

    let colorIndex = 0;
    Array.from(selectedProviders).forEach((providerId, idx) => {
      const stats = providerStats[providerId];
      if (!stats) return;

      const points = stats.dataPoints.filter(
        p => now - p.timestamp.getTime() <= timeRangeMs
      );
      filteredData.push({
        providerId,
        points,
        color: colors[idx % colors.length],
      });
    });

    if (filteredData.length === 0) {
      ctx.fillStyle = '#6b7280';
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('No data available', width / 2, height / 2);
      return;
    }

    // Find max latency for scaling
    const maxLatency = Math.max(
      ...filteredData.flatMap(d => d.points.map(p => p.latency))
    );

    // Draw grid lines
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = (height / 5) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();

      // Draw labels
      const latency = maxLatency - (maxLatency / 5) * i;
      ctx.fillStyle = '#9ca3af';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${Math.round(latency)}ms`, 5, y - 5);
    }

    // Draw time labels
    const timeLabels = getTimeLabels(timeRange);
    timeLabels.forEach((label, i) => {
      const x = (width / (timeLabels.length - 1)) * i;
      ctx.fillStyle = '#9ca3af';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x, height - 5);
    });

    // Draw lines for each provider
    filteredData.forEach(({ providerId, points, color }) => {
      if (points.length < 2) return;

      const oldestTime = now - timeRangeMs;

      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();

      points.forEach((point, i) => {
        const x = ((point.timestamp.getTime() - oldestTime) / timeRangeMs) * width;
        const y = height - (point.latency / maxLatency) * height;

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      });

      ctx.stroke();
    });

    // Draw legend
    const legendX = 10;
    let legendY = 10;

    filteredData.forEach(({ providerId, points, color }) => {
      const config = getProviderConfig(providerId);

      ctx.fillStyle = color;
      ctx.fillRect(legendX, legendY, 12, 12);

      ctx.fillStyle = '#d1d5db';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        `${config.displayName}: ${points.length > 0 ? Math.round(points[points.length - 1].latency) : 0}ms`,
        legendX + 18,
        legendY + 10
      );

      legendY += 20;
    });
  }, [providerStats, timeRange, selectedProviders]);

  const getTimeRangeMs = (range: TimeRange): number => {
    switch (range) {
      case '1h': return 60 * 60 * 1000;
      case '6h': return 6 * 60 * 60 * 1000;
      case '24h': return 24 * 60 * 60 * 1000;
      case '7d': return 7 * 24 * 60 * 60 * 1000;
      case '30d': return 30 * 24 * 60 * 60 * 1000;
    }
  };

  const getTimeLabels = (range: TimeRange): string[] => {
    switch (range) {
      case '1h': return ['-60m', '-45m', '-30m', '-15m', 'Now'];
      case '6h': return ['-6h', '-4.5h', '-3h', '-1.5h', 'Now'];
      case '24h': return ['-24h', '-18h', '-12h', '-6h', 'Now'];
      case '7d': return ['-7d', '-5d', '-3d', '-1d', 'Now'];
      case '30d': return ['-30d', '-22d', '-15d', '-7d', 'Now'];
    }
  };

  const toggleProvider = useCallback((providerId: ProviderId) => {
    setSelectedProviders(prev => {
      const updated = new Set(prev);
      if (updated.has(providerId)) {
        updated.delete(providerId);
      } else {
        updated.add(providerId);
      }
      return updated;
    });
  }, []);

  const getTrendIcon = (trend: ProviderLatencyStats['trend']): string => {
    switch (trend) {
      case 'improving': return '↓';
      case 'degrading': return '↑';
      default: return '→';
    }
  };

  const getTrendClass = (trend: ProviderLatencyStats['trend']): string => {
    switch (trend) {
      case 'improving': return 'trend-good';
      case 'degrading': return 'trend-bad';
      default: return 'trend-neutral';
    }
  };

  return (
    <div className={`latency-monitor ${className}`}>
      <div className="panel-header">
        <h2>Latency Monitor</h2>
        <p className="panel-description">
          Real-time monitoring of provider latency and performance metrics.
        </p>
      </div>

      <div className="panel-controls">
        <div className="time-range-selector">
          {(['1h', '6h', '24h', '7d', '30d'] as TimeRange[]).map(range => (
            <button
              key={range}
              className={`time-range-btn ${timeRange === range ? 'active' : ''}`}
              onClick={() => setTimeRange(range)}
            >
              {range}
            </button>
          ))}
        </div>

        <div className="control-buttons">
          <button
            className={`live-toggle ${isLive ? 'active' : ''}`}
            onClick={() => setIsLive(!isLive)}
          >
            {isLive ? '● Live' : '○ Paused'}
          </button>
        </div>
      </div>

      <div className="latency-content">
        <div className="latency-chart-container">
          <canvas
            ref={canvasRef}
            className="latency-chart"
          />
        </div>

        <div className="latency-stats-grid">
          {Object.entries(providerStats).map(([providerId, stats]) => {
            const config = getProviderConfig(providerId as ProviderId);
            const isSelected = selectedProviders.has(providerId as ProviderId);

            return (
              <div
                key={providerId}
                className={`latency-stat-card ${isSelected ? 'selected' : ''}`}
                onClick={() => toggleProvider(providerId as ProviderId)}
              >
                <div className="stat-card-header">
                  <span className="provider-name">{config.displayName}</span>
                  <span className={`trend-indicator ${getTrendClass(stats.trend)}`}>
                    {getTrendIcon(stats.trend)}
                  </span>
                </div>

                <div className="stat-card-current">
                  <span className="current-value">{Math.round(stats.current)}ms</span>
                  <span className="current-label">Current</span>
                </div>

                <div className="stat-card-metrics">
                  <div className="metric">
                    <span className="metric-label">Avg</span>
                    <span className="metric-value">{Math.round(stats.average)}ms</span>
                  </div>
                  <div className="metric">
                    <span className="metric-label">P50</span>
                    <span className="metric-value">{Math.round(stats.p50)}ms</span>
                  </div>
                  <div className="metric">
                    <span className="metric-label">P95</span>
                    <span className="metric-value">{Math.round(stats.p95)}ms</span>
                  </div>
                  <div className="metric">
                    <span className="metric-label">P99</span>
                    <span className="metric-value">{Math.round(stats.p99)}ms</span>
                  </div>
                </div>

                <div className="stat-card-range">
                  <span className="range-label">Range:</span>
                  <span className="range-value">
                    {Math.round(stats.min)}ms - {Math.round(stats.max)}ms
                  </span>
                </div>

                <div className="stat-card-success">
                  <span className="success-rate">
                    {((stats.dataPoints.filter(p => p.success).length / stats.dataPoints.length) * 100).toFixed(1)}%
                  </span>
                  <span className="success-label">Success Rate</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="panel-footer">
        <div className="footer-stats">
          <span className="footer-stat">
            Monitoring: {selectedProviders.size} providers
          </span>
          <span className="footer-stat">
            Total data points: {Object.values(providerStats).reduce((sum, s) => sum + s.dataPoints.length, 0)}
          </span>
        </div>
      </div>
    </div>
  );
};

export default LatencyMonitor;
