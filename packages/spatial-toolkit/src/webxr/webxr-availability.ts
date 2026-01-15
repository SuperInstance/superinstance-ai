/**
 * SuperInstance.AI - WebXR Availability Checker
 *
 * Detection and validation of WebXR capabilities across different browsers and devices.
 */

export class WebXRAvailabilityChecker {
  private cachedSupport: {
    vr: boolean;
    ar: boolean;
    immersive: boolean;
    available: boolean;
    reason?: string;
  } | null = null;

  /**
   * Check if WebXR is available in the current browser
   */
  public async isSupported(): Promise<{
    supported: boolean;
    vr: boolean;
    ar: boolean;
    immersive: boolean;
    reason?: string;
  }> {
    if (this.cachedSupport) {
      return {
        supported: this.cachedSupport.available,
        vr: this.cachedSupport.vr,
        ar: this.cachedSupport.ar,
        immersive: this.cachedSupport.immersive,
        reason: this.cachedSupport.reason,
      };
    }

    const support = await this.detectSupport();

    this.cachedSupport = {
      vr: support.vr,
      ar: support.ar,
      immersive: support.immersive,
      available: support.supported,
      reason: support.reason,
    };

    return {
      supported: support.supported,
      vr: support.vr,
      ar: support.ar,
      immersive: support.immersive,
      reason: support.reason,
    };
  }

  /**
   * Detailed WebXR capability detection
   */
  private async detectSupport(): Promise<{
    supported: boolean;
    vr: boolean;
    ar: boolean;
    immersive: boolean;
    reason?: string;
  }> {
    if (!('xr' in navigator)) {
      return {
        supported: false,
        vr: false,
        ar: false,
        immersive: false,
        reason: 'WebXR not supported in this browser',
      };
    }

    const xr = navigator.xr as any;

    // Check VR support
    let vrSupported = false;
    try {
      vrSupported = await xr.isSessionSupported('immersive-vr');
    } catch (error) {
      console.warn('VR support check failed:', error);
    }

    // Check AR support
    let arSupported = false;
    try {
      arSupported = await xr.isSessionSupported('immersive-ar');
    } catch (error) {
      console.warn('AR support check failed:', error);
    }

    // Check inline (immersive desktop) support
    let immersiveSupported = false;
    try {
      immersiveSupported = await xr.isSessionSupported('inline');
    } catch (error) {
      console.warn('Inline support check failed:', error);
    }

    const supported = vrSupported || arSupported || immersiveSupported;

    return {
      supported,
      vr: vrSupported,
      ar: arSupported,
      immersive: immersiveSupported,
      reason: supported ? 'WebXR available' : 'WebXR not available on this device',
    };
  }

  /**
   * Get specific device capabilities
   */
  public async getDeviceCapabilities(): Promise<{
    hasVR: boolean;
    hasAR: boolean;
    hasHandTracking: boolean;
    hasEyeTracking: boolean;
    hasHitTest: boolean;
    hasPlaneDetection: boolean;
    maxResolution: { width: number; height: number };
    suggestedRefreshRate: number;
  }> {
    const xr = navigator.xr as any;
    const capabilities: any = {
      hasVR: false,
      hasAR: false,
      hasHandTracking: false,
      hasEyeTracking: false,
      hasHitTest: false,
      hasPlaneDetection: false,
      maxResolution: { width: 1920, height: 1080 },
      suggestedRefreshRate: 60,
    };

    try {
      // Test VR capabilities
      if (await xr.isSessionSupported('immersive-vr')) {
        capabilities.hasVR = true;

        // Try to get VR-specific capabilities
        try {
          const session = await xr.requestSession('immersive-vr', {
            requiredFeatures: [],
            optionalFeatures: ['hand-tracking', 'eye-tracking'],
          });

          capabilities.hasHandTracking = session.handTracking;
          capabilities.hasEyeTracking = session.eyeTracking;

          await session.end();
        } catch (error) {
          console.warn('VR capabilities check failed:', error);
        }
      }

      // Test AR capabilities
      if (await xr.isSessionSupported('immersive-ar')) {
        capabilities.hasAR = true;

        try {
          const session = await xr.requestSession('immersive-ar', {
            requiredFeatures: [],
            optionalFeatures: ['hit-test', 'plane-detection'],
          });

          capabilities.hasHitTest = session.hitTest;
          capabilities.hasPlaneDetection = session.planeDetection;

          await session.end();
        } catch (error) {
          console.warn('AR capabilities check failed:', error);
        }
      }

      // Test general capabilities
      try {
        const session = await xr.requestSession('inline');

        // Get resolution info if available
        if (session.device) {
          capabilities.maxResolution = {
            width: session.device.maximumAvailableViewRects[0]?.maxWidth || 1920,
            height: session.device.maximumAvailableViewRects[0]?.maxHeight || 1080,
          };

          capabilities.suggestedRefreshRate = session.device.suggestedRefreshRate || 60;
        }

        await session.end();
      } catch (error) {
        console.warn('General capabilities check failed:', error);
      }
    } catch (error) {
      console.warn('Device capabilities check failed:', error);
    }

    return capabilities;
  }

  /**
   * Clear cached support data
   */
  public clearCache(): void {
    this.cachedSupport = null;
  }

  /**
   * Get browser-specific recommendations
   */
  public getRecommendations(): string[] {
    const recommendations: string[] = [];

    if (!('xr' in navigator)) {
      recommendations.push('Use Chrome, Edge, or Firefox with WebXR enabled');
      recommendations.push('Ensure WebXR is enabled in browser flags');
      recommendations.push('Check device compatibility requirements');
      return recommendations;
    }

    const userAgent = navigator.userAgent.toLowerCase();

    if (userAgent.includes('chrome')) {
      recommendations.push('Chrome has excellent WebXR support');
    } else if (userAgent.includes('firefox')) {
      recommendations.push('Firefox supports WebXR with flag enabled');
    } else if (userAgent.includes('edge')) {
      recommendations.push('Edge has good WebXR support');
    } else if (userAgent.includes('safari')) {
      recommendations.push('Safari supports WebXR with WebKit features');
    } else {
      recommendations.push('Check browser compatibility for WebXR');
    }

    if (!('DeviceMotionEvent' in window)) {
      recommendations.push('Device motion sensors not available');
    }

    if (!('DeviceOrientationEvent' in window)) {
      recommendations.push('Device orientation sensors not available');
    }

    return recommendations;
  }
}