/**
 * User Customization Framework - Learning Preferences Customizer
 */

import React, { useState } from 'react';
import { useCustomizationStore } from '../core/store';
import { LearningStyle, TutorialFrequency, ChallengeLevel } from '../core/types';
import { GraduationCap, BookOpen, Target, Trophy } from 'lucide-react';

export interface LearningCustomizerProps {
  profile: any;
}

export const LearningCustomizer: React.FC<LearningCustomizerProps> = ({ profile }) => {
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newGoalDescription, setNewGoalDescription] = useState('');

  const updateLearning = useCustomizationStore((state) => state.updateLearning);

  const learning = profile.learning;

  const handleChange = (path: string, value: any) => {
    const updates: any = {};
    const keys = path.split('.');
    let current = updates;
    for (let i = 0; i < keys.length - 1; i++) {
      current[keys[i]] = {};
      current = current[keys[i]];
    }
    current[keys[keys.length - 1]] = value;

    updateLearning(updates);
  };

  const handleAddGoal = () => {
    if (newGoalTitle.trim()) {
      const newGoal = {
        id: `goal-${Date.now()}`,
        title: newGoalTitle,
        description: newGoalDescription,
        progress: 0,
        active: true,
      };
      handleChange('goals', [...learning.goals, newGoal]);
      setNewGoalTitle('');
      setNewGoalDescription('');
      setShowGoalForm(false);
    }
  };

  const handleToggleGoal = (goalId: string) => {
    const updatedGoals = learning.goals.map((goal: any) =>
      goal.id === goalId ? { ...goal, active: !goal.active } : goal
    );
    handleChange('goals', updatedGoals);
  };

  const handleDeleteGoal = (goalId: string) => {
    const updatedGoals = learning.goals.filter((goal: any) => goal.id !== goalId);
    handleChange('goals', updatedGoals);
  };

  const learningStyles = [
    { id: LearningStyle.VISUAL, label: 'Visual', icon: '👁️' },
    { id: LearningStyle.TEXTUAL, label: 'Textual', icon: '📖' },
    { id: LearningStyle.HANDS_ON, label: 'Hands-On', icon: '🔧' },
    { id: LearningStyle.MIXED, label: 'Mixed', icon: '🎯' },
  ];

  const tutorialFrequencies = [
    { id: TutorialFrequency.NEVER, label: 'Never' },
    { id: TutorialFrequency.RARELY, label: 'Rarely' },
    { id: TutorialFrequency.SOMETIMES, label: 'Sometimes' },
    { id: TutorialFrequency.OFTEN, label: 'Often' },
    { id: TutorialFrequency.ALWAYS, label: 'Always' },
  ];

  const challengeLevels = [
    { id: ChallengeLevel.RELAXED, label: 'Relaxed', color: '#10b981' },
    { id: ChallengeLevel.BALANCED, label: 'Balanced', color: '#f59e0b' },
    { id: ChallengeLevel.CHALLENGING, label: 'Challenging', color: '#f97316' },
    { id: ChallengeLevel.EXPERT, label: 'Expert', color: '#ef4444' },
  ];

  return (
    <div className="learning-customizer">
      {/* Learning Style */}
      <div className="customization-section">
        <div className="section-header">
          <BookOpen size={20} />
          <h3>Learning Style</h3>
        </div>
        <div className="learning-styles">
          {learningStyles.map((style) => (
            <button
              key={style.id}
              className={`learning-style ${learning.style === style.id ? 'active' : ''}`}
              onClick={() => handleChange('style', style.id)}
            >
              <span className="style-icon">{style.icon}</span>
              <span className="style-label">{style.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Tutorial Frequency */}
      <div className="customization-section">
        <div className="section-header">
          <GraduationCap size={20} />
          <h3>Tutorial Frequency</h3>
        </div>
        <div className="tutorial-frequencies">
          {tutorialFrequencies.map((freq) => (
            <button
              key={freq.id}
              className={`tutorial-frequency ${learning.tutorialFrequency === freq.id ? 'active' : ''}`}
              onClick={() => handleChange('tutorialFrequency', freq.id)}
            >
              {freq.label}
            </button>
          ))}
        </div>
      </div>

      {/* Challenge Level */}
      <div className="customization-section">
        <div className="section-header">
          <Target size={20} />
          <h3>Challenge Level</h3>
        </div>
        <div className="challenge-levels">
          {challengeLevels.map((level) => (
            <button
              key={level.id}
              className={`challenge-level ${learning.challengeLevel === level.id ? 'active' : ''}`}
              onClick={() => handleChange('challengeLevel', level.id)}
              style={{ borderColor: level.color }}
            >
              {level.label}
            </button>
          ))}
        </div>
      </div>

      {/* Hint Aggressiveness */}
      <div className="customization-section">
        <div className="section-header">
          <h3>Hint Aggressiveness</h3>
        </div>
        <div className="slider-control">
          <input
            type="range"
            min="0"
            max="100"
            step="5"
            value={learning.hintAggressiveness}
            onChange={(e) => handleChange('hintAggressiveness', parseInt(e.target.value))}
          />
          <div className="slider-value">{learning.hintAggressiveness}%</div>
        </div>
      </div>

      {/* Features */}
      <div className="customization-section">
        <div className="section-header">
          <h3>Features</h3>
        </div>

        <div className="toggle-list">
          <label className="toggle-item">
            <input
              type="checkbox"
              checked={learning.progressTracking}
              onChange={(e) => handleChange('progressTracking', e.target.checked)}
            />
            <span>Track Progress</span>
          </label>

          <label className="toggle-item">
            <input
              type="checkbox"
              checked={learning.achievementNotifications}
              onChange={(e) => handleChange('achievementNotifications', e.target.checked)}
            />
            <span>Achievement Notifications</span>
          </label>
        </div>
      </div>

      {/* Learning Goals */}
      <div className="customization-section">
        <div className="section-header">
          <Trophy size={20} />
          <h3>Learning Goals</h3>
        </div>

        <div className="goals-list">
          {learning.goals.map((goal: any) => (
            <div key={goal.id} className={`goal-item ${goal.active ? 'active' : ''}`}>
              <div className="goal-header">
                <h4>{goal.title}</h4>
                <div className="goal-actions">
                  <button
                    className="icon-button"
                    onClick={() => handleToggleGoal(goal.id)}
                    title={goal.active ? 'Deactivate' : 'Activate'}
                  >
                    {goal.active ? '⏸️' : '▶️'}
                  </button>
                  <button
                    className="icon-button danger"
                    onClick={() => handleDeleteGoal(goal.id)}
                    title="Delete goal"
                  >
                    🗑️
                  </button>
                </div>
              </div>
              {goal.description && <p className="goal-description">{goal.description}</p>}
              <div className="goal-progress">
                <div className="progress-bar">
                  <div className="progress-fill" style={{ width: `${goal.progress}%` }} />
                </div>
                <span className="progress-text">{goal.progress}%</span>
              </div>
            </div>
          ))}
        </div>

        <button className="add-goal-button" onClick={() => setShowGoalForm(true)}>
          + Add Learning Goal
        </button>

        {showGoalForm && (
          <div className="goal-form-overlay" onClick={() => setShowGoalForm(false)}>
            <div className="goal-form" onClick={(e) => e.stopPropagation()}>
              <h3>New Learning Goal</h3>
              <input
                type="text"
                placeholder="Goal title"
                value={newGoalTitle}
                onChange={(e) => setNewGoalTitle(e.target.value)}
                autoFocus
              />
              <textarea
                placeholder="Description (optional)"
                value={newGoalDescription}
                onChange={(e) => setNewGoalDescription(e.target.value)}
              />
              <div className="form-actions">
                <button className="secondary" onClick={() => setShowGoalForm(false)}>
                  Cancel
                </button>
                <button className="primary" onClick={handleAddGoal} disabled={!newGoalTitle.trim()}>
                  Add Goal
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Reset Button */}
      <div className="customization-section">
        <button
          className="reset-button"
          onClick={() => useCustomizationStore.getState().resetLearning()}
        >
          Reset Learning Preferences
        </button>
      </div>
    </div>
  );
};
