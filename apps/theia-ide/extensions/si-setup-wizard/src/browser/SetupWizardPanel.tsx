/**
 * SuperInstance.AI - Setup Wizard Panel
 *
 * Main wizard component that orchestrates all setup steps and manages
 * the overall state of the setup process.
 */

import * as React from 'react';
import { injectable, postConstruct, inject } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { MessageService } from '@theia/core';
import { PreferenceService } from '@theia/core/lib/browser/preferences';
import { OpenerService } from '@theia/core/lib/browser/opener-service';
import {
  ServiceConfig,
  TestResult,
  getRecommendedServices,
} from './service-definitions';
import {
  autoDetectCloudflare,
  CloudflareConfig,
} from './cloudflare-detect';
import { WelcomeStep } from './WelcomeStep';
import { ServiceSelector } from './ServiceSelector';
import { ApiKeyInput } from './ApiKeyInput';
import { ConnectionTest } from './ConnectionTest';
import { CostEstimator } from './CostEstimator';
import { CompletionStep } from './CompletionStep';

// ============================================================================
// Wizard State
// ============================================================================

export interface SetupWizardState {
  currentStep: WizardStep;
  selectedServices: ServiceConfig[];
  apiKeys: Map<string, string>;
  testResults: Map<string, TestResult>;
  hasExistingConfig: boolean;
  isAutoDetecting: boolean;
  cloudflareConfig: Partial<CloudflareConfig>;
}

export type WizardStep =
  | 'welcome'
  | 'services'
  | 'api-keys'
  | 'test'
  | 'costs'
  | 'complete';

// ============================================================================
// Main Wizard Component
// ============================================================================

interface SetupWizardComponentProps {
  initialState: SetupWizardState;
  onStateChange: (state: Partial<SetupWizardState>) => void;
  onComplete: () => void;
  messageService: MessageService;
  preferenceService: PreferenceService;
  openerService: OpenerService;
}

const SetupWizardComponent: React.FC<SetupWizardComponentProps> = ({
  initialState,
  onStateChange,
  onComplete,
  messageService,
  preferenceService,
  openerService,
}) => {
  const [state, setState] = React.useState<SetupWizardState>(initialState);

  // Update state and notify parent
  const updateState = (updates: Partial<SetupWizardState>) => {
    setState((prev) => {
      const newState = { ...prev, ...updates };
      onStateChange(updates);
      return newState;
    });
  };

  // Navigate to next step
  const nextStep = () => {
    const steps: WizardStep[] = [
      'welcome',
      'services',
      'api-keys',
      'test',
      'costs',
      'complete',
    ];
    const currentIndex = steps.indexOf(state.currentStep);
    if (currentIndex < steps.length - 1) {
      updateState({ currentStep: steps[currentIndex + 1] });
    }
  };

  // Navigate to previous step
  const prevStep = () => {
    const steps: WizardStep[] = [
      'welcome',
      'services',
      'api-keys',
      'test',
      'costs',
      'complete',
    ];
    const currentIndex = steps.indexOf(state.currentStep);
    if (currentIndex > 0) {
      updateState({ currentStep: steps[currentIndex - 1] });
    }
  };

  // Toggle service selection
  const toggleService = (service: ServiceConfig) => {
    const isSelected = state.selectedServices.some((s) => s.id === service.id);
    let newSelected: ServiceConfig[];

    if (isSelected) {
      newSelected = state.selectedServices.filter((s) => s.id !== service.id);
      // Remove API key and test result for deselected service
      const newApiKeys = new Map(state.apiKeys);
      const newTestResults = new Map(state.testResults);
      newApiKeys.delete(service.id);
      newTestResults.delete(service.id);
      updateState({
        selectedServices: newSelected,
        apiKeys: newApiKeys,
        testResults: newTestResults,
      });
    } else {
      newSelected = [...state.selectedServices, service];
      updateState({ selectedServices: newSelected });
    }
  };

  // Handle API key change
  const handleApiKeyChange = (serviceId: string, apiKey: string) => {
    const newApiKeys = new Map(state.apiKeys);
    newApiKeys.set(serviceId, apiKey);
    updateState({ apiKeys: newApiKeys });
  };

  // Test a single service
  const handleTestService = async (
    service: ServiceConfig,
    apiKey: string
  ): Promise<TestResult> => {
    if (!service.testConnection) {
      return {
        success: true,
        message: 'No connection test required',
        timestamp: Date.now(),
      };
    }

    try {
      const result = await service.testConnection(apiKey);
      const newTestResults = new Map(state.testResults);
      newTestResults.set(service.id, result);
      updateState({ testResults: newTestResults });
      return result;
    } catch (error) {
      const errorResult: TestResult = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: Date.now(),
      };
      const newTestResults = new Map(state.testResults);
      newTestResults.set(service.id, errorResult);
      updateState({ testResults: newTestResults });
      return errorResult;
    }
  };

  // Test all selected services
  const handleRunTests = async () => {
    const newTestResults = new Map(state.testResults);

    for (const service of state.selectedServices) {
      if (!service.requiresApiKey) {
        // No auth services are automatically successful
        newTestResults.set(service.id, {
          success: true,
          message: 'No authentication required',
          timestamp: Date.now(),
        });
        continue;
      }

      const apiKey = state.apiKeys.get(service.id);
      if (!apiKey) {
        newTestResults.set(service.id, {
          success: false,
          error: 'API key not provided',
          timestamp: Date.now(),
        });
        continue;
      }

      if (service.testConnection) {
        try {
          const result = await service.testConnection(apiKey);
          newTestResults.set(service.id, result);
        } catch (error) {
          newTestResults.set(service.id, {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error',
            timestamp: Date.now(),
          });
        }
      }
    }

    updateState({ testResults: newTestResults });
  };

  // Calculate estimated monthly savings
  const calculateSavings = (): number => {
    // Rough estimation: $30 baseline - actual costs
    // Most selected services are free tier
    const paidServices = state.selectedServices.filter((s) => {
      const limit = [10000, 50000, 500000, Infinity][
        ['cloudflare-workers-ai', 'groq', 'deepseek', 'ollama'].indexOf(s.id) + 1
      ] || 0;
      return limit === 0; // Not a free tier service
    });

    // Assume $5 per paid service, $30 baseline
    const paidCosts = paidServices.length * 5;
    const baseline = 30;
    return Math.max(0, baseline - paidCosts);
  };

  // Save configuration to preferences
  const saveConfiguration = async () => {
    try {
      // Build configuration object
      const config: Record<string, string> = {};

      for (const service of state.selectedServices) {
        if (service.requiresApiKey) {
          const apiKey = state.apiKeys.get(service.id);
          if (apiKey) {
            for (const envKey of service.environmentKeys) {
              config[envKey] = apiKey;
            }
          }
        }
      }

      // Save to preferences
      await preferenceService.set(
        'superinstance.aiServices',
        JSON.stringify(state.selectedServices.map((s) => s.id))
      );

      // Note: API keys should be stored securely, not in preferences
      // In production, use a secure credential store
      messageService.info('Configuration saved successfully');
    } catch (error) {
      messageService.error(`Failed to save configuration: ${error}`);
    }
  };

  // Handle wizard completion
  const handleComplete = async () => {
    await saveConfiguration();
    onComplete();
  };

  // Render current step
  const renderStep = () => {
    switch (state.currentStep) {
      case 'welcome':
        return (
          <WelcomeStep
            onStart={nextStep}
            onSkip={onComplete}
            hasExistingConfig={state.hasExistingConfig}
          />
        );

      case 'services':
        return (
          <ServiceSelector
            selectedServices={state.selectedServices}
            onToggleService={toggleService}
            onContinue={nextStep}
            onBack={prevStep}
          />
        );

      case 'api-keys':
        return (
          <ApiKeyInput
            services={state.selectedServices}
            apiKeys={state.apiKeys}
            onApiKeyChange={handleApiKeyChange}
            onTestService={handleTestService}
            testResults={state.testResults}
            onContinue={nextStep}
            onBack={prevStep}
          />
        );

      case 'test':
        return (
          <ConnectionTest
            services={state.selectedServices}
            apiKeys={state.apiKeys}
            testResults={state.testResults}
            isTesting={false}
            onRunTests={handleRunTests}
            onRetryService={async (s) => {
              const apiKey = state.apiKeys.get(s.id) || '';
              await handleTestService(s, apiKey);
            }}
            onContinue={nextStep}
            onBack={prevStep}
          />
        );

      case 'costs':
        return (
          <CostEstimator
            selectedServices={state.selectedServices}
            monthlyRequests={100000}
            onContinue={nextStep}
            onBack={prevStep}
          />
        );

      case 'complete':
        return (
          <CompletionStep
            selectedServices={state.selectedServices}
            testResults={state.testResults}
            apiKeys={state.apiKeys}
            estimatedMonthlySavings={calculateSavings()}
            onFinish={handleComplete}
          />
        );

      default:
        return null;
    }
  };

  // Calculate progress
  const steps: WizardStep[] = [
    'welcome',
    'services',
    'api-keys',
    'test',
    'costs',
    'complete',
  ];
  const currentStepIndex = steps.indexOf(state.currentStep);
  const progress = ((currentStepIndex + 1) / steps.length) * 100;

  return (
    <div className="setup-wizard-container">
      {/* Progress Bar */}
      {state.currentStep !== 'welcome' && state.currentStep !== 'complete' && (
        <div className="wizard-progress">
          <div className="progress-bar-container">
            <div className="progress-bar" style={{ width: `${progress}%` }} />
          </div>
          <div className="progress-steps">
            {steps.slice(1, -1).map((step, index) => {
              const stepIndex = index + 1;
              const isCompleted = stepIndex < currentStepIndex;
              const isCurrent = step === state.currentStep;

              return (
                <div
                  key={step}
                  className={`progress-step ${isCompleted ? 'completed' : ''} ${
                    isCurrent ? 'current' : ''
                  }`}
                >
                  <div className="step-indicator">
                    {isCompleted ? (
                      <i className="fa fa-check" />
                    ) : (
                      <span>{stepIndex}</span>
                    )}
                  </div>
                  <span className="step-label">
                    {step === 'services' && 'Select Services'}
                    {step === 'api-keys' && 'API Keys'}
                    {step === 'test' && 'Test'}
                    {step === 'costs' && 'Costs'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Step Content */}
      <div className="wizard-content">{renderStep()}</div>
    </div>
  );
};

// ============================================================================
// Widget Class
// ============================================================================

@injectable()
export class SetupWizardWidget extends ReactWidget {
  static readonly ID = 'si-setup-wizard:widget';
  static readonly LABEL = 'Setup Wizard';

  @inject(MessageService)
  protected readonly messageService!: MessageService;

  @inject(PreferenceService)
  protected readonly preferenceService!: PreferenceService;

  @inject(OpenerService)
  protected readonly openerService!: OpenerService;

  private state: SetupWizardState = {
    currentStep: 'welcome',
    selectedServices: getRecommendedServices(),
    apiKeys: new Map(),
    testResults: new Map(),
    hasExistingConfig: false,
    isAutoDetecting: false,
    cloudflareConfig: {},
  };

  private stateChangeListeners: Array<(state: Partial<SetupWizardState>) => void> =
    [];

  @postConstruct()
  protected async init(): Promise<void> {
    this.id = SetupWizardWidget.ID;
    this.title.label = SetupWizardWidget.LABEL;
    this.title.caption = 'Configure free AI services';
    this.title.closable = true;
    this.title.iconClass = 'fa fa-magic';
    this.addClass('si-setup-wizard');
    this.update();

    // Check for existing configuration
    await this.checkExistingConfig();

    // Auto-detect Cloudflare if possible
    await this.autoDetect();
  }

  protected render(): React.ReactNode {
    return (
      <SetupWizardComponent
        initialState={this.state}
        onStateChange={this.handleStateChange}
        onComplete={this.handleComplete}
        messageService={this.messageService}
        preferenceService={this.preferenceService}
        openerService={this.openerService}
      />
    );
  }

  private handleStateChange = (updates: Partial<SetupWizardState>): void => {
    this.state = { ...this.state, ...updates };
    this.stateChangeListeners.forEach((listener) => listener(updates));
  };

  private handleComplete = (): void => {
    this.messageService.info('Setup wizard completed successfully!');
    this.close();
  };

  private async checkExistingConfig(): Promise<void> {
    try {
      const existingConfig = await this.preferenceService.get(
        'superinstance.aiServices'
      );
      if (existingConfig) {
        const services = JSON.parse(existingConfig as string);
        this.state.hasExistingConfig = services.length > 0;
      }
    } catch (error) {
      // No existing config
      this.state.hasExistingConfig = false;
    }
  }

  private async autoDetect(): Promise<void> {
    this.state.isAutoDetecting = true;
    try {
      const detected = await autoDetectCloudflare();
      this.state.cloudflareConfig = detected;

      // Auto-fill detected keys
      if (detected.accountId) {
        this.state.apiKeys.set('cloudflare-account-id', detected.accountId);
      }
      if (detected.apiToken) {
        this.state.apiKeys.set('cloudflare-api-token', detected.apiToken);
      }
    } catch (error) {
      console.error('Auto-detection failed:', error);
    } finally {
      this.state.isAutoDetecting = false;
    }
  }

  onStateChange(
    listener: (state: Partial<SetupWizardState>) => void
  ): () => void {
    this.stateChangeListeners.push(listener);
    return () => {
      const index = this.stateChangeListeners.indexOf(listener);
      if (index >= 0) {
        this.stateChangeListeners.splice(index, 1);
      }
    };
  }

  getState(): SetupWizardState {
    return { ...this.state };
  }

  async reset(): Promise<void> {
    this.state = {
      currentStep: 'welcome',
      selectedServices: getRecommendedServices(),
      apiKeys: new Map(),
      testResults: new Map(),
      hasExistingConfig: false,
      isAutoDetecting: false,
      cloudflareConfig: {},
    };
    this.update();
  }

  async goToStep(step: WizardStep): Promise<void> {
    this.state.currentStep = step;
    this.update();
  }
}

export default SetupWizardWidget;
