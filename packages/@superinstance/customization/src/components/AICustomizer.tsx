/**
 * User Customization Framework - AI Assistance Customizer
 */

import React from 'react';
import { useCustomizationStore } from '../core/store';
import { AssistanceLevel, ExplanationVerbosity } from '../core/types';
import { Lightbulb, Zap, Brain, MessageSquare } from 'lucide-react';

export interface AICustomizerProps {
  profile: any;
}

export const AICustomizer: React.FC<AICustomizerProps> = ({ profile }) => {
  const updateAIAssistance = useCustomizationStore((state) => state.updateAIAssistance);

  const aiAssistance = profile.aiAssistance;

  const handleChange = (path: string, value: any) => {
    const updates: any = {};
    const keys = path.split('.');
    let current = updates;
    for (let i = 0; i < keys.length - 1; i++) {
      current[keys[i]] = {};
      current = current[keys[i]];
    }
    current[keys[keys.length - 1]] = value;

    updateAIAssistance(updates);
  };

  const assistanceLevels = [
    { id: AssistanceLevel.GUIDED, label: 'Guided', description: 'Step-by-step guidance' },
    { id: AssistanceLevel.SUGGESTIONS, label: 'Suggestions', description: 'Hints and tips' },
    { id: AssistanceLevel.MINIMAL, label: 'Minimal', description: 'Limited intervention' },
    { id: AssistanceLevel.ON_DEMAND, label: 'On Demand', description: 'Only when requested' },
  ];

  const verbosityLevels = [
    { id: ExplanationVerbosity.CONCISE, label: 'Concise' },
    { id: ExplanationVerbosity.STANDARD, label: 'Standard' },
    { id: ExplanationVerbosity.DETAILED, label: 'Detailed' },
    { id: ExplanationVerbosity.COMPREHENSIVE, label: 'Comprehensive' },
  ];

  return (
    <div className="ai-customizer">
      {/* Assistance Level */}
      <div className="customization-section">
        <div className="section-header">
          <Brain size={20} />
          <h3>Assistance Level</h3>
        </div>
        <div className="assistance-levels">
          {assistanceLevels.map((level) => (
            <button
              key={level.id}
              className={`assistance-level ${aiAssistance.level === level.id ? 'active' : ''}`}
              onClick={() => handleChange('level', level.id)}
            >
              <div className="level-label">{level.label}</div>
              <div className="level-description">{level.description}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Features */}
      <div className="customization-section">
        <div className="section-header">
          <Zap size={20} />
          <h3>AI Features</h3>
        </div>

        <div className="toggle-list">
          <label className="toggle-item">
            <input
              type="checkbox"
              checked={aiAssistance.autocomplete}
              onChange={(e) => handleChange('autocomplete', e.target.checked)}
            />
            <div className="toggle-content">
              <span className="toggle-label">Autocomplete</span>
              <span className="toggle-description">AI-powered code and text completion</span>
            </div>
          </label>

          <label className="toggle-item">
            <input
              type="checkbox"
              checked={aiAssistance.suggestions}
              onChange={(e) => handleChange('suggestions', e.target.checked)}
            />
            <div className="toggle-content">
              <span className="toggle-label">Suggestions</span>
              <span className="toggle-description">Context-aware suggestions and tips</span>
            </div>
          </label>

          <label className="toggle-item">
            <input
              type="checkbox"
              checked={aiAssistance.proactive}
              onChange={(e) => handleChange('proactive', e.target.checked)}
            />
            <div className="toggle-content">
              <span className="toggle-label">Proactive Assistance</span>
              <span className="toggle-description">AI offers help before you ask</span>
            </div>
          </label>

          <label className="toggle-item">
            <input
              type="checkbox"
              checked={aiAssistance.learning}
              onChange={(e) => handleChange('learning', e.target.checked)}
            />
            <div className="toggle-content">
              <span className="toggle-label">Learn from Behavior</span>
              <span className="toggle-description">AI adapts to your preferences</span>
            </div>
          </label>
        </div>
      </div>

      {/* Hint Aggressiveness */}
      <div className="customization-section">
        <div className="section-header">
          <Lightbulb size={20} />
          <h3>Hint Aggressiveness</h3>
        </div>
        <div className="slider-control">
          <input
            type="range"
            min="0"
            max="100"
            step="5"
            value={aiAssistance.hintAggressiveness}
            onChange={(e) => handleChange('hintAggressiveness', parseInt(e.target.value))}
          />
          <div className="slider-value">{aiAssistance.hintAggressiveness}%</div>
        </div>
        <div className="hint-labels">
          <span>Rare</span>
          <span>Frequent</span>
        </div>
      </div>

      {/* Explanation Verbosity */}
      <div className="customization-section">
        <div className="section-header">
          <MessageSquare size={20} />
          <h3>Explanation Detail</h3>
        </div>
        <div className="verbosity-options">
          {verbosityLevels.map((level) => (
            <button
              key={level.id}
              className={`verbosity-option ${aiAssistance.explanationVerbosity === level.id ? 'active' : ''}`}
              onClick={() => handleChange('explanationVerbosity', level.id)}
            >
              {level.label}
            </button>
          ))}
        </div>
      </div>

      {/* Reset Button */}
      <div className="customization-section">
        <button
          className="reset-button"
          onClick={() => useCustomizationStore.getState().resetAIAssistance()}
        >
          Reset AI Assistance to Default
        </button>
      </div>
    </div>
  );
};
