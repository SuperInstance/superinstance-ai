/**
 * StudyLoG.AI - Tutor Settings Component
 *
 * Settings panel for customizing the digital tutor experience,
 * including avatar, personality, and learning preferences.
 */

import * as React from 'react';
import {
  TutorWidgetState,
  TutorSettings as TutorSettingsType,
  TutorPersonality,
  TutorAvatar,
  DifficultyLevel,
  LearningDomain,
} from '../../common/TutorTypes';
import { DigitalTutorFrontendService } from './digital-tutor-frontend-service';

// ============================================================================
// Props Interface
// ============================================================================

interface TutorSettingsProps {
  service: DigitalTutorFrontendService;
  state: TutorWidgetState;
  setState: (update: Partial<TutorWidgetState>) => void;
}

// ============================================================================
// Avatar Selector Component
// ============================================================================

interface AvatarSelectorProps {
  selected: TutorAvatar;
  customUrl?: string;
  onChange: (avatar: TutorAvatar, customUrl?: string) => void;
}

const AvatarSelector: React.FC<AvatarSelectorProps> = ({ selected, customUrl, onChange }) => {
  const [showCustomInput, setShowCustomInput] = React.useState(selected === 'custom');

  const avatars: Array<{ id: TutorAvatar; icon: string; label: string }> = [
    { id: 'owl', icon: 'fa-crow', label: 'Owl' },
    { id: 'robot', icon: 'fa-robot', label: 'Robot' },
    { id: 'cat', icon: 'fa-cat', label: 'Cat' },
    { id: 'fox', icon: 'fa-dog', label: 'Fox (Dog)' },
    { id: 'none', icon: 'fa-ban', label: 'None' },
  ];

  return (
    <div className="settings-section avatar-section">
      <h3>Choose Your Tutor Avatar</h3>
      <p className="section-description">Select a mascot to guide your learning journey</p>

      <div className="avatar-grid">
        {avatars.map((avatar) => (
          <button
            key={avatar.id}
            className={`avatar-option ${selected === avatar.id ? 'selected' : ''}`}
            onClick={() => {
              onChange(avatar.id);
              setShowCustomInput(false);
            }}
          >
            <i className={`fas ${avatar.icon}`} />
            <span>{avatar.label}</span>
            {selected === avatar.id && (
              <i className="fas fa-check check-badge" />
            )}
          </button>
        ))}

        <button
          className={`avatar-option ${selected === 'custom' ? 'selected' : ''}`}
          onClick={() => {
            onChange('custom');
            setShowCustomInput(true);
          }}
        >
          <i className="fas fa-image" />
          <span>Custom</span>
          {selected === 'custom' && (
            <i className="fas fa-check check-badge" />
          )}
        </button>
      </div>

      {showCustomInput && (
        <div className="custom-avatar-input">
          <label>Enter image URL:</label>
          <input
            type="text"
            placeholder="https://example.com/avatar.png"
            defaultValue={customUrl}
            onChange={(e) => onChange('custom', e.target.value)}
          />
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Personality Selector Component
// ============================================================================

interface PersonalitySelectorProps {
  selected: TutorPersonality;
  onChange: (personality: TutorPersonality) => void;
}

const PersonalitySelector: React.FC<PersonalitySelectorProps> = ({ selected, onChange }) => {
  const personalities: Array<{
    id: TutorPersonality;
    icon: string;
    label: string;
    description: string;
  }> = [
    {
      id: 'friendly',
      icon: 'fa-smile',
      label: 'Friendly',
      description: 'Warm and approachable, like a supportive friend',
    },
    {
      id: 'professional',
      icon: 'fa-user-tie',
      label: 'Professional',
      description: 'Formal and precise, focused on learning outcomes',
    },
    {
      id: 'encouraging',
      icon: 'fa-heart',
      label: 'Encouraging',
      description: 'Motivating and positive, celebrates your progress',
    },
    {
      id: 'concise',
      icon: 'fa-bolt',
      label: 'Concise',
      description: 'Brief and to the point, minimal fluff',
    },
    {
      id: 'detailed',
      icon: 'fa-book',
      label: 'Detailed',
      description: 'Thorough explanations, covers all angles',
    },
    {
      id: 'playful',
      icon: 'fa-gamepad',
      label: 'Playful',
      description: 'Fun and casual, learning through gamification',
    },
  ];

  return (
    <div className="settings-section personality-section">
      <h3>Tutor Personality</h3>
      <p className="section-description">How should your tutor communicate?</p>

      <div className="personality-grid">
        {personalities.map((personality) => (
          <button
            key={personality.id}
            className={`personality-option ${selected === personality.id ? 'selected' : ''}`}
            onClick={() => onChange(personality.id)}
          >
            <i className={`fas ${personality.icon}`} />
            <div className="personality-info">
              <span className="personality-label">{personality.label}</span>
              <span className="personality-description">{personality.description}</span>
            </div>
            {selected === personality.id && (
              <i className="fas fa-check check-badge" />
            )}
          </button>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// Learning Preferences Component
// ============================================================================

interface LearningPreferencesProps {
  settings: TutorSettingsType;
  onChange: (updates: Partial<TutorSettingsType>) => void;
}

const LearningPreferences: React.FC<LearningPreferencesProps> = ({ settings, onChange }) => {
  return (
    <div className="settings-section preferences-section">
      <h3>Learning Preferences</h3>

      <div className="preference-row">
        <div className="preference-info">
          <label>Explanation Detail Level</label>
          <span className="preference-description">How detailed should explanations be?</span>
        </div>
        <select
          value={settings.detailLevel}
          onChange={(e) => onChange({ detailLevel: e.target.value as DifficultyLevel })}
          className="preference-select"
        >
          <option value="beginner">Beginner - Detailed with examples</option>
          <option value="intermediate">Intermediate - Balanced</option>
          <option value="advanced">Advanced - Concise</option>
        </select>
      </div>

      <div className="preference-row">
        <div className="preference-info">
          <label>Daily Learning Goal</label>
          <span className="preference-description">Target minutes per day</span>
        </div>
        <div className="goal-options">
          {[15, 30, 45, 60].map((minutes) => (
            <button
              key={minutes}
              className={`goal-option ${settings.dailyTimeGoal === minutes ? 'selected' : ''}`}
              onClick={() => onChange({ dailyTimeGoal: minutes })}
            >
              {minutes}m
            </button>
          ))}
        </div>
      </div>

      <div className="preference-row toggle-row">
        <div className="preference-info">
          <label>Show Inline Annotations</label>
          <span className="preference-description">Display helpful hints in code</span>
        </div>
        <button
          className={`toggle-switch ${settings.showAnnotations ? 'on' : 'off'}`}
          onClick={() => onChange({ showAnnotations: !settings.showAnnotations })}
        >
          <div className="toggle-slider" />
        </button>
      </div>

      <div className="preference-row toggle-row">
        <div className="preference-info">
          <label>Auto-Suggest Improvements</label>
          <span className="preference-description">Automatically suggest code improvements</span>
        </div>
        <button
          className={`toggle-switch ${settings.autoSuggest ? 'on' : 'off'}`}
          onClick={() => onChange({ autoSuggest: !settings.autoSuggest })}
        >
          <div className="toggle-slider" />
        </button>
      </div>

      <div className="preference-row toggle-row">
        <div className="preference-info">
          <label>Show Quiz Hints</label>
          <span className="preference-description">Display hints during quizzes</span>
        </div>
        <button
          className={`toggle-switch ${settings.showHints ? 'on' : 'off'}`}
          onClick={() => onChange({ showHints: !settings.showHints })}
        >
          <div className="toggle-slider" />
        </button>
      </div>

      <div className="preference-row">
        <div className="preference-info">
          <label>Maximum Suggestions</label>
          <span className="preference-description">Limit code suggestions</span>
        </div>
        <input
          type="range"
          min="1"
          max="10"
          value={settings.maxSuggestions}
          onChange={(e) => onChange({ maxSuggestions: parseInt(e.target.value) })}
          className="preference-slider"
        />
        <span className="slider-value">{settings.maxSuggestions}</span>
      </div>
    </div>
  );
};

// ============================================================================
// Domain Preferences Component
// ============================================================================

interface DomainPreferencesProps {
  selected: LearningDomain[];
  onChange: (domains: LearningDomain[]) => void;
}

const DomainPreferences: React.FC<DomainPreferencesProps> = ({ selected, onChange }) => {
  const domains: Array<{ id: LearningDomain; label: string; icon: string; color: string }> = [
    { id: 'programming', label: 'Programming', icon: 'fa-code', color: '#3b82f6' },
    { id: 'algorithms', label: 'Algorithms', icon: 'fa-sitemap', color: '#8b5cf6' },
    { id: 'ai-ml', label: 'AI/ML', icon: 'fa-brain', color: '#ec4899' },
    { id: 'web-dev', label: 'Web Dev', icon: 'fa-globe', color: '#10b981' },
    { id: 'game-dev', label: 'Game Dev', icon: 'fa-gamepad', color: '#f59e0b' },
    { id: 'database', label: 'Database', icon: 'fa-database', color: '#6366f1' },
    { id: 'devops', label: 'DevOps', icon: 'fa-server', color: '#14b8a6' },
    { id: 'godot', label: 'Godot', icon: 'fa-cube', color: '#4ade80' },
  ];

  const toggleDomain = (domainId: LearningDomain) => {
    if (selected.includes(domainId)) {
      onChange(selected.filter((d) => d !== domainId));
    } else {
      onChange([...selected, domainId]);
    }
  };

  return (
    <div className="settings-section domains-section">
      <h3>Learning Domains</h3>
      <p className="section-description">Select topics you're interested in</p>

      <div className="domains-grid">
        {domains.map((domain) => (
          <button
            key={domain.id}
            className={`domain-chip ${selected.includes(domain.id) ? 'selected' : ''}`}
            onClick={() => toggleDomain(domain.id)}
            style={{ '--chip-color': domain.color } as React.CSSProperties}
          >
            <i className={`fas ${domain.icon}`} />
            <span>{domain.label}</span>
            {selected.includes(domain.id) && (
              <i className="fas fa-check check-icon" />
            )}
          </button>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// Notification Settings Component
// ============================================================================

interface NotificationSettingsProps {
  notifications: TutorSettingsType['notifications'];
  onChange: (notifications: Partial<TutorSettingsType['notifications']>) => void;
}

const NotificationSettings: React.FC<NotificationSettingsProps> = ({ notifications, onChange }) => {
  return (
    <div className="settings-section notifications-section">
      <h3>Notifications</h3>

      {[
        { key: 'newContent', label: 'New Content', description: 'Get notified about new tutorials' },
        { key: 'progressUpdates', label: 'Progress Updates', description: 'Weekly progress summaries' },
        { key: 'streakReminders', label: 'Streak Reminders', description: 'Don\'t break your streak!' },
        { key: 'dailyChallenge', label: 'Daily Challenge', description: 'New daily challenge available' },
      ].map(({ key, label, description }) => (
        <div key={key} className="preference-row toggle-row">
          <div className="preference-info">
            <label>{label}</label>
            <span className="preference-description">{description}</span>
          </div>
          <button
            className={`toggle-switch ${notifications[key as keyof typeof notifications] ? 'on' : 'off'}`}
            onClick={() => onChange({ [key]: !notifications[key as keyof typeof notifications] })}
          >
            <div className="toggle-slider" />
          </button>
        </div>
      ))}
    </div>
  );
};

// ============================================================================
// Main Settings Component
// ============================================================================

export const TutorSettings: React.FC<TutorSettingsProps> = ({
  service,
  state,
  setState,
}) => {
  const [settings, setSettings] = React.useState<TutorSettingsType>(
    state.settings || {
      userId: state.userId,
      personality: 'friendly',
      avatar: 'owl',
      detailLevel: 'intermediate',
      showAnnotations: true,
      autoSuggest: true,
      showHints: true,
      maxSuggestions: 5,
      voiceEnabled: false,
      notifications: {
        newContent: true,
        progressUpdates: true,
        streakReminders: true,
        dailyChallenge: true,
      },
      goals: [],
      preferredDomains: ['programming'],
      dailyTimeGoal: 30,
    }
  );
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);

  const handleSaveSettings = async () => {
    setSaving(true);
    setSaved(false);

    try {
      await service.updateSettings(settings);
      await new Promise((resolve) => setTimeout(resolve, 500));
      setState({ settings });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (error) {
      setState({ error: 'Failed to save settings' });
    } finally {
      setSaving(false);
    }
  };

  const handleResetSettings = async () => {
    const defaultSettings = {
      userId: state.userId,
      personality: 'friendly' as const,
      avatar: 'owl' as const,
      detailLevel: 'intermediate' as const,
      showAnnotations: true,
      autoSuggest: true,
      showHints: true,
      maxSuggestions: 5,
      voiceEnabled: false,
      notifications: {
        newContent: true,
        progressUpdates: true,
        streakReminders: true,
        dailyChallenge: true,
      },
      goals: [],
      preferredDomains: ['programming'],
      dailyTimeGoal: 30,
    };

    setSettings(defaultSettings);
  };

  return (
    <div className="tutor-settings">
      <div className="settings-header">
        <i className="fas fa-cog" />
        <h2>Tutor Settings</h2>
        <p>Customize your learning experience</p>
      </div>

      <div className="settings-content">
        <AvatarSelector
          selected={settings.avatar}
          customUrl={settings.customAvatar}
          onChange={(avatar, customUrl) =>
            setSettings({ ...settings, avatar, customAvatar: customUrl })
          }
        />

        <PersonalitySelector
          selected={settings.personality}
          onChange={(personality) => setSettings({ ...settings, personality })}
        />

        <LearningPreferences
          settings={settings}
          onChange={(updates) => setSettings({ ...settings, ...updates })}
        />

        <DomainPreferences
          selected={settings.preferredDomains}
          onChange={(domains) => setSettings({ ...settings, preferredDomains: domains })}
        />

        <NotificationSettings
          notifications={settings.notifications}
          onChange={(updates) =>
            setSettings({ ...settings, notifications: { ...settings.notifications, ...updates } })
          }
        />
      </div>

      <div className="settings-footer">
        <button className="reset-btn" onClick={handleResetSettings}>
          <i className="fas fa-undo" />
          Reset to Defaults
        </button>

        <button
          className="save-btn"
          onClick={handleSaveSettings}
          disabled={saving}
        >
          {saving ? (
            <>
              <i className="fas fa-spinner fa-spin" />
              Saving...
            </>
          ) : saved ? (
            <>
              <i className="fas fa-check" />
              Saved!
            </>
          ) : (
            <>
              <i className="fas fa-save" />
              Save Settings
            </>
          )}
        </button>
      </div>
    </div>
  );
};
