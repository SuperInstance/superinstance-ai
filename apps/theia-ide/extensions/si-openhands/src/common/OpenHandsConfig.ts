/**
 * OpenHands Configuration Management
 *
 * Manages OpenHands integration configuration including backend selection,
 * API keys, and provider settings.
 */

import type { OpenHandsConfig, BackendProvider, BackendStatus } from './OpenHandsTypes';

// ============================================================================
// Configuration Keys
// ============================================================================

const CONFIG_SECTION = 'si-openhands';
const CONFIG_KEYS = {
  BACKEND: 'backend',
  OPENHANDS_URL: 'openhandsUrl',
  OPENHANDS_API_KEY: 'openhandsApiKey',
  OLLAMA_URL: 'ollamaUrl',
  OLLAMA_MODEL: 'ollamaModel',
  CLOUDFLARE_ACCOUNT_ID: 'cloudflareAccountId',
  CLOUDFLARE_API_TOKEN: 'cloudflareApiToken',
  TIMEOUT: 'timeout',
  DEBUG: 'debug',
} as const;

// ============================================================================
// Configuration Manager
// ============================================================================

/**
 * Get the current OpenHands configuration
 *
 * Reads from Theia preferences with fallback to localStorage.
 */
export function getOpenHandsConfig(): OpenHandsConfig {
  try {
    // Try reading from Theia preferences first
    // In Theia, this would be: this.preferenceService.get<any>(CONFIG_SECTION, {});
    // For now, use localStorage as fallback
    const stored = localStorage.getItem(CONFIG_SECTION);
    if (stored) {
      return { ...DEFAULT_OPENHANDS_CONFIG, ...JSON.parse(stored) };
    }
  } catch (error) {
    console.error('[OpenHands] Failed to load config:', error);
  }

  return { ...DEFAULT_OPENHANDS_CONFIG };
}

/**
 * Save OpenHands configuration
 */
export function saveOpenHandsConfig(config: OpenHandsConfig): void {
  try {
    localStorage.setItem(CONFIG_SECTION, JSON.stringify(config));
  } catch (error) {
    console.error('[OpenHands] Failed to save config:', error);
    throw error;
  }
}

/**
 * Update a specific configuration value
 */
export function updateConfigValue<K extends keyof OpenHandsConfig>(
  key: K,
  value: OpenHandsConfig[K]
): void {
  const config = getOpenHandsConfig();
  config[key] = value;
  saveOpenHandsConfig(config);
}

/**
 * Get the current backend provider
 */
export function getBackendProvider(): BackendProvider {
  return getOpenHandsConfig().backend;
}

/**
 * Set the backend provider
 */
export function setBackendProvider(provider: BackendProvider): void {
  updateConfigValue('backend', provider);
}

/**
 * Get provider-specific configuration
 */
export function getProviderConfig(provider: BackendProvider): Record<string, string> {
  const config = getOpenHandsConfig();

  switch (provider) {
    case 'openhands':
      return {
        url: config.openhandsUrl || 'https://api.openhands.ai',
        apiKey: config.openhandsApiKey || '',
      };

    case 'ollama':
      return {
        url: config.ollamaUrl || 'http://localhost:11434',
        model: config.ollamaModel || 'codellama:latest',
      };

    case 'cloudflare':
      return {
        accountId: config.cloudflareAccountId || '',
        apiToken: config.cloudflareApiToken || '',
      };

    default:
      return {};
  }
}

/**
 * Check if a provider is configured and available
 */
export function isProviderConfigured(provider: BackendProvider): boolean {
  const config = getProviderConfig(provider);

  switch (provider) {
    case 'openhands':
      return !!config.apiKey;

    case 'ollama':
      return true; // Ollama is always "configured" if URL is set (default localhost)

    case 'cloudflare':
      return !!config.apiToken;

    default:
      return false;
  }
}

// ============================================================================
// Backend Status Detection
// ============================================================================

/**
 * Get status for all backend providers
 */
export async function getBackendStatuses(): Promise<Record<BackendProvider, BackendStatus>> {
  const statuses: Partial<Record<BackendProvider, BackendStatus>> = {};

  // Check Cloudflare Workers AI (default, usually available)
  statuses.cloudflare = await checkCloudflareStatus();

  // Check Ollama (local)
  statuses.ollama = await checkOllamaStatus();

  // Check OpenHands (requires API key)
  statuses.openhands = await checkOpenHandsStatus();

  return statuses as Record<BackendProvider, BackendStatus>;
}

/**
 * Check Cloudflare Workers AI status
 */
async function checkCloudflareStatus(): Promise<BackendStatus> {
  const config = getProviderConfig('cloudflare');

  if (!config.apiToken) {
    return {
      provider: 'cloudflare',
      available: false,
      message: 'API token not configured',
    };
  }

  try {
    const start = Date.now();
    const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${config.accountId}/ai/run/@cf/meta/llama-3.1-8b-instruct`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${config.apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prompt: 'test' }),
    });
    const latency = Date.now() - start;

    if (response.ok) {
      return {
        provider: 'cloudflare',
        available: true,
        latency,
        model: '@cf/meta/llama-3.1-8b-instruct',
      };
    }

    return {
      provider: 'cloudflare',
      available: false,
      message: `API error: ${response.status}`,
    };
  } catch (error) {
    return {
      provider: 'cloudflare',
      available: false,
      message: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Check Ollama status
 */
async function checkOllamaStatus(): Promise<BackendStatus> {
  const config = getProviderConfig('ollama');
  const url = config.url || 'http://localhost:11434';

  try {
    const start = Date.now();
    const response = await fetch(`${url}/api/tags`);
    const latency = Date.now() - start;

    if (response.ok) {
      const data = await response.json();
      return {
        provider: 'ollama',
        available: true,
        latency,
        model: config.model || 'codellama:latest',
      };
    }

    return {
      provider: 'ollama',
      available: false,
      message: `Ollama not available at ${url}`,
    };
  } catch (error) {
    return {
      provider: 'ollama',
      available: false,
      message: `Ollama not reachable at ${url}`,
    };
  }
}

/**
 * Check OpenHands status
 */
async function checkOpenHandsStatus(): Promise<BackendStatus> {
  const config = getProviderConfig('openhands');

  if (!config.apiKey) {
    return {
      provider: 'openhands',
      available: false,
      message: 'API key not configured',
    };
  }

  try {
    const start = Date.now();
    const response = await fetch(`${config.url}/v1/health`, {
      headers: {
        'Authorization': `Bearer ${config.apiKey}`,
      },
    });
    const latency = Date.now() - start;

    if (response.ok) {
      return {
        provider: 'openhands',
        available: true,
        latency,
      };
    }

    return {
      provider: 'openhands',
      available: false,
      message: `API error: ${response.status}`,
    };
  } catch (error) {
    return {
      provider: 'openhands',
      available: false,
      message: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

// ============================================================================
// Configuration Presets
// ============================================================================

/**
 * Get recommended configuration based on use case
 */
export function getRecommendedConfig(useCase: 'free' | 'privacy' | 'performance'): Partial<OpenHandsConfig> {
  switch (useCase) {
    case 'free':
      return {
        backend: 'cloudflare',
        timeout: 30000,
      };

    case 'privacy':
      return {
        backend: 'ollama',
        ollamaUrl: 'http://localhost:11434',
        ollamaModel: 'codellama:latest',
        timeout: 60000,
      };

    case 'performance':
      return {
        backend: 'openhands',
        timeout: 120000,
      };

    default:
      return {};
  }
}

// ============================================================================
// Exports
// ============================================================================

export { DEFAULT_OPENHANDS_CONFIG, CONFIG_SECTION, CONFIG_KEYS };
