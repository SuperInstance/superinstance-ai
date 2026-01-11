/**
 * StudyLoG.AI - Provider Chart Component
 *
 * Visual comparison of costs across AI providers using SVG.
 */

import * as React from 'react';
import { ProviderCost, AIProvider, PROVIDER_NAMES, PROVIDER_COLORS } from '../common';
import { formatCost, formatNumber } from './analytics';

// ============================================================================
// Props Interface
// ============================================================================

interface ProviderChartProps {
  providers: Record<AIProvider, ProviderCost>;
  onProviderClick?: (provider: AIProvider) => void;
}

// ============================================================================
// Types for Chart
// ============================================================================

interface ChartData {
  provider: AIProvider;
  name: string;
  cost: number;
  requests: number;
  percentage: number;
  color: string;
}

// ============================================================================
// Helper Functions
// ============================================================================

function prepareChartData(providers: Record<AIProvider, ProviderCost>): ChartData[] {
  const data: ChartData[] = [];
  const totalCost = Object.values(providers).reduce((sum, p) => sum + p.cost, 0);
  const totalRequests = Object.values(providers).reduce((sum, p) => sum + p.requests, 0);

  for (const [provider, cost] of Object.entries(providers)) {
    if (cost.cost > 0 || cost.requests > 0) {
      data.push({
        provider: provider as AIProvider,
        name: PROVIDER_NAMES[provider as AIProvider],
        cost: cost.cost,
        requests: cost.requests,
        percentage: totalCost > 0 ? (cost.cost / totalCost) * 100 : 0,
        color: PROVIDER_COLORS[provider as AIProvider],
      });
    }
  }

  return data.sort((a, b) => b.cost - a.cost);
}

// ============================================================================
// Bar Chart Component
// ============================================================================

interface BarChartProps {
  data: ChartData[];
  onBarClick?: (provider: AIProvider) => void;
}

const CostBarChart: React.FC<BarChartProps> = ({ data, onBarClick }) => {
  const maxCost = Math.max(...data.map((d) => d.cost), 0.01);
  const chartHeight = 200;
  const barWidth = 40;
  const gap = 20;
  const chartWidth = Math.max(data.length * (barWidth + gap) + 40, 300);

  return (
    <svg
      viewBox={`0 0 ${chartWidth} ${chartHeight + 40}`}
      className="provider-bar-chart"
      width="100%"
      height="100%"
    >
      {/* Grid lines */}
      {[0, 0.25, 0.5, 0.75, 1].map((percent) => (
        <g key={percent}>
          <line
            x1={0}
            y1={chartHeight * (1 - percent) + 20}
            x2={chartWidth}
            y2={chartHeight * (1 - percent) + 20}
            stroke="var(--theia-panel-border)"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          <text
            x={chartWidth}
            y={chartHeight * (1 - percent) + 16}
            textAnchor="end"
            fill="var(--theia-ui-font-color2)"
            fontSize="10"
          >
            {formatCost(maxCost * percent)}
          </text>
        </g>
      ))}

      {/* Bars */}
      {data.map((d, i) => {
        const barHeight = (d.cost / maxCost) * chartHeight;
        const x = i * (barWidth + gap) + 20;
        const y = chartHeight - barHeight + 20;

        return (
          <g key={d.provider} onClick={() => onBarClick?.(d.provider)} style={{ cursor: onBarClick ? 'pointer' : 'default' }}>
            {/* Bar */}
            <rect
              x={x}
              y={y}
              width={barWidth}
              height={barHeight}
              fill={d.color}
              rx="4"
            />

            {/* Cost label on top */}
            <text
              x={x + barWidth / 2}
              y={y - 5}
              textAnchor="middle"
              fill="var(--theia-ui-font-color1)"
              fontSize="10"
              fontWeight="600"
            >
              {d.cost > 0 ? formatCost(d.cost) : '-'}
            </text>

            {/* Provider name at bottom */}
            <text
              x={x + barWidth / 2}
              y={chartHeight + 35}
              textAnchor="middle"
              fill="var(--theia-ui-font-color2)"
              fontSize="9"
            >
              {d.name.split(' ')[0]}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

// ============================================================================
// Donut Chart Component
// ============================================================================

interface DonutChartProps {
  data: ChartData[];
  size: number;
  onSegmentClick?: (provider: AIProvider) => void;
}

const CostDonutChart: React.FC<DonutChartProps> = ({ data, size, onSegmentClick }) => {
  const totalCost = data.reduce((sum, d) => sum + d.cost, 0);
  const radius = size / 2 - 10;
  const center = size / 2;
  let currentAngle = -90; // Start from top

  const segments = data.map((d) => {
    const angle = (d.cost / totalCost) * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + angle;
    currentAngle = endAngle;

    // Calculate path
    const start = polarToCartesian(center, center, radius, endAngle);
    const end = polarToCartesian(center, center, radius, startAngle);
    const largeArcFlag = angle > 180 ? 1 : 0;

    const path = [
      'M',
      center,
      center,
      'L',
      start.x,
      start.y,
      'A',
      radius,
      radius,
      0,
      largeArcFlag,
      0,
      end.x,
      end.y,
      'Z',
    ].join(' ');

    return { ...d, path, angle };
  });

  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} className="provider-donut-chart">
      {/* Segments */}
      {segments.map((s) => (
        <path
          key={s.provider}
          d={s.path}
          fill={s.color}
          stroke="var(--theia-sideBar-background)"
          strokeWidth="2"
          onClick={() => onSegmentClick?.(s.provider)}
          style={{ cursor: onSegmentClick ? 'pointer' : 'default' }}
        >
          <title>{s.name}: {formatCost(s.cost)} ({s.percentage.toFixed(1)}%)</title>
        </path>
      ))}

      {/* Center hole */}
      <circle
        cx={center}
        cy={center}
        r={radius * 0.6}
        fill="var(--theia-sideBar-background)"
      />

      {/* Center text */}
      <text
        x={center}
        y={center - 5}
        textAnchor="middle"
        fill="var(--theia-ui-font-color1)"
        fontSize="14"
        fontWeight="600"
      >
        {formatCost(totalCost)}
      </text>
      <text
        x={center}
        y={center + 12}
        textAnchor="middle"
        fill="var(--theia-ui-font-color2)"
        fontSize="10"
      >
        Total Cost
      </text>
    </svg>
  );
};

function polarToCartesian(
  centerX: number,
  centerY: number,
  radius: number,
  angleInDegrees: number
): { x: number; y: number } {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
  return {
    x: centerX + radius * Math.cos(angleInRadians),
    y: centerY + radius * Math.sin(angleInRadians),
  };
}

// ============================================================================
// Provider Table Component
// ============================================================================

interface ProviderTableProps {
  data: ChartData[];
  fullData: Record<AIProvider, ProviderCost>;
  onProviderClick?: (provider: AIProvider) => void;
}

const ProviderTable: React.FC<ProviderTableProps> = ({ data, fullData, onProviderClick }) => {
  return (
    <table className="provider-table">
      <thead>
        <tr>
          <th>Provider</th>
          <th>Category</th>
          <th>Requests</th>
          <th>Tokens</th>
          <th>Cost</th>
          <th>%</th>
          <th>Avg Latency</th>
          <th>Cache Rate</th>
        </tr>
      </thead>
      <tbody>
        {data.map((d) => {
          const full = fullData[d.provider];
          return (
            <tr
              key={d.provider}
              onClick={() => onProviderClick?.(d.provider)}
              style={{ cursor: onProviderClick ? 'pointer' : 'default' }}
            >
              <td>
                <div className="provider-name-cell">
                  <span
                    className="provider-indicator"
                    style={{ backgroundColor: d.color }}
                  />
                  {d.name}
                </div>
              </td>
              <td>
                <span className={`category-badge category-${full.category}`}>
                  {full.category}
                </span>
              </td>
              <td>{formatNumber(d.requests)}</td>
              <td>{formatNumber(full.tokens)}</td>
              <td className="cost-cell">{formatCost(d.cost)}</td>
              <td>
                <div className="percentage-cell">
                  <div className="percentage-bar">
                    <div
                      className="percentage-fill"
                      style={{ width: `${d.percentage}%`, backgroundColor: d.color }}
                    />
                  </div>
                  <span>{d.percentage.toFixed(1)}%</span>
                </div>
              </td>
              <td>{full.avgLatency.toFixed(0)}ms</td>
              <td>{full.cacheHitRate.toFixed(1)}%</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

// ============================================================================
// Main Provider Chart Component
// ============================================================================

export const ProviderChart: React.FC<ProviderChartProps> = ({
  providers,
  onProviderClick,
}) => {
  const [view, setView] = React.useState<'table' | 'bar' | 'donut'>('table');
  const chartData = React.useMemo(() => prepareChartData(providers), [providers]);

  const totalCost = chartData.reduce((sum, d) => sum + d.cost, 0);
  const totalRequests = chartData.reduce((sum, d) => sum + d.requests, 0);

  return (
    <div className="provider-chart-section">
      <div className="chart-header">
        <h3 className="chart-title">Provider Comparison</h3>
        <div className="chart-controls">
          <button
            className={`chart-view-btn ${view === 'table' ? 'active' : ''}`}
            onClick={() => setView('table')}
            title="Table view"
          >
            <i className="fa fa-table" />
          </button>
          <button
            className={`chart-view-btn ${view === 'bar' ? 'active' : ''}`}
            onClick={() => setView('bar')}
            title="Bar chart"
          >
            <i className="fa fa-chart-bar" />
          </button>
          <button
            className={`chart-view-btn ${view === 'donut' ? 'active' : ''}`}
            onClick={() => setView('donut')}
            title="Donut chart"
          >
            <i className="fa fa-chart-pie" />
          </button>
        </div>
      </div>

      {/* Summary */}
      <div className="chart-summary">
        <div className="summary-item">
          <span className="summary-label">Total Providers Used</span>
          <span className="summary-value">{chartData.length}</span>
        </div>
        <div className="summary-item">
          <span className="summary-label">Total Cost</span>
          <span className="summary-value">{formatCost(totalCost)}</span>
        </div>
        <div className="summary-item">
          <span className="summary-label">Total Requests</span>
          <span className="summary-value">{formatNumber(totalRequests)}</span>
        </div>
      </div>

      {/* Chart View */}
      <div className="chart-content">
        {view === 'table' && (
          <ProviderTable
            data={chartData}
            fullData={providers}
            onProviderClick={onProviderClick}
          />
        )}
        {view === 'bar' && (
          <div className="chart-container bar-chart-container">
            <CostBarChart data={chartData} onBarClick={onProviderClick} />
          </div>
        )}
        {view === 'donut' && (
          <div className="chart-container donut-chart-container">
            <CostDonutChart data={chartData} size={200} onSegmentClick={onProviderClick} />
            <div className="donut-legend">
              {chartData.map((d) => (
                <div key={d.provider} className="legend-item">
                  <span
                    className="legend-color"
                    style={{ backgroundColor: d.color }}
                  />
                  <span className="legend-label">{d.name}</span>
                  <span className="legend-value">{d.percentage.toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Empty State */}
      {chartData.length === 0 && (
        <div className="chart-empty-state">
          <i className="fa fa-chart-area" />
          <p>No provider data available</p>
          <span>Make some API requests to see cost breakdown</span>
        </div>
      )}
    </div>
  );
};

export default ProviderChart;
