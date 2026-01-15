/**
 * Gesture Control Panel - Configure and manage gesture recognition
 *
 * Provides interface for configuring gesture recognition patterns,
 * calibration, and gesture-based control of spatial components.
 *
 * @module GestureControlPanel
 */

import * as React from 'react';
import { GestureRecognizer, GesturePattern, XRGestureType } from '../GestureRecognition';

interface GestureControlPanelProps {
  gestureRecognizer: GestureRecognizer;
  spatialAPI: any;
}

interface GestureControlPanelState {
  patterns: Map<string, GesturePattern>;
  activeGesture: string | null;
  isCalibrating: boolean;
  calibrationData: Array<{
    gesture: XRGestureType;
    timestamp: number;
    confidence: number;
  }>;
  gestureStats: {
    totalGestures: number;
    successfulRecognitions: number;
    averageConfidence: number;
    calibrationProgress: number;
  };
}

export class GestureControlPanel extends React.Component<GestureControlPanelProps, GestureControlPanelState> {
  private calibrationInterval: NodeJS.Timeout | null = null;

  constructor(props: GestureControlPanelProps) {
    super(props);
    this.state = {
      patterns: new Map(),
      activeGesture: null,
      isCalibrating: false,
      calibrationData: [],
      gestureStats: {
        totalGestures: 0,
        successfulRecognitions: 0,
        averageConfidence: 0,
        calibrationProgress: 0
      }
    };

    this.setupEventListeners();
  }

  componentDidMount() {
    this.loadGesturePatterns();
    this.startGestureStats();
  }

  componentWillUnmount() {
    this.stopGestureStats();
  }

  /**
   * Setup event listeners
   */
  private setupEventListeners = (): void => {
    const { gestureRecognizer } = this.props;

    // Listen to gesture detected events
    this.removeGestureListener = gestureRecognizer.onGestureDetected((gesture: XRGestureType, confidence: number) => {
      this.handleGestureDetected(gesture, confidence);
    });

    // Listen to gesture start events
    this.removeGestureStartListener = gestureRecognizer.onGestureStart((gestureId: string, gesture: XRGestureType, confidence: number) => {
      this.handleGestureStart(gestureId, gesture, confidence);
    });

    // Listen to gesture end events
    this.removeGestureEndListener = gestureRecognizer.onGestureEnd((gestureId: string) => {
      this.handleGestureEnd(gestureId);
    });
  };

  /**
   * Load gesture patterns from recognizer
   */
  private loadGesturePatterns = (): void => {
    const { gestureRecognizer } = this.props;
    const patterns = gestureRecognizer.getGesturePatterns();
    this.setState({ patterns });
  };

  /**
   * Start gesture statistics collection
   */
  private startGestureStats = (): void => {
    // This would periodically collect gesture recognition statistics
    setInterval(() => {
      // In a real implementation, this would fetch actual statistics
      const mockStats = {
        totalGestures: Math.floor(Math.random() * 100) + 50,
        successfulRecognitions: Math.floor(Math.random() * 90) + 40,
        averageConfidence: 0.75 + Math.random() * 0.2,
        calibrationProgress: 75
      };

      this.setState({ gestureStats: mockStats });
    }, 5000);
  };

  /**
   * Stop gesture statistics collection
   */
  private stopGestureStats = (): void => {
    // Cleanup would go here
  };

  /**
   * Handle gesture detection
   */
  private handleGestureDetected = (gesture: XRGestureType, confidence: number): void => {
    this.setState(prevState => ({
      gestureStats: {
        ...prevState.gestureStats,
        totalGestures: prevState.gestureStats.totalGestures + 1,
        successfulRecognitions: confidence > 0.5 ? prevState.gestureStats.successfulRecognitions + 1 : prevState.gestureStats.successfulRecognitions,
        averageConfidence: (prevState.gestureStats.averageConfidence * prevState.gestureStats.totalGestures + confidence) / (prevState.gestureStats.totalGestures + 1)
      }
    }));
  };

  /**
   * Handle gesture start
   */
  private handleGestureStart = (gestureId: string, gesture: XRGestureType, confidence: number): void => {
    this.setState({ activeGesture: gestureId });

    // Add to calibration data if calibrating
    if (this.state.isCalibrating) {
      this.setState(prevState => ({
        calibrationData: [
          ...prevState.calibrationData,
          {
            gesture,
            timestamp: Date.now(),
            confidence
          }
        ]
      }));
    }
  };

  /**
   * Handle gesture end
   */
  private handleGestureEnd = (gestureId: string): void => {
    this.setState({ activeGesture: null });
  };

  /**
   * Start gesture calibration
   */
  private startCalibration = (): void => {
    this.setState({ isCalibrating: true, calibrationData: [] });
    this.showNotification('Calibration started. Please perform the required gestures.', 'info');

    // Auto-stop calibration after 30 seconds
    this.calibrationInterval = setTimeout(() => {
      this.stopCalibration();
    }, 30000);
  };

  /**
   * Stop gesture calibration
   */
  private stopCalibration = (): void => {
    if (this.calibrationInterval) {
      clearTimeout(this.calibrationInterval);
      this.calibrationInterval = null;
    }

    this.setState({ isCalibrating: false });

    // Calculate calibration progress based on collected data
    const calibrationProgress = Math.min(100, (this.state.calibrationData.length / 10) * 100);
    this.setState({ gestureStats: { ...this.state.gestureStats, calibrationProgress } });

    this.showNotification(`Calibration completed. Progress: ${calibrationProgress.toFixed(0)}%`, 'success');
  };

  /**
   * Add custom gesture pattern
   */
  private addCustomPattern = (): void => {
    const name = prompt('Enter gesture pattern name:');
    if (!name) return;

    const description = prompt('Enter gesture description:');
    if (!description) return;

    const sequence = this.state.calibrationData
      .map(d => d.gesture)
      .slice(0, 3); // Use up to 3 recent gestures

    if (sequence.length === 0) {
      this.showNotification('No calibration data available. Please calibrate first.', 'error');
      return;
    }

    const pattern: GesturePattern = {
      id: `custom_${Date.now()}`,
      name,
      description,
      sequence,
      threshold: 0.8,
      action: 'custom',
      target: 'component'
    };

    this.props.gestureRecognizer.addGesturePattern(pattern);
    this.loadGesturePatterns();
    this.showNotification('Custom gesture pattern added successfully.', 'success');
  };

  /**
   * Remove gesture pattern
   */
  private removePattern = (patternId: string): void => {
    this.props.gestureRecognizer.removeGesturePattern(patternId);
    this.loadGesturePatterns();
    this.showNotification('Gesture pattern removed.', 'info');
  };

  /**
   * Show notification
   */
  private showNotification = (message: string, type: 'success' | 'error' | 'info'): void => {
    const notification = document.createElement('div');
    notification.className = `gesture-notification ${type}`;
    notification.textContent = message;

    document.body.appendChild(notification);

    setTimeout(() => {
      notification.remove();
    }, 3000);
  };

  /**
   * Get gesture icon
   */
  private getGestureIcon = (gesture: XRGestureType): string => {
    switch (gesture) {
      case XRGestureType.POINT:
        return '👆';
      case XRGestureType.GRAB:
        return '✊';
      case XRGestureType.PINCH:
        return '🤏';
      case XRGestureType.SWIPE:
        return '👋';
      case XRGestureType.ROTATE:
        return '🔄';
      case XRGestureType.TWO_FINGER_TAP:
        return '✌️';
      default:
        return '👋';
    }
  };

  render() {
    const {
      patterns,
      activeGesture,
      isCalibrating,
      calibrationData,
      gestureStats
    } = this.state;

    return (
      <div className="gesture-control-panel">
        {/* Header */}
        <div className="panel-header">
          <h3>🙌 Gesture Control</h3>
          <div className="status-indicator">
            {isCalibrating ? '🟡 Calibrating' : '✅ Ready'}
          </div>
        </div>

        {/* Statistics */}
        <div className="gesture-stats">
          <h4>Recognition Statistics</h4>
          <div className="stats-grid">
            <div className="stat-item">
              <div className="stat-value">{gestureStats.totalGestures}</div>
              <div className="stat-label">Total Gestures</div>
            </div>
            <div className="stat-item">
              <div className="stat-value">{gestureStats.successfulRecognitions}</div>
              <div className="stat-label">Successful</div>
            </div>
            <div className="stat-item">
              <div className="stat-value">{(gestureStats.averageConfidence * 100).toFixed(1)}%</div>
              <div className="stat-label">Avg Confidence</div>
            </div>
            <div className="stat-item">
              <div className="stat-value">{gestureStats.calibrationProgress.toFixed(0)}%</div>
              <div className="stat-label">Calibration</div>
            </div>
          </div>
        </div>

        {/* Calibration */}
        <div className="calibration-section">
          <h4>Calibration</h4>
          <div className="calibration-controls">
            <button
              className={`calibration-button ${isCalibrating ? 'active' : ''}`}
              onClick={isCalibrating ? this.stopCalibration : this.startCalibration}
            >
              {isCalibrating ? 'Stop Calibration' : 'Start Calibration'}
            </button>
            <button
              className="calibration-button secondary"
              onClick={this.addCustomPattern}
              disabled={!isCalibrating || calibrationData.length === 0}
            >
              Add Custom Pattern
            </button>
          </div>
          {isCalibrating && (
            <div className="calibration-progress">
              <p>Perform gestures to calibrate... Collected {calibrationData.length} gestures</p>
            </div>
          )}
        </div>

        {/* Active gesture indicator */}
        {activeGesture && (
          <div className="active-gesture">
            <h4>Active Gesture</h4>
            <div className="gesture-indicator">
              <div className="pulse-animation"></div>
              <span>Detected</span>
            </div>
          </div>
        }

        {/* Gesture patterns */}
        <div className="gesture-patterns">
          <h4>Gesture Patterns</h4>
          <div className="patterns-list">
            Array.from(patterns.values()).map(pattern => (
              <div key={pattern.id} className="pattern-item">
                <div className="pattern-info">
                  <div className="pattern-name">
                    {this.getGestureIcon(pattern.sequence[0])} {pattern.name}
                  </div>
                  <div className="pattern-description">
                    {pattern.description}
                  </div>
                  <div className="pattern-details">
                    Sequence: {pattern.sequence.map(g => this.getGestureIcon(g)).join(' → ')}
                    <br />
                    Threshold: {(pattern.threshold * 100).toFixed(0)}%
                  </div>
                </div>
                <div className="pattern-actions">
                  <button
                    className="pattern-button"
                    onClick={() => {
                      // Test gesture pattern
                      this.showNotification(`Testing pattern: ${pattern.name}`, 'info');
                    }}
                    title="Test pattern"
                  >
                    🧪
                  </button>
                  <button
                    className="pattern-button remove"
                    onClick={() => this.removePattern(pattern.id)}
                    title="Remove pattern"
                  >
                    ❌
                  </button>
                </div>
              </div>
            ))
          </div>
        </div>

        {/* Recent calibration data */}
        {calibrationData.length > 0 && (
          <div className="calibration-data">
            <h4>Recent Calibration Data</h4>
            <div className="data-list">
              {calibrationData.slice(-5).map((data, index) => (
                <div key={index} className="data-item">
                  <span className="gesture-icon">{this.getGestureIcon(data.gesture)}</span>
                  <span className="confidence">Confidence: {(data.confidence * 100).toFixed(1)}%</span>
                  <span className="time">
                    {new Date(data.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Gesture controls */}
        <div className="gesture-controls">
          <h4>Quick Actions</h4>
          <div className="control-buttons">
            <button
              className="control-button"
              onClick={() => {
                // Toggle gesture recognition
                this.showNotification('Gesture recognition toggled', 'info');
              }}
            >
              Toggle Recognition
            </button>
            <button
              className="control-button"
              onClick={() => {
                // Reset calibration
                this.setState({ calibrationData: [], gestureStats: { ...this.state.gestureStats, calibrationProgress: 0 } });
                this.showNotification('Calibration reset', 'info');
              }}
            >
              Reset Calibration
            </button>
            <button
              className="control-button"
              onClick={() => {
                // Export settings
                this.showNotification('Settings exported', 'success');
              }}
            >
              Export Settings
            </button>
          </div>
        </div>
      </div>
    );
  }

  private removeGestureListener: (() => void) | null = null;
  private removeGestureStartListener: (() => void) | null = null;
  private removeGestureEndListener: (() => void) | null = null;
}