/**
 * Student Widget
 *
 * Main student experience widget providing engaging interface
 * for building robots, tracking progress, and celebrating achievements.
 */

import * as React from 'react';
import { injectable, inject, postConstruct } from 'inversify';
import { Widget } from '@theia/core/lib/browser/widget';
import { Message } from '@theia/core/lib/browser/message';
import { getCelebrationEngine } from '@superinstance/student-experience';
import { StudentStore } from './student-store';

@injectable()
export class StudentWidget extends Widget {
  static readonly ID = 'student-experience-widget';
  static readonly LABEL = 'Student Experience';

  @inject(StudentStore)
  protected readonly store: StudentStore;

  protected renderInterval?: NodeJS.Timeout;

  @postConstruct()
  protected override init(): void {
    super.init();
    this.id = StudentWidget.ID;
    this.title.label = StudentWidget.LABEL;
    this.title.caption = StudentWidget.LABEL;
    this.title.iconClass = 'fa fa-graduation-cap';
    this.toDispose.push(this.store.onDidChange(() => this.update()));
    this.update();
  }

  protected override onAfterShow(message: Message): void {
    super.onAfterShow(message);
    this.render();
  }

  protected override onBeforeHide(message: Message): void {
    super.onBeforeHide(message);
    if (this.renderInterval) {
      clearInterval(this.renderInterval);
      this.renderInterval = undefined;
    }
  }

  protected render(): void {
    if (!this.isAttached) {
      return;
    }

    const state = this.store.getState();
    const node = this.node;

    node.innerHTML = '';

    const root = document.createElement('div');
    root.className = 'student-experience-container';
    node.appendChild(root);

    // Render the main student interface
    const container = React.createElement('div', { className: 'student-interface' },
      this.renderWelcome(state),
      this.renderProgress(state),
      this.renderAchievements(state),
      this.renderChallenges(state),
    );

    // Use a simple render approach
    ReactDOM.render(container, root);
  }

  protected renderWelcome(state: StudentState): React.ReactNode {
    if (state.onboardingCompleted) {
      return null;
    }

    return React.createElement('div', { className: 'welcome-section' },
      React.createElement('h2', null, 'Welcome to SuperInstance.AI!'),
      React.createElement('p', null, 'Let\'s build your first robot in 60 seconds!'),
      React.createElement('button', {
        className: 'start-button',
        onClick: () => this.startOnboarding(),
      }, 'Start Building!'),
    );
  }

  protected renderProgress(state: StudentState): React.ReactNode {
    const progress = state.progress;
    const percentage = Math.round((progress.completedChallenges / progress.totalChallenges) * 100);

    return React.createElement('div', { className: 'progress-section' },
      React.createElement('h3', null, 'Your Progress'),
      React.createElement('div', { className: 'progress-bar' },
        React.createElement('div', {
          className: 'progress-fill',
          style: { width: `${percentage}%` },
        }),
      ),
      React.createElement('p', null,
        `${progress.completedChallenges} of ${progress.totalChallenges} challenges completed`,
      ),
      React.createElement('div', { className: 'stats' },
        React.createElement('div', { className: 'stat' },
          React.createElement('span', { className: 'stat-value' }, state.achievements.length.toString()),
          React.createElement('span', { className: 'stat-label' }, 'Achievements'),
        ),
        React.createElement('div', { className: 'stat' },
          React.createElement('span', { className: 'stat-value' }, state.robotsBuilt.toString()),
          React.createElement('span', { className: 'stat-label' }, 'Robots Built'),
        ),
      ),
    );
  }

  protected renderAchievements(state: StudentState): React.ReactNode {
    const recentAchievements = state.achievements.slice(-3).reverse();

    return React.createElement('div', { className: 'achievements-section' },
      React.createElement('h3', null, 'Recent Achievements'),
      recentAchievements.length > 0
        ? React.createElement('div', { className: 'achievement-list' },
            recentAchievements.map((achievement) =>
              React.createElement('div', { key: achievement.id, className: 'achievement-item' },
                React.createElement('span', { className: 'achievement-icon' }, achievement.icon),
                React.createElement('div', { className: 'achievement-info' },
                  React.createElement('div', { className: 'achievement-name' }, achievement.name),
                  React.createElement('div', { className: 'achievement-description' }, achievement.description),
                ),
              ),
            ),
          )
        : React.createElement('p', { className: 'no-achievements' }, 'Complete challenges to earn achievements!'),
    );
  }

  protected renderChallenges(state: StudentState): React.ReactNode {
    const currentChallenges = state.availableChallenges.slice(0, 3);

    return React.createElement('div', { className: 'challenges-section' },
      React.createElement('h3', null, 'Challenges'),
      React.createElement('div', { className: 'challenge-list' },
        currentChallenges.map((challenge) =>
          React.createElement('div', { key: challenge.id, className: 'challenge-item' },
            React.createElement('div', { className: 'challenge-info' },
              React.createElement('h4', null, challenge.name),
              React.createElement('p', null, challenge.description),
              React.createElement('div', { className: 'challenge-meta' },
                React.createElement('span', { className: 'difficulty ' + challenge.difficulty }, challenge.difficulty),
                React.createElement('span', { className: 'points' }, `${challenge.points} points`),
              ),
            ),
            React.createElement('button', {
              className: 'start-challenge-button',
              onClick: () => this.startChallenge(challenge.id),
            }, 'Start'),
          ),
        ),
      ),
    );
  }

  protected startOnboarding(): void {
    // Trigger onboarding flow
    const event = new CustomEvent('start-onboarding');
    window.dispatchEvent(event);
  }

  protected startChallenge(challengeId: string): void {
    // Trigger challenge start
    const event = new CustomEvent('start-challenge', {
      detail: { challengeId },
    });
    window.dispatchEvent(event);
  }

  protected update(): void {
    this.render();
  }
}

/**
 * Student state interface
 */
interface StudentState {
  onboardingCompleted: boolean;
  progress: {
    completedChallenges: number;
    totalChallenges: number;
    level: number;
    experiencePoints: number;
  };
  achievements: Array<{
    id: string;
    name: string;
    description: string;
    icon: string;
    unlockedAt: Date;
  }>;
  robotsBuilt: number;
  availableChallenges: Array<{
    id: string;
    name: string;
    description: string;
    difficulty: string;
    points: number;
  }>;
}

// Import ReactDOM for rendering
import * as ReactDOM from 'react-dom';
