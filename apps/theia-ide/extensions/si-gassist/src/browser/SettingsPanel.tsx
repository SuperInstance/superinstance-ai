/**
 * StudyLoG.AI - G-Assist Settings Panel Component
 *
 * Comprehensive settings interface for voice assistant configuration
 * including speech recognition, voice output, and accessibility options.
 */

import * as React from 'react';
import { injectable } from '@theia/core/shared/inversify';
import {
  VoiceSettings,
  SpeechRecognitionConfig,
  SupportedLanguage,
  DEFAULT_VOICE_SETTINGS,
  VisualizerConfig,
  DEFAULT_VISUALIZER_CONFIG,
} from '../common';
import LanguageSelector, { LanguageGrid } from './LanguageSelector';

// ============================================================================
// Props Interface
// ============================================================================

export interface SettingsPanelProps {
  settings: VoiceSettings;
  onSettingsChange: (settings: Partial<VoiceSettings>) => void;
  className?: string;
}

// ============================================================================
// Settings Panel Component
// ============================================================================

@injectable()
export class SettingsPanel extends React.Component<SettingsPanelProps> {
  private state = {
    activeTab: 'speech' as SettingsTab,
  };

  private tabs: SettingsTab[] = [
    'speech',
    'voice',
    'commands',
    'ui',
    'accessibility',
  ];

  private tabLabels: Record<SettingsTab, string> = {
    speech: 'Speech Recognition',
    voice: 'Voice Output',
    commands: 'Commands',
    ui: 'Appearance',
    accessibility: 'Accessibility',
  };

  private renderTab = (tab: SettingsTab): void => {
    this.setState({ activeTab: tab });
  };

  private updateSpeechConfig = (config: Partial<SpeechRecognitionConfig>): void => {
    this.props.onSettingsChange({
      speechRecognition: { ...this.props.settings.speechRecognition, ...config },
    });
  };

  private updateVoiceOutput = (config: Partial<VoiceSettings['voiceOutput']>): void => {
    this.props.onSettingsChange({
      voiceOutput: { ...this.props.settings.voiceOutput, ...config },
    });
  };

  private updateCommandsConfig = (config: Partial<VoiceSettings['commands']>): void => {
    this.props.onSettingsChange({
      commands: { ...this.props.settings.commands, ...config },
    });
  };

  private updateUiConfig = (config: Partial<VoiceSettings['ui']>): void => {
    this.props.onSettingsChange({
      ui: { ...this.props.settings.ui, ...config },
    });
  };

  private updateAccessibilityConfig = (config: Partial<VoiceSettings['accessibility']>): void => {
    this.props.onSettingsChange({
      accessibility: { ...this.props.settings.accessibility, ...config },
    });
  };

  render(): React.ReactNode {
    const { activeTab } = this.state;
    const { settings, className = '' } = this.props;

    return (
      <div className={`gassist-settings-panel ${className}`}>
        <div className="settings-header">
          <h2>
            <i className="fa fa-cog" />
            Voice Assistant Settings
          </h2>
        </div>

        <div className="settings-tabs">
          {this.tabs.map((tab) => (
            <button
              key={tab}
              className={`settings-tab ${activeTab === tab ? 'active' : ''}`}
              onClick={() => this.renderTab(tab)}
            >
              {this.tabLabels[tab]}
            </button>
          ))}
        </div>

        <div className="settings-content">
          {activeTab === 'speech' && this.renderSpeechSettings()}
          {activeTab === 'voice' && this.renderVoiceSettings()}
          {activeTab === 'commands' && this.renderCommandsSettings()}
          {activeTab === 'ui' && this.renderUiSettings()}
          {activeTab === 'accessibility' && this.renderAccessibilitySettings()}
        </div>
      </div>
    );
  }

  // ========================================================================
  // Speech Recognition Settings
  // ========================================================================

  private renderSpeechSettings(): React.ReactNode {
    const { speechRecognition } = this.props.settings;

    return (
      <div className="settings-section">
        <h3>Speech Recognition</h3>

        <div className="settings-group">
          <label className="settings-label">
            <span>Language</span>
            <LanguageSelector
              currentLanguage={speechRecognition.language as SupportedLanguage}
              onLanguageChange={(lang) => this.updateSpeechConfig({ language: lang })}
            />
          </label>
          <p className="settings-description">
            Select the language for speech recognition
          </p>
        </div>

        <div className="settings-group">
          <label className="settings-label checkbox">
            <input
              type="checkbox"
              checked={speechRecognition.continuous}
              onChange={(e) => this.updateSpeechConfig({ continuous: e.target.checked })}
            />
            <span>Continuous Listening</span>
          </label>
          <p className="settings-description">
            Keep listening after each command. Disable for single-shot commands.
          </p>
        </div>

        <div className="settings-group">
          <label className="settings-label checkbox">
            <input
              type="checkbox"
              checked={speechRecognition.interimResults}
              onChange={(e) => this.updateSpeechConfig({ interimResults: e.target.checked })}
            />
            <span>Show Interim Results</span>
          </label>
          <p className="settings-description">
            Display speech recognition results as you speak
          </p>
        </div>

        <div className="settings-group">
          <label className="settings-label">
            <span>Sensitivity</span>
            <span className="settings-value">{Math.round(speechRecognition.sensitivity * 100)}%</span>
          </label>
          <input
            type="range"
            min="0"
            max="100"
            value={speechRecognition.sensitivity * 100}
            onChange={(e) =>
              this.updateSpeechConfig({ sensitivity: parseInt(e.target.value) / 100 })
            }
            className="settings-slider"
          />
          <p className="settings-description">
            Threshold for considering speech as valid input
          </p>
        </div>

        <div className="settings-group">
          <label className="settings-label">
            <span>Silence Timeout</span>
            <span className="settings-value">{speechRecognition.timeout / 1000}s</span>
          </label>
          <input
            type="range"
            min="1000"
            max="10000"
            step="500"
            value={speechRecognition.timeout}
            onChange={(e) =>
              this.updateSpeechConfig({ timeout: parseInt(e.target.value) })
            }
            className="settings-slider"
          />
          <p className="settings-description">
            Time to wait before stopping after silence
          </p>
        </div>

        <div className="settings-group">
          <label className="settings-label">
            <span>Max Alternatives</span>
            <span className="settings-value">{speechRecognition.maxAlternatives}</span>
          </label>
          <input
            type="range"
            min="1"
            max="5"
            value={speechRecognition.maxAlternatives}
            onChange={(e) =>
              this.updateSpeechConfig({ maxAlternatives: parseInt(e.target.value) })
            }
            className="settings-slider"
          />
          <p className="settings-description">
            Number of alternative speech recognition results
          </p>
        </div>
      </div>
    );
  }

  // ========================================================================
  // Voice Output Settings
  // ========================================================================

  private renderVoiceSettings(): React.ReactNode {
    const { voiceOutput } = this.props.settings;

    // Get available voices
    const voices = this.getAvailableVoices();

    return (
      <div className="settings-section">
        <h3>Voice Output</h3>

        <div className="settings-group">
          <label className="settings-label checkbox">
            <input
              type="checkbox"
              checked={voiceOutput.enabled}
              onChange={(e) => this.updateVoiceOutput({ enabled: e.target.checked })}
            />
            <span>Enable Voice Feedback</span>
          </label>
          <p className="settings-description">
            Speak responses and confirmations aloud
          </p>
        </div>

        {voiceOutput.enabled && (
          <>
            <div className="settings-group">
              <label className="settings-label">
                <span>Voice</span>
              </label>
              <select
                value={voiceOutput.voiceName || ''}
                onChange={(e) => this.updateVoiceOutput({ voiceName: e.target.value || undefined })}
                className="settings-select"
              >
                <option value="">Default Voice</option>
                {voices.map((voice) => (
                  <option key={voice.name} value={voice.name}>
                    {voice.name} ({voice.lang})
                  </option>
                ))}
              </select>
              <p className="settings-description">
                Select the voice for spoken responses
              </p>
            </div>

            <div className="settings-group">
              <label className="settings-label">
                <span>Rate</span>
                <span className="settings-value">{voiceOutput.rate}x</span>
              </label>
              <input
                type="range"
                min="0.5"
                max="2"
                step="0.1"
                value={voiceOutput.rate}
                onChange={(e) =>
                  this.updateVoiceOutput({ rate: parseFloat(e.target.value) })
                }
                className="settings-slider"
              />
              <button
                className="settings-test-button"
                onClick={() => this.testVoice()}
              >
                <i className="fa fa-volume-up" />
                Test
              </button>
            </div>

            <div className="settings-group">
              <label className="settings-label">
                <span>Pitch</span>
                <span className="settings-value">{voiceOutput.pitch}x</span>
              </label>
              <input
                type="range"
                min="0.5"
                max="2"
                step="0.1"
                value={voiceOutput.pitch}
                onChange={(e) =>
                  this.updateVoiceOutput({ pitch: parseFloat(e.target.value) })
                }
                className="settings-slider"
              />
            </div>

            <div className="settings-group">
              <label className="settings-label">
                <span>Volume</span>
                <span className="settings-value">{Math.round(voiceOutput.volume * 100)}%</span>
              </label>
              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={voiceOutput.volume}
                onChange={(e) =>
                  this.updateVoiceOutput({ volume: parseFloat(e.target.value) })
                }
                className="settings-slider"
              />
            </div>
          </>
        )}
      </div>
    );
  }

  // ========================================================================
  // Commands Settings
  // ========================================================================

  private renderCommandsSettings(): React.ReactNode {
    const { commands } = this.props.settings;

    return (
      <div className="settings-section">
        <h3>Command Settings</h3>

        <div className="settings-group">
          <label className="settings-label checkbox">
            <input
              type="checkbox"
              checked={commands.historyEnabled}
              onChange={(e) => this.updateCommandsConfig({ historyEnabled: e.target.checked })}
            />
            <span>Enable Command History</span>
          </label>
          <p className="settings-description">
            Keep a history of voice commands
          </p>
        </div>

        {commands.historyEnabled && (
          <div className="settings-group">
            <label className="settings-label">
              <span>History Size</span>
              <span className="settings-value">{commands.historySize}</span>
            </label>
            <input
              type="range"
              min="10"
              max="500"
              step="10"
              value={commands.historySize}
              onChange={(e) =>
                this.updateCommandsConfig({ historySize: parseInt(e.target.value) })
              }
              className="settings-slider"
            />
            <p className="settings-description">
              Maximum number of commands to remember
            </p>
          </div>
        )}

        <div className="settings-group">
          <label className="settings-label checkbox">
            <input
              type="checkbox"
              checked={commands.autoExecute}
              onChange={(e) => this.updateCommandsConfig({ autoExecute: e.target.checked })}
            />
            <span>Auto-Execute Commands</span>
          </label>
          <p className="settings-description">
            Execute commands immediately when recognized
          </p>
        </div>

        <div className="settings-group">
          <label className="settings-label checkbox">
            <input
              type="checkbox"
              checked={commands.confirmBeforeExecute}
              onChange={(e) =>
                this.updateCommandsConfig({ confirmBeforeExecute: e.target.checked })
              }
            />
            <span>Confirm Before Execute</span>
          </label>
          <p className="settings-description">
            Show confirmation dialog before executing commands
          </p>
        </div>

        <div className="settings-group">
          <label className="settings-label checkbox">
            <input
              type="checkbox"
              checked={commands.showInterimResults}
              onChange={(e) => this.updateCommandsConfig({ showInterimResults: e.target.checked })}
            />
            <span>Show Interim Results</span>
          </label>
          <p className="settings-description">
            Display speech recognition as you speak
          </p>
        </div>
      </div>
    );
  }

  // ========================================================================
  // UI Settings
  // ========================================================================

  private renderUiSettings(): React.ReactNode {
    const { ui } = this.props.settings;

    return (
      <div className="settings-section">
        <h3>Appearance</h3>

        <div className="settings-group">
          <label className="settings-label">
            <span>Theme</span>
          </label>
          <div className="settings-theme-options">
            <button
              className={`theme-option ${ui.theme === 'light' ? 'active' : ''}`}
              onClick={() => this.updateUiConfig({ theme: 'light' })}
            >
              <i className="fa fa-sun" />
              Light
            </button>
            <button
              className={`theme-option ${ui.theme === 'dark' ? 'active' : ''}`}
              onClick={() => this.updateUiConfig({ theme: 'dark' })}
            >
              <i className="fa fa-moon" />
              Dark
            </button>
            <button
              className={`theme-option ${ui.theme === 'auto' ? 'active' : ''}`}
              onClick={() => this.updateUiConfig({ theme: 'auto' })}
            >
              <i className="fa fa-adjust" />
              Auto
            </button>
          </div>
        </div>

        <div className="settings-group">
          <label className="settings-label">
            <span>Position</span>
          </label>
          <div className="settings-position-options">
            <button
              className={`position-option ${ui.position === 'bottom-left' ? 'active' : ''}`}
              onClick={() => this.updateUiConfig({ position: 'bottom-left' })}
            >
              <i className="fa fa-arrow-left" />
              Bottom Left
            </button>
            <button
              className={`position-option ${ui.position === 'bottom-right' ? 'active' : ''}`}
              onClick={() => this.updateUiConfig({ position: 'bottom-right' })}
            >
              Bottom Right
              <i className="fa fa-arrow-right" />
            </button>
            <button
              className={`position-option ${ui.position === 'top-left' ? 'active' : ''}`}
              onClick={() => this.updateUiConfig({ position: 'top-left' })}
            >
              <i className="fa fa-arrow-up" />
              Top Left
            </button>
            <button
              className={`position-option ${ui.position === 'top-right' ? 'active' : ''}`}
              onClick={() => this.updateUiConfig({ position: 'top-right' })}
            >
              Top Right
              <i className="fa fa-arrow-up" />
            </button>
          </div>
        </div>

        <div className="settings-group">
          <label className="settings-label checkbox">
            <input
              type="checkbox"
              checked={ui.compactMode}
              onChange={(e) => this.updateUiConfig({ compactMode: e.target.checked })}
            />
            <span>Compact Mode</span>
          </label>
          <p className="settings-description">
            Use smaller UI elements
          </p>
        </div>

        <div className="settings-group">
          <label className="settings-label checkbox">
            <input
              type="checkbox"
              checked={ui.showVisualizer}
              onChange={(e) => this.updateUiConfig({ showVisualizer: e.target.checked })}
            />
            <span>Show Audio Visualizer</span>
          </label>
          <p className="settings-description">
            Display waveform animation while listening
          </p>
        </div>
      </div>
    );
  }

  // ========================================================================
  // Accessibility Settings
  // ========================================================================

  private renderAccessibilitySettings(): React.ReactNode {
    const { accessibility } = this.props.settings;

    return (
      <div className="settings-section">
        <h3>Accessibility</h3>

        <div className="settings-group">
          <label className="settings-label">
            <span>Keyboard Shortcut</span>
          </label>
          <input
            type="text"
            value={accessibility.keyboardShortcut}
            onChange={(e) =>
              this.updateAccessibilityConfig({ keyboardShortcut: e.target.value })
            }
            className="settings-input"
            placeholder="Ctrl+Shift+V"
            readOnly
          />
          <p className="settings-description">
            Press keys to modify the shortcut
          </p>
        </div>

        <div className="settings-group">
          <label className="settings-label">
            <span>Wake Word</span>
          </label>
          <input
            type="text"
            value={accessibility.wakeWord || ''}
            onChange={(e) =>
              this.updateAccessibilityConfig({ wakeWord: e.target.value || undefined })
            }
            className="settings-input"
            placeholder="Hey Assistant"
          />
          <p className="settings-description">
            Optional wake word for hands-free activation (experimental)
          </p>
        </div>

        <div className="settings-group">
          <label className="settings-label">
            <span>Visual Feedback Duration</span>
            <span className="settings-value">{accessibility.visualFeedbackDuration}ms</span>
          </label>
          <input
            type="range"
            min="500"
            max="5000"
            step="500"
            value={accessibility.visualFeedbackDuration}
            onChange={(e) =>
              this.updateAccessibilityConfig({
                visualFeedbackDuration: parseInt(e.target.value),
              })
            }
            className="settings-slider"
          />
          <p className="settings-description">
            How long to show visual feedback after command
          </p>
        </div>
      </div>
    );
  }

  // ========================================================================
  // Helper Methods
  // ========================================================================

  private getAvailableVoices(): SpeechSynthesisVoice[] {
    if ('speechSynthesis' in window) {
      return window.speechSynthesis.getVoices();
    }
    return [];
  }

  private testVoice(): void {
    const { voiceOutput } = this.props.settings;
    if ('speechSynthesis' in window && voiceOutput.enabled) {
      const utterance = new SpeechSynthesisUtterance('Voice output test');
      utterance.lang = voiceOutput.language;
      utterance.rate = voiceOutput.rate;
      utterance.pitch = voiceOutput.pitch;
      utterance.volume = voiceOutput.volume;

      const voices = this.getAvailableVoices();
      if (voiceOutput.voiceName) {
        const voice = voices.find((v) => v.name === voiceOutput.voiceName);
        if (voice) {
          utterance.voice = voice;
        }
      }

      window.speechSynthesis.speak(utterance);
    }
  }
}

// ============================================================================
// Settings Tab Type
// ============================================================================

type SettingsTab = 'speech' | 'voice' | 'commands' | 'ui' | 'accessibility';

// ============================================================================
// Quick Settings Component (for toolbar)
// ============================================================================

export interface QuickSettingsProps {
  settings: VoiceSettings;
  onSettingsChange: (settings: Partial<VoiceSettings>) => void;
  className?: string;
}

@injectable()
export class QuickSettings extends React.Component<QuickSettingsProps> {
  private state = {
    isOpen: false,
  };

  private toggleMenu = (): void => {
    this.setState((prev) => ({ isOpen: !prev.isOpen }));
  };

  render(): React.ReactNode {
    const { isOpen } = this.state;
    const { settings, className = '' } = this.props;

    return (
      <div className={`gassist-quick-settings ${className}`}>
        <button
          className="quick-settings-button"
          onClick={this.toggleMenu}
          title="Voice Settings"
        >
          <i className="fa fa-cog" />
        </button>

        {isOpen && (
          <div className="quick-settings-menu">
            <div className="quick-settings-header">
              <h4>Quick Settings</h4>
            </div>

            <div className="quick-setting">
              <label className="quick-setting-label">
                <input
                  type="checkbox"
                  checked={settings.voiceOutput.enabled}
                  onChange={(e) =>
                    this.props.onSettingsChange({
                      voiceOutput: { ...settings.voiceOutput, enabled: e.target.checked },
                    })
                  }
                />
                <span>Voice Feedback</span>
              </label>
            </div>

            <div className="quick-setting">
              <label className="quick-setting-label">
                <input
                  type="checkbox"
                  checked={settings.commands.autoExecute}
                  onChange={(e) =>
                    this.props.onSettingsChange({
                      commands: { ...settings.commands, autoExecute: e.target.checked },
                    })
                  }
                />
                <span>Auto-Execute</span>
              </label>
            </div>

            <div className="quick-setting">
              <label className="quick-setting-label">
                <input
                  type="checkbox"
                  checked={settings.ui.showVisualizer}
                  onChange={(e) =>
                    this.props.onSettingsChange({
                      ui: { ...settings.ui, showVisualizer: e.target.checked },
                    })
                  }
                />
                <span>Show Visualizer</span>
              </label>
            </div>

            <div className="quick-setting language">
              <span className="quick-setting-label">Language</span>
              <LanguageSelector
                currentLanguage={settings.speechRecognition.language as SupportedLanguage}
                onLanguageChange={(lang) =>
                  this.props.onSettingsChange({
                    speechRecognition: { ...settings.speechRecognition, language: lang },
                  })
                }
                compact
              />
            </div>
          </div>
        )}
      </div>
    );
  }
}

// ============================================================================
// Export All
// ============================================================================

export default SettingsPanel;
