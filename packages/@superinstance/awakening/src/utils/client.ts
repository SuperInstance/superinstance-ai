/**
 * Awakening Client - API client for awakening system
 */

import type {
  AwakeningState,
  AwakeningRecommendation,
  TrackEventRequest,
  TrackEventResponse,
  GetAwakeningStateRequest,
  GetAwakeningStateResponse,
  UpdatePersonaRequest,
  CompleteDiscoveryStageRequest,
  SubmitToShowcaseRequest,
  GetInspirationFeedRequest,
  GetInspirationFeedResponse,
} from '../core/types';

export interface AwakeningClientConfig {
  apiUrl: string;
  apiKey?: string;
}

export class AwakeningClient {
  private config: AwakeningClientConfig;

  constructor(config: AwakeningClientConfig) {
    this.config = config;
  }

  // ========================================================================
  // EVENT TRACKING
  // ========================================================================

  async trackEvent(request: TrackEventRequest): Promise<TrackEventResponse> {
    const response = await fetch(`${this.config.apiUrl}/awakening/event`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.config.apiKey && { 'Authorization': `Bearer ${this.config.apiKey}` }),
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error(`Failed to track event: ${response.statusText}`);
    }

    return response.json();
  }

  // ========================================================================
  // STATE MANAGEMENT
  // ========================================================================

  async getState(request: GetAwakeningStateRequest): Promise<GetAwakeningStateResponse> {
    const response = await fetch(
      `${this.config.apiUrl}/awakening/state/${request.userId}`,
      {
        headers: {
          ...(this.config.apiKey && { 'Authorization': `Bearer ${this.config.apiKey}` }),
        },
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to get state: ${response.statusText}`);
    }

    return response.json();
  }

  // ========================================================================
  // DISCOVERY PATHS
  // ========================================================================

  async startDiscoveryPath(userId: string, pathId: string): Promise<boolean> {
    const response = await fetch(`${this.config.apiUrl}/awakening/discovery/start`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.config.apiKey && { 'Authorization': `Bearer ${this.config.apiKey}` }),
      },
      body: JSON.stringify({ userId, pathId }),
    });

    if (!response.ok) {
      throw new Error(`Failed to start discovery path: ${response.statusText}`);
    }

    return (await response.json()).success;
  }

  async completeDiscoveryStage(request: CompleteDiscoveryStageRequest): Promise<boolean> {
    const response = await fetch(`${this.config.apiUrl}/awakening/discovery/complete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.config.apiKey && { 'Authorization': `Bearer ${this.config.apiKey}` }),
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error(`Failed to complete discovery stage: ${response.statusText}`);
    }

    return (await response.json()).success;
  }

  // ========================================================================
  // SHOWCASE
  // ========================================================================

  async submitToShowcase(request: SubmitToShowcaseRequest): Promise<{ success: boolean; itemId?: string }> {
    const response = await fetch(`${this.config.apiUrl}/awakening/showcase/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.config.apiKey && { 'Authorization': `Bearer ${this.config.apiKey}` }),
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error(`Failed to submit to showcase: ${response.statusText}`);
    }

    return response.json();
  }

  async getInspirationFeed(request: GetInspirationFeedRequest): Promise<GetInspirationFeedResponse> {
    const url = new URL(`${this.config.apiUrl}/awakening/showcase/feed`);
    url.searchParams.append('type', request.feedType);
    if (request.limit) {
      url.searchParams.append('limit', request.limit.toString());
    }

    const response = await fetch(url.toString(), {
      headers: {
        ...(this.config.apiKey && { 'Authorization': `Bearer ${this.config.apiKey}` }),
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to get inspiration feed: ${response.statusText}`);
    }

    return response.json();
  }
}

// ========================================================================
// CLIENT FACTORY
// ========================================================================

export function createAwakeningClient(config: AwakeningClientConfig): AwakeningClient {
  return new AwakeningClient(config);
}
