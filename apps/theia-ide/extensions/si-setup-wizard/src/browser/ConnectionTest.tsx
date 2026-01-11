/**
 * SuperInstance.AI - Setup Wizard Connection Test
 *
 * Connection testing component with real-time progress and
 * detailed test results.
 */

import * as React from 'react';
import { ServiceConfig, TestResult } from './service-definitions';

export interface ConnectionTestProps {
  services: ServiceConfig[];
  apiKeys: Map<string, string>;
  testResults: Map<string, TestResult>;
  isTesting: boolean;
  onRunTests: () => void;
  onRetryService: (service: ServiceConfig) => void;
  onContinue: () => void;
  onBack: () => void;
}

export const ConnectionTest: React.FC<ConnectionTestProps> = ({
  services,
  apiKeys,
  testResults,
  isTesting,
  onRunTests,
  onRetryService,
  onContinue,
  onBack,
}) => {
  // Calculate statistics
  const stats = React.useMemo(() => {
    const tested = services.filter((s) => testResults.has(s.id));
    const successful = tested.filter(
      (s) => testResults.get(s.id)?.success
    ).length;
    const failed = tested.filter(
      (s) => testResults.get(s.id) && !testResults.get(s.id)!.success
    ).length;
    const pending = services.length - tested.length;

    return { tested, successful, failed, pending };
  }, [services, testResults]);

  // Calculate average latency
  const avgLatency = React.useMemo(() => {
    const latencies = Array.from(testResults.values())
      .filter((r) => r.success && r.latency)
      .map((r) => r.latency!);

    if (latencies.length === 0) return null;
    return Math.round(
      latencies.reduce((a, b) => a + b, 0) / latencies.length
    );
  }, [testResults]);

  // Get status for a service
  const getServiceStatus = (service: ServiceConfig): 'pending' | 'testing' | 'success' | 'error' | 'skipped' => {
    const result = testResults.get(service.id);
    if (result) {
      return result.success ? 'success' : 'error';
    }
    if (!service.requiresApiKey) {
      return 'success';
    }
    return 'pending';
  };

  const allSuccessful = stats.tested.length === services.length && stats.failed === 0;
  const hasFailures = stats.failed > 0;

  return (
    <div className="setup-wizard-content connection-test">
      <div className="test-header">
        <h1>Test Service Connections</h1>
        <p className="test-subtitle">
          Verify all services are working correctly before completing setup.
        </p>
      </div>

      {/* Test Summary Card */}
      <div className="test-summary-card">
        <div className="summary-header">
          <h2>Test Results</h2>
          {!isTesting && stats.tested.length > 0 && (
            <div className={`summary-status ${allSuccessful ? 'success' : hasFailures ? 'error' : 'partial'}`}>
              <i
                className={`fa ${
                  allSuccessful ? 'fa-check-circle' : hasFailures ? 'fa-exclamation-triangle' : 'fa-clock'
                }`}
              />
              {allSuccessful
                ? 'All services connected'
                : hasFailures
                ? 'Some services failed'
                : 'Testing in progress'}
            </div>
          )}
        </div>

        <div className="summary-stats">
          <div className="stat-item success">
            <div className="stat-icon">
              <i className="fa fa-check-circle" />
            </div>
            <div className="stat-content">
              <span className="stat-value">{stats.successful}</span>
              <span className="stat-label">Successful</span>
            </div>
          </div>

          <div className="stat-item error">
            <div className="stat-icon">
              <i className="fa fa-times-circle" />
            </div>
            <div className="stat-content">
              <span className="stat-value">{stats.failed}</span>
              <span className="stat-label">Failed</span>
            </div>
          </div>

          <div className="stat-item pending">
            <div className="stat-icon">
              <i className="fa fa-clock" />
            </div>
            <div className="stat-content">
              <span className="stat-value">{stats.pending}</span>
              <span className="stat-label">Pending</span>
            </div>
          </div>

          {avgLatency !== null && (
            <div className="stat-item latency">
              <div className="stat-icon">
                <i className="fa fa-bolt" />
              </div>
              <div className="stat-content">
                <span className="stat-value">{avgLatency}ms</span>
                <span className="stat-label">Avg Latency</span>
              </div>
            </div>
          )}
        </div>

        {/* Progress Bar */}
        {isTesting || stats.tested.length > 0 && (
          <div className="test-progress">
            <div className="progress-bar">
              <div
                className="progress-fill success"
                style={{ width: `${(stats.successful / services.length) * 100}%` }}
              />
              <div
                className="progress-fill error"
                style={{
                  width: `${(stats.failed / services.length) * 100}%`,
                }}
              />
            </div>
            <span className="progress-text">
              {stats.tested.length} / {services.length} tested
            </span>
          </div>
        )}
      </div>

      {/* Start Testing Button */}
      {!isTesting && stats.tested.length === 0 && (
        <div className="test-start-banner">
          <div className="banner-content">
            <i className="fa fa-plug" />
            <div>
              <strong>Ready to test connections</strong>
              <p>We'll verify each service is accessible and working correctly</p>
            </div>
          </div>
          <button className="si-button primary large" onClick={onRunTests}>
            <i className="fa fa-play" />
            Start Testing
          </button>
        </div>
      )}

      {/* Service Test List */}
      <div className="service-test-list">
        {services.map((service) => {
          const status = getServiceStatus(service);
          const result = testResults.get(service.id);

          return (
            <div
              key={service.id}
              className={`service-test-row status-${status}`}
            >
              <div className="service-test-info">
                <div
                  className="service-icon-small"
                  style={{ backgroundColor: service.color }}
                >
                  <i className={`fa ${service.icon}`} />
                </div>
                <div className="service-test-meta">
                  <h4>{service.name}</h4>
                  <p className="service-test-description">
                    {service.description}
                  </p>
                </div>
              </div>

              <div className="service-test-status">
                {status === 'pending' && (
                  <div className="status-badge pending">
                    <i className="fa fa-clock" />
                    Pending
                  </div>
                )}

                {status === 'testing' && (
                  <div className="status-badge testing">
                    <i className="fa fa-spinner fa-spin" />
                    Testing...
                  </div>
                )}

                {status === 'success' && (
                  <div className="status-badge success">
                    <i className="fa fa-check-circle" />
                    Connected
                    {result?.latency && (
                      <span className="latency-badge">
                        {result.latency}ms
                      </span>
                    )}
                  </div>
                )}

                {status === 'error' && (
                  <div className="status-badge error">
                    <i className="fa fa-times-circle" />
                    Failed
                  </div>
                )}

                {!service.requiresApiKey && (
                  <div className="status-badge no-auth">
                    <i className="fa fa-info-circle" />
                    No Auth Required
                  </div>
                )}
              </div>

              {/* Error Message */}
              {status === 'error' && result?.error && (
                <div className="test-error-message">
                  <i className="fa fa-exclamation-triangle" />
                  {result.error}
                </div>
              )}

              {/* Success Message */}
              {status === 'success' && result?.message && (
                <div className="test-success-message">
                  <i className="fa fa-check-circle" />
                  {result.message}
                </div>
              )}

              {/* Retry Button */}
              {(status === 'error' || status === 'pending') &&
                service.requiresApiKey && (
                  <button
                    className="retry-btn"
                    onClick={() => onRetryService(service)}
                    disabled={isTesting}
                  >
                    <i className="fa fa-redo" />
                    Retry
                  </button>
                )}
            </div>
          );
        })}
      </div>

      {/* Performance Insights */}
      {!isTesting && stats.tested.length === services.length && (
        <div className="performance-insights">
          <h3>Performance Insights</h3>
          <div className="insights-grid">
            {avgLatency !== null && avgLatency < 200 && (
              <div className="insight-card excellent">
                <i className="fa fa-bolt" />
                <div>
                  <strong>Excellent Performance</strong>
                  <p>Your services are responding quickly</p>
                </div>
              </div>
            )}
            {avgLatency !== null && avgLatency >= 200 && avgLatency < 500 && (
              <div className="insight-card good">
                <i className="fa fa-check-circle" />
                <div>
                  <strong>Good Performance</strong>
                  <p>Services are responding within acceptable limits</p>
                </div>
              </div>
            )}
            {avgLatency !== null && avgLatency >= 500 && (
              <div className="insight-card warning">
                <i className="fa fa-exclamation-triangle" />
                <div>
                  <strong>High Latency Detected</strong>
                  <p>Consider using services closer to your region</p>
                </div>
              </div>
            )}
            {stats.successful === services.length && (
              <div className="insight-card success">
                <i className="fa fa-check-circle" />
                <div>
                  <strong>All Systems Go</strong>
                  <p>Your setup is ready for production use</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Navigation */}
      <div className="test-navigation">
        <button className="si-button secondary" onClick={onBack} disabled={isTesting}>
          <i className="fa fa-arrow-left" />
          Back
        </button>

        <div className="nav-center">
          {!isTesting && stats.tested.length > 0 && (
            <button className="si-button secondary" onClick={onRunTests}>
              <i className="fa fa-redo" />
              Re-test All
            </button>
          )}
        </div>

        <button
          className="si-button primary"
          onClick={onContinue}
          disabled={!allSuccessful || isTesting}
        >
          {hasFailures ? 'Fix Errors First' : 'Continue'}
          <i className="fa fa-arrow-right" />
        </button>
      </div>
    </div>
  );
};

export default ConnectionTest;
