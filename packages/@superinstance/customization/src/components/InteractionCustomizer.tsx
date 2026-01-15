/**
 * User Customization Framework - Interaction Preferences Customizer
 */

import React, { useState } from 'react';
import { useCustomizationStore } from '../core/store';
import { InteractionStyle } from '../core/types';
import { Keyboard, Mic, Mouse, Zap, Gamepad2 } from 'lucide-react';

export interface InteractionCustomizerProps {
  profile: any;
}

export const InteractionCustomizer: React.FC<InteractionCustomizerProps> = ({ profile }) => {
  const [editingShortcut, setEditingShortcut] = useState<string | null>(null);
  const updateInteraction = useCustomizationStore((state) => state.updateInteraction);

  const interaction = profile.interaction;

  const handleChange = (path: string, value: any) => {
    const updates: any = {};
    const keys = path.split('.');
    let current = updates;
    for (let i = 0; i < keys.length - 1; i++) {
      current[keys[i]] = {};
      current = current[keys[i]];
    }
    current[keys[keys.length - 1]] = value;

    updateInteraction(updates);
  };

  const handleShortcutChange = (actionId: string, newShortcut: string) => {
    handleChange(`shortcuts.${actionId}`, newShortcut);
    setEditingShortcut(null);
  };

  const recordShortcut = (actionId: string) => {
    setEditingShortcut(actionId);

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      const keys: string[] = [];

      if (e.ctrlKey) keys.push('Ctrl');
      if (e.altKey) keys.push('Alt');
      if (e.shiftKey) keys.push('Shift');
      if (e.metaKey) keys.push('Meta');

      if (e.key && !['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) {
        keys.push(e.key);
      }

      const shortcut = keys.join('+');
      handleShortcutChange(actionId, shortcut);
      document.removeEventListener('keydown', handleKeyDown);
    };

    document.addEventListener('keydown', handleKeyDown, { once: true });
  };

  const commonActions = [
    { id: 'save', label: 'Save' },
    { id: 'undo', label: 'Undo' },
    { id: 'redo', label: 'Redo' },
    { id: 'copy', label: 'Copy' },
    { id: 'paste', label: 'Paste' },
    { id: 'find', label: 'Find' },
    { id: 'command-palette', label: 'Command Palette' },
    { id: 'toggle-terminal', label: 'Toggle Terminal' },
    { id: 'toggle-sidebar', label: 'Toggle Sidebar' },
  ];

  return (
    <div className="interaction-customizer">
      {/* Interaction Style */}
      <div className="customization-section">
        <div className="section-header">
          <Zap size={20} />
          <h3>Primary Interaction Style</h3>
        </div>
        <div className="interaction-style-grid">
          {[
            { id: InteractionStyle.VOICE_FIRST, label: 'Voice First', icon: Mic },
            { id: InteractionStyle.TEXT_FIRST, label: 'Text First', icon: Keyboard },
            { id: InteractionStyle.CLICK_FIRST, label: 'Click First', icon: Mouse },
            { id: InteractionStyle.HYBRID, label: 'Hybrid', icon: Zap },
          ].map((style) => {
            const Icon = style.icon;
            return (
              <button
                key={style.id}
                className={`style-option ${interaction.style === style.id ? 'active' : ''}`}
                onClick={() => handleChange('style', style.id)}
              >
                <Icon size={24} />
                <span>{style.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Keyboard Shortcuts */}
      <div className="customization-section">
        <div className="section-header">
          <Keyboard size={20} />
          <h3>Keyboard Shortcuts</h3>
        </div>
        <div className="shortcuts-list">
          {commonActions.map((action) => (
            <div key={action.id} className="shortcut-row">
              <span className="shortcut-label">{action.label}</span>
              <button
                className="shortcut-button"
                onClick={() => recordShortcut(action.id)}
                title="Click to record new shortcut"
              >
                {interaction.shortcuts[action.id] || 'Not set'}
              </button>
              {editingShortcut === action.id && (
                <span className="recording-indicator">Press keys...</span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Mouse Settings */}
      <div className="customization-section">
        <div className="section-header">
          <Mouse size={20} />
          <h3>Mouse Settings</h3>
        </div>

        <div className="slider-group">
          <label>Mouse Sensitivity</label>
          <div className="slider-control">
            <input
              type="range"
              min="0.5"
              max="2.0"
              step="0.1"
              value={interaction.mouseSensitivity}
              onChange={(e) => handleChange('mouseSensitivity', parseFloat(e.target.value))}
            />
            <div className="slider-value">{interaction.mouseSensitivity}x</div>
          </div>
        </div>

        <div className="slider-group">
          <label>Double-Click Speed</label>
          <div className="slider-control">
            <input
              type="range"
              min="200"
              max="800"
              step="50"
              value={interaction.doubleClickSpeed}
              onChange={(e) => handleChange('doubleClickSpeed', parseInt(e.target.value))}
            />
            <div className="slider-value">{interaction.doubleClickSpeed}ms</div>
          </div>
        </div>

        <div className="slider-group">
          <label>Scroll Speed</label>
          <div className="slider-control">
            <input
              type="range"
              min="0.5"
              max="3.0"
              step="0.1"
              value={interaction.scrollSpeed}
              onChange={(e) => handleChange('scrollSpeed', parseFloat(e.target.value))}
            />
            <div className="slider-value">{interaction.scrollSpeed}x</div>
          </div>
        </div>
      </div>

      {/* Gesture Settings */}
      <div className="customization-section">
        <div className="section-header">
          <Gamepad2 size={20} />
          <h3>Gesture Settings</h3>
        </div>

        <label className="toggle-item">
          <input
            type="checkbox"
            checked={interaction.gestures.enabled}
            onChange={(e) => handleChange('gestures.enabled', e.target.checked)}
          />
          <span>Enable Gestures</span>
        </label>

        {interaction.gestures.enabled && (
          <div className="slider-group">
            <label>Gesture Sensitivity</label>
            <div className="slider-control">
              <input
                type="range"
                min="0.1"
                max="1.0"
                step="0.1"
                value={interaction.gestures.sensitivity}
                onChange={(e) =>
                  handleChange('gestures.sensitivity', parseFloat(e.target.value))
                }
              />
              <div className="slider-value">{Math.round(interaction.gestures.sensitivity * 100)}%</div>
            </div>
          </div>
        )}
      </div>

      {/* Controller Settings */}
      {interaction.controller && (
        <div className="customization-section">
          <div className="section-header">
            <Gamepad2 size={20} />
            <h3>Controller Settings</h3>
          </div>

          <div className="controller-info">
            <p>Controller Type: {interaction.controller.type}</p>
            <label className="toggle-item">
              <input
                type="checkbox"
                checked={interaction.controller.vibration}
                onChange={(e) => handleChange('controller.vibration', e.target.checked)}
              />
              <span>Vibration Feedback</span>
            </label>

            <div className="slider-group">
              <label>Stick Sensitivity</label>
              <div className="slider-control">
                <input
                  type="range"
                  min="0.5"
                  max="2.0"
                  step="0.1"
                  value={interaction.controller.stickSensitivity}
                  onChange={(e) =>
                    handleChange('controller.stickSensitivity', parseFloat(e.target.value))
                  }
                />
                <div className="slider-value">{interaction.controller.stickSensitivity}x</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
