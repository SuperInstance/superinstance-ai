/**
 * StudyLoG.AI - Time Series Graph Component
 *
 * Visual representation of costs over time using SVG.
 */

import * as React from 'react';
import { TimeSeriesDataPoint, TimeSeriesGranularity, AIProvider, PROVIDER_COLORS } from '../common';
import { formatCost, formatNumber } from './analytics';

// ============================================================================
// Props Interface
// ============================================================================

interface TimeSeriesGraphProps {
  data: TimeSeriesDataPoint[];
  granularity?: TimeSeriesGranularity;
  onGranularityChange?: (granularity: TimeSeriesGranularity) => void;
  showProviderBreakdown?: boolean;
}

// ============================================================================
// Types
// ============================================================================

interface DataPoint {
  timestamp: number;
  date: string;
  cost: number;
  requests: number;
  tokens: number;
  avgLatency: number;
  maxCost?: number;
}

interface TooltipData {
  x: number;
  y: number;
  point: DataPoint;
}

// ============================================================================
// SVG Chart Component
// ============================================================================

interface SVGChartProps {
  data: DataPoint[];
  width: number;
  height: number;
  padding: { top: number; right: number; bottom: number; left: number };
  onPointHover?: (point: DataPoint | null, x: number, y: number) => void;
  hoveredPoint?: DataPoint | null;
  showProviders?: boolean;
  providerData?: TimeSeriesDataPoint[];
}

const SVGChart: React.FC<SVGChartProps> = ({
  data,
  width,
  height,
  padding,
  onPointHover,
  hoveredPoint,
  showProviders = false,
  providerData,
}) => {
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const maxCost = Math.max(...data.map((d) => d.cost), 0.01);
  const maxRequests = Math.max(...data.map((d) => d.requests), 1);
  const maxTokens = Math.max(...data.map((d) => d.tokens), 1);

  const getX = (index: number) => padding.left + (index / (data.length - 1 || 1)) * chartWidth;
  const getYCost = (cost: number) => padding.top + chartHeight - (cost / maxCost) * chartHeight;
  const getYRequests = (requests: number) => padding.top + chartHeight - (requests / maxRequests) * chartHeight;

  // Generate path for cost line
  const costPath = data.map((d, i) => {
    const x = getX(i);
    const y = getYCost(d.cost);
    return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
  }).join(' ');

  // Generate area path
  const areaPath = `${costPath} L ${getX(data.length - 1)} ${padding.top + chartHeight} L ${padding.left} ${padding.top + chartHeight} Z`;

  // Get unique providers for stacked view
  const allProviders = new Set<AIProvider>();
  providerData?.forEach((p) => {
    Object.keys(p.providerBreakdown).forEach((provider) => {
      allProviders.add(provider as AIProvider);
    });
  });

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="time-series-svg">
      {/* Grid lines */}
      {[0, 0.25, 0.5, 0.75, 1].map((percent) => (
        <g key={percent}>
          <line
            x1={padding.left}
            y1={padding.top + chartHeight * (1 - percent)}
            x2={width - padding.right}
            y2={padding.top + chartHeight * (1 - percent)}
            stroke="var(--theia-panel-border)"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          <text
            x={padding.left - 8}
            y={padding.top + chartHeight * (1 - percent) + 4}
            textAnchor="end"
            fill="var(--theia-ui-font-color2)"
            fontSize="10"
          >
            {formatCost(maxCost * percent)}
          </text>
        </g>
      ))}

      {/* Provider stacked areas (if enabled) */}
      {showProviders && providerData && providerData.length > 0 && data.map((d, i) => {
        const x = getX(i);
        const providerKeys = Object.keys(d.providerBreakdown) as AIProvider[];
        let currentY = getYCost(d.cost);

        return (
          <g key={`stack-${i}`}>
            {providerKeys.map((provider, j) => {
              const providerCost = d.providerBreakdown[provider] || 0;
              const providerHeight = (providerCost / maxCost) * chartHeight;
              const y = currentY - providerHeight;
              currentY = y;

              return (
                <rect
                  key={provider}
                  x={x - 2}
                  y={y}
                  width={4}
                  height={providerHeight}
                  fill={PROVIDER_COLORS[provider]}
                  opacity="0.7"
                >
                  <title>{provider}: {formatCost(providerCost)}</title>
                </rect>
              );
            })}
          </g>
        );
      })}

      {/* Area fill */}
      <path
        d={areaPath}
        fill="url(#gradient)"
        opacity="0.3"
      />

      {/* Cost line */}
      <path
        d={costPath}
        fill="none"
        stroke="var(--theia-accent-color3)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Data points */}
      {data.map((d, i) => {
        const x = getX(i);
        const y = getYCost(d.cost);
        const isHovered = hoveredPoint === d;

        return (
          <g key={i}>
            <circle
              cx={x}
              cy={y}
              r={isHovered ? 6 : 3}
              fill={isHovered ? 'var(--theia-accent-color3)' : 'var(--theia-sideBar-background)'}
              stroke="var(--theia-accent-color3)"
              strokeWidth="2"
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => onPointHover?.(d, x, y)}
              onMouseLeave={() => onPointHover?.(null, 0, 0)}
            />
          </g>
        );
      })}

      {/* X-axis labels */}
      {data.length <= 10 ? data.map((d, i) => (
        <text
          key={i}
          x={getX(i)}
          y={height - 5}
          textAnchor="middle"
          fill="var(--theia-ui-font-color2)"
          fontSize="9"
        >
          {new Date(d.timestamp).getDate()}
        </text>
      )) : data.filter((_, i) => i % Math.ceil(data.length / 6) === 0).map((d, i) => {
        const actualIndex = data.indexOf(d);
        return (
          <text
            key={actualIndex}
            x={getX(actualIndex)}
            y={height - 5}
            textAnchor="middle"
            fill="var(--theia-ui-font-color2)"
            fontSize="9"
          >
            {new Date(d.timestamp).getDate()}
          </text>
        );
      })}

      {/* Gradient definition */}
      <defs>
        <linearGradient id="gradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--theia-accent-color3)" stopOpacity="0.5" />
          <stop offset="100%" stopColor="var(--theia-accent-color3)" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
};

// ============================================================================
// Metric Toggle Component
// ============================================================================

interface MetricToggleProps {
  metric: 'cost' | 'requests' | 'tokens' | 'latency';
  label: string;
  icon: string;
  active: boolean;
  onClick: () => void;
}

const MetricToggle: React.FC<MetricToggleProps> = ({
  metric,
  label,
  icon,
  active,
  onClick,
}) => {
  return (
    <button
      className={`metric-toggle ${active ? 'active' : ''}`}
      onClick={onClick}
    >
      <i className={`fa ${icon}`} />
      <span>{label}</span>
    </button>
  );
};

// ============================================================================
// Tooltip Component
// ============================================================================

interface ChartTooltipProps {
  data: TooltipData | null;
  metric: 'cost' | 'requests' | 'tokens' | 'latency';
}

const ChartTooltip: React.FC<ChartTooltipProps> = ({ data, metric }) => {
  if (!data) return null;

  const { point, x, y } = data;
  const value = point[metric];

  return (
    <div
      className="chart-tooltip"
      style={{
        left: `${x}px`,
        top: `${y - 10}px`,
        transform: 'translate(-50%, -100%)',
      }}
    >
      <div className="tooltip-date">{point.date}</div>
      <div className="tooltip-value">
        {metric === 'cost' && formatCost(value as number)}
        {metric === 'requests' && `${formatNumber(value as number)} requests`}
        {metric === 'tokens' && `${formatNumber(value as number)} tokens`}
        {metric === 'latency' && `${(value as number).toFixed(0)}ms`}
      </div>
      {point.providerBreakdown && Object.keys(point.providerBreakdown).length > 0 && (
        <div className="tooltip-providers">
          {Object.entries(point.providerBreakdown)
            .sort(([, a], [, b]) => (b as number) - (a as number))
            .slice(0, 3)
            .map(([provider, cost]) => (
              <div key={provider} className="tooltip-provider">
                <span
                  className="provider-dot"
                  style={{ backgroundColor: PROVIDER_COLORS[provider as AIProvider] }}
                />
                <span className="provider-name">{provider}</span>
                <span className="provider-cost">{formatCost(cost as number)}</span>
              </div>
            ))}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Main Time Series Graph Component
// ============================================================================

export const TimeSeriesGraph: React.FC<TimeSeriesGraphProps> = ({
  data,
  granularity = 'day',
  onGranularityChange,
  showProviderBreakdown = false,
}) => {
  const [activeMetric, setActiveMetric] = React.useState<'cost' | 'requests' | 'tokens' | 'latency'>('cost');
  const [tooltipData, setTooltipData] = React.useState<TooltipData | null>(null);

  // Transform data based on active metric
  const chartData: DataPoint[] = React.useMemo(() => {
    return data.map((d) => ({
      timestamp: d.timestamp,
      date: d.date,
      cost: d.cost,
      requests: d.requests,
      tokens: d.tokens,
      avgLatency: d.avgLatency,
      maxCost: Math.max(...Object.values(d.providerBreakdown || {})),
    }));
  }, [data]);

  const granularityOptions: { value: TimeSeriesGranularity; label: string }[] = [
    { value: 'hour', label: 'Hourly' },
    { value: 'day', label: 'Daily' },
    { value: 'week', label: 'Weekly' },
    { value: 'month', label: 'Monthly' },
  ];

  // Calculate stats
  const totalCost = data.reduce((sum, d) => sum + d.cost, 0);
  const avgCost = data.length > 0 ? totalCost / data.length : 0;
  const maxCost = data.length > 0 ? Math.max(...data.map((d) => d.cost)) : 0;
  const minCost = data.length > 0 ? Math.min(...data.map((d) => d.cost)) : 0;

  return (
    <div className="time-series-section">
      <div className="section-header">
        <h3 className="section-title">Cost Over Time</h3>
        <div className="section-controls">
          <select
            className="granularity-select"
            value={granularity}
            onChange={(e) => onGranularityChange?.(e.target.value as TimeSeriesGranularity)}
          >
            {granularityOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <label className="provider-breakdown-toggle">
            <input
              type="checkbox"
              checked={showProviderBreakdown}
              onChange={(e) => {
                // Toggle would be handled by parent
              }}
            />
            <span>Show Providers</span>
          </label>
        </div>
      </div>

      {/* Metric toggles */}
      <div className="metric-toggles">
        <MetricToggle
          metric="cost"
          label="Cost"
          icon="fa-dollar-sign"
          active={activeMetric === 'cost'}
          onClick={() => setActiveMetric('cost')}
        />
        <MetricToggle
          metric="requests"
          label="Requests"
          icon="fa-exchange-alt"
          active={activeMetric === 'requests'}
          onClick={() => setActiveMetric('requests')}
        />
        <MetricToggle
          metric="tokens"
          label="Tokens"
          icon="fa-database"
          active={activeMetric === 'tokens'}
          onClick={() => setActiveMetric('tokens')}
        />
        <MetricToggle
          metric="latency"
          label="Latency"
          icon="fa-clock"
          active={activeMetric === 'latency'}
          onClick={() => setActiveMetric('latency')}
        />
      </div>

      {/* Stats summary */}
      <div className="time-series-stats">
        <div className="stat-item">
          <span className="stat-label">Average</span>
          <span className="stat-value">
            {activeMetric === 'cost' && formatCost(avgCost)}
            {activeMetric === 'requests' && formatNumber(data.reduce((sum, d) => sum + d.requests, 0) / data.length)}
            {activeMetric === 'tokens' && formatNumber(data.reduce((sum, d) => sum + d.tokens, 0) / data.length)}
            {activeMetric === 'latency' && `${(data.reduce((sum, d) => sum + d.avgLatency, 0) / data.length).toFixed(0)}ms`}
          </span>
        </div>
        <div className="stat-item">
          <span className="stat-label">Peak</span>
          <span className="stat-value">
            {activeMetric === 'cost' && formatCost(maxCost)}
            {activeMetric === 'requests' && formatNumber(Math.max(...data.map((d) => d.requests)))}
            {activeMetric === 'tokens' && formatNumber(Math.max(...data.map((d) => d.tokens)))}
            {activeMetric === 'latency' && `${Math.max(...data.map((d) => d.avgLatency)).toFixed(0)}ms`}
          </span>
        </div>
        <div className="stat-item">
          <span className="stat-label">Minimum</span>
          <span className="stat-value">
            {activeMetric === 'cost' && formatCost(minCost)}
            {activeMetric === 'requests' && formatNumber(Math.min(...data.map((d) => d.requests)))}
            {activeMetric === 'tokens' && formatNumber(Math.min(...data.map((d) => d.tokens)))}
            {activeMetric === 'latency' && `${Math.min(...data.map((d) => d.avgLatency)).toFixed(0)}ms`}
          </span>
        </div>
      </div>

      {/* Chart container */}
      <div className="chart-wrapper">
        <SVGChart
          data={chartData}
          width={800}
          height={250}
          padding={{ top: 20, right: 40, bottom: 30, left: 50 }}
          onPointHover={(point, x, y) => {
            if (point) {
              setTooltipData({ x, y, point });
            } else {
              setTooltipData(null);
            }
          }}
          hoveredPoint={tooltipData?.point || null}
          showProviders={showProviderBreakdown}
          providerData={data}
        />
        <ChartTooltip data={tooltipData} metric={activeMetric} />
      </div>

      {/* Data table */}
      <details className="time-series-table-details">
        <summary>View Data Table</summary>
        <table className="time-series-table">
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
            {[...data].reverse().map((d, i) => (
              <tr key={i}>
                <td>{d.date}</td>
                <td>{formatCost(d.cost)}</td>
                <td>{formatNumber(d.requests)}</td>
                <td>{formatNumber(d.tokens)}</td>
                <td>{d.avgLatency.toFixed(0)}ms</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
};

export default TimeSeriesGraph;
