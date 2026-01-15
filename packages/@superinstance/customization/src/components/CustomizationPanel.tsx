/**
 * User Customization Framework - Main Customization Panel Component
 *
 * Primary UI for profile management and customization
 */

import React, { useState, useEffect } from 'react';
import { useCustomizationStore } from '../core/store';
import { ProfileManager, AdaptationEngine } from '../profiles/manager';
import { UserPersona, User, Settings, Palette, Keyboard, Eye, Workflow, Lightbulb } from 'lucide-react';

// Custom sub-components
import { ProfileSelector } from './ProfileSelector';
import { LayoutCustomizer } from './LayoutCustomizer';
import { InteractionCustomizer } from './InteractionCustomizer';
import { VisualCustomizer } from './VisualCustomizer';
import { WorkflowCustomizer } from './WorkflowCustomizer';
import { AICustomizer } from './AICustomizer';
import { LearningCustomizer } from './LearningCustomizer';
import { SuggestionPanel } from './SuggestionPanel';

export interface CustomizationPanelProps {
  className?: string;
  onProfileChange?: (profileId: string) => void;
  showSuggestions?: boolean;
}

/**
 * Customization categories
 */
const categories = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'layout', label: 'Layout', icon: Settings },
  { id: 'interaction', label: 'Interaction', icon: Keyboard },
  { id: 'visual', label: 'Visual', icon: Eye },
  { id: 'workflow', label: 'Workflow', icon: Workflow },
  { id: 'ai', label: 'AI Assistant', icon: Lightbulb },
  { id: 'learning', label: 'Learning', icon: Palette },
];

/**
 * Main Customization Panel Component
 */
export const CustomizationPanel: React.FC<CustomizationPanelProps> = ({
  className = '',
  onProfileChange,
  showSuggestions = true,
}) => {
  const [activeCategory, setActiveCategory] = useState('profile');
  const [isAdaptationEnabled, setIsAdaptationEnabled] = useState(false);

  const activeProfile = useCustomizationStore((state) => state.activeProfile);
  const suggestions = useCustomizationStore((state) => state.suggestions);
  const realTimeAdaptation = useCustomizationStore((state) => state.realTimeAdaptation);

  const adaptationEngine = new AdaptationEngine();

  useEffect(() => {
    // Initialize profile manager
    const manager = new ProfileManager();
    manager.initialize();
  }, []);

  const handleProfileChange = (profileId: string) => {
    useCustomizationStore.getState().setActiveProfile(profileId);
    onProfileChange?.(profileId);
  };

  const toggleAdaptation = () => {
    if (isAdaptationEnabled) {
      adaptationEngine.stop();
      setIsAdaptationEnabled(false);
    } else {
      adaptationEngine.start();
      setIsAdaptationEnabled(true);
    }
  };

  if (!activeProfile) {
    return (
      <div className={`customization-panel loading ${className}`}>
        <div className="loading-spinner">Loading customization options...</div>
      </div>
    );
  }

  return (
    <div className={`customization-panel ${className}`}>
      {/* Header */}
      <div className="customization-header">
        <h2>Customization</h2>
        <div className="header-actions">
          {showSuggestions && suggestions.length > 0 && (
            <button className="suggestions-badge" onClick={() => setActiveCategory('suggestions')}>
              <Lightbulb size={16} />
              {suggestions.length} Suggestions
            </button>
          )}
          <button
            className={`adaptation-toggle ${realTimeAdaptation ? 'active' : ''}`}
            onClick={toggleAdaptation}
            title="Enable/disable real-time adaptation"
          >
            <Palette size={16} />
            Auto-Adapt
          </button>
        </div>
      </div>

      {/* Category Navigation */}
      <div className="category-nav">
        {categories.map((category) => {
          const Icon = category.icon;
          return (
            <button
              key={category.id}
              className={`category-button ${activeCategory === category.id ? 'active' : ''}`}
              onClick={() => setActiveCategory(category.id)}
              title={category.label}
            >
              <Icon size={20} />
              <span>{category.label}</span>
            </button>
          );
        })}
      </div>

      {/* Content Area */}
      <div className="customization-content">
        {activeCategory === 'profile' && (
          <ProfileSelector
            profile={activeProfile}
            onProfileChange={handleProfileChange}
          />
        )}

        {activeCategory === 'layout' && (
          <LayoutCustomizer profile={activeProfile} />
        )}

        {activeCategory === 'interaction' && (
          <InteractionCustomizer profile={activeProfile} />
        )}

        {activeCategory === 'visual' && (
          <VisualCustomizer profile={activeProfile} />
        )}

        {activeCategory === 'workflow' && (
          <WorkflowCustomizer profile={activeProfile} />
        )}

        {activeCategory === 'ai' && (
          <AICustomizer profile={activeProfile} />
        )}

        {activeCategory === 'learning' && (
          <LearningCustomizer profile={activeProfile} />
        )}

        {activeCategory === 'suggestions' && showSuggestions && (
          <SuggestionPanel suggestions={suggestions} />
        )}
      </div>

      {/* Footer */}
      <div className="customization-footer">
        <div className="profile-info">
          <span className="profile-name">{activeProfile.name}</span>
          <span className="profile-persona">{activeProfile.persona}</span>
        </div>
        <div className="footer-actions">
          <button
            className="reset-button"
            onClick={() => {
              if (confirm('Reset all customizations to defaults?')) {
                useCustomizationStore.getState().resetLayout();
                useCustomizationStore.getState().resetInteraction();
                useCustomizationStore.getState().resetVisual();
                useCustomizationStore.getState().resetWorkflow();
                useCustomizationStore.getState().resetAIAssistance();
                useCustomizationStore.getState().resetLearning();
              }
            }}
          >
            Reset All
          </button>
        </div>
      </div>
    </div>
  );
};

export default CustomizationPanel;
