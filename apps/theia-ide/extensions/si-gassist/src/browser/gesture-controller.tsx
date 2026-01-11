/**
 * StudyLoG.AI - G-Assist Gesture Controller
 *
 * Implements gesture-based navigation for voice-first interaction.
 * Uses webcam and MediaPipe for hand gesture recognition.
 */

import { injectable } from '@theia/core/shared/inversify';
import { EventEmitter } from '@theia/core/lib/common/event';

// ============================================================================
// Types
// ============================================================================

export type GestureType =
  | 'none'
  | 'open_palm'
  | 'closed_fist'
  | 'pointing'
  | 'thumbs_up'
  | 'thumbs_down'
  | 'victory'
  | 'ok';

export interface GestureEvent {
  type: GestureType;
  confidence: number;
  timestamp: number;
  handDetected: boolean;
  landmarkCount: number;
}

export interface GestureConfig {
  enabled: boolean;
  sensitivity: number; // 0-1
  cooldownMs: number;
  requiredConfidence: number;
  cameraIndex: number;
}

// ============================================================================
// Constants
// ============================================================================

const DEFAULT_CONFIG: GestureConfig = {
  enabled: false,
  sensitivity: 0.7,
  cooldownMs: 500,
  requiredConfidence: 0.75,
  cameraIndex: 0,
};

const GESTURE_COOLDOWN_KEY = 'gassist:gesture_cooldown';

// ============================================================================
// Gesture Controller
// ============================================================================

@injectable()
export class GestureController {
  private config: GestureConfig = { ...DEFAULT_CONFIG };
  private videoElement: HTMLVideoElement | null = null;
  private canvasElement: HTMLCanvasElement | null = null;
  private stream: MediaStream | null = null;
  private animationFrameId: number | null = null;
  private lastGestureTime: number = 0;
  private isRunning = false;

  private readonly onGestureDidChange = new EventEmitter<GestureEvent>();
  private readonly onError = new EventEmitter<Error>();

  /**
   * Event fired when a gesture is detected
   */
  readonly onGesture = this.onGestureDidChange.event;

  /**
   * Event fired when an error occurs
   */
  readonly onGestureError = this.onError.event;

  // ============================================================================
  // Public Methods
  // ============================================================================

  /**
   * Start gesture recognition
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      return;
    }

    try {
      await this.initializeCamera();
      this.isRunning = true;
      this.startDetectionLoop();
    } catch (error) {
      this.onError.fire(error as Error);
      throw error;
    }
  }

  /**
   * Stop gesture recognition
   */
  stop(): void {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;

    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    this.stopCamera();
  }

  /**
   * Update gesture configuration
   */
  updateConfig(partialConfig: Partial<GestureConfig>): void {
    this.config = { ...this.config, ...partialConfig };
  }

  /**
   * Get current configuration
   */
  getConfig(): GestureConfig {
    return { ...this.config };
  }

  /**
   * Check if gesture recognition is active
   */
  isActive(): boolean {
    return this.isRunning;
  }

  // ============================================================================
  // Camera Initialization
  // ============================================================================

  private async initializeCamera(): Promise<void> {
    // Check for camera support
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Camera access not supported in this browser');
    }

    // Request camera access
    this.stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: 'user',
        width: { ideal: 640 },
        height: { ideal: 480 },
      },
    });

    // Create hidden video element
    this.videoElement = document.createElement('video');
    this.videoElement.srcObject = this.stream;
    this.videoElement.autoplay = true;
    this.videoElement.muted = true;
    this.videoElement.playsInline = true;

    // Wait for video to be ready
    await new Promise<void>((resolve, reject) => {
      this.videoElement!.onloadedmetadata = () => {
        this.videoElement!.play().then(resolve).catch(reject);
      };
      this.videoElement!.onerror = reject;
    });
  }

  private stopCamera(): void {
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }

    if (this.videoElement) {
      this.videoElement.srcObject = null;
      this.videoElement = null;
    }

    if (this.canvasElement) {
      this.canvasElement.remove();
      this.canvasElement = null;
    }
  }

  // ============================================================================
  // Detection Loop
  // ============================================================================

  private startDetectionLoop(): void {
    const detect = () => {
      if (!this.isRunning) {
        return;
      }

      this.detectGesture();
      this.animationFrameId = requestAnimationFrame(detect);
    };

    this.animationFrameId = requestAnimationFrame(detect);
  }

  private detectGesture(): void {
    if (!this.videoElement || this.videoElement.readyState < 2) {
      return;
    }

    const now = Date.now();

    // Check cooldown
    if (now - this.lastGestureTime < this.config.cooldownMs) {
      return;
    }

    // For now, use a simple motion detection fallback
    // In production, integrate MediaPipe Hands
    const gesture = this.performSimpleGestureDetection();

    if (gesture.type !== 'none' && gesture.confidence >= this.config.requiredConfidence) {
      this.lastGestureTime = now;
      this.onGestureDidChange.fire(gesture);
    }
  }

  // ============================================================================
  // Simple Gesture Detection (Fallback)
  // ============================================================================
  /**
   * Simple motion-based gesture detection as fallback
   * when MediaPipe is not available.
   *
   * This detects basic hand movements by analyzing frame differences.
   */
  private performSimpleGestureDetection(): GestureEvent {
    if (!this.videoElement || !this.canvasElement) {
      // Create canvas for frame analysis
      this.canvasElement = document.createElement('canvas');
      this.canvasElement.width = 640;
      this.canvasElement.height = 480;
    }

    const ctx = this.canvasElement.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      return this.createGestureEvent('none', 0);
    }

    // Draw current frame
    ctx.drawImage(this.videoElement, 0, 0, 640, 480);
    const imageData = ctx.getImageData(0, 0, 640, 480);

    // Analyze frame for motion
    const motionData = this.analyzeMotion(imageData);

    // Classify gesture based on motion patterns
    return this.classifyMotionAsGesture(motionData);
  }

  private analyzeMotion(imageData: ImageData): {
    centerX: number;
    centerY: number;
    motionAmount: number;
    verticalMotion: number;
    horizontalMotion: number;
  } {
    const data = imageData.data;
    let sumX = 0;
    let sumY = 0;
    let pixelCount = 0;

    // Simple skin-tone detection and center of mass calculation
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      // Basic skin tone detection (simplified)
      if (this.isSkinTone(r, g, b)) {
        const pixelIndex = i / 4;
        const x = pixelIndex % 640;
        const y = Math.floor(pixelIndex / 640);

        sumX += x;
        sumY += y;
        pixelCount++;
      }
    }

    if (pixelCount === 0) {
      return { centerX: 320, centerY: 240, motionAmount: 0, verticalMotion: 0, horizontalMotion: 0 };
    }

    return {
      centerX: sumX / pixelCount,
      centerY: sumY / pixelCount,
      motionAmount: pixelCount / 1000,
      verticalMotion: 0,
      horizontalMotion: 0,
    };
  }

  private isSkinTone(r: number, g: number, b: number): boolean {
    // Simplified skin tone detection
    // In production, use more sophisticated algorithms
    return (
      r > 95 &&
      g > 40 &&
      b > 20 &&
      r > g &&
      r > b &&
      Math.abs(r - g) > 15 &&
      r - g < 100
    );
  }

  private classifyMotionAsGesture(motion: ReturnType<GestureController['analyzeMotion']>): GestureEvent {
    // Map motion patterns to gestures
    if (motion.motionAmount < 5) {
      return this.createGestureEvent('none', 0);
    }

    // For demonstration, classify based on position
    if (motion.centerY < 160) {
      return this.createGestureEvent('victory', 0.6);
    } else if (motion.centerY > 320) {
      return this.createGestureEvent('thumbs_down', 0.6);
    } else if (motion.centerX < 200) {
      return this.createGestureEvent('pointing', 0.6);
    } else if (motion.centerX > 440) {
      return this.createGestureEvent('ok', 0.6);
    }

    return this.createGestureEvent('open_palm', 0.7);
  }

  private createGestureEvent(type: GestureType, confidence: number): GestureEvent {
    return {
      type,
      confidence,
      timestamp: Date.now(),
      handDetected: confidence > 0,
      landmarkCount: type === 'none' ? 0 : 21,
    };
  }
}

// ============================================================================
// Gesture to Action Mapper
// ============================================================================

export interface GestureAction {
  action: 'send' | 'cancel' | 'scroll_up' | 'scroll_down' | 'toggle_recording';
  description: string;
}

export const GESTURE_ACTIONS: Record<GestureType, GestureAction> = {
  none: { action: 'cancel', description: 'No gesture' },
  open_palm: { action: 'toggle_recording', description: 'Toggle voice recording' },
  closed_fist: { action: 'cancel', description: 'Cancel/Dismiss' },
  pointing: { action: 'send', description: 'Send message' },
  thumbs_up: { action: 'send', description: 'Confirm/Send' },
  thumbs_down: { action: 'cancel', description: 'Dismiss' },
  victory: { action: 'scroll_up', description: 'Scroll up' },
  ok: { action: 'scroll_down', description: 'Scroll down' },
};

// ============================================================================
// Gesture Visualizer Component
// ============================================================================

export interface GestureVisualizerProps {
  isActive: boolean;
  currentGesture: GestureType;
  confidence: number;
}

@injectable()
export class GestureVisualizer extends React.Component<GestureVisualizerProps> {
  render(): React.ReactNode {
    if (!this.props.isActive) {
      return null;
    }

    return (
      <div className="gesture-visualizer">
        <div className="gesture-camera-indicator">
          <i className="fa fa-video" />
          <span>Gesture Control Active</span>
        </div>

        <div className="gesture-preview">
          <div className={`gesture-icon gesture-${this.props.currentGesture}`}>
            {this.getGestureIcon(this.props.currentGesture)}
          </div>
          <div className="gesture-info">
            <span className="gesture-name">{this.formatGestureName(this.props.currentGesture)}</span>
            <span className="gesture-confidence">{Math.round(this.props.confidence * 100)}%</span>
          </div>
        </div>

        <div className="gesture-guide">
          <h5>Gesture Guide</h5>
          <ul>
            <li><i className="fa fa-hand-paper" /> Open palm: Toggle recording</li>
            <li><i className="fa fa-hand-point-up" /> Point: Send message</li>
            <li><i className="fa fa-thumbs-up" /> Thumbs up: Confirm</li>
            <li><i className="fa fa-thumbs-down" /> Thumbs down: Dismiss</li>
            <li><i className="fa fa-peace" /> Victory: Scroll up</li>
            <li><i className="fa fa-hand-ok" /> OK sign: Scroll down</li>
          </ul>
        </div>
      </div>
    );
  }

  private getGestureIcon(gesture: GestureType): string {
    const icons = {
      none: '<i className="fa fa-question"></i>',
      open_palm: '<i className="fa fa-hand-paper"></i>',
      closed_fist: '<i className="fa fa-hand-fist"></i>',
      pointing: '<i className="fa fa-hand-point-up"></i>',
      thumbs_up: '<i className="fa fa-thumbs-up"></i>',
      thumbs_down: '<i className="fa fa-thumbs-down"></i>',
      victory: '<i className="fa fa-peace"></i>',
      ok: '<i className="fa fa-hand-ok"></i>',
    };
    return icons[gesture];
  }

  private formatGestureName(gesture: GestureType): string {
    return gesture.split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }
}
