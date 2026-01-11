/**
 * StudyLoG.AI - G-Assist Visual Feedback Component
 *
 * Audio waveform visualization with real-time speech detection indicators.
 * Supports multiple visualization styles and animations.
 */

import * as React from 'react';
import { injectable } from '@theia/core/shared/inversify';
import {
  AudioVisualizationData,
  VisualizerConfig,
  SpeechRecognitionState,
  DEFAULT_VISUALIZER_CONFIG,
} from '../common';

// ============================================================================
// Props Interface
// ============================================================================

export interface VisualFeedbackProps {
  state: SpeechRecognitionState;
  visualizationData?: AudioVisualizationData | null;
  config?: VisualizerConfig;
  size?: number;
  showLabel?: boolean;
  className?: string;
}

// ============================================================================
// Visual Feedback Component
// ============================================================================

@injectable()
export class VisualFeedback extends React.Component<VisualFeedbackProps> {
  private canvasRef = React.createRef<HTMLCanvasElement>();
  private animationFrame: number | null = null;
  private particles: Particle[] = [];

  componentDidMount(): void {
    this.startAnimation();
  }

  componentDidUpdate(prevProps: VisualFeedbackProps): void {
    if (prevProps.state !== this.props.state) {
      // Reset particles when state changes
      this.particles = [];
    }
  }

  componentWillUnmount(): void {
    this.stopAnimation();
  }

  private startAnimation(): void {
    const animate = () => {
      this.draw();
      this.animationFrame = requestAnimationFrame(animate);
    };
    animate();
  }

  private stopAnimation(): void {
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }
  }

  private draw(): void {
    const canvas = this.canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = canvas;
    const { state, visualizationData, config = DEFAULT_VISUALIZER_CONFIG } = this.props;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Draw based on state
    switch (state) {
      case 'idle':
        this.drawIdleState(ctx, width, height, config);
        break;
      case 'listening':
        this.drawListeningState(ctx, width, height, config, visualizationData);
        break;
      case 'processing':
        this.drawProcessingState(ctx, width, height, config);
        break;
      case 'error':
        this.drawErrorState(ctx, width, height, config);
        break;
    }
  }

  private drawIdleState(ctx: CanvasRenderingContext2D, width: number, height: number, config: VisualizerConfig): void {
    const centerX = width / 2;
    const centerY = height / 2;

    // Draw subtle pulse
    const pulseSize = 20 + Math.sin(Date.now() / 1000) * 3;

    ctx.beginPath();
    ctx.arc(centerX, centerY, pulseSize, 0, Math.PI * 2);
    ctx.fillStyle = config.backgroundColor;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(centerX, centerY, pulseSize - 2, 0, Math.PI * 2);
    ctx.strokeStyle = config.color + '40';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Draw microphone icon
    this.drawMicrophone(ctx, centerX, centerY, 15, config.color + '80');
  }

  private drawListeningState(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    config: VisualizerConfig,
    visualizationData?: AudioVisualizationData | null
  ): void {
    const centerX = width / 2;
    const centerY = height / 2;

    if (visualizationData && visualizationData.frequencyData) {
      // Draw waveform based on audio data
      this.drawWaveform(ctx, width, height, config, visualizationData);

      if (visualizationData.isSpeaking) {
        // Add particles when speaking
        this.addParticles(centerX, centerY, config);
      }
    } else {
      // Draw listening indicator
      const time = Date.now() / 1000;

      // Outer ripple
      for (let i = 0; i < 3; i++) {
        const rippleRadius = 30 + (time * 20 + i * 15) % 60;
        const alpha = 1 - (rippleRadius - 30) / 60;

        ctx.beginPath();
        ctx.arc(centerX, centerY, rippleRadius, 0, Math.PI * 2);
        ctx.strokeStyle = config.color + Math.floor(alpha * 255).toString(16).padStart(2, '0');
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Center circle
      ctx.beginPath();
      ctx.arc(centerX, centerY, 25, 0, Math.PI * 2);
      ctx.fillStyle = config.color;
      ctx.fill();

      // Microphone icon
      this.drawMicrophone(ctx, centerX, centerY, 12, '#ffffff');
    }

    // Draw particles
    this.updateAndDrawParticles(ctx, config);
  }

  private drawProcessingState(ctx: CanvasRenderingContext2D, width: number, height: number, config: VisualizerConfig): void {
    const centerX = width / 2;
    const centerY = height / 2;
    const time = Date.now() / 500;

    // Draw spinning arcs
    for (let i = 0; i < 4; i++) {
      const startAngle = (time + i * Math.PI / 2) % (Math.PI * 2);
      const endAngle = startAngle + Math.PI / 2;

      ctx.beginPath();
      ctx.arc(centerX, centerY, 35, startAngle, endAngle);
      ctx.strokeStyle = config.color;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Inner circle
    ctx.beginPath();
    ctx.arc(centerX, centerY, 20, 0, Math.PI * 2);
    ctx.fillStyle = config.backgroundColor;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(centerX, centerY, 20, 0, Math.PI * 2);
    ctx.strokeStyle = config.color;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Processing dots
    for (let i = 0; i < 3; i++) {
      const dotY = centerY + 10 + i * 8;
      const alpha = 0.3 + 0.7 * Math.sin(time * 2 + i * Math.PI / 3);

      ctx.beginPath();
      ctx.arc(centerX - 6 + i * 6, dotY, 2, 0, Math.PI * 2);
      ctx.fillStyle = config.color + Math.floor(alpha * 255).toString(16).padStart(2, '0');
      ctx.fill();
    }
  }

  private drawErrorState(ctx: CanvasRenderingContext2D, width: number, height: number, config: VisualizerConfig): void {
    const centerX = width / 2;
    const centerY = height / 2;

    // Draw error circle
    ctx.beginPath();
    ctx.arc(centerX, centerY, 30, 0, Math.PI * 2);
    ctx.fillStyle = '#ef4444' + '20';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(centerX, centerY, 30, 0, Math.PI * 2);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Draw X
    ctx.beginPath();
    ctx.moveTo(centerX - 10, centerY - 10);
    ctx.lineTo(centerX + 10, centerY + 10);
    ctx.moveTo(centerX + 10, centerY - 10);
    ctx.lineTo(centerX - 10, centerY + 10);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  private drawWaveform(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    config: VisualizerConfig,
    visualizationData: AudioVisualizationData
  ): void {
    const { frequencyData, volume } = visualizationData;
    const barCount = config.barCount;
    const barWidth = width / barCount;
    const centerY = height / 2;
    const maxBarHeight = height / 2 - 10;

    for (let i = 0; i < barCount; i++) {
      const index = Math.floor(i * frequencyData.length / barCount);
      const value = frequencyData[index];
      const barHeight = (value / 255) * maxBarHeight;

      // Mirror bars from center
      const x = i * barWidth + barWidth / 2;

      // Color gradient based on height
      const hue = 210 + (barHeight / maxBarHeight) * 30;
      ctx.fillStyle = `hsl(${hue}, 70%, 55%)`;

      // Top bar
      ctx.fillRect(x - barWidth / 2 + 1, centerY - barHeight, barWidth - 2, barHeight);

      // Bottom bar (mirror)
      ctx.fillRect(x - barWidth / 2 + 1, centerY, barWidth - 2, barHeight);
    }
  }

  private drawCircularWaveform(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    config: VisualizerConfig,
    visualizationData: AudioVisualizationData
  ): void {
    const { frequencyData } = visualizationData;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) / 4;
    const bars = 64;

    ctx.save();
    ctx.translate(centerX, centerY);

    for (let i = 0; i < bars; i++) {
      const index = Math.floor(i * frequencyData.length / bars);
      const value = frequencyData[index];
      const barHeight = (value / 255) * 40;

      const angle = (i / bars) * Math.PI * 2 - Math.PI / 2;
      const x1 = Math.cos(angle) * radius;
      const y1 = Math.sin(angle) * radius;
      const x2 = Math.cos(angle) * (radius + barHeight);
      const y2 = Math.sin(angle) * (radius + barHeight);

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = config.color;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawMicrophone(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    color: string
  ): void {
    ctx.save();
    ctx.translate(x, y);

    // Mic body
    ctx.beginPath();
    ctx.roundRect(-size / 4, -size / 2, size / 2, size * 0.75, size / 8);
    ctx.fillStyle = color;
    ctx.fill();

    // Mic stand
    ctx.beginPath();
    ctx.moveTo(0, size * 0.25);
    ctx.lineTo(0, size * 0.5);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Base
    ctx.beginPath();
    ctx.moveTo(-size / 3, size * 0.5);
    ctx.lineTo(size / 3, size * 0.5);
    ctx.stroke();

    ctx.restore();
  }

  private addParticles(x: number, y: number, config: VisualizerConfig): void {
    if (this.particles.length < 50 && Math.random() > 0.7) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 2;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        color: config.color,
      });
    }
  }

  private updateAndDrawParticles(ctx: CanvasRenderingContext2D, config: VisualizerConfig): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];

      // Update
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.02;

      // Remove dead particles
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }

      // Draw
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2 * p.life, 0, Math.PI * 2);
      ctx.fillStyle = p.color + Math.floor(p.life * 255).toString(16).padStart(2, '0');
      ctx.fill();
    }
  }

  render(): React.ReactNode {
    const { state, size = 120, showLabel = true, className = '' } = this.props;

    const stateLabels: Record<SpeechRecognitionState, string> = {
      idle: 'Ready',
      listening: 'Listening...',
      processing: 'Processing',
      error: 'Error',
    };

    const stateColors: Record<SpeechRecognitionState, string> = {
      idle: '#6b7280',
      listening: '#22c55e',
      processing: '#3b82f6',
      error: '#ef4444',
    };

    return (
      <div className={`gassist-visual-feedback ${className} state-${state}`}>
        <canvas
          ref={this.canvasRef}
          width={size}
          height={size}
          className="gassist-visualizer-canvas"
        />
        {showLabel && (
          <div className="gassist-visualizer-label" style={{ color: stateColors[state] }}>
            {stateLabels[state]}
          </div>
        )}
      </div>
    );
  }
}

// ============================================================================
// Particle Interface
// ============================================================================

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

// ============================================================================
// Compact Visual Feedback Component (for smaller displays)
// ============================================================================

export interface CompactVisualFeedbackProps {
  state: SpeechRecognitionState;
  onClick?: () => void;
  className?: string;
}

@injectable()
export class CompactVisualFeedback extends React.Component<CompactVisualFeedbackProps> {
  render(): React.ReactNode {
    const { state, onClick, className = '' } = this.props;

    const stateIcons: Record<SpeechRecognitionState, string> = {
      idle: 'fa-microphone',
      listening: 'fa-microphone-alt',
      processing: 'fa-circle-notch fa-spin',
      error: 'fa-exclamation-circle',
    };

    const stateColors: Record<SpeechRecognitionState, string> = {
      idle: '#6b7280',
      listening: '#22c55e',
      processing: '#3b82f6',
      error: '#ef4444',
    };

    return (
      <button
        className={`gassist-compact-feedback ${className} state-${state}`}
        onClick={onClick}
        style={{ color: stateColors[state] }}
        title={`Voice Assistant: ${state}`}
      >
        <i className={`fa ${stateIcons[state]}`} />
      </button>
    );
  }
}

// ============================================================================
// Status Badge Component
// ============================================================================

export interface StatusBadgeProps {
  state: SpeechRecognitionState;
  transcript?: string;
  className?: string;
}

@injectable()
export class StatusBadge extends React.Component<StatusBadgeProps> {
  render(): React.ReactNode {
    const { state, transcript, className = '' } = this.props;

    const stateLabels: Record<SpeechRecognitionState, string> = {
      idle: 'Voice Assistant Ready',
      listening: 'Listening...',
      processing: 'Processing command',
      error: 'Voice assistant error',
    };

    return (
      <div className={`gassist-status-badge ${className} state-${state}`}>
        <span className="status-dot" />
        <span className="status-text">
          {transcript || stateLabels[state]}
        </span>
      </div>
    );
  }
}

// ============================================================================
// Export All
// ============================================================================

export { VisualFeedback as default };
