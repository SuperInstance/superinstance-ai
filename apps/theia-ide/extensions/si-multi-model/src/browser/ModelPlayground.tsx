/**
 * ModelPlayground - Interactive model testing interface
 *
 * This component provides a playground for testing different models
 * with custom prompts and comparing responses side by side.
 */

import * as React from 'react';
import { useState, useCallback, useEffect, useRef } from 'react';
import {
  ProviderId,
  ModelTestRequest,
  ModelTestResponse,
} from '../common/ProviderTypes';
import { getProviderConfig } from '../common/ProviderRegistry';
import '../style/multi-model.css';

interface ModelPlaygroundProps {
  className?: string;
}

interface TestCase {
  id: string;
  name: string;
  prompt: string;
  responses: Array<{
    providerId: ProviderId;
    modelId: string;
    response?: ModelTestResponse;
    loading?: boolean;
  }>;
}

const PRESET_PROMPTS = [
  {
    name: 'Code Generation',
    prompt: 'Write a TypeScript function that validates email addresses using regex.',
    category: 'code',
  },
  {
    name: 'Explain Concept',
    prompt: 'Explain how transformers work in machine learning, focusing on self-attention.',
    category: 'explanation',
  },
  {
    name: 'Creative Writing',
    prompt: 'Write a short story about a robot learning to paint.',
    category: 'creative',
  },
  {
    name: 'Data Analysis',
    prompt: 'Analyze the following data and provide insights: [provide your data]',
    category: 'analysis',
  },
  {
    name: 'Debug Code',
    prompt: 'Find and fix the bug in this code:\n\nfunction calculateSum(arr) {\n  let sum = 0;\n  for (i = 0; i < arr.length; i++) {\n    sum += arr[i];\n  }\n  return sum;\n}',
    category: 'code',
  },
];

export const ModelPlayground: React.FC<ModelPlaygroundProps> = ({
  className = '',
}) => {
  const [selectedProvider, setSelectedProvider] = useState<ProviderId>(ProviderId.OPENAI);
  const [selectedModel, setSelectedModel] = useState<string>('gpt-4-turbo');
  const [prompt, setPrompt] = useState('');
  const [temperature, setTemperature] = useState(0.7);
  const [maxTokens, setMaxTokens] = useState(1000);
  const [stream, setStream] = useState(false);
  const [response, setResponse] = useState<ModelTestResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  const [compareProviders, setCompareProviders] = useState<ProviderId[]>([]);
  const [compareResponses, setCompareResponses] = useState<Record<string, ModelTestResponse>>({});
  const [testCases, setTestCases] = useState<TestCase[]>([]);
  const [showPresets, setShowPresets] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<number | null>(null);

  const responseRef = useRef<HTMLDivElement>(null);

  const providerConfig = getProviderConfig(selectedProvider);
  const modelConfig = providerConfig.models.find(m => m.id === selectedModel);

  useEffect(() => {
    if (modelConfig) {
      setMaxTokens(modelConfig.maxTokens);
    }
  }, [selectedModel, modelConfig]);

  useEffect(() => {
    if (responseRef.current) {
      responseRef.current.scrollTop = responseRef.current.scrollHeight;
    }
  }, [response]);

  const handleProviderChange = useCallback((providerId: ProviderId) => {
    setSelectedProvider(providerId);
    const config = getProviderConfig(providerId);
    if (config.models.length > 0) {
      setSelectedModel(config.models[0].id);
    }
  }, []);

  const runTest = useCallback(async (providerId: ProviderId, modelId: string, testPrompt: string) => {
    const startTime = Date.now();

    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));

    const latency = Date.now() - startTime;
    const inputTokens = Math.floor(testPrompt.length / 4);
    const outputTokens = Math.floor(Math.random() * 500) + 100;

    const config = getProviderConfig(providerId);
    const model = config.models.find(m => m.id === modelId);
    const inputCost = (inputTokens / 1000000) * (model?.inputCostPerMillion || 0);
    const outputCost = (outputTokens / 1000000) * (model?.outputCostPerMillion || 0);

    return {
      providerId,
      modelId,
      success: Math.random() > 0.1,
      latency,
      tokens: {
        input: inputTokens,
        output: outputTokens,
        total: inputTokens + outputTokens,
      },
      cost: inputCost + outputCost,
      response: `This is a simulated response from ${model?.displayName || modelId}. In production, this would contain the actual model response to your prompt.\n\nLatency: ${latency}ms\nTokens: ${inputTokens + outputTokens}\nCost: $${(inputCost + outputCost).toFixed(6)}`,
    } as ModelTestResponse;
  }, []);

  const handleSend = useCallback(async () => {
    if (!prompt.trim()) return;

    setLoading(true);
    setResponse(null);

    try {
      const result = await runTest(selectedProvider, selectedModel, prompt);
      setResponse(result);
    } catch (error) {
      setResponse({
        providerId: selectedProvider,
        modelId: selectedModel,
        success: false,
        latency: 0,
        tokens: { input: 0, output: 0, total: 0 },
        cost: 0,
        error: 'Failed to get response',
      });
    } finally {
      setLoading(false);
    }
  }, [prompt, selectedProvider, selectedModel, runTest]);

  const handleCompare = useCallback(async () => {
    if (!prompt.trim() || compareProviders.length === 0) return;

    const results: Record<string, ModelTestResponse> = {};

    for (const providerId of compareProviders) {
      const config = getProviderConfig(providerId);
      const modelId = config.models[0]?.id || 'default';
      results[providerId] = await runTest(providerId, modelId, prompt);
    }

    setCompareResponses(results);
  }, [prompt, compareProviders, runTest]);

  const toggleCompareProvider = useCallback((providerId: ProviderId) => {
    setCompareProviders(prev => {
      if (prev.includes(providerId)) {
        return prev.filter(p => p !== providerId);
      } else {
        return [...prev, providerId];
      }
    });
  }, []);

  const saveAsTestCase = useCallback(() => {
    if (!response || !prompt) return;

    const newCase: TestCase = {
      id: `test-${Date.now()}`,
      name: `Test ${testCases.length + 1}`,
      prompt,
      responses: [{
        providerId: response.providerId,
        modelId: response.modelId,
        response,
      }],
    };

    setTestCases(prev => [...prev, newCase]);
  }, [response, prompt, testCases.length]);

  const loadPreset = useCallback((index: number) => {
    const preset = PRESET_PROMPTS[index];
    if (preset) {
      setPrompt(preset.prompt);
      setSelectedPreset(index);
      setShowPresets(false);
    }
  }, []);

  const getResponseClass = (response: ModelTestResponse | null): string => {
    if (!response) return '';
    if (!response.success) return 'response-error';
    if (response.latency < 1000) return 'response-fast';
    if (response.latency < 3000) return 'response-medium';
    return 'response-slow';
  };

  return (
    <div className={`model-playground ${className}`}>
      <div className="panel-header">
        <h2>Model Playground</h2>
        <p className="panel-description">
          Test different models with custom prompts and compare responses.
        </p>
      </div>

      <div className="playground-content">
        <div className="playground-main">
          {/* Input Section */}
          <div className="playground-input">
            <div className="input-header">
              <div className="model-selector">
                <select
                  value={selectedProvider}
                  onChange={(e) => handleProviderChange(e.target.value as ProviderId)}
                  className="form-select provider-select"
                >
                  {Object.entries(getProviderConfig).map(([id, config]) => (
                    <option key={id} value={id}>{config.displayName}</option>
                  ))}
                </select>

                <select
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="form-select model-select"
                >
                  {providerConfig.models.map(model => (
                    <option key={model.id} value={model.id}>{model.displayName}</option>
                  ))}
                </select>
              </div>

              <div className="input-actions">
                <button
                  className="btn-secondary btn-sm"
                  onClick={() => setShowPresets(!showPresets)}
                >
                  📋 Presets
                </button>
                <button
                  className={`btn-sm ${compareMode ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setCompareMode(!compareMode)}
                >
                  ⚖️ Compare
                </button>
              </div>
            </div>

            {showPresets && (
              <div className="presets-panel">
                <h4>Preset Prompts</h4>
                <div className="presets-list">
                  {PRESET_PROMPTS.map((preset, i) => (
                    <button
                      key={i}
                      className="preset-btn"
                      onClick={() => loadPreset(i)}
                    >
                      <span className="preset-name">{preset.name}</span>
                      <span className="preset-category">{preset.category}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="prompt-textarea-wrapper">
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Enter your prompt here..."
                className="prompt-textarea"
                rows={8}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
              />
              <div className="textarea-footer">
                <span className="char-count">{prompt.length} chars</span>
                <span className="shortcut-hint">Ctrl+Enter to send</span>
              </div>
            </div>

            <div className="parameters">
              <div className="param-group">
                <label>Temperature</label>
                <input
                  type="range"
                  min="0"
                  max="2"
                  step="0.1"
                  value={temperature}
                  onChange={(e) => setTemperature(parseFloat(e.target.value))}
                  className="param-slider"
                />
                <span className="param-value">{temperature.toFixed(1)}</span>
              </div>

              <div className="param-group">
                <label>Max Tokens</label>
                <input
                  type="number"
                  min="1"
                  max={modelConfig?.maxTokens || 4000}
                  value={maxTokens}
                  onChange={(e) => setMaxTokens(parseInt(e.target.value) || 1000)}
                  className="param-input"
                />
              </div>

              <div className="param-group">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={stream}
                    onChange={(e) => setStream(e.target.checked)}
                  />
                  <span>Stream</span>
                </label>
              </div>

              <button
                className="btn-primary send-btn"
                onClick={handleSend}
                disabled={loading || !prompt.trim()}
              >
                {loading ? 'Sending...' : 'Send (Ctrl+Enter)'}
              </button>
            </div>
          </div>

          {/* Response Section */}
          <div className="playground-response">
            <div className="response-header">
              <h3>Response</h3>
              {response && (
                <div className="response-actions">
                  <button className="btn-sm btn-secondary" onClick={saveAsTestCase}>
                    💾 Save Test
                  </button>
                  <button
                    className="btn-sm btn-secondary"
                    onClick={() => setResponse(null)}
                  >
                    🔄 Clear
                  </button>
                </div>
              )}
            </div>

            <div ref={responseRef} className={`response-content ${getResponseClass(response)}`}>
              {loading && (
                <div className="loading-indicator">
                  <div className="spinner"></div>
                  <p>Waiting for response...</p>
                </div>
              )}

              {!loading && !response && (
                <div className="empty-response">
                  <p>Your response will appear here.</p>
                  <p className="hint">Enter a prompt and click Send to test the model.</p>
                </div>
              )}

              {!loading && response && (
                <div className="response-data">
                  {response.success ? (
                    <>
                      <div className="response-meta">
                        <span className="meta-item">
                          <strong>Model:</strong> {getProviderConfig(response.providerId).models.find(m => m.id === response.modelId)?.displayName || response.modelId}
                        </span>
                        <span className="meta-item">
                          <strong>Latency:</strong> {response.latency}ms
                        </span>
                        <span className="meta-item">
                          <strong>Tokens:</strong> {response.tokens.input} in / {response.tokens.output} out
                        </span>
                        <span className="meta-item">
                          <strong>Cost:</strong> ${response.cost.toFixed(6)}
                        </span>
                      </div>
                      <div className="response-text">
                        {response.response?.split('\n').map((line, i) => (
                          <p key={i}>{line}</p>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="error-message">
                      <strong>Error:</strong> {response.error}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Compare Panel */}
        {compareMode && (
          <div className="compare-panel">
            <div className="compare-header">
              <h3>Compare Models</h3>
              <p>Select providers to compare:</p>
            </div>

            <div className="compare-provider-selector">
              {Object.entries(getProviderConfig).map(([id, config]) => (
                <button
                  key={id}
                  className={`compare-provider-btn ${compareProviders.includes(id as ProviderId) ? 'selected' : ''}`}
                  onClick={() => toggleCompareProvider(id as ProviderId)}
                >
                  {config.displayName}
                </button>
              ))}
            </div>

            <button
              className="btn-primary"
              onClick={handleCompare}
              disabled={compareProviders.length === 0 || !prompt.trim()}
            >
              Run Comparison ({compareProviders.length} providers)
            </button>

            {Object.keys(compareResponses).length > 0 && (
              <div className="compare-results">
                {Object.entries(compareResponses).map(([providerId, resp]) => {
                  const config = getProviderConfig(providerId as ProviderId);
                  return (
                    <div key={providerId} className="compare-result-card">
                      <div className="result-card-header">
                        <h4>{config.displayName}</h4>
                        <span className="result-latency">{resp.latency}ms</span>
                      </div>
                      <div className="result-stats">
                        <span>Tokens: {resp.tokens.total}</span>
                        <span>Cost: ${resp.cost.toFixed(6)}</span>
                      </div>
                      <div className="result-preview">
                        {resp.response?.substring(0, 200)}...
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Test Cases Sidebar */}
        {testCases.length > 0 && (
          <div className="test-cases-sidebar">
            <div className="sidebar-header">
              <h3>Saved Tests</h3>
              <span className="test-count">{testCases.length}</span>
            </div>

            <div className="test-cases-list">
              {testCases.map(testCase => (
                <div key={testCase.id} className="test-case-item">
                  <h4>{testCase.name}</h4>
                  <p className="test-prompt">{testCase.prompt.substring(0, 60)}...</p>
                  <div className="test-responses">
                    {testCase.responses.map((r, i) => {
                      const config = getProviderConfig(r.providerId);
                      return (
                        <span key={i} className="test-response-badge">
                          {config.displayName}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ModelPlayground;
