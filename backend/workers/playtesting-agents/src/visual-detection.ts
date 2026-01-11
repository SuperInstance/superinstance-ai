/**
 * Visual Glitch Detection System
 *
 * Computer vision based bug detection for playtesting.
 * Inspired by:
 * - V-MAGE: Visual evaluation framework
 * - TestSprite/T-Plan: AI visual testing
 * - BackstopJS/AyeSpy: Visual regression tools
 *
 * Note: This is a prototype implementation. Production would use
 * more sophisticated CV libraries like OpenCV.js or specialized services.
 */

import type {
  VisualRegressionResult,
  Region,
  BugClassification,
  BugSeverity,
  DetectedBug,
  FrameCapture,
} from './types.js';

// ============================================================================
// Visual Analysis Configuration
// ============================================================================

export interface VisualAnalysisConfig {
  /** Threshold for considering pixels different (0-255) */
  pixel_difference_threshold: number;
  /** Minimum percentage of different pixels to flag as regression */
  regression_threshold: number;
  /** Whether to ignore anti-aliasing differences */
  ignore_anti_aliasing: boolean;
  /** Regions to exclude from comparison */
  excluded_regions: Region[];
  /** Whether to detect visual artifacts */
  detect_artifacts: boolean;
  /** Whether to detect performance issues (frame time analysis) */
  detect_performance: boolean;
}

export const DEFAULT_CONFIG: VisualAnalysisConfig = {
  pixel_difference_threshold: 10,
  regression_threshold: 0.01, // 1% of pixels
  ignore_anti_aliasing: true,
  excluded_regions: [],
  detect_artifacts: true,
  detect_performance: true,
};

// ============================================================================
// Visual Regression Detection
// ============================================================================

/**
 * Visual regression detector
 * Compares frames to detect graphical differences
 */
export class VisualRegressionDetector {
  private config: VisualAnalysisConfig;
  private baselineFrames: Map<string, ImageData> = new Map();

  constructor(config: VisualAnalysisConfig = DEFAULT_CONFIG) {
    this.config = config;
  }

  /**
   * Set baseline frame for comparison
   */
  public setBaseline(sceneId: string, frame: ImageData): void {
    this.baselineFrames.set(sceneId, frame);
  }

  /**
   * Compare current frame to baseline
   */
  public async compareFrame(sceneId: string, currentFrame: ImageData): Promise<VisualRegressionResult> {
    const baseline = this.baselineFrames.get(sceneId);
    if (!baseline) {
      // No baseline yet, set this as baseline
      this.setBaseline(sceneId, currentFrame);
      return {
        has_regression: false,
        difference_score: 0,
        diff_regions: [],
        baseline_ref: sceneId,
        current_ref: sceneId,
      };
    }

    // Ensure frames are same size
    if (baseline.width !== currentFrame.width || baseline.height !== currentFrame.height) {
      throw new Error('Frame dimensions do not match baseline');
    }

    const diffRegions: Region[] = [];
    let totalDifferentPixels = 0;

    // Simple pixel-by-pixel comparison
    // In production, this would use more sophisticated algorithms
    const baselineData = baseline.data;
    const currentData = currentFrame.data;
    const pixelCount = baseline.width * baseline.height;

    // Cluster different pixels into regions
    const visited = new Set<number>();
    const threshold = this.config.pixel_difference_threshold;

    for (let i = 0; i < baselineData.length; i += 4) {
      const pixelIndex = i / 4;
      if (visited.has(pixelIndex)) continue;

      // Check if pixel is different
      const rDiff = Math.abs(baselineData[i] - currentData[i]);
      const gDiff = Math.abs(baselineData[i + 1] - currentData[i + 1]);
      const bDiff = Math.abs(baselineData[i + 2] - currentData[i + 2]);
      const alphaDiff = Math.abs(baselineData[i + 3] - currentData[i + 3]);

      const isDifferent =
        rDiff > threshold || gDiff > threshold || bDiff > threshold || alphaDiff > threshold;

      if (isDifferent && !this.isInExcludedRegion(pixelIndex, baseline.width)) {
        // Found a different pixel, find connected region
        const region = this.findDiffRegion(
          pixelIndex,
          baselineData,
          currentData,
          visited,
          baseline.width,
          threshold
        );

        if (region && region.width > 2 && region.height > 2) {
          diffRegions.push(region);
        }

        totalDifferentPixels += region?.width * region?.height || 1;
      }
    }

    const differenceScore = totalDifferentPixels / pixelCount;
    const hasRegression = differenceScore > this.config.regression_threshold;

    return {
      has_regression: hasRegression,
      difference_score: differenceScore,
      diff_regions: diffRegions,
      baseline_ref: sceneId,
      current_ref: sceneId,
      diff_ref: hasRegression ? `diff_${sceneId}_${Date.now()}` : undefined,
    };
  }

  /**
   * Check if pixel is in excluded region
   */
  private isInExcludedRegion(pixelIndex: number, width: number): boolean {
    const x = pixelIndex % width;
    const y = Math.floor(pixelIndex / width);

    return this.config.excluded_regions.some(
      (r) => x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height
    );
  }

  /**
   * Find connected region of different pixels
   */
  private findDiffRegion(
    startPixel: number,
    baseline: Uint8ClampedArray,
    current: Uint8ClampedArray,
    visited: Set<number>,
    width: number,
    threshold: number
  ): Region | null {
    const regionPixels: number[] = [startPixel];
    const queue = [startPixel];
    visited.add(startPixel);

    let minX = startPixel % width;
    let maxX = minX;
    let minY = Math.floor(startPixel / width);
    let maxY = minY;

    while (queue.length > 0 && regionPixels.length < 10000) {
      const pixel = queue.shift()!;

      // Check 8-connected neighbors
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;

          const neighborX = (pixel % width) + dx;
          const neighborY = Math.floor(pixel / width) + dy;
          const neighbor = neighborY * width + neighborX;

          if (neighbor < 0 || neighbor >= baseline.length / 4) continue;
          if (visited.has(neighbor)) continue;

          const i = neighbor * 4;
          const rDiff = Math.abs(baseline[i] - current[i]);
          const gDiff = Math.abs(baseline[i + 1] - current[i + 1]);
          const bDiff = Math.abs(baseline[i + 2] - current[i + 2]);

          if (rDiff > threshold || gDiff > threshold || bDiff > threshold) {
            visited.add(neighbor);
            queue.push(neighbor);
            regionPixels.push(neighbor);

            minX = Math.min(minX, neighborX);
            maxX = Math.max(maxX, neighborX);
            minY = Math.min(minY, neighborY);
            maxY = Math.max(maxY, neighborY);
          }
        }
      }
    }

    return {
      x: minX,
      y: minY,
      width: maxX - minX + 1,
      height: maxY - minY + 1,
    };
  }

  /**
   * Clear stored baseline
   */
  public clearBaseline(sceneId: string): void {
    this.baselineFrames.delete(sceneId);
  }

  /**
   * Clear all baselines
   */
  public clearAllBaselines(): void {
    this.baselineFrames.clear();
  }
}

// ============================================================================
// Visual Artifact Detection
// ============================================================================

/**
 * Types of visual artifacts that can be detected
 */
export enum VisualArtifactType {
  /** Screen tearing */
  TEARING = 'tearing',
  /** Missing textures (pink/checkerboard) */
  MISSING_TEXTURE = 'missing_texture',
  /** Z-fighting */
  Z_FIGHTING = 'z_fighting',
  /** Clipping */
  CLIPPING = 'clipping',
  /** Popup/pop-in */
  POP_IN = 'pop_in',
  /** Flickering */
  FLICKERING = 'flickering',
  /** Corruption/spikes */
  CORRUPTION = 'corruption',
  /** Frame drop */
  FRAME_DROP = 'frame_drop',
}

/**
 * Visual artifact detection result
 */
export interface ArtifactDetection {
  /** Type of artifact */
  type: VisualArtifactType;
  /** Affected region */
  region: Region;
  /** Confidence 0-1 */
  confidence: number;
  /** Severity */
  severity: BugSeverity;
}

/**
 * Detector for visual artifacts in frames
 */
export class ArtifactDetector {
  private frameHistory: FrameCapture[] = [];
  private maxHistorySize = 60; // Keep ~1 second at 60fps

  /**
   * Analyze frame for visual artifacts
   */
  public async detectArtifacts(frame: FrameCapture): Promise<ArtifactDetection[]> {
    const artifacts: ArtifactDetection[] = [];
    const frameData = frame.image_data;

    if (!frameData) return artifacts;

    // Check for various artifacts
    artifacts.push(...this.detectMissingTextures(frame));
    artifacts.push(...this.detectTearing(frame));
    artifacts.push(...this.detectCorruption(frame));

    // Check frame history for temporal artifacts
    artifacts.push(...this.detectFlickering(frame));
    artifacts.push(...this.detectFrameDrops(frame));

    // Add to history
    this.addToHistory(frame);

    return artifacts;
  }

  /**
   * Detect missing textures (usually pink/magenta)
   */
  private detectMissingTextures(frame: FrameCapture): ArtifactDetection[] {
    const results: ArtifactDetection[] = [];
    // Implementation would check for RGB(255, 0, 255) or similar
    // This is a simplified placeholder
    return results;
  }

  /**
   * Detect screen tearing artifacts
   */
  private detectTearing(frame: FrameCapture): ArtifactDetection[] {
    const results: ArtifactDetection[] = [];
    // Implementation would look for horizontal discontinuities
    return results;
  }

  /**
   * Detect image corruption (random colored pixels)
   */
  private detectCorruption(frame: FrameCapture): ArtifactDetection[] {
    const results: ArtifactDetection[] = [];
    // Implementation would look for isolated bright pixels
    return results;
  }

  /**
   * Detect flickering by comparing with recent frames
   */
  private detectFlickering(frame: FrameCapture): ArtifactDetection[] {
    const results: ArtifactDetection[] = [];
    if (this.frameHistory.length < 3) return results;

    // Compare with frames 2-3 frames ago
    const pastFrames = this.frameHistory.slice(-3, -1);
    // Check for alternating brightness patterns
    // Implementation would compare histograms
    return results;
  }

  /**
   * Detect frame drops from timestamps
   */
  private detectFrameDrops(frame: FrameCapture): ArtifactDetection[] {
    const results: ArtifactDetection[] = [];
    if (this.frameHistory.length === 0) return results;

    const lastFrame = this.frameHistory[this.frameHistory.length - 1];
    const timeDiff = frame.timestamp - lastFrame.timestamp;

    // If time gap is > 50ms at 60fps, we have a frame drop
    if (timeDiff > 50) {
      results.push({
        type: VisualArtifactType.FRAME_DROP,
        region: { x: 0, y: 0, width: 1920, height: 1080 },
        confidence: Math.min(1, timeDiff / 100),
        severity: timeDiff > 200 ? 'critical' : 'medium',
      });
    }

    return results;
  }

  private addToHistory(frame: FrameCapture): void {
    this.frameHistory.push(frame);
    if (this.frameHistory.length > this.maxHistorySize) {
      this.frameHistory.shift();
    }
  }
}

// ============================================================================
// Bug Classification from Visual Analysis
// ============================================================================

/**
 * Classify visual anomalies as bugs
 */
export class VisualBugClassifier {
  /**
   * Classify artifact as bug
   */
  public classifyArtifact(artifact: ArtifactDetection, sessionId: string): DetectedBug {
    const classification = this.mapArtifactToBugClassification(artifact.type);

    return {
      id: `bug_${sessionId}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      classification,
      severity: artifact.severity,
      title: this.generateBugTitle(artifact.type),
      description: this.generateBugDescription(artifact),
      detected_at: Date.now(),
      session_id: sessionId,
      evidence: {
        screenshots: [],
        frame_refs: [],
        logs: [],
      },
      confirmed: false,
      reproduction_steps: [],
    };
  }

  private mapArtifactToBugClassification(artifact: VisualArtifactType): BugClassification {
    const mapping: Record<VisualArtifactType, BugClassification> = {
      [VisualArtifactType.TEARING]: 'visual_glitch',
      [VisualArtifactType.MISSING_TEXTURE]: 'visual_glitch',
      [VisualArtifactType.Z_FIGHTING]: 'visual_glitch',
      [VisualArtifactType.CLIPPING]: 'collision',
      [VisualArtifactType.POP_IN]: 'visual_glitch',
      [VisualArtifactType.FLICKERING]: 'visual_glitch',
      [VisualArtifactType.CORRUPTION]: 'crash',
      [VisualArtifactType.FRAME_DROP]: 'performance',
    };

    return mapping[artifact];
  }

  private generateBugTitle(artifact: VisualArtifactType): string {
    const titles: Record<VisualArtifactType, string> = {
      [VisualArtifactType.TEARING]: 'Screen Tearing Detected',
      [VisualArtifactType.MISSING_TEXTURE]: 'Missing Texture',
      [VisualArtifactType.Z_FIGHTING]: 'Z-Fighting Visual Artifact',
      [VisualArtifactType.CLIPPING]: 'Object Clipping Issue',
      [VisualArtifactType.POP_IN]: 'Asset Pop-in Detected',
      [VisualArtifactType.FLICKERING]: 'Visual Flickering',
      [VisualArtifactType.CORRUPTION]: 'Visual Corruption',
      [VisualArtifactType.FRAME_DROP]: 'Frame Drop Detected',
    };

    return titles[artifact];
  }

  private generateBugDescription(artifact: ArtifactDetection): string {
    return `Detected ${artifact.type} in region (${artifact.region.x}, ${artifact.region.y}) size ${artifact.region.width}x${artifact.region.height} with confidence ${artifact.confidence.toFixed(2)}`;
  }
}

// ============================================================================
// Batch Frame Analysis
// ============================================================================

/**
 * Analyze a sequence of frames for issues
 */
export class FrameSequenceAnalyzer {
  private regressionDetector: VisualRegressionDetector;
  private artifactDetector: ArtifactDetector;
  private classifier: VisualBugClassifier;

  constructor(config?: VisualAnalysisConfig) {
    this.regressionDetector = new VisualRegressionDetector(config);
    this.artifactDetector = new ArtifactDetector();
    this.classifier = new VisualBugClassifier();
  }

  /**
   * Analyze a sequence of frames
   */
  public async analyzeSequence(
    sessionId: string,
    sceneId: string,
    frames: FrameCapture[]
  ): Promise<DetectedBug[]> {
    const bugs: DetectedBug[] = [];

    for (const frame of frames) {
      // Check for visual regressions
      if (frame.image_data) {
        // Convert to ImageData (simplified)
        const imageData = this.bufferToImageData(frame.image_data);
        const regression = await this.regressionDetector.compareFrame(sceneId, imageData);

        if (regression.has_regression) {
          bugs.push({
            id: `bug_${Date.now()}_regression`,
            classification: 'visual_glitch',
            severity: this.assessRegressionSeverity(regression),
            title: 'Visual Regression Detected',
            description: `Visual difference detected: ${(regression.difference_score * 100).toFixed(2)}% of pixels differ`,
            detected_at: Date.now(),
            session_id: sessionId,
            evidence: {
              screenshots: [],
              frame_refs: [frame.image_ref || ''],
              logs: [`Difference score: ${regression.difference_score}`],
            },
            confirmed: false,
            reproduction_steps: [],
          });
        }
      }

      // Check for artifacts
      const artifacts = await this.artifactDetector.detectArtifacts(frame);
      for (const artifact of artifacts) {
        bugs.push(this.classifier.classifyArtifact(artifact, sessionId));
      }
    }

    return bugs;
  }

  private assessRegressionSeverity(regression: VisualRegressionResult): BugSeverity {
    if (regression.difference_score > 0.1) return 'critical';
    if (regression.difference_score > 0.05) return 'high';
    if (regression.difference_score > 0.02) return 'medium';
    return 'cosmetic';
  }

  private bufferToImageData(data: string | Buffer): ImageData {
    // Placeholder - in production would decode actual image data
    return new ImageData(1920, 1080);
  }
}

// ============================================================================
// Integration Helper Functions
// ============================================================================

/**
 * Create visual detection config from environment
 */
export function createVisualConfig(): VisualAnalysisConfig {
  return {
    ...DEFAULT_CONFIG,
    // Can be overridden by environment variables
    pixel_difference_threshold: parseInt(process.env.VISUAL_THRESHOLD || '10', 10),
    regression_threshold: parseFloat(process.env.REGRESSION_THRESHOLD || '0.01'),
  };
}

/**
 * Get recommended settings for different game types
 */
export function getRecommendedSettings(gameType: '2d' | '3d' | 'vr'): VisualAnalysisConfig {
  const base = { ...DEFAULT_CONFIG };

  switch (gameType) {
    case '2d':
      return {
        ...base,
        pixel_difference_threshold: 5, // Stricter for 2D
        regression_threshold: 0.005,
      };
    case '3d':
      return base;
    case 'vr':
      return {
        ...base,
        pixel_difference_threshold: 20, // More lenient for VR
        regression_threshold: 0.02,
      };
  }
}
