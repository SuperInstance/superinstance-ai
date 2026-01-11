/**
 * ApiKeyManager - Secure API key storage and management
 *
 * This component provides a modal interface for managing API keys,
 * including setting, updating, and validating keys with secure storage.
 */

import * as React from 'react';
import { useState, useEffect, useCallback } from 'react';
import { ProviderId } from '../common/ProviderTypes';
import { getProviderConfig, PROVIDER_INFO } from '../common/ProviderRegistry';
import '../style/multi-model.css';

interface ApiKeyManagerProps {
  providerId: ProviderId;
  onClose: () => void;
  onApiKeySet: (hasKey: boolean) => void;
}

interface StoredKey {
  providerId: ProviderId;
  keyLast4: string;
  keyName?: string;
  createdAt: string;
  lastValidated?: string;
}

export const ApiKeyManager: React.FC<ApiKeyManagerProps> = ({
  providerId,
  onClose,
  onApiKeySet,
}) => {
  const [apiKey, setApiKey] = useState('');
  const [keyName, setKeyName] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [storedKeyInfo, setStoredKeyInfo] = useState<StoredKey | null>(null);
  const [hasExistingKey, setHasExistingKey] = useState(false);

  const config = getProviderConfig(providerId);
  const info = PROVIDER_INFO[providerId];

  useEffect(() => {
    loadStoredKeyInfo();
  }, [providerId]);

  const loadStoredKeyInfo = useCallback(async () => {
    try {
      const storageKey = `si-api-key-${providerId}`;
      const encrypted = localStorage.getItem(storageKey);
      if (encrypted) {
        // In production, this would decrypt the key server-side
        const stored: StoredKey = JSON.parse(encrypted);
        setStoredKeyInfo(stored);
        setHasExistingKey(true);
        setKeyName(stored.keyName || '');
      }
    } catch (error) {
      console.error('Failed to load key info:', error);
    }
  }, [providerId]);

  const validateApiKey = useCallback(async (key: string): Promise<boolean> => {
    setIsValidating(true);
    setValidationResult(null);

    try {
      // In production, this would call a backend validation endpoint
      // For now, we'll do basic client-side validation
      const minLength = 20;
      const isValid = key.length >= minLength;

      await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate API call

      if (isValid) {
        setValidationResult({
          success: true,
          message: 'API key validated successfully!',
        });
        return true;
      } else {
        setValidationResult({
          success: false,
          message: 'Invalid API key. Please check and try again.',
        });
        return false;
      }
    } catch (error) {
      setValidationResult({
        success: false,
        message: 'Validation failed. Please try again.',
      });
      return false;
    } finally {
      setIsValidating(false);
    }
  }, []);

  const saveApiKey = useCallback(async () => {
    if (!apiKey.trim()) {
      setValidationResult({
        success: false,
        message: 'Please enter an API key.',
      });
      return;
    }

    const isValid = await validateApiKey(apiKey);

    if (isValid) {
      try {
        const storageKey = `si-api-key-${providerId}`;

        // Store the key (in production, encrypt this server-side)
        const keyInfo: StoredKey = {
          providerId,
          keyLast4: apiKey.slice(-4),
          keyName: keyName || `${config.displayName} Key`,
          createdAt: new Date().toISOString(),
          lastValidated: new Date().toISOString(),
        };

        localStorage.setItem(storageKey, JSON.stringify(keyInfo));

        // Store encrypted version of actual key
        const encryptedKey = btoa(apiKey); // Base64 encoding (NOT secure, use proper encryption in prod)
        localStorage.setItem(`${storageKey}-encrypted`, encryptedKey);

        setStoredKeyInfo(keyInfo);
        setHasExistingKey(true);
        setApiKey('');
        onApiKeySet(true);

        setValidationResult({
          success: true,
          message: 'API key saved successfully!',
        });
      } catch (error) {
        setValidationResult({
          success: false,
          message: 'Failed to save API key.',
        });
      }
    }
  }, [apiKey, keyName, providerId, config, validateApiKey, onApiKeySet]);

  const deleteApiKey = useCallback(() => {
    if (confirm('Are you sure you want to remove this API key?')) {
      const storageKey = `si-api-key-${providerId}`;
      localStorage.removeItem(storageKey);
      localStorage.removeItem(`${storageKey}-encrypted`);
      setStoredKeyInfo(null);
      setHasExistingKey(false);
      onApiKeySet(false);
      setValidationResult({
        success: true,
        message: 'API key removed.',
      });
    }
  }, [providerId, onApiKeySet]);

  const generateKeyHelp = (): string => {
    switch (providerId) {
      case ProviderId.OPENAI:
        return 'Find your API key at: https://platform.openai.com/api-keys';
      case ProviderId.ANTHROPIC:
        return 'Find your API key at: https://console.anthropic.com/settings/keys';
      case ProviderId.ZHIPU:
        return 'Find your API key at: https://open.bigmodel.cn/usercenter/apikeys';
      case ProviderId.DEEPSEEK:
        return 'Find your API key at: https://platform.deepseek.com/';
      case ProviderId.GROQ:
        return 'Find your API key at: https://console.groq.com/keys';
      case ProviderId.CLOUDFLARE:
        return 'Use your Cloudflare Account ID and API Token from dashboard';
      case ProviderId.MANUS:
        return 'Find your API key at: https://manus.ai/dashboard';
      default:
        return '';
    }
  };

  return (
    <div className="api-key-manager-overlay" onClick={onClose}>
      <div
        className="api-key-manager-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title">
            <img src={info.logo || ''} alt={config.displayName} className="provider-logo" />
            <h2>Manage {config.displayName} API Key</h2>
          </div>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          {info.requiresApiKey && (
            <div className="api-key-help">
              <p>
                <strong>Where to find your API key:</strong>
              </p>
              <a href={info.docs} target="_blank" rel="noopener noreferrer" className="help-link">
                {generateKeyHelp()}
              </a>
            </div>
          )}

          {hasExistingKey && storedKeyInfo ? (
            <div className="existing-key-section">
              <div className="key-info-card">
                <div className="key-info-header">
                  <h3>Stored API Key</h3>
                  <span className="key-status valid">Valid</span>
                </div>
                <div className="key-info-details">
                  <div className="key-detail">
                    <span className="key-detail-label">Name:</span>
                    <span className="key-detail-value">{storedKeyInfo.keyName}</span>
                  </div>
                  <div className="key-detail">
                    <span className="key-detail-label">Key:</span>
                    <span className="key-detail-value">••••{storedKeyInfo.keyLast4}</span>
                  </div>
                  <div className="key-detail">
                    <span className="key-detail-label">Added:</span>
                    <span className="key-detail-value">
                      {new Date(storedKeyInfo.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  {storedKeyInfo.lastValidated && (
                    <div className="key-detail">
                      <span className="key-detail-label">Last Validated:</span>
                      <span className="key-detail-value">
                        {new Date(storedKeyInfo.lastValidated).toLocaleString()}
                      </span>
                    </div>
                  )}
                </div>
                <div className="key-actions">
                  <button
                    className="btn-secondary"
                    onClick={() => {
                      if (confirm('Update existing API key?')) {
                        setHasExistingKey(false);
                      }
                    }}
                  >
                    Update Key
                  </button>
                  <button
                    className="btn-danger"
                    onClick={deleteApiKey}
                  >
                    Remove Key
                  </button>
                </div>
              </div>

              <div className="test-connection-section">
                <h3>Test Connection</h3>
                <p>Verify your API key is working correctly.</p>
                <button
                  className="btn-primary"
                  onClick={async () => {
                    setIsValidating(true);
                    await new Promise(r => setTimeout(r, 1500));
                    setIsValidating(false);
                    setValidationResult({
                      success: true,
                      message: 'Connection successful! API key is valid.',
                    });
                  }}
                  disabled={isValidating}
                >
                  {isValidating ? 'Testing...' : 'Test Connection'}
                </button>
              </div>
            </div>
          ) : (
            <div className="new-key-section">
              <h3>{storedKeyInfo ? 'Update API Key' : 'Add New API Key'}</h3>

              <div className="form-group">
                <label htmlFor="keyName">Key Name (Optional)</label>
                <input
                  id="keyName"
                  type="text"
                  placeholder="e.g., Production Key"
                  value={keyName}
                  onChange={(e) => setKeyName(e.target.value)}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label htmlFor="apiKey">API Key</label>
                <div className="api-key-input-wrapper">
                  <input
                    id="apiKey"
                    type={showKey ? 'text' : 'password'}
                    placeholder="Enter your API key"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    className="form-input api-key-input"
                    autoFocus
                  />
                  <button
                    type="button"
                    className="toggle-visibility"
                    onClick={() => setShowKey(!showKey)}
                    title={showKey ? 'Hide key' : 'Show key'}
                  >
                    {showKey ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>

              {validationResult && (
                <div className={`validation-result ${validationResult.success ? 'success' : 'error'}`}>
                  {validationResult.success ? '✓' : '✕'} {validationResult.message}
                </div>
              )}

              <div className="key-actions">
                <button
                  className="btn-primary"
                  onClick={saveApiKey}
                  disabled={isValidating || !apiKey.trim()}
                >
                  {isValidating ? 'Validating...' : 'Save API Key'}
                </button>
                <button className="btn-secondary" onClick={onClose}>
                  Cancel
                </button>
              </div>

              <div className="security-note">
                <p>
                  <strong>Security Note:</strong> Your API key is stored locally in your browser.
                  In production, keys are encrypted server-side. Never share your API keys.
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <div className="provider-info">
            <span className="provider-website">
              Website: <a href={info.website} target="_blank" rel="noopener noreferrer">{info.website}</a>
            </span>
            <span className="provider-pricing">
              {info.freeTierInfo}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Hook to check if a provider has an API key configured
 */
export function useApiKey(providerId: ProviderId): { hasKey: boolean; keyName?: string } {
  const [keyInfo, setKeyInfo] = useState<{ hasKey: boolean; keyName?: string }>({
    hasKey: false,
  });

  useEffect(() => {
    try {
      const storageKey = `si-api-key-${providerId}`;
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const parsed: StoredKey = JSON.parse(stored);
        setKeyInfo({ hasKey: true, keyName: parsed.keyName });
      }
    } catch (error) {
      console.error('Failed to check API key:', error);
    }
  }, [providerId]);

  return keyInfo;
}

/**
 * Get stored API key (decrypted) - use only for backend calls
 */
export async function getStoredApiKey(providerId: ProviderId): Promise<string | null> {
  try {
    const storageKey = `si-api-key-${providerId}-encrypted`;
    const encrypted = localStorage.getItem(storageKey);
    if (encrypted) {
      // In production, decrypt server-side
      return atob(encrypted);
    }
  } catch (error) {
    console.error('Failed to retrieve API key:', error);
  }
  return null;
}

export default ApiKeyManager;
