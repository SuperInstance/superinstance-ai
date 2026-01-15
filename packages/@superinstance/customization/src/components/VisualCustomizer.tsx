/**
 * User Customization Framework - Visual Preferences Customizer
 */

import React from 'react';
import { useCustomizationStore } from '../core/store';
import { ThemeMode, AnimationLevel, DensityLevel, ColorBlindMode } from '../core/types';
import { Eye, Palette, Type, Zap, Layers } from 'lucide-react';

export interface VisualCustomizerProps {
  profile: any;
}

export const VisualCustomizer: React.FC<VisualCustomizerProps> = ({ profile }) => {
  const updateVisual = useCustomizationStore((state) => state.updateVisual);

  const handleChange = (path: string, value: any) => {
    const updates: any = {};
    const keys = path.split('.');
    let current = updates;
    for (let i = 0; i < keys.length - 1; i++) {
      current[keys[i]] = {};
      current = current[keys[i]];
    }
    current[keys[keys.length - 1]] = value;

    updateVisual(updates);
  };

  const visual = profile.visual;

  return (
    <div className="visual-customizer">
      {/* Theme Mode */}
      <div className="customization-section">
        <div className="section-header">
          <Eye size={20} />
          <h3>Theme</h3>
        </div>
        <div className="option-grid">
          {(['light', 'dark', 'auto'] as ThemeMode[]).map((mode) => (
            <button
              key={mode}
              className={`theme-option ${visual.themeMode === mode ? 'active' : ''}`}
              onClick={() => handleChange('themeMode', mode)}
            >
              {mode.charAt(0).toUpperCase() + mode.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Accent Color */}
      <div className="customization-section">
        <div className="section-header">
          <Palette size={20} />
          <h3>Accent Color</h3>
        </div>
        <div className="color-options">
          {[
            '#6366f1', // Indigo
            '#8b5cf6', // Violet
            '#ec4899', // Pink
            '#f59e0b', // Amber
            '#10b981', // Emerald
            '#06b6d4', // Cyan
            '#ef4444', // Red
            '#00ff88', // Green
          ].map((color) => (
            <button
              key={color}
              className={`color-option ${visual.accentColor === color ? 'active' : ''}`}
              style={{ backgroundColor: color }}
              onClick={() => handleChange('accentColor', color)}
              aria-label={`Select ${color}`}
            />
          ))}
        </div>
      </div>

      {/* Text Scale */}
      <div className="customization-section">
        <div className="section-header">
          <Type size={20} />
          <h3>Text Size</h3>
        </div>
        <div className="slider-control">
          <input
            type="range"
            min="0.5"
            max="2.0"
            step="0.1"
            value={visual.textScale}
            onChange={(e) => handleChange('textScale', parseFloat(e.target.value))}
          />
          <div className="slider-value">{Math.round(visual.textScale * 100)}%</div>
        </div>
        <div className="scale-preview" style={{ fontSize: `${visual.textScale * 16}px` }}>
          Sample text preview
        </div>
      </div>

      {/* UI Scale */}
      <div className="customization-section">
        <div className="section-header">
          <Layers size={20} />
          <h3>Interface Scale</h3>
        </div>
        <div className="slider-control">
          <input
            type="range"
            min="0.5"
            max="2.0"
            step="0.1"
            value={visual.uiScale}
            onChange={(e) => handleChange('uiScale', parseFloat(e.target.value))}
          />
          <div className="slider-value">{Math.round(visual.uiScale * 100)}%</div>
        </div>
      </div>

      {/* Animation Level */}
      <div className="customization-section">
        <div className="section-header">
          <Zap size={20} />
          <h3>Animations</h3>
        </div>
        <div className="option-grid">
          {(['none', 'reduced', 'normal', 'enhanced'] as AnimationLevel[]).map((level) => (
            <button
              key={level}
              className={`animation-option ${visual.animationLevel === level ? 'active' : ''}`}
              onClick={() => handleChange('animationLevel', level)}
            >
              {level.charAt(0).toUpperCase() + level.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Density */}
      <div className="customization-section">
        <div className="section-header">
          <Layers size={20} />
          <h3>Content Density</h3>
        </div>
        <div className="option-grid">
          {(['spacious', 'comfortable', 'dense'] as DensityLevel[]).map((density) => (
            <button
              key={density}
              className={`density-option ${visual.density === density ? 'active' : ''}`}
              onClick={() => handleChange('density', density)}
            >
              {density.charAt(0).toUpperCase() + density.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Accessibility Options */}
      <div className="customization-section">
        <div className="section-header">
          <Eye size={20} />
          <h3>Accessibility</h3>
        </div>
        <div className="toggle-list">
          <label className="toggle-item">
            <input
              type="checkbox"
              checked={visual.accessibility.reduceMotion}
              onChange={(e) => handleChange('accessibility.reduceMotion', e.target.checked)}
            />
            <span>Reduce Motion</span>
          </label>
          <label className="toggle-item">
            <input
              type="checkbox"
              checked={visual.accessibility.highContrast}
              onChange={(e) => handleChange('accessibility.highContrast', e.target.checked)}
            />
            <span>High Contrast</span>
          </label>
          <label className="toggle-item">
            <input
              type="checkbox"
              checked={visual.accessibility.screenReader}
              onChange={(e) => handleChange('accessibility.screenReader', e.target.checked)}
            />
            <span>Screen Reader Support</span>
          </label>
        </div>

        {/* Color Blind Mode */}
        <div className="sub-section">
          <h4>Color Blind Mode</h4>
          <select
            value={visual.accessibility.colorBlindMode}
            onChange={(e) => handleChange('accessibility.colorBlindMode', e.target.value)}
          >
            <option value="none">None</option>
            <option value="protanopia">Protanopia (Red-blind)</option>
            <option value="deuteranopia">Deuteranopia (Green-blind)</option>
            <option value="tritanopia">Tritanopia (Blue-blind)</option>
            <option value="monochromacy">Monochromacy (Total)</option>
          </select>
        </div>

        {/* Focus Indicator */}
        <div className="sub-section">
          <h4>Focus Indicator Size</h4>
          <div className="slider-control">
            <input
              type="range"
              min="1"
              max="5"
              step="1"
              value={visual.accessibility.focusIndicatorSize}
              onChange={(e) =>
                handleChange('accessibility.focusIndicatorSize', parseInt(e.target.value))
              }
            />
            <div className="slider-value">{visual.accessibility.focusIndicatorSize}px</div>
          </div>
        </div>
      </div>
    </div>
  );
};
