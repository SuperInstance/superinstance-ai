/**
 * SuperInstance.AI - Setup Wizard API Key Input
 *
 * API key collection component with auto-detection, validation,
 * and secure input handling.
 */

import * as React from 'react';
import { ServiceConfig, TestResult } from './service-definitions';
import {
  autoDetectCloudflare,
  CloudflareConfig,
} from './cloudflare-detect';

export interface ApiKeyInputProps {
  services: ServiceConfig[];
  apiKeys: Map<string, string>;
  onApiKeyChange: (serviceId: string, apiKey: string) => void;
  onTestService: (service: ServiceConfig, apiKey: string) => Promise<TestResult>;
  testResults: Map<string, TestResult>;
  onContinue: () => void;
  onBack: () => void;
}

export const ApiKeyInput: React.FC<ApiKeyInputProps> = ({
  services,
  apiKeys,
  onApiKeyChange,
  onTestService,
  testResults,
  onContinue,
  onBack,
}) => {
  const [isAutoDetecting, setIsAutoDetecting] = React.useState(false);
  const [autoDetected, setAutoDetected] = React.useState<Partial<CloudflareConfig>>({});
  const [testingService, setTestingService] = React.useState<string | null>(null);
  const [showPasswords, setShowPasswords] = React.useState<Set<string>>(new Set());

  // Auto-detect Cloudflare configuration
  const handleAutoDetect = async () => {
    setIsAutoDetecting(true);
    try {
      const detected = await autoDetectCloudflare();
      setAutoDetected(detected);

      // Auto-fill detected values
      if (detected.accountId) {
        onApiKeyChange('cloudflare-account-id', detected.accountId);
      }
      if (detected.apiToken) {
        onApiKeyChange('cloudflare-api-token', detected.apiToken);
      }
    } catch (error) {
      console.error('Auto-detection failed:', error);
    } finally {
      setIsAutoDetecting(false);
    }
  };

  // Test a service connection
  const handleTestService = async (service: ServiceConfig) => {
    if (!service.testConnection) return;

    const apiKey = apiKeys.get(service.id) || '';
    if (!apiKey && service.requiresApiKey) {
      return;
    }

    setTestingService(service.id);
    try {
      const result = await service.testConnection(apiKey);
      // Store test result via parent component
      await onTestService(service, apiKey);
    } finally {
      setTestingService(null);
    }
  };

  // Test all services with API keys
  const handleTestAll = async () => {
    for (const service of services) {
      if (service.testConnection && service.requiresApiKey) {
        const apiKey = apiKeys.get(service.id);
        if (apiKey) {
          await handleTestService(service);
        }
      }
    }
  };

  // Toggle password visibility
  const togglePasswordVisibility = (serviceId: string) => {
    const newShowPasswords = new Set(showPasswords);
    if (newShowPasswords.has(serviceId)) {
      newShowPasswords.delete(serviceId);
    } else {
      newShowPasswords.add(serviceId);
    }
    setShowPasswords(newShowPasswords);
  };

  // Check if all required services have API keys
  const allRequiredFilled = services
    .filter((s) => s.requiresApiKey)
    .every((s) => apiKeys.has(s.id) && apiKeys.get(s.id)!.trim().length > 0);

  // Get test status for a service
  const getTestStatus = (service: ServiceConfig): 'pending' | 'testing' | 'success' | 'error' | null => {
    if (testingService === service.id) return 'testing';
    const result = testResults.get(service.id);
    if (!result) return null;
    return result.success ? 'success' : 'error';
  };

  // Group services by provider
  const groupedServices = React.useMemo(() => {
    const groups: Record<string, ServiceConfig[]> = {};

    for (const service of services) {
      // Group Cloudflare services together
      if (service.id.startsWith('cloudflare-')) {
        if (!groups['Cloudflare']) groups['Cloudflare'] = [];
        groups['Cloudflare'].push(service);
      } else {
        const group = service.name.split(' ')[0];
        if (!groups[group]) groups[group] = [];
        groups[group].push(service);
      }
    }

    return groups;
  }, [services]);

  return (
    <div className="setup-wizard-content api-key-input">
      <div className="api-keys-header">
        <h1>Configure API Keys</h1>
        <p className="api-keys-subtitle">
          Enter API keys for your selected services. Your keys are stored locally
          and never sent to our servers.
        </p>
      </div>

      {/* Auto-detect Banner */}
      {(services.some((s) => s.id.startsWith('cloudflare-')) ||
        services.some((s) => s.id === 'cloudflare-workers-ai')) && (
        <div className="auto-detect-banner">
          <div className="banner-content">
            <i className="fa fa-magic" />
            <div>
              <strong>Auto-detect Cloudflare Configuration</strong>
              <p>We can detect Cloudflare settings from your wrangler.toml file</p>
            </div>
          </div>
          <button
            className="si-button secondary"
            onClick={handleAutoDetect}
            disabled={isAutoDetecting}
          >
            {isAutoDetecting ? (
              <>
                <i className="fa fa-spinner fa-spin" />
                Detecting...
              </>
            ) : (
              <>
                <i className="fa fa-search" />
                Auto-detect
              </>
            )}
          </button>
        </div>
      )}

      {/* Auto-detected info */}
      {autoDetected.accountId && (
        <div className="detected-info">
          <i className="fa fa-check-circle text-success" />
          <span>
            Detected: Account ID <code>{autoDetected.accountId}</code>
          </span>
          {autoDetected.projectName && (
            <span className="detected-project">
              Project: <strong>{autoDetected.projectName}</strong>
            </span>
          )}
        </div>
      )}

      {/* API Keys Grid */}
      <div className="api-keys-grid">
        {Object.entries(groupedServices).map(([groupName, groupServices]) => (
          <div key={groupName} className="api-keys-group">
            <h3 className="group-name">{groupName}</h3>

            {groupServices.map((service) => {
              const testStatus = getTestStatus(service);
              const currentValue = apiKeys.get(service.id) || '';
              const isPasswordVisible = showPasswords.has(service.id);

              return (
                <div key={service.id} className="api-key-row">
                  <div className="api-key-info">
                    <div
                      className="service-icon-small"
                      style={{ backgroundColor: service.color }}
                    >
                      <i className={`fa ${service.icon}`} />
                    </div>
                    <div className="api-key-meta">
                      <h4>{service.name}</h4>
                      <p className="api-key-description">{service.description}</p>
                      {service.requiresApiKey && (
                        <span className="required-badge">Required</span>
                      )}
                    </div>
                  </div>

                  <div className="api-key-input-wrapper">
                    <div className="input-with-toggle">
                      <div className="input-prefix">
                        <i className="fa fa-key" />
                      </div>
                      <input
                        type={isPasswordVisible ? 'text' : 'password'}
                        className="api-key-input"
                        placeholder={
                          service.environmentKeys[0] ||
                          `Enter ${service.name} API key`
                        }
                        value={currentValue}
                        onChange={(e) =>
                          onApiKeyChange(service.id, e.target.value)
                        }
                      />
                      <button
                        className="toggle-visibility"
                        onClick={() => togglePasswordVisibility(service.id)}
                        title={isPasswordVisible ? 'Hide' : 'Show'}
                      >
                        <i
                          className={`fa ${
                            isPasswordVisible ? 'fa-eye-slash' : 'fa-eye'
                          }`}
                        />
                      </button>
                    </div>

                    {/* Test Button */}
                    {service.testConnection && (
                      <button
                        className={`test-btn ${testStatus || ''}`}
                        onClick={() => handleTestService(service)}
                        disabled={
                          !currentValue || testingService === service.id
                        }
                        title="Test connection"
                      >
                        {testStatus === 'testing' && (
                          <i className="fa fa-spinner fa-spin" />
                        )}
                        {testStatus === 'success' && (
                          <i className="fa fa-check-circle" />
                        )}
                        {testStatus === 'error' && (
                          <i className="fa fa-times-circle" />
                        )}
                        {!testStatus && <i className="fa fa-plug" />}
                      </button>
                    )}
                  </div>

                  {/* Test Result */}
                  {testResults.get(service.id) && (
                    <div
                      className={`test-result ${
                        testResults.get(service.id)!.success ? 'success' : 'error'
                      }`}
                    >
                      <span className="result-icon">
                        <i
                          className={`fa ${
                            testResults.get(service.id)!.success
                              ? 'fa-check-circle'
                              : 'fa-exclamation-circle'
                          }`}
                        />
                      </span>
                      <span className="result-message">
                        {testResults.get(service.id)!.message ||
                          testResults.get(service.id)!.error}
                      </span>
                      {testResults.get(service.id)!.latency && (
                        <span className="result-latency">
                          {testResults.get(service.id)!.latency}ms
                        </span>
                      )}
                    </div>
                  )}

                  {/* Help Link */}
                  <div className="api-key-help">
                    <a
                      href={service.documentationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="help-link"
                    >
                      <i className="fa fa-question-circle" />
                      Where do I find this?
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* No Auth Services Note */}
      {services.some((s) => !s.requiresApiKey) && (
        <div className="no-auth-note">
          <i className="fa fa-info-circle" />
          <span>
            Some services like Wikipedia and Ollama don't require API keys.
            They'll be configured automatically.
          </span>
        </div>
      )}

      {/* Security Note */}
      <div className="security-note">
        <i className="fa fa-shield-alt" />
        <div className="security-content">
          <strong>Your data is secure</strong>
          <p>
            API keys are stored locally in your workspace settings and are never
            transmitted to SuperInstance servers. Keys are only sent directly
            to the respective service providers.
          </p>
        </div>
      </div>

      {/* Navigation */}
      <div className="api-keys-navigation">
        <button className="si-button secondary" onClick={onBack}>
          <i className="fa fa-arrow-left" />
          Back
        </button>

        <div className="nav-center">
          <button
            className="si-button secondary test-all-btn"
            onClick={handleTestAll}
            disabled={!allRequiredFilled}
          >
            <i className="fa fa-plug" />
            Test All
          </button>
        </div>

        <button
          className="si-button primary"
          onClick={onContinue}
          disabled={!allRequiredFilled}
        >
          Continue
          <i className="fa fa-arrow-right" />
        </button>
      </div>
    </div>
  );
};

export default ApiKeyInput;
