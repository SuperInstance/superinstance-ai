/**
 * StudyLoG.AI - Cost Analytics Settings Component
 *
 * Configuration panel for cost tracking, alerts, and display preferences.
 */

import * as React from 'react';
import {
  CostAnalyticsSettings,
  CostBaseline,
  AlertSeverity,
  DEFAULT_SETTINGS,
  DEFAULT_BASELINE,
} from '../common';
import { formatCost } from './analytics';

// ============================================================================
// Props Interface
// ============================================================================

interface CostSettingsProps {
  settings: CostAnalyticsSettings;
  baseline: CostBaseline;
  onSettingsChange: (settings: CostAnalyticsSettings) => void;
  onBaselineChange: (baseline: CostBaseline) => void;
}

// ============================================================================
// Settings Section Component
// ============================================================================

interface SettingsSectionProps {
  title: string;
  icon: string;
  children: React.ReactNode;
}

const SettingsSection: React.FC<SettingsSectionProps> = ({ title, icon, children }) => {
  return (
    <div className="settings-section">
      <div className="settings-section-header">
        <i className={`fa ${icon}`} />
        <h4>{title}</h4>
      </div>
      <div className="settings-section-content">{children}</div>
    </div>
  );
};

// ============================================================================
// Toggle Component
// ============================================================================

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
}

const Toggle: React.FC<ToggleProps> = ({ checked, onChange, label, description }) => {
  return (
    <div className="setting-toggle">
      <div className="toggle-info">
        <span className="toggle-label">{label}</span>
        {description && <span className="toggle-description">{description}</span>}
      </div>
      <button
        className={`toggle-switch ${checked ? 'checked' : ''}`}
        onClick={() => onChange(!checked)}
        type="button"
      >
        <span className="toggle-slider" />
      </button>
    </div>
  );
};

// ============================================================================
// Budget Settings Component
// ============================================================================

const BudgetSettings: React.FC<{
  budget: number | undefined;
  thresholds: { warningAt: number; criticalAt: number };
  onChange: (budget: number | undefined, thresholds: { warningAt: number; criticalAt: number }) => void;
}> = ({ budget, thresholds, onChange }) => {
  const [isEditing, setIsEditing] = React.useState(false);
  const [tempBudget, setTempBudget] = React.useState(budget?.toString() || '');

  const handleSave = () => {
    const newBudget = tempBudget === '' ? undefined : parseFloat(tempBudget);
    onChange(newBudget, thresholds);
    setIsEditing(false);
  };

  return (
    <SettingsSection title="Budget Settings" icon="fa-wallet">
      <div className="budget-input-group">
        <label className="budget-label">Monthly Budget</label>
        <div className="budget-input-row">
          {isEditing ? (
            <>
              <div className="budget-input-wrapper">
                <span className="budget-currency">$</span>
                <input
                  type="number"
                  className="budget-input"
                  value={tempBudget}
                  onChange={(e) => setTempBudget(e.target.value)}
                  placeholder="0.00"
                  step="0.01"
                  min="0"
                />
              </div>
              <button className="budget-save-btn" onClick={handleSave}>
                <i className="fa fa-check" />
              </button>
              <button
                className="budget-cancel-btn"
                onClick={() => {
                  setTempBudget(budget?.toString() || '');
                  setIsEditing(false);
                }}
              >
                <i className="fa fa-times" />
              </button>
            </>
          ) : (
            <>
              <span className="budget-display">
                {budget !== undefined ? formatCost(budget) : 'No budget set'}
              </span>
              <button
                className="budget-edit-btn"
                onClick={() => setIsEditing(true)}
                title="Edit budget"
              >
                <i className="fa fa-pencil" />
              </button>
            </>
          )}
        </div>
      </div>

      {budget !== undefined && (
        <div className="thresholds-group">
          <label className="thresholds-label">Alert Thresholds</label>
          <div className="thresholds-inputs">
            <div className="threshold-input">
              <span className="threshold-icon warning">
                <i className="fa fa-exclamation-triangle" />
              </span>
              <div className="threshold-slider-group">
                <label>Warning at {thresholds.warningAt}%</label>
                <input
                  type="range"
                  min="50"
                  max="90"
                  value={thresholds.warningAt}
                  onChange={(e) =>
                    onChange(budget, { ...thresholds, warningAt: parseInt(e.target.value) })
                  }
                  className="threshold-slider warning"
                />
              </div>
            </div>
            <div className="threshold-input">
              <span className="threshold-icon critical">
                <i className="fa fa-exclamation-circle" />
              </span>
              <div className="threshold-slider-group">
                <label>Critical at {thresholds.criticalAt}%</label>
                <input
                  type="range"
                  min="70"
                  max="99"
                  value={thresholds.criticalAt}
                  onChange={(e) =>
                    onChange(budget, { ...thresholds, criticalAt: parseInt(e.target.value) })
                  }
                  className="threshold-slider critical"
                />
              </div>
            </div>
          </div>
          <div className="thresholds-visual">
            <div
              className="thresholds-bar"
              style={{
                background: `linear-gradient(to right,
                  #22c55e 0%,
                  #22c55e ${thresholds.warningAt - 5}%,
                  #f59e0b ${thresholds.warningAt}%,
                  #f59e0b ${thresholds.criticalAt - 5}%,
                  #ef4444 ${thresholds.criticalAt}%,
                  #ef4444 100%)`,
              }}
            />
            <div className="thresholds-markers">
              <span style={{ left: `${thresholds.warningAt}%` }}>
                {formatCost(budget * (thresholds.warningAt / 100))}
              </span>
              <span style={{ left: `${thresholds.criticalAt}%` }}>
                {formatCost(budget * (thresholds.criticalAt / 100))}
              </span>
            </div>
          </div>
        </div>
      )}
    </SettingsSection>
  );
};

// ============================================================================
// Display Settings Component
// ============================================================================

const DisplaySettings: React.FC<{
  currency: 'USD' | 'EUR' | 'GBP';
  granularity: string;
  onCurrencyChange: (currency: 'USD' | 'EUR' | 'GBP') => void;
  onGranularityChange: (granularity: string) => void;
}> = ({ currency, granularity, onCurrencyChange, onGranularityChange }) => {
  const currencies: Array<{ value: 'USD' | 'EUR' | 'GBP'; label: string; symbol: string }> = [
    { value: 'USD', label: 'US Dollar', symbol: '$' },
    { value: 'EUR', label: 'Euro', symbol: '€' },
    { value: 'GBP', label: 'British Pound', symbol: '£' },
  ];

  const granularities = [
    { value: 'hour', label: 'Hourly' },
    { value: 'day', label: 'Daily' },
    { value: 'week', label: 'Weekly' },
    { value: 'month', label: 'Monthly' },
  ];

  return (
    <SettingsSection title="Display Settings" icon="fa-desktop">
      <div className="setting-row">
        <label className="setting-label">Currency</label>
        <div className="currency-options">
          {currencies.map((c) => (
            <button
              key={c.value}
              className={`currency-option ${currency === c.value ? 'active' : ''}`}
              onClick={() => onCurrencyChange(c.value)}
            >
              <span className="currency-symbol">{c.symbol}</span>
              <span className="currency-label">{c.value}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="setting-row">
        <label className="setting-label">Time Series Granularity</label>
        <select
          className="setting-select"
          value={granularity}
          onChange={(e) => onGranularityChange(e.target.value)}
        >
          {granularities.map((g) => (
            <option key={g.value} value={g.value}>
              {g.label}
            </option>
          ))}
        </select>
      </div>
    </SettingsSection>
  );
};

// ============================================================================
// Alert Settings Component
// ============================================================================

const AlertSettings: React.FC<{
  alertOnBudgetExceed: boolean;
  alertOnSpike: boolean;
  spikeThreshold: number;
  onToggleBudgetAlert: (value: boolean) => void;
  onToggleSpikeAlert: (value: boolean) => void;
  onSpikeThresholdChange: (value: number) => void;
}> = ({
  alertOnBudgetExceed,
  alertOnSpike,
  spikeThreshold,
  onToggleBudgetAlert,
  onToggleSpikeAlert,
  onSpikeThresholdChange,
}) => {
  return (
    <SettingsSection title="Alert Settings" icon="fa-bell">
      <Toggle
        checked={alertOnBudgetExceed}
        onChange={onToggleBudgetAlert}
        label="Budget Exceeded Alerts"
        description="Get notified when spending approaches or exceeds the budget"
      />

      <Toggle
        checked={alertOnSpike}
        onChange={onToggleSpikeAlert}
        label="Cost Spike Alerts"
        description="Get notified when request costs spike above normal levels"
      />

      {alertOnSpike && (
        <div className="spike-threshold-setting">
          <label className="setting-label">Spike Threshold</label>
          <div className="threshold-slider-wrapper">
            <input
              type="range"
              min="25"
              max="200"
              value={spikeThreshold}
              onChange={(e) => onSpikeThresholdChange(parseInt(e.target.value))}
              className="spike-threshold-slider"
            />
            <span className="threshold-value">{spikeThreshold}% above normal</span>
          </div>
        </div>
      )}
    </SettingsSection>
  );
};

// ============================================================================
// Baseline Settings Component
// ============================================================================

const BaselineSettings: React.FC<{
  baseline: CostBaseline;
  onChange: (baseline: CostBaseline) => void;
}> = ({ baseline, onChange }) => {
  const [isEditing, setIsEditing] = React.useState(false);
  const [formData, setFormData] = React.useState({
    premiumOnlyCost: baseline.premiumOnlyCost,
    optimizedCost: baseline.optimizedCost,
    monthlyBudget: baseline.monthlyBudget || 0,
  });

  const handleSave = () => {
    const newBaseline: CostBaseline = {
      ...baseline,
      premiumOnlyCost: formData.premiumOnlyCost,
      optimizedCost: formData.optimizedCost,
      monthlyBudget: formData.monthlyBudget > 0 ? formData.monthlyBudget : undefined,
      savingsVsBaseline: formData.premiumOnlyCost - formData.optimizedCost,
      savingsPercentage: ((formData.premiumOnlyCost - formData.optimizedCost) / formData.premiumOnlyCost) * 100,
      updatedAt: Date.now(),
    };
    onChange(newBaseline);
    setIsEditing(false);
  };

  const calculatedSavings = formData.premiumOnlyCost - formData.optimizedCost;
  const calculatedPercentage = (calculatedSavings / formData.premiumOnlyCost) * 100;

  return (
    <SettingsSection title="Baseline Configuration" icon="fa-chart-line">
      {!isEditing ? (
        <div className="baseline-summary">
          <div className="baseline-stats">
            <div className="baseline-stat">
              <span className="stat-label">Premium Baseline</span>
              <span className="stat-value">{formatCost(formData.premiumOnlyCost)}/mo</span>
            </div>
            <i className="fa fa-arrow-right" />
            <div className="baseline-stat">
              <span className="stat-label">Optimized Target</span>
              <span className="stat-value">{formatCost(formData.optimizedCost)}/mo</span>
            </div>
            <i className="fa fa-arrow-right" />
            <div className="baseline-stat highlight">
              <span className="stat-label">Savings</span>
              <span className="stat-value">{formatCost(calculatedSavings)}</span>
              <span className="stat-percent">{calculatedPercentage.toFixed(1)}%</span>
            </div>
          </div>
          <button className="baseline-edit-btn" onClick={() => setIsEditing(true)}>
            <i className="fa fa-pencil" />
            Edit Baseline
          </button>
        </div>
      ) : (
        <div className="baseline-edit-form">
          <div className="form-field">
            <label>Premium Cost (if all requests used premium APIs)</label>
            <div className="currency-input">
              <span>$</span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.premiumOnlyCost}
                onChange={(e) => setFormData({ ...formData, premiumOnlyCost: parseFloat(e.target.value) || 0 })}
              />
            </div>
          </div>
          <div className="form-field">
            <label>Optimized Target (with intelligent routing)</label>
            <div className="currency-input">
              <span>$</span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.optimizedCost}
                onChange={(e) => setFormData({ ...formData, optimizedCost: parseFloat(e.target.value) || 0 })}
              />
            </div>
          </div>
          <div className="form-field">
            <label>Monthly Budget Target</label>
            <div className="currency-input">
              <span>$</span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.monthlyBudget}
                onChange={(e) => setFormData({ ...formData, monthlyBudget: parseFloat(e.target.value) || 0 })}
              />
            </div>
          </div>
          <div className="baseline-preview">
            <span>Resulting Savings: </span>
            <strong>{formatCost(calculatedSavings)}</strong>
            <span> ({calculatedPercentage.toFixed(1)}%)</span>
          </div>
          <div className="form-actions">
            <button className="btn-cancel" onClick={() => setIsEditing(false)}>
              Cancel
            </button>
            <button className="btn-save" onClick={handleSave}>
              Save Changes
            </button>
          </div>
        </div>
      )}
    </SettingsSection>
  );
};

// ============================================================================
// Data & Privacy Settings Component
// ============================================================================

const DataPrivacySettings: React.FC<{
  trackPerUser: boolean;
  trackPerSession: boolean;
  anonymizeData: boolean;
  onTogglePerUser: (value: boolean) => void;
  onTogglePerSession: (value: boolean) => void;
  onToggleAnonymize: (value: boolean) => void;
}> = ({
  trackPerUser,
  trackPerSession,
  anonymizeData,
  onTogglePerUser,
  onTogglePerSession,
  onToggleAnonymize,
}) => {
  return (
    <SettingsSection title="Data & Privacy" icon="fa-shield-alt">
      <Toggle
        checked={trackPerUser}
        onChange={onTogglePerUser}
        label="Track Per-User Costs"
        description="Enable to see cost breakdown by individual users"
      />
      <Toggle
        checked={trackPerSession}
        onChange={onTogglePerSession}
        label="Track Per-Session Costs"
        description="Enable to see cost breakdown by session"
      />
      <Toggle
        checked={anonymizeData}
        onChange={onToggleAnonymize}
        label="Anonymize Data"
        description="Remove user IDs and session IDs from exported reports"
      />
    </SettingsSection>
  );
};

// ============================================================================
// Main Cost Settings Component
// ============================================================================

export const CostSettings: React.FC<CostSettingsProps> = ({
  settings,
  baseline,
  onSettingsChange,
  onBaselineChange,
}) => {
  const [activeTab, setActiveTab] = React.useState<'general' | 'baseline' | 'privacy'>('general');

  const updateSettings = (updates: Partial<CostAnalyticsSettings>) => {
    onSettingsChange({ ...settings, ...updates });
  };

  return (
    <div className="cost-settings-panel">
      <div className="settings-header">
        <h2 className="settings-title">Cost Analytics Settings</h2>
        <button className="settings-close-btn" onClick={() => {/* Handle close */}}>
          <i className="fa fa-times" />
        </button>
      </div>

      <div className="settings-tabs">
        <button
          className={`settings-tab ${activeTab === 'general' ? 'active' : ''}`}
          onClick={() => setActiveTab('general')}
        >
          <i className="fa fa-cog" />
          General
        </button>
        <button
          className={`settings-tab ${activeTab === 'baseline' ? 'active' : ''}`}
          onClick={() => setActiveTab('baseline')}
        >
          <i className="fa fa-chart-line" />
          Baseline
        </button>
        <button
          className={`settings-tab ${activeTab === 'privacy' ? 'active' : ''}`}
          onClick={() => setActiveTab('privacy')}
        >
          <i className="fa fa-shield-alt" />
          Privacy
        </button>
      </div>

      <div className="settings-content">
        {activeTab === 'general' && (
          <>
            <BudgetSettings
              budget={settings.monthlyBudget}
              thresholds={settings.alertThresholds}
              onChange={(budget, thresholds) =>
                updateSettings({ monthlyBudget: budget, alertThresholds: thresholds })
              }
            />
            <DisplaySettings
              currency={settings.currency}
              granularity={settings.granularity}
              onCurrencyChange={(currency) => updateSettings({ currency })}
              onGranularityChange={(granularity) => updateSettings({ granularity: granularity as any })}
            />
            <AlertSettings
              alertOnBudgetExceed={settings.alertOnBudgetExceed}
              alertOnSpike={settings.alertOnSpike}
              spikeThreshold={settings.spikeThresholdPercentage}
              onToggleBudgetAlert={(value) => updateSettings({ alertOnBudgetExceed: value })}
              onToggleSpikeAlert={(value) => updateSettings({ alertOnSpike: value })}
              onSpikeThresholdChange={(value) => updateSettings({ spikeThresholdPercentage: value })}
            />
          </>
        )}
        {activeTab === 'baseline' && (
          <BaselineSettings baseline={baseline} onChange={onBaselineChange} />
        )}
        {activeTab === 'privacy' && (
          <DataPrivacySettings
            trackPerUser={settings.trackPerUser}
            trackPerSession={settings.trackPerSession}
            anonymizeData={settings.anonymizeData}
            onTogglePerUser={(value) => updateSettings({ trackPerUser: value })}
            onTogglePerSession={(value) => updateSettings({ trackPerSession: value })}
            onToggleAnonymize={(value) => updateSettings({ anonymizeData: value })}
          />
        )}
      </div>

      <div className="settings-footer">
        <button className="btn-reset" onClick={() => onSettingsChange(DEFAULT_SETTINGS)}>
          Reset to Defaults
        </button>
        <button className="btn-save" onClick={() => {/* Save would trigger backend */}}>
          Save Settings
        </button>
      </div>
    </div>
  );
};

export default CostSettings;
