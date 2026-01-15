/**
 * User Customization Framework - Suggestion Panel Component
 *
 * Displays adaptation suggestions from the AI engine
 */

import React from 'react';
import { useCustomizationStore } from '../core/store';
import { AdaptationSuggestion, SuggestionType } from '../core/types';
import { Lightbulb, X, Check, Sparkles } from 'lucide-react';

export interface SuggestionPanelProps {
  suggestions: AdaptationSuggestion[];
}

/**
 * Get suggestion icon and color
 */
function getSuggestionMeta(type: SuggestionType) {
  const meta = {
    [SuggestionType.LAYOUT]: { icon: '📐', color: '#6366f1', label: 'Layout' },
    [SuggestionType.INTERACTION]: { icon: '🖱️', color: '#8b5cf6', label: 'Interaction' },
    [SuggestionType.VISUAL]: { icon: '👁️', color: '#ec4899', label: 'Visual' },
    [SuggestionType.WORKFLOW]: { icon: '⚙️', color: '#f59e0b', label: 'Workflow' },
    [SuggestionType.AI_ASSISTANCE]: { icon: '🤖', color: '#10b981', label: 'AI Assistance' },
    [SuggestionType.LEARNING]: { icon: '📚', color: '#06b6d4', label: 'Learning' },
  };
  return meta[type] || { icon: '💡', color: '#64748b', label: 'Suggestion' };
}

/**
 * Suggestion Card Component
 */
interface SuggestionCardProps {
  suggestion: AdaptationSuggestion;
  onApply: () => void;
  onDismiss: () => void;
}

const SuggestionCard: React.FC<SuggestionCardProps> = ({ suggestion, onApply, onDismiss }) => {
  const meta = getSuggestionMeta(suggestion.type);

  return (
    <div className="suggestion-card">
      <div className="suggestion-header" style={{ borderColor: meta.color }}>
        <div className="suggestion-type">
          <span className="type-icon">{meta.icon}</span>
          <span className="type-label">{meta.label}</span>
        </div>
        <div className="confidence-badge">
          <Sparkles size={14} />
          {Math.round(suggestion.confidence * 100)}%
        </div>
      </div>

      <div className="suggestion-body">
        <h3>{suggestion.title}</h3>
        <p className="suggestion-description">{suggestion.description}</p>

        <div className="suggestion-reason">
          <Lightbulb size={14} />
          <span>{suggestion.reason}</span>
        </div>
      </div>

      <div className="suggestion-actions">
        <button className="dismiss-button" onClick={onDismiss}>
          Dismiss
        </button>
        <button className="apply-button" onClick={onApply} style={{ backgroundColor: meta.color }}>
          <Check size={16} />
          Apply
        </button>
      </div>
    </div>
  );
};

/**
 * Suggestion Panel Component
 */
export const SuggestionPanel: React.FC<SuggestionPanelProps> = ({ suggestions }) => {
  const applySuggestion = useCustomizationStore((state) => state.applySuggestion);
  const dismissSuggestion = useCustomizationStore((state) => state.dismissSuggestion);

  if (suggestions.length === 0) {
    return (
      <div className="suggestion-panel empty">
        <div className="empty-state">
          <Lightbulb size={48} className="empty-icon" />
          <h3>No Suggestions Yet</h3>
          <p>
            Enable Auto-Adapt to receive personalized suggestions based on your usage patterns.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="suggestion-panel">
      <div className="suggestions-header">
        <h2>Adaptation Suggestions</h2>
        <p className="suggestions-count">{suggestions.length} suggestion(s)</p>
      </div>

      <div className="suggestions-list">
        {suggestions.map((suggestion) => (
          <SuggestionCard
            key={suggestion.id}
            suggestion={suggestion}
            onApply={() => applySuggestion(suggestion.id)}
            onDismiss={() => dismissSuggestion(suggestion.id)}
          />
        ))}
      </div>

      <div className="suggestions-footer">
        <p className="footer-text">
          These suggestions are based on your usage patterns. Apply them to optimize your experience.
        </p>
      </div>
    </div>
  );
};
