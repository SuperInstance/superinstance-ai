/**
 * Voice State Indicator Component
 *
 * Visual feedback component for voice coding states.
 * Shows listening, processing, responding, and interruption states.
 *
 * Features:
 * - Animated visualizations for each state
 * - Volume meter during recording
 * - Interruptible indicator during TTS
 * - Push-to-talk feedback
 * - Voice activation mode indicator
 *
 * @module VoiceStateIndicator
 */

import * as React from 'react';
import { injectable } from '@theia/core/shared/inversify';

// ============================================================================
// Types
// ============================================================================

export type VoiceState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'listening'
  | 'processing'
  | 'responding'
  | 'interrupted'
  | 'error'
  | 'disconnected';

export interface VoiceStateIndicatorProps {
  state: VoiceState;
  volume?: number; // 0-1
  isInterruptible?: boolean;
  inputMode?: 'push-to-talk' | 'voice-activation' | 'continuous';
  transcript?: string;
  response?: string;
  className?: string;
  compact?: boolean;
  onClick?: () => void;
}

// ============================================================================
// Voice State Indicator Component
// ============================================================================

@injectable()
export class VoiceStateIndicator extends React.Component<VoiceStateIndicatorProps> {
  private canvasRef = React.createRef<HTMLCanvasElement>();
  private animationFrame: number | null = null;
  private particles: Particle[] = [];
  private wavePhase: number = 0;

  componentDidMount(): void {
    this.startAnimation();
  }

  componentDidUpdate(): void {
    // Reset particles on state change
    if (this.props.state !== 'listening') {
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
    const { state, volume = 0 } = this.props;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Draw based on state
    switch (state) {
      case 'idle':
        this.drawIdleState(ctx, width, height);
        break;
      case 'connecting':
      case 'connected':
        this.drawConnectedState(ctx, width, height);
        break;
      case 'listening':
        this.drawListeningState(ctx, width, height, volume);
        break;
      case 'processing':
        this.drawProcessingState(ctx, width, height);
        break;
      case 'responding':
        this.drawRespondingState(ctx, width, height);
        break;
      case 'interrupted':
        this.drawInterruptedState(ctx, width, height);
        break;
      case 'error':
        this.drawErrorState(ctx, width, height);
        break;
      case 'disconnected':
        this.drawDisconnectedState(ctx, width, height);
        break;
    }

    this.wavePhase += 0.1;
  }

  private drawIdleState(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const centerX = width / 2;
    const centerY = height / 2;

    // Subtle breathing pulse
    const pulse = 20 + Math.sin(Date.now() / 1000) * 3;

    ctx.beginPath();
    ctx.arc(centerX, centerY, pulse, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(107, 114, 128, 0.2)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(centerX, centerY, pulse - 2, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(107, 114, 128, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Microphone icon
    this.drawMicrophone(ctx, centerX, centerY, 12, 'rgba(107, 114, 128, 0.8)');
  }

  private drawConnectedState(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const centerX = width / 2;
    const centerY = height / 2;

    // Green dot indicating ready
    ctx.beginPath();
    ctx.arc(centerX, centerY, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#22c55e';
    ctx.fill();

    // Outer ring
    ctx.beginPath();
    ctx.arc(centerX, centerY, 15, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  private drawListeningState(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    volume: number
  ): void {
    const centerX = width / 2;
    const centerY = height / 2;

    // Outer ripples
    const time = Date.now() / 1000;
    for (let i = 0; i < 3; i++) {
      const rippleRadius = 25 + ((time * 20 + i * 15) % 50);
      const alpha = 1 - (rippleRadius - 25) / 50;

      ctx.beginPath();
      ctx.arc(centerX, centerY, rippleRadius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(34, 197, 94, ${alpha * 0.5})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Center circle based on volume
    const circleRadius = 20 + volume * 15;
    ctx.beginPath();
    ctx.arc(centerX, centerY, circleRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#22c55e';
    ctx.fill();

    // Waveform
    this.drawWaveform(ctx, width, height, volume);

    // Add particles when speaking
    if (volume > 0.3) {
      this.addParticles(centerX, centerY);
    }
    this.updateAndDrawParticles(ctx);
  }

  private drawProcessingState(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const centerX = width / 2;
    const centerY = height / 2;
    const time = Date.now() / 300;

    // Spinning arcs
    for (let i = 0; i < 4; i++) {
      const startAngle = (time + i * Math.PI / 2) % (Math.PI * 2);
      const endAngle = startAngle + Math.PI / 2;

      ctx.beginPath();
      ctx.arc(centerX, centerY, 30, startAngle, endAngle);
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Inner circle
    ctx.beginPath();
    ctx.arc(centerX, centerY, 15, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(59, 130, 246, 0.2)';
    ctx.fill();
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Processing dots
    for (let i = 0; i < 3; i++) {
      const dotY = centerY + 5 + i * 6;
      const alpha = 0.3 + 0.7 * Math.sin(time * 2 + i * Math.PI / 3);

      ctx.beginPath();
      ctx.arc(centerX - 5 + i * 5, dotY, 2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${alpha})`;
      ctx.fill();
    }
  }

  private drawRespondingState(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const centerX = width / 2;
    const centerY = height / 2;
    const time = Date.now() / 500;

    // Pulsing circle for speaking
    const pulseRadius = 25 + Math.sin(time * 2) * 5;

    ctx.beginPath();
    ctx.arc(centerX, centerY, pulseRadius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(168, 85, 247, 0.2)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(centerX, centerY, pulseRadius, 0, Math.PI * 2);
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Speaker icon
    this.drawSpeaker(ctx, centerX, centerY, 12, '#a855f7');

    // Interruptible indicator
    if (this.props.isInterruptible) {
      ctx.fillStyle = '#f59e0b';
      ctx.font = '10px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('TAP TO INTERRUPT', centerX, centerY + 35);
    }
  }

  private drawInterruptedState(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const centerX = width / 2;
    const centerY = height / 2;

    // Flash effect
    const alpha = 0.3 + 0.2 * Math.sin(Date.now() / 100);

    ctx.beginPath();
    ctx.arc(centerX, centerY, 30, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(245, 158, 11, ${alpha})`;
    ctx.fill();

    // Pause icon
    ctx.fillStyle = '#f59e0b';
    const barWidth = 6;
    const barHeight = 16;

    ctx.fillRect(centerX - barWidth - 2, centerY - barHeight / 2, barWidth, barHeight);
    ctx.fillRect(centerX + 2, centerY - barHeight / 2, barWidth, barHeight);
  }

  private drawErrorState(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const centerX = width / 2;
    const centerY = height / 2;

    ctx.beginPath();
    ctx.arc(centerX, centerY, 30, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(centerX, centerY, 30, 0, Math.PI * 2);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.stroke();

    // X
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

  private drawDisconnectedState(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const centerX = width / 2;
    const centerY = height / 2;

    ctx.beginPath();
    ctx.arc(centerX, centerY, 25, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(107, 114, 128, 0.1)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(centerX, centerY, 25, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(107, 114, 128, 0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Disconnected icon
    ctx.strokeStyle = 'rgba(107, 114, 128, 0.5)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';

    // Slash through circle
    ctx.beginPath();
    ctx.moveTo(centerX - 15, centerY - 15);
    ctx.lineTo(centerX + 15, centerY + 15);
    ctx.stroke();
  }

  private drawWaveform(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    volume: number
  ): void {
    const centerY = height / 2;
    const barCount = 12;
    const barWidth = 4;
    const spacing = 6;
    const totalWidth = barCount * (barWidth + spacing) - spacing;
    const startX = (width - totalWidth) / 2;

    for (let i = 0; i < barCount; i++) {
      const x = startX + i * (barWidth + spacing);
      const barHeight = 5 + volume * 25 * Math.sin(this.wavePhase + i * 0.5);

      ctx.fillStyle = '#22c55e';
      ctx.fillRect(x, centerY - barHeight / 2, barWidth, barHeight);
    }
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

  private drawSpeaker(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    color: string
  ): void {
    ctx.save();
    ctx.translate(x, y);

    // Speaker body
    ctx.fillStyle = color;
    ctx.fillRect(-size / 2, -size / 3, size / 2, size * 0.66);

    // Sound waves
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;

    for (let i = 0; i < 3; i++) {
      const waveRadius = size / 2 + i * 6;
      const angle = Math.PI * 0.3;
      ctx.beginPath();
      ctx.arc(0, 0, waveRadius, -angle, angle);
      ctx.stroke();
    }

    ctx.restore();
  }

  private addParticles(x: number, y: number): void {
    if (this.particles.length < 30 && Math.random() > 0.7) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 2;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        color: '#22c55e',
      });
    }
  }

  private updateAndDrawParticles(ctx: CanvasRenderingContext2D): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];

      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.03;

      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, 2 * p.life, 0, Math.PI * 2);
      ctx.fillStyle = p.color + Math.floor(p.life * 255).toString(16).padStart(2, '0');
      ctx.fill();
    }
  }

  render(): React.ReactNode {
    const {
      state,
      compact = false,
      className = '',
      onClick,
      isInterruptible,
      inputMode,
      transcript,
      response,
    } = this.props;

    const size = compact ? 48 : 96;

    const stateLabels: Record<VoiceState, string> = {
      idle: 'Ready',
      connecting: 'Connecting...',
      connected: 'Connected',
      listening: 'Listening...',
      processing: 'Processing',
      responding: 'Speaking...',
      interrupted: 'Interrupted',
      error: 'Error',
      disconnected: 'Disconnected',
    };

    const stateColors: Record<VoiceState, string> = {
      idle: '#6b7280',
      connecting: '#f59e0b',
      connected: '#22c55e',
      listening: '#22c55e',
      processing: '#3b82f6',
      responding: '#a855f7',
      interrupted: '#f59e0b',
      error: '#ef4444',
      disconnected: '#6b7280',
    };

    return (
      <div
        className={`si-voice-state-indicator ${className} state-${state} ${compact ? 'compact' : ''} ${
          isInterruptible ? 'interruptible' : ''
        } ${inputMode || ''}`}
        onClick={isInterruptible ? onClick : undefined}
        style={{ cursor: isInterruptible ? 'pointer' : 'default' }}
      >
        <canvas
          ref={this.canvasRef}
          width={size}
          height={size}
          className="si-voice-indicator-canvas"
        />

        {!compact && (
          <div className="si-voice-indicator-label" style={{ color: stateColors[state] }}>
            {stateLabels[state]}
          </div>
        )}

        {inputMode && !compact && (
          <div className="si-voice-indicator-mode">
            {inputMode === 'push-to-talk' && (
              <span className="mode-badge">
                <i className="fa fa-keyboard" /> PTT: Spacebar
              </span>
            )}
            {inputMode === 'voice-activation' && (
              <span className="mode-badge">
                <i className="fa fa-microphone" /> Voice Activated
              </span>
            )}
          </div>
        )}

        {transcript && state === 'processing' && (
          <div className="si-voice-transcript">{transcript}</div>
        )}

        {response && state === 'responding' && (
          <div className="si-voice-response">{response}</div>
        )}
      </div>
    );
  }
}

// ============================================================================
// Compact Voice Status Badge
// ============================================================================

export interface VoiceStatusBadgeProps {
  state: VoiceState;
  isInterruptible?: boolean;
  onClick?: () => void;
  className?: string;
}

@injectable()
export class VoiceStatusBadge extends React.Component<VoiceStatusBadgeProps> {
  render(): React.ReactNode {
    const { state, isInterruptible, onClick, className = '' } = this.props;

    const stateIcons: Record<VoiceState, string> = {
      idle: 'fa-microphone',
      connecting: 'fa-spinner fa-spin',
      connected: 'fa-check-circle',
      listening: 'fa-microphone-alt',
      processing: 'fa-circle-notch fa-spin',
      responding: 'fa-volume-up',
      interrupted: 'fa-pause',
      error: 'fa-exclamation-circle',
      disconnected: 'fa-times-circle',
    };

    const stateColors: Record<VoiceState, string> = {
      idle: '#6b7280',
      connecting: '#f59e0b',
      connected: '#22c55e',
      listening: '#22c55e',
      processing: '#3b82f6',
      responding: '#a855f7',
      interrupted: '#f59e0b',
      error: '#ef4444',
      disconnected: '#6b7280',
    };

    return (
      <button
        className={`si-voice-status-badge ${className} state-${state} ${
          isInterruptible ? 'interruptible' : ''
        }`}
        onClick={isInterruptible ? onClick : undefined}
        style={{ color: stateColors[state] }}
        title={`Voice: ${state}${isInterruptible ? ' (click to interrupt)' : ''}`}
      >
        <i className={`fa ${stateIcons[state]}`} />
      </button>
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
// Export
// ============================================================================

export default VoiceStateIndicator;
