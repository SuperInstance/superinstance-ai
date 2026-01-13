/**
 * Monitoring Dashboard
 *
 * Real-time performance monitoring dashboard for SuperInstance.AI.
 * Displays metrics from all workers with visualizations.
 *
 * @module monitoring-dashboard
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';

// ============================================================================
// Types
// ============================================================================

export interface DashboardProps {
  /** API endpoint to fetch metrics from */
  metricsEndpoint: string;
  /** WebSocket endpoint for real-time updates */
  wsEndpoint?: string;
  /** Refresh interval in milliseconds (default: 5000) */
  refreshInterval?: number;
  /** Theme configuration */
  theme?: DashboardTheme;
}

export interface DashboardTheme {
  colors: {
    primary: string;
    success: string;
    warning: string;
    danger: string;
    background: string;
    surface: string;
    text: string;
    textSecondary: string;
    border: string;
  };
  fonts: {
    family: string;
    size: {
      xs: string;
      sm: string;
      md: string;
      lg: string;
      xl: string;
    };
  };
}

export interface WorkerData {
  name: string;
  status: 'healthy' | 'degraded' | 'down';
  responseTime: ResponseTimeMetrics;
  throughput: number;
  errorRate: number;
  activeRequests: number;
  totalRequests: number;
  cpuUsage?: number;
  memoryUsage?: number;
  lastUpdated: number;
}

export interface ResponseTimeMetrics {
  p50: number;
  p95: number;
  p99: number;
  min: number;
  max: number;
  avg: number;
}

export interface AggregatedData {
  timestamp: number;
  workers: Record<string, WorkerData>;
  summary: {
    totalRequests: number;
    totalErrors: number;
    avgResponseTime: ResponseTimeMetrics;
    hottestWorker: string;
    slowestWorker: string;
    mostErrors: string;
  };
}

export interface AlertData {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  message: string;
  worker?: string;
  timestamp: number;
  resolved?: boolean;
}

// ============================================================================
// Default Theme
// ============================================================================

const defaultTheme: DashboardTheme = {
  colors: {
    primary: '#6366f1',
    success: '#10b981',
    warning: '#f59e0b',
    danger: '#ef4444',
    background: '#0f172a',
    surface: '#1e293b',
    text: '#f1f5f9',
    textSecondary: '#94a3b8',
    border: '#334155',
  },
  fonts: {
    family: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    size: {
      xs: '0.75rem',
      sm: '0.875rem',
      md: '1rem',
      lg: '1.125rem',
      xl: '1.25rem',
    },
  },
};

// ============================================================================
// Components
// ============================================================================

/**
 * Main monitoring dashboard component.
 */
export function MonitoringDashboard({
  metricsEndpoint,
  wsEndpoint,
  refreshInterval = 5000,
  theme = defaultTheme,
}: DashboardProps) {
  const [data, setData] = useState<AggregatedData | null>(null);
  const [alerts, setAlerts] = useState<AlertData[]>([]);
  const [selectedWorker, setSelectedWorker] = useState<string | null>(null);
  const [timeRange, setTimeRange] = useState<'1h' | '6h' | '24h' | '7d'>('1h');
  const [loading, setLoading] = useState(true);
  const wsRef = useRef<WebSocket | null>(null);

  // Fetch metrics
  const fetchMetrics = useCallback(async () => {
    try {
      const response = await fetch(`${metricsEndpoint}?range=${timeRange}`);
      if (!response.ok) throw new Error('Failed to fetch metrics');
      const metrics = await response.json();
      setData(metrics);
    } catch (error) {
      console.error('Failed to fetch metrics:', error);
    } finally {
      setLoading(false);
    }
  }, [metricsEndpoint, timeRange]);

  // Fetch alerts
  const fetchAlerts = useCallback(async () => {
    try {
      const response = await fetch(`${metricsEndpoint}/alerts`);
      if (!response.ok) return;
      const alertsData = await response.json();
      setAlerts(alertsData.alerts || []);
    } catch (error) {
      console.error('Failed to fetch alerts:', error);
    }
  }, [metricsEndpoint]);

  // Initial fetch and interval
  useEffect(() => {
    fetchMetrics();
    fetchAlerts();
    const interval = setInterval(fetchMetrics, refreshInterval);
    return () => clearInterval(interval);
  }, [fetchMetrics, fetchAlerts, refreshInterval]);

  // WebSocket connection for real-time updates
  useEffect(() => {
    if (!wsEndpoint) return;

    const ws = new WebSocket(wsEndpoint);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      const update = JSON.parse(event.data);
      if (update.type === 'metrics') {
        setData((prev) => {
          if (!prev) return update.data;
          return { ...prev, ...update.data };
        });
      } else if (update.type === 'alert') {
        setAlerts((prev) => [...prev, update.alert]);
      }
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [wsEndpoint]);

  if (loading && !data) {
    return <LoadingSpinner theme={theme} />;
  }

  return (
    <DashboardContainer theme={theme}>
      <DashboardHeader
        title="SuperInstance.AI Performance Monitor"
        data={data}
        timeRange={timeRange}
        onTimeRangeChange={setTimeRange}
        theme={theme}
      />

      <AlertsPanel alerts={alerts} theme={theme} />

      <DashboardGrid>
        <SummaryCard
          title="Total Requests"
          value={data?.summary.totalRequests ?? 0}
          change={0}
          icon="requests"
          theme={theme}
        />
        <SummaryCard
          title="Error Rate"
          value={data?.summary.totalErrors && data?.summary.totalRequests
            ? ((data.summary.totalErrors / data.summary.totalRequests) * 100).toFixed(2) + '%'
            : '0%'}
          change={0}
          icon="errors"
          theme={theme}
          critical={(data && data.summary.totalErrors / Math.max(1, data.summary.totalRequests) > 0.05)}
        />
        <SummaryCard
          title="Avg Response Time"
          value={`${data?.summary.avgResponseTime?.p95.toFixed(0) ?? 0}ms`}
          change={0}
          icon="latency"
          theme={theme}
        />
        <SummaryCard
          title="Active Workers"
          value={Object.keys(data?.workers ?? {}).length}
          change={0}
          icon="workers"
          theme={theme}
        />
      </DashboardGrid>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1rem', marginTop: '1rem' }}>
        <WorkersPanel
          workers={data?.workers ?? {}}
          selectedWorker={selectedWorker}
          onSelectWorker={setSelectedWorker}
          theme={theme}
        />
        <WorkerDetailsPanel
          worker={selectedWorker && data?.workers[selectedWorker] ? data.workers[selectedWorker] : null}
          theme={theme}
        />
      </div>

      <MetricsChartsPanel data={data} theme={theme} />
    </DashboardContainer>
  );
}

// ============================================================================
// Sub-Components
// ============================================================================

interface DashboardContainerProps {
  theme: DashboardTheme;
  children: React.ReactNode;
}

function DashboardContainer({ theme, children }: DashboardContainerProps) {
  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: theme.colors.background,
        color: theme.colors.text,
        fontFamily: theme.fonts.family,
        padding: '1.5rem',
      }}
    >
      {children}
    </div>
  );
}

interface DashboardHeaderProps {
  title: string;
  data: AggregatedData | null;
  timeRange: string;
  onTimeRangeChange: (range: '1h' | '6h' | '24h' | '7d') => void;
  theme: DashboardTheme;
}

function DashboardHeader({ title, data, timeRange, onTimeRangeChange, theme }: DashboardHeaderProps) {
  return (
    <header
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '1.5rem',
        paddingBottom: '1rem',
        borderBottom: `1px solid ${theme.colors.border}`,
      }}
    >
      <div>
        <h1 style={{ fontSize: theme.fonts.size.xl, fontWeight: 600, margin: 0 }}>{title}</h1>
        <p style={{ fontSize: theme.fonts.size.sm, color: theme.colors.textSecondary, margin: '0.25rem 0 0 0' }}>
          Last updated: {data ? new Date(data.timestamp).toLocaleString() : 'Loading...'}
        </p>
      </div>

      <div style={{ display: 'flex', gap: '0.5rem' }}>
        {(['1h', '6h', '24h', '7d'] as const).map((range) => (
          <button
            key={range}
            onClick={() => onTimeRangeChange(range)}
            style={{
              padding: '0.5rem 1rem',
              borderRadius: '0.375rem',
              border: `1px solid ${timeRange === range ? theme.colors.primary : theme.colors.border}`,
              backgroundColor: timeRange === range ? theme.colors.primary : theme.colors.surface,
              color: theme.colors.text,
              cursor: 'pointer',
              fontSize: theme.fonts.size.sm,
            }}
          >
            {range}
          </button>
        ))}
      </div>
    </header>
  );
}

interface AlertsPanelProps {
  alerts: AlertData[];
  theme: DashboardTheme;
}

function AlertsPanel({ alerts, theme }: AlertsPanelProps) {
  const activeAlerts = alerts.filter((a) => !a.resolved).slice(0, 5);

  if (activeAlerts.length === 0) return null;

  return (
    <div
      style={{
        backgroundColor: theme.colors.surface,
        borderRadius: '0.5rem',
        padding: '1rem',
        marginBottom: '1rem',
        border: `1px solid ${theme.colors.border}`,
      }}
    >
      <h3 style={{ margin: '0 0 0.75rem 0', fontSize: theme.fonts.size.md }}>
        Active Alerts
      </h3>
      {activeAlerts.map((alert) => (
        <AlertItem key={alert.id} alert={alert} theme={theme} />
      ))}
    </div>
  );
}

function AlertItem({ alert, theme }: { alert: AlertData; theme: DashboardTheme }) {
  const color =
    alert.severity === 'critical'
      ? theme.colors.danger
      : alert.severity === 'warning'
      ? theme.colors.warning
      : theme.colors.primary;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem',
        padding: '0.75rem',
        backgroundColor: `${color}20`,
        borderRadius: '0.375rem',
        marginBottom: '0.5rem',
        borderLeft: `3px solid ${color}`,
      }}
    >
      <div
        style={{
          width: '8px',
          height: '8px',
          borderRadius: '50%',
          backgroundColor: color,
        }}
      />
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: theme.fonts.size.sm, fontWeight: 500 }}>
          {alert.worker && `[${alert.worker}] `} {alert.message}
        </div>
        <div style={{ fontSize: theme.fonts.size.xs, color: theme.colors.textSecondary }}>
          {new Date(alert.timestamp).toLocaleString()}
        </div>
      </div>
    </div>
  );
}

interface SummaryCardProps {
  title: string;
  value: string | number;
  change: number;
  icon: string;
  theme: DashboardTheme;
  critical?: boolean;
}

function SummaryCard({ title, value, change, icon, theme, critical }: SummaryCardProps) {
  const getIcon = () => {
    switch (icon) {
      case 'requests':
        return '📊';
      case 'errors':
        return '⚠️';
      case 'latency':
        return '⏱️';
      case 'workers':
        return '🔧';
      default:
        return '📈';
    }
  };

  return (
    <div
      style={{
        backgroundColor: theme.colors.surface,
        borderRadius: '0.5rem',
        padding: '1.25rem',
        border: critical ? `1px solid ${theme.colors.danger}` : `1px solid ${theme.colors.border}`,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <p style={{ margin: 0, fontSize: theme.fonts.size.sm, color: theme.colors.textSecondary }}>
            {title}
          </p>
          <p
            style={{
              margin: '0.5rem 0 0 0',
              fontSize: theme.fonts.size.xl,
              fontWeight: 600,
              color: critical ? theme.colors.danger : theme.colors.text,
            }}
          >
            {value}
          </p>
        </div>
        <div style={{ fontSize: '1.5rem' }}>{getIcon()}</div>
      </div>
    </div>
  );
}

interface WorkersPanelProps {
  workers: Record<string, WorkerData>;
  selectedWorker: string | null;
  onSelectWorker: (name: string | null) => void;
  theme: DashboardTheme;
}

function WorkersPanel({ workers, selectedWorker, onSelectWorker, theme }: WorkersPanelProps) {
  const workerList = Object.entries(workers).sort((a, b) => a[0].localeCompare(b[0]));

  return (
    <div
      style={{
        backgroundColor: theme.colors.surface,
        borderRadius: '0.5rem',
        padding: '1rem',
        border: `1px solid ${theme.colors.border}`,
      }}
    >
      <h3 style={{ margin: '0 0 1rem 0', fontSize: theme.fonts.size.md }}>Workers</h3>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {workerList.map(([name, worker]) => (
          <WorkerRow
            key={name}
            name={name}
            worker={worker}
            selected={selectedWorker === name}
            onClick={() => onSelectWorker(selectedWorker === name ? null : name)}
            theme={theme}
          />
        ))}
      </div>
    </div>
  );
}

interface WorkerRowProps {
  name: string;
  worker: WorkerData;
  selected: boolean;
  onClick: () => void;
  theme: DashboardTheme;
}

function WorkerRow({ name, worker, selected, onClick, theme }: WorkerRowProps) {
  const statusColor =
    worker.status === 'healthy'
      ? theme.colors.success
      : worker.status === 'degraded'
      ? theme.colors.warning
      : theme.colors.danger;

  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem',
        padding: '0.75rem',
        borderRadius: '0.375rem',
        backgroundColor: selected ? `${theme.colors.primary}30` : 'transparent',
        cursor: 'pointer',
        transition: 'background-color 0.15s',
        border: selected ? `1px solid ${theme.colors.primary}` : '1px solid transparent',
      }}
    >
      <div
        style={{
          width: '10px',
          height: '10px',
          borderRadius: '50%',
          backgroundColor: statusColor,
        }}
      />
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: theme.fonts.size.sm, fontWeight: 500 }}>{name}</div>
        <div style={{ fontSize: theme.fonts.size.xs, color: theme.colors.textSecondary }}>
          p95: {worker.responseTime.p95.toFixed(0)}ms | {worker.throughput.toFixed(1)} req/s
        </div>
      </div>
      <div style={{ fontSize: theme.fonts.size.xs, color: worker.errorRate > 0.01 ? theme.colors.danger : theme.colors.textSecondary }}>
        {(worker.errorRate * 100).toFixed(1)}% errors
      </div>
    </div>
  );
}

interface WorkerDetailsPanelProps {
  worker: WorkerData | null;
  theme: DashboardTheme;
}

function WorkerDetailsPanel({ worker, theme }: WorkerDetailsPanelProps) {
  if (!worker) {
    return (
      <div
        style={{
          backgroundColor: theme.colors.surface,
          borderRadius: '0.5rem',
          padding: '1rem',
          border: `1px solid ${theme.colors.border}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '200px',
          color: theme.colors.textSecondary,
        }}
      >
        Select a worker to view details
      </div>
    );
  }

  return (
    <div
      style={{
        backgroundColor: theme.colors.surface,
        borderRadius: '0.5rem',
        padding: '1rem',
        border: `1px solid ${theme.colors.border}`,
      }}
    >
      <h3 style={{ margin: '0 0 1rem 0', fontSize: theme.fonts.size.md }}>Worker Details</h3>

      <MetricRow label="Status" value={worker.status.toUpperCase()} theme={theme} />
      <MetricRow label="Active Requests" value={worker.activeRequests.toString()} theme={theme} />
      <MetricRow label="Total Requests" value={worker.totalRequests.toLocaleString()} theme={theme} />
      <MetricRow label="Throughput" value={`${worker.throughput.toFixed(1)} req/s`} theme={theme} />
      <MetricRow label="Error Rate" value={`${(worker.errorRate * 100).toFixed(2)}%`} theme={theme} />

      <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: `1px solid ${theme.colors.border}` }}>
        <h4 style={{ margin: '0 0 0.75rem 0', fontSize: theme.fonts.size.sm }}>Response Times</h4>
        <MetricRow label="p50" value={`${worker.responseTime.p50.toFixed(0)}ms`} theme={theme} />
        <MetricRow label="p95" value={`${worker.responseTime.p95.toFixed(0)}ms`} theme={theme} />
        <MetricRow label="p99" value={`${worker.responseTime.p99.toFixed(0)}ms`} theme={theme} />
        <MetricRow label="Average" value={`${worker.responseTime.avg.toFixed(0)}ms`} theme={theme} />
      </div>

      {worker.cpuUsage !== undefined && (
        <MetricRow
          label="CPU Usage"
          value={`${worker.cpuUsage.toFixed(1)}%`}
          theme={theme}
          style={{ marginTop: '0.5rem' }}
        />
      )}
      {worker.memoryUsage !== undefined && (
        <MetricRow label="Memory Usage" value={`${worker.memoryUsage.toFixed(1)}%`} theme={theme} />
      )}
    </div>
  );
}

interface MetricRowProps {
  label: string;
  value: string;
  theme: DashboardTheme;
  style?: React.CSSProperties;
}

function MetricRow({ label, value, theme, style }: MetricRowProps) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        marginBottom: '0.5rem',
        fontSize: theme.fonts.size.sm,
        ...style,
      }}
    >
      <span style={{ color: theme.colors.textSecondary }}>{label}</span>
      <span style={{ fontWeight: 500 }}>{value}</span>
    </div>
  );
}

interface DashboardGridProps {
  children: React.ReactNode;
}

function DashboardGrid({ children }: DashboardGridProps) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '1rem',
      }}
    >
      {children}
    </div>
  );
}

interface MetricsChartsPanelProps {
  data: AggregatedData | null;
  theme: DashboardTheme;
}

function MetricsChartsPanel({ data, theme }: MetricsChartsPanelProps) {
  return (
    <div
      style={{
        marginTop: '1rem',
        backgroundColor: theme.colors.surface,
        borderRadius: '0.5rem',
        padding: '1rem',
        border: `1px solid ${theme.colors.border}`,
      }}
    >
      <h3 style={{ margin: '0 0 1rem 0', fontSize: theme.fonts.size.md }}>Response Time Distribution</h3>

      <ResponseTimeChart workers={data?.workers ?? {}} theme={theme} />
    </div>
  );
}

interface ResponseTimeChartProps {
  workers: Record<string, WorkerData>;
  theme: DashboardTheme;
}

function ResponseTimeChart({ workers, theme }: ResponseTimeChartProps) {
  const workerNames = Object.keys(workers);
  if (workerNames.length === 0) {
    return <div style={{ color: theme.colors.textSecondary }}>No data available</div>;
  }

  const maxP95 = Math.max(...workerNames.map((name) => workers[name].responseTime.p95));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      {workerNames.map((name) => {
        const worker = workers[name];
        const width = (worker.responseTime.p95 / maxP95) * 100;

        return (
          <div key={name}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: '0.25rem',
                fontSize: theme.fonts.size.xs,
              }}
            >
              <span>{name}</span>
              <span>p95: {worker.responseTime.p95.toFixed(0)}ms</span>
            </div>
            <div
              style={{
                height: '8px',
                backgroundColor: theme.colors.background,
                borderRadius: '4px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${width}%`,
                  backgroundColor:
                    worker.status === 'healthy'
                      ? theme.colors.success
                      : worker.status === 'degraded'
                      ? theme.colors.warning
                      : theme.colors.danger,
                  borderRadius: '4px',
                  transition: 'width 0.3s ease',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function LoadingSpinner({ theme }: { theme: DashboardTheme }) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        backgroundColor: theme.colors.background,
        color: theme.colors.text,
      }}
    >
      <div style={{ textAlign: 'center' }}>
        <div
          style={{
            width: '40px',
            height: '40px',
            border: `3px solid ${theme.colors.border}`,
            borderTopColor: theme.colors.primary,
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            margin: '0 auto 1rem',
          }}
        />
        <p style={{ margin: 0, color: theme.colors.textSecondary }}>Loading metrics...</p>
      </div>
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

// ============================================================================
// Standalone HTML Export
// ============================================================================

/**
 * Generate a standalone HTML dashboard that can be served as a static page.
 */
export function generateStandaloneDashboard(props: DashboardProps): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>SuperInstance.AI Performance Monitor</title>
  <script src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
  <script src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: system-ui; background: #0f172a; color: #f1f5f9; }
  </style>
</head>
<body>
  <div id="root"></div>
  <script type="text/babel">
    const App = () => {
      const [metrics, setMetrics] = React.useState(null);

      React.useEffect(() => {
        const load = async () => {
          const res = await fetch('${props.metricsEndpoint}');
          const data = await res.json();
          setMetrics(data);
        };
        load();
        const interval = setInterval(load, ${props.refreshInterval || 5000});
        return () => clearInterval(interval);
      }, []);

      if (!metrics) return <div style={{padding: '2rem', textAlign: 'center'}}>Loading...</div>;

      return (
        <div style={{padding: '1.5rem'}}>
          <h1>SuperInstance.AI Performance Monitor</h1>
          <p>Workers: {Object.keys(metrics.workers || {}).length}</p>
          <p>Last updated: {new Date(metrics.timestamp).toLocaleString()}</p>
        </div>
      );
    };
    ReactDOM.createRoot(document.getElementById('root')).render(<App />);
  </script>
</body>
</html>`;
}

export default MonitoringDashboard;
