/**
 * Magical Loading Experience for SuperInstance.AI
 *
 * Creates engaging, delightful loading experiences with:
 * - Skeleton screens with animation
 * - Progress indicators with personality
 * - Smart preloading with visual feedback
 * - Instant feedback for all actions
 *
 * @priority 2: Magical Loading Experiences
 */

import * as React from 'react';
import { injectable, inject } from '@theia/core';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { nls } from '@theia/core/lib/common/nls';

export interface LoadingState {
  progress: number;
  stage: 'initializing' | 'loading' | 'optimizing' | 'ready';
  message: string;
  subMessage: string;
}

@injectable()
export class MagicalLoadingWidget extends ReactWidget {

  private loadingState: LoadingState = {
    progress: 0,
    stage: 'initializing',
    message: 'Initializing SuperInstance.AI...',
    subMessage: 'Preparing your coding workspace'
  };

  private animationFrame: number | null = null;
  private loadingComplete = false;

  constructor(
    @inject(PerformanceOptimizer) private performanceOptimizer: PerformanceOptimizer
  ) {
    super();
    this.id = 'magical-loading';
    this.title = nls.localize('si-performance/magical-loading', 'SuperInstance AI Loading');
    this.addClass('si-magical-loading');
    this.init();
  }

  private async init(): Promise<void> {
    // Subscribe to performance metrics
    this.performanceOptimizer.onPerformanceMetrics(metrics => {
      if (!this.loadingComplete && metrics.interactionTime > 0) {
        this.updateLoadingProgress(metrics);
      }
    });

    // Start loading animation
    this.startLoadingAnimation();
  }

  private startLoadingAnimation(): void {
    const stages: LoadingState[] = [
      {
        progress: 0,
        stage: 'initializing',
        message: '🚀 Initializing SuperInstance.AI...',
        subMessage: 'Warming up the coding engines'
      },
      {
        progress: 25,
        stage: 'loading',
        message: '✨ Loading your workspace...',
        subMessage: 'Bringing your code to life'
      },
      {
        progress: 50,
        stage: 'loading',
        message: '🎮 Preparing game environment...',
        subMessage: 'Setting up your creative space'
      },
      {
        progress: 75,
        stage: 'optimizing',
        message: '⚡ Optimizing for speed...',
        subMessage: 'Making everything lightning fast'
      },
      {
        progress: 100,
        stage: 'ready',
        message: '🎉 Ready to create!',
        subMessage: 'Start coding with AI power'
      }
    ];

    let currentStage = 0;

    const animate = () => {
      if (this.loadingComplete) return;

      const targetStage = stages.find(s => s.progress > this.loadingState.progress);
      if (targetStage && currentStage < stages.length - 1) {
        currentStage++;
        this.loadingState = { ...targetStage };
      }

      // Smooth progress animation
      if (this.loadingState.progress < 100) {
        this.loadingState.progress += Math.random() * 3 + 1;
        if (this.loadingState.progress > 100) {
          this.loadingState.progress = 100;
        }
      }

      this.update();
      this.animationFrame = requestAnimationFrame(animate);
    };

    animate();
  }

  private updateLoadingProgress(metrics: PerformanceMetrics): void {
    // Adjust loading speed based on performance
    if (metrics.interactionTime < 50) {
      // Very fast performance
      this.loadingState.progress = Math.min(100, this.loadingState.progress + 2);
    } else if (metrics.interactionTime < 100) {
      // Good performance
      this.loadingState.progress = Math.min(100, this.loadingState.progress + 1);
    }
    // Slower performance handled by normal animation

    this.update();
  }

  protected render(): React.ReactNode {
    if (this.loadingComplete) {
      return null;
    }

    return (
      <div className="si-magical-loading-container">
        <div className="loading-header">
          <div className="logo-container">
            <div className="logo-pulse">
              <span className="logo-text">SI</span>
            </div>
          </div>
          <div className="loading-messages">
            <h2 className="main-message">{this.loadingState.message}</h2>
            <p className="sub-message">{this.loadingState.subMessage}</p>
          </div>
        </div>

        <div className="progress-container">
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${this.loadingState.progress}%` }}
            />
          </div>
          <div className="progress-text">{Math.round(this.loadingState.progress)}%</div>
        </div>

        <div className="loading-features">
          <div className="feature-item">
            <div className="skeleton skeleton-button" />
            <span className="feature-label">AI Coding Assistant</span>
          </div>
          <div className="feature-item">
            <div className="skeleton skeleton-text" />
            <span className="feature-label">Game Engine Integration</span>
          </div>
          <div className="feature-item">
            <div className="skeleton skeleton-panel" />
            <span className="feature-label">Asset Generator</span>
          </div>
        </div>

        <div className="loading-tips">
          <div className="tip-item">
            <span className="tip-icon">💡</span>
            <span className="tip-text">Press Ctrl+Space for AI suggestions anywhere</span>
          </div>
          <div className="tip-item">
            <span className="tip-icon">🎮</span>
            <span className="tip-text">Use voice commands while playing</span>
          </div>
        </div>
      </div>
    );
  }

  setLoadingComplete(): void {
    this.loadingComplete = true;
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
    }
    this.dispose();
  }
}

/**
 * Enhanced Skeleton Screen Components
 */
export const SkeletonScreen: React.FC<{ type: 'text' | 'button' | 'panel' | 'image'; rows?: number }> = ({ type, rows = 1 }) => {
  const skeletons = Array.from({ length: rows }).map((_, i) => (
    <div key={i} className={`skeleton skeleton-${type}`} />
  ));

  return <div className="skeleton-container">{skeletons}</div>;
};

/**
 * Magical Progress Bar with Animation
 */
export const MagicalProgressBar: React.FC<{
  progress: number;
  label?: string;
  color?: string;
}> = ({ progress, label, color = 'primary' }) => {
  return (
    <div className="magical-progress-bar">
      <div className="progress-background">
        <div
          className={`progress-fill progress-${color}`}
          style={{
            width: `${progress}%`,
            transform: `scaleX(${progress / 100})`
          }}
        />
        <div className="progress-shine" />
      </div>
      {label && (
        <div className="progress-label">
          {label}
          <span className="progress-value">{Math.round(progress)}%</span>
        </div>
      )}
    </div>
  );
};

/**
 * Interactive Loading States
 */
export const InteractiveLoadingState: React.FC<{
  state: LoadingState;
  onAction?: () => void;
}> = ({ state, onAction }) => {
  const getStageIcon = (stage: LoadingState['stage']) => {
    switch (stage) {
      case 'initializing': return '🚀';
      case 'loading': return '✨';
      case 'optimizing': return '⚡';
      case 'ready': return '🎉';
      default: return '🎯';
    }
  };

  const getStageAnimation = (stage: LoadingState['stage']) => {
    switch (stage) {
      case 'initializing':
        return 'animate-pulse';
      case 'loading':
        return 'animate-bounce';
      case 'optimizing':
        return 'animate-ping';
      case 'ready':
        return 'animate-pulse';
      default:
        return '';
    }
  };

  return (
    <div className={`interactive-loading ${state.stage}`}>
      <div className={`stage-icon ${getStageAnimation(state.stage)}`}>
        {getStageIcon(state.stage)}
      </div>

      <div className="loading-content">
        <h2 className="loading-title">{state.message}</h2>
        <p className="loading-subtitle">{state.subMessage}</p>

        <MagicalProgressBar progress={state.progress} />

        {state.stage === 'ready' && onAction && (
          <button
            className="ready-button"
            onClick={onAction}
          >
            Start Creating
          </button>
        )}
      </div>

      {/* Floating particles for magical effect */}
      <div className="particles">
        {[...Array(6)].map((_, i) => (
          <div
            key={i}
            className="particle"
            style={{
              left: `${10 + i * 15}%`,
              animationDelay: `${i * 0.5}s`
            }}
          />
        ))}
      </div>
    </div>
  );
};

/**
 * Quick Feedback System for Instant Response
 */
export class QuickFeedbackSystem {
  private feedbackContainer: HTMLElement;
  private feedbackQueue: Array<{ element: HTMLElement; timeout: NodeJS.Timeout }> = [];

  constructor() {
    this.feedbackContainer = document.createElement('div');
    this.feedbackContainer.className = 'quick-feedback-container';
    document.body.appendChild(this.feedbackContainer);
  }

  showSuccess(message: string, duration = 2000): void {
    this.showFeedback('success', message, duration);
  }

  showError(message: string, duration = 3000): void {
    this.showFeedback('error', message, duration);
  }

  showProgress(message: string, duration?: number): void {
    this.showFeedback('progress', message, duration || 5000);
  }

  private showFeedback(type: 'success' | 'error' | 'progress', message: string, duration: number): void {
    const feedback = document.createElement('div');
    feedback.className = `quick-feedback quick-feedback-${type}`;

    const icon = type === 'success' ? '✅' : type === 'error' ? '❌' : '⏳';
    feedback.innerHTML = `
      <span class="feedback-icon">${icon}</span>
      <span class="feedback-message">${message}</span>
    `;

    this.feedbackContainer.appendChild(feedback);

    // Animate in
    setTimeout(() => {
      feedback.classList.add('show');
    }, 10);

    // Remove after duration
    const timeout = setTimeout(() => {
      feedback.classList.remove('show');
      setTimeout(() => {
        this.feedbackContainer.removeChild(feedback);
        this.feedbackQueue = this.feedbackQueue.filter(f => f.element !== feedback);
      }, 300);
    }, duration);

    this.feedbackQueue.push({ element: feedback, timeout });
  }

  clearAll(): void {
    this.feedbackQueue.forEach(({ element, timeout }) => {
      clearTimeout(timeout);
      this.feedbackContainer.removeChild(element);
    });
    this.feedbackQueue = [];
  }
}

/**
 * Component for Instant Button Feedback
 */
export const InstantButton: React.FC<{
  children: React.ReactNode;
  onClick: () => void | Promise<void>;
  loading?: boolean;
  className?: string;
}> = ({ children, onClick, loading = false, className = '' }) => {
  const [isProcessing, setIsProcessing] = React.useState(false);

  const handleClick = async () => {
    if (isProcessing || loading) return;

    setIsProcessing(true);

    try {
      const result = onClick();
      if (result instanceof Promise) {
        await result;
      }
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <button
      className={`instant-button ${className} ${isProcessing || loading ? 'processing' : ''}`}
      onClick={handleClick}
      disabled={isProcessing || loading}
    >
      <span className="button-content">
        {children}
      </span>
      {(isProcessing || loading) && (
        <span className="button-spinner" />
      )}
    </button>
  );
};

// CSS for magical loading (would be in a separate CSS file)
const style = document.createElement('style');
style.textContent = `
.si-magical-loading {
  padding: 2rem;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border-radius: 12px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
}

.loading-header {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-bottom: 2rem;
}

.logo-container {
  width: 60px;
  height: 60px;
}

.logo-pulse {
  width: 100%;
  height: 100%;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  animation: logo-pulse 2s ease-in-out infinite;
}

.logo-text {
  font-size: 24px;
  font-weight: bold;
  color: white;
}

@keyframes logo-pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.1); }
}

.progress-container {
  margin: 2rem 0;
}

.progress-track {
  width: 100%;
  height: 8px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  overflow: hidden;
  position: relative;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #00f260, #0575e6);
  border-radius: 4px;
  transition: width 0.3s ease;
  position: relative;
}

.progress-fill::after {
  content: '';
  position: absolute;
  top: 0;
  left: -100%;
  width: 100%;
  height: 100%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.4), transparent);
  animation: progress-shine 2s infinite;
}

@keyframes progress-shine {
  0% { left: -100%; }
  100% { left: 100%; }
}

.progress-text {
  text-align: center;
  margin-top: 0.5rem;
  font-size: 14px;
  opacity: 0.8;
}

.loading-features {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
  margin: 2rem 0;
}

.feature-item {
  text-align: center;
}

.skeleton {
  background: rgba(255, 255, 255, 0.2);
  border-radius: 8px;
  margin-bottom: 0.5rem;
}

.skeleton-button {
  height: 40px;
  width: 100%;
}

.skeleton-text {
  height: 20px;
  width: 80%;
}

.skeleton-panel {
  height: 100px;
  width: 100%;
}

.feature-label {
  font-size: 12px;
  opacity: 0.8;
}

.loading-tips {
  background: rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  padding: 1rem;
  margin-top: 2rem;
}

.tip-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
  font-size: 14px;
}

.tip-item:last-child {
  margin-bottom: 0;
}

.tip-icon {
  font-size: 16px;
}

.magical-progress-bar {
  position: relative;
  margin: 1rem 0;
}

.progress-background {
  width: 100%;
  height: 12px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  overflow: hidden;
  position: relative;
}

.progress-fill {
  height: 100%;
  border-radius: 6px;
  transition: transform 0.3s ease;
  background: linear-gradient(90deg, #667eea, #764ba2);
}

.progress-shine {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.3), transparent);
  animation: shine 2s infinite;
}

@keyframes shine {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(100%); }
}

.progress-label {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 0.5rem;
  font-size: 14px;
}

.progress-value {
  font-weight: bold;
}

.interactive-loading {
  position: relative;
  padding: 2rem;
  background: linear-gradient(135deg, #1e3c72 0%, #2a5298 100%);
  border-radius: 12px;
  color: white;
  overflow: hidden;
}

.stage-icon {
  font-size: 48px;
  text-align: center;
  margin-bottom: 1rem;
}

.particles {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
}

.particle {
  position: absolute;
  width: 4px;
  height: 4px;
  background: rgba(255, 255, 255, 0.6);
  border-radius: 50%;
  animation: float 3s infinite ease-in-out;
}

@keyframes float {
  0%, 100% {
    transform: translateY(0) translateX(0);
    opacity: 0;
  }
  10% { opacity: 1; }
  90% { opacity: 1; }
  50% {
    transform: translateY(-20px) translateX(10px);
  }
}

.quick-feedback-container {
  position: fixed;
  top: 20px;
  right: 20px;
  z-index: 10000;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.quick-feedback {
  padding: 12px 20px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 250px;
  transform: translateX(400px);
  transition: transform 0.3s ease;
  background: white;
  color: #333;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.quick-feedback.show {
  transform: translateX(0);
}

.quick-feedback.success {
  border-left: 4px solid #10b981;
}

.quick-feedback.error {
  border-left: 4px solid #ef4444;
}

.quick-feedback.progress {
  border-left: 4px solid #3b82f6;
}

.instant-button {
  position: relative;
  padding: 12px 24px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 600;
  transition: all 0.2s ease;
  overflow: hidden;
}

.instant-button:hover:not(.processing) {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(102, 126, 234, 0.4);
}

.instant-button.processing {
  opacity: 0.8;
  cursor: not-allowed;
}

.button-spinner {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 20px;
  height: 20px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top: 2px solid white;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  display: none;
}

.instant-button.processing .button-content {
  opacity: 0;
}

.instant-button.processing .button-spinner {
  display: block;
}

@keyframes spin {
  0% { transform: translate(-50%, -50%) rotate(0deg); }
  100% { transform: translate(-50%, -50%) rotate(360deg); }
}
`;
document.head.appendChild(style);