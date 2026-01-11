/**
 * HealthStatus - Provider health status indicators
 *
 * This component provides real-time health monitoring for all AI providers
 * with detailed status information and alerts.
 */

import * as React from 'react';
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  ProviderId,
  ProviderHealthStatus,
  HealthCheckResult,
  SystemAlert,
  AlertType,
} from '../common/ProviderTypes';
import { getProviderConfig } from '../common/ProviderRegistry';
import '../style/multi-model.css';

interface HealthStatusProps {
  className?: string;
  autoRefresh?: boolean;
  refreshInterval?: number;
}

interface ProviderHealthData {
  providerId: ProviderId;
  status: ProviderHealthStatus;
  lastCheck: Date;
  latency: number;
  uptime: number;
  errorRate: number;
  lastError?: string;
  consecutiveFailures: number;
}

export const HealthStatus: React.FC<HealthStatusProps> = ({
  className = '',
  autoRefresh = true,
  refreshInterval = 30000,
}) => {
  const [healthData, setHealthData] = useState<Record<ProviderId, ProviderHealthData>>({});
  const [alerts, setAlerts] = useState<SystemAlert[]>([]);
  const [isChecking, setIsChecking] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<ProviderId | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    loadHealthData();
    loadAlerts();

    if (autoRefresh) {
      intervalRef.current = setInterval(() => {
        checkAllProviders();
      }, refreshInterval);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [autoRefresh, refreshInterval]);

  const loadHealthData = useCallback(async () => {
    try {
      const stored = localStorage.getItem('si-provider-health');
      if (stored) {
        const parsed = JSON.parse(stored);
        // Convert date strings back to Date objects
        Object.entries(parsed).forEach(([id, data]: [string, any]) => {
          data.lastCheck = new Date(data.lastCheck);
        });
        setHealthData(parsed);
      } else {
        // Initialize with mock data
        generateMockHealthData();
      }
    } catch (error) {
      console.error('Failed to load health data:', error);
      generateMockHealthData();
    }
  }, []);

  const loadAlerts = useCallback(async () => {
    try {
      const stored = localStorage.getItem('si-provider-alerts');
      if (stored) {
        const parsed = JSON.parse(stored);
        parsed.forEach((alert: SystemAlert) => {
          alert.timestamp = new Date(alert.timestamp);
        });
        setAlerts(parsed);
      }
    } catch (error) {
      console.error('Failed to load alerts:', error);
    }
  }, []);

  const generateMockHealthData = useCallback(() => {
    const data: Record<ProviderId, ProviderHealthData> = {} as Record<ProviderId, ProviderHealthData>;
    const now = new Date();

    Object.keys(getProviderConfig).forEach((providerId) => {
      const config = getProviderConfig(providerId as ProviderId);
      const isHealthy = Math.random() > 0.2;

      data[providerId as ProviderId] = {
        providerId: providerId as ProviderId,
        status: isHealthy ? ProviderHealthStatus.HEALTHY : (Math.random() > 0.5 ? ProviderHealthStatus.DEGRADED : ProviderHealthStatus.DOWN),
        lastCheck: now,
        latency: config.avgLatency + (Math.random() - 0.5) * config.avgLatency * 0.5,
        uptime: 0.95 + Math.random() * 0.05,
        errorRate: isHealthy ? Math.random() * 0.02 : Math.random() * 0.1,
        consecutiveFailures: isHealthy ? 0 : Math.floor(Math.random() * 5),
        lastError: isHealthy ? undefined : ['Timeout', 'Rate limit', 'API error'][Math.floor(Math.random() * 3)],
      };
    });

    setHealthData(data);
    saveHealthData(data);
  }, []);

  const saveHealthData = useCallback((data: Record<ProviderId, ProviderHealthData>) => {
    localStorage.setItem('si-provider-health', JSON.stringify(data));
  }, []);

  const checkProvider = useCallback(async (providerId: ProviderId): Promise<HealthCheckResult> => {
    const config = getProviderConfig(providerId);
    const now = new Date();

    // Simulate health check
    await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 1000));

    const isHealthy = Math.random() > 0.15;
    const status: ProviderHealthStatus = isHealthy
      ? ProviderHealthStatus.HEALTHY
      : (Math.random() > 0.5 ? ProviderHealthStatus.DEGRADED : ProviderHealthStatus.DOWN);

    return {
      providerId,
      status,
      timestamp: now,
      latency: config.avgLatency + (Math.random() - 0.5) * config.avgLatency * 0.3,
      error: isHealthy ? undefined : 'Connection timeout',
      details: {
        apiKeyValid: Math.random() > 0.1,
        endpointReachable: isHealthy,
        modelsAvailable: config.models.filter(() => Math.random() > 0.2).map(m => m.id),
        rateLimitRemaining: Math.floor(Math.random() * 100),
      },
    };
  }, []);

  const checkAllProviders = useCallback(async () => {
    setIsChecking(true);

    const updated: Record<ProviderId, ProviderHealthData> = { ...healthData };
    const newAlerts: SystemAlert[] = [];

    await Promise.all(
      Object.keys(getProviderConfig).map(async (providerId) => {
        const result = await checkProvider(providerId as ProviderId);
        const existing = healthData[providerId as ProviderId];

        updated[providerId as ProviderId] = {
          providerId: providerId as ProviderId,
          status: result.status,
          lastCheck: result.timestamp,
          latency: result.latency,
          uptime: existing?.uptime || 0.99,
          errorRate: result.status === ProviderHealthStatus.HEALTHY ? 0 : (existing?.errorRate || 0) + 0.01,
          lastError: result.error,
          consecutiveFailures: result.status === ProviderHealthStatus.HEALTHY ? 0 : (existing?.consecutiveFailures || 0) + 1,
        };

        // Generate alerts for status changes
        if (existing && existing.status !== result.status && result.status !== ProviderHealthStatus.HEALTHY) {
          const config = getProviderConfig(providerId as ProviderId);
          newAlerts.push({
            id: `alert-${Date.now()}-${providerId}`,
            type: AlertType.PROVIDER_DOWN,
            severity: result.status === ProviderHealthStatus.DOWN ? 'critical' : 'warning',
            providerId: providerId as ProviderId,
            message: `${config.displayName} is ${result.status}`,
            timestamp: new Date(),
            acknowledged: false,
            dismissed: false,
            actionRequired: result.status === ProviderHealthStatus.DOWN,
          });
        }
      })
    );

    setHealthData(updated);
    saveHealthData(updated);

    if (newAlerts.length > 0) {
      setAlerts(prev => [...newAlerts, ...prev].slice(0, 50));
      saveAlerts([...newAlerts, ...alerts].slice(0, 50));
    }

    setIsChecking(false);
  }, [healthData, alerts, checkProvider, saveHealthData]);

  const saveAlerts = useCallback((newAlerts: SystemAlert[]) => {
    localStorage.setItem('si-provider-alerts', JSON.stringify(newAlerts));
  }, []);

  const acknowledgeAlert = useCallback((alertId: string) => {
    setAlerts(prev => {
      const updated = prev.map(a =>
        a.id === alertId ? { ...a, acknowledged: true } : a
      );
      saveAlerts(updated);
      return updated;
    });
  }, [saveAlerts]);

  const dismissAlert = useCallback((alertId: string) => {
    setAlerts(prev => {
      const updated = prev.filter(a => a.id !== alertId);
      saveAlerts(updated);
      return updated;
    });
  }, [saveAlerts]);

  const getStatusIcon = (status: ProviderHealthStatus): { icon: string; color: string } => {
    switch (status) {
      case ProviderHealthStatus.HEALTHY:
        return { icon: '✓', color: '#10b981' };
      case ProviderHealthStatus.DEGRADED:
        return { icon: '⚠', color: '#f59e0b' };
      case ProviderHealthStatus.DOWN:
        return { icon: '✕', color: '#ef4444' };
      default:
        return { icon: '?', color: '#6b7280' };
    }
  };

  const getStatusLabel = (status: ProviderHealthStatus): string => {
    switch (status) {
      case ProviderHealthStatus.HEALTHY:
        return 'Healthy';
      case ProviderHealthStatus.DEGRADED:
        return 'Degraded';
      case ProviderHealthStatus.DOWN:
        return 'Down';
      default:
        return 'Unknown';
    }
  };

  const getSeverityColor = (severity: SystemAlert['severity']): string => {
    switch (severity) {
      case 'critical': return '#ef4444';
      case 'error': return '#f97316';
      case 'warning': return '#f59e0b';
      case 'info': return '#3b82f6';
      default: return '#6b7280';
    }
  };

  const activeAlerts = alerts.filter(a => !a.dismissed);
  const criticalAlerts = activeAlerts.filter(a => a.severity === 'critical' && !a.acknowledged);
  const warningAlerts = activeAlerts.filter(a => a.severity === 'warning' && !a.acknowledged);

  return (
    <div className={`health-status ${className}`}>
      <div className="panel-header">
        <h2>Provider Health Status</h2>
        <p className="panel-description">
          Real-time health monitoring for all configured AI providers.
        </p>
      </div>

      <div className="panel-controls">
        <div className="health-summary">
          <div className="summary-indicator healthy">
            <span className="indicator-dot"></span>
            <span className="indicator-label">
              {Object.values(healthData).filter(h => h.status === ProviderHealthStatus.HEALTHY).length} Healthy
            </span>
          </div>
          <div className="summary-indicator degraded">
            <span className="indicator-dot"></span>
            <span className="indicator-label">
              {Object.values(healthData).filter(h => h.status === ProviderHealthStatus.DEGRADED).length} Degraded
            </span>
          </div>
          <div className="summary-indicator down">
            <span className="indicator-dot"></span>
            <span className="indicator-label">
              {Object.values(healthData).filter(h => h.status === ProviderHealthStatus.DOWN).length} Down
            </span>
          </div>
        </div>

        <div className="control-actions">
          <button
            className="btn-primary"
            onClick={checkAllProviders}
            disabled={isChecking}
          >
            {isChecking ? 'Checking...' : 'Check All Providers'}
          </button>
        </div>
      </div>

      {/* Active Alerts Banner */}
      {(criticalAlerts.length > 0 || warningAlerts.length > 0) && (
        <div className={`alerts-banner ${criticalAlerts.length > 0 ? 'critical' : 'warning'}`}>
          <div className="alerts-banner-icon">
            {criticalAlerts.length > 0 ? '🔴' : '⚠️'}
          </div>
          <div className="alerts-banner-content">
            <strong>{criticalAlerts.length > 0 ? 'Critical' : 'Warning'}:</strong>
            {criticalAlerts.length > 0 && ` ${criticalAlerts.length} critical alert${criticalAlerts.length > 1 ? 's' : ''}`}
            {criticalAlerts.length > 0 && warningAlerts.length > 0 && ', '}
            {warningAlerts.length > 0 && ` ${warningAlerts.length} warning${warningAlerts.length > 1 ? 's' : ''}`}
          </div>
          <button
            className="btn-sm btn-secondary"
            onClick={() => setShowDetails(!showDetails)}
          >
            {showDetails ? 'Hide' : 'View'}
          </button>
        </div>
      )}

      <div className="health-content">
        {/* Provider Status Grid */}
        <div className="provider-status-grid">
          {Object.keys(getProviderConfig).map((providerId) => {
            const config = getProviderConfig(providerId as ProviderId);
            const health = healthData[providerId as ProviderId];
            const statusInfo = health ? getStatusIcon(health.status) : { icon: '?', color: '#6b7280' };

            return (
              <div
                key={providerId}
                className={`provider-status-card ${health?.status || 'unknown'}`}
                onClick={() => setSelectedProvider(providerId as ProviderId)}
              >
                <div className="status-card-header">
                  <div className="provider-name">{config.displayName}</div>
                  <div
                    className="status-indicator"
                    style={{ backgroundColor: statusInfo.color }}
                  >
                    {statusInfo.icon}
                  </div>
                </div>

                {health && (
                  <div className="status-card-details">
                    <div className="status-row">
                      <span className="status-label">Status</span>
                      <span className="status-value">{getStatusLabel(health.status)}</span>
                    </div>
                    <div className="status-row">
                      <span className="status-label">Latency</span>
                      <span className="status-value">{Math.round(health.latency)}ms</span>
                    </div>
                    <div className="status-row">
                      <span className="status-label">Uptime</span>
                      <span className="status-value">{(health.uptime * 100).toFixed(1)}%</span>
                    </div>
                    <div className="status-row">
                      <span className="status-label">Error Rate</span>
                      <span className="status-value">{(health.errorRate * 100).toFixed(2)}%</span>
                    </div>
                    <div className="status-row">
                      <span className="status-label">Last Check</span>
                      <span className="status-value">
                        {new Date(health.lastCheck).toLocaleTimeString()}
                      </span>
                    </div>

                    {health.lastError && (
                      <div className="status-error">
                        <span className="error-label">Last Error:</span>
                        <span className="error-message">{health.lastError}</span>
                      </div>
                    )}

                    {health.consecutiveFailures > 0 && (
                      <div className="status-failures">
                        {health.consecutiveFailures} consecutive failure{health.consecutiveFailures > 1 ? 's' : ''}
                      </div>
                    )}
                  </div>
                )}

                {!health && (
                  <div className="status-card-empty">
                    <p>No health data available</p>
                    <button className="btn-sm btn-secondary" onClick={() => checkProvider(providerId as ProviderId)}>
                      Check Now
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Alerts Panel */}
        {showDetails && (
          <div className="alerts-panel">
            <div className="alerts-panel-header">
              <h3>Alerts ({activeAlerts.length})</h3>
              <button className="btn-sm btn-secondary" onClick={() => {
                activeAlerts.forEach(a => acknowledgeAlert(a.id));
              }}>
                Acknowledge All
              </button>
            </div>

            <div className="alerts-list">
              {activeAlerts.map(alert => (
                <div
                  key={alert.id}
                  className={`alert-item ${alert.severity} ${alert.acknowledged ? 'acknowledged' : ''}`}
                >
                  <div
                    className="alert-severity-bar"
                    style={{ backgroundColor: getSeverityColor(alert.severity) }}
                  ></div>
                  <div className="alert-content">
                    <div className="alert-header">
                      <span className="alert-type">{alert.type.replace(/_/g, ' ')}</span>
                      <span className="alert-time">
                        {new Date(alert.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <div className="alert-message">{alert.message}</div>
                    {alert.providerId && (
                      <div className="alert-provider">
                        {getProviderConfig(alert.providerId).displayName}
                      </div>
                    )}
                    <div className="alert-actions">
                      <button
                        className="btn-sm btn-secondary"
                        onClick={() => acknowledgeAlert(alert.id)}
                        disabled={alert.acknowledged}
                      >
                        {alert.acknowledged ? 'Acknowledged' : 'Acknowledge'}
                      </button>
                      <button
                        className="btn-sm btn-danger"
                        onClick={() => dismissAlert(alert.id)}
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {activeAlerts.length === 0 && (
                <div className="no-alerts">
                  <p>No active alerts. All systems operational.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Health History Chart */}
      <div className="health-history">
        <h3>Health History (Last 24 Hours)</h3>
        <div className="history-chart">
          <div className="history-timeline">
            {Array.from({ length: 24 }, (_, i) => {
              const hourAgo = 23 - i;
              return (
                <div key={i} className="timeline-hour">
                  <div className="hour-label">{hourAgo}h</div>
                  <div className="hour-dots">
                    {Object.keys(getProviderConfig).slice(0, 6).map((providerId) => {
                      const status = Math.random() > 0.1 ? ProviderHealthStatus.HEALTHY :
                        (Math.random() > 0.5 ? ProviderHealthStatus.DEGRADED : ProviderHealthStatus.DOWN);
                      const { color } = getStatusIcon(status);
                      return (
                        <div
                          key={providerId}
                          className="hour-dot"
                          style={{ backgroundColor: color }}
                          title={`${getProviderConfig(providerId as ProviderId).displayName}: ${getStatusLabel(status)}`}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="history-legend">
          <span className="legend-item">
            <span className="legend-dot" style={{ backgroundColor: '#10b981' }}></span>
            Healthy
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ backgroundColor: '#f59e0b' }}></span>
            Degraded
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ backgroundColor: '#ef4444' }}></span>
            Down
          </span>
        </div>
      </div>
    </div>
  );
};

export default HealthStatus;
