/**
 * Awakening Service - Backend service for Creative Awakening System
 *
 * Provides backend support for:
 * - Event tracking
 * - State management
 * - Discovery paths
 * - Showcase submission
 */

import { injectable } from 'inversify';
import { Event, Emitter } from '@theia/core/lib/common/event';
import type {
  AwakeningState,
  AwakeningExperience,
  AwakeningRecommendation,
  DiscoveryPath,
  ShowcaseItem,
  InspirationFeed,
  TrackEventRequest,
  TrackEventResponse,
} from '@superinstance/awakening';

// ============================================================================
// AWAKENING SERVICE PROXY INTERFACE
// ============================================================================

export const AwakeningServicePath = '/services/awakening';

export interface AwakeningServiceProxy {
  // Event Tracking
  trackEvent(request: TrackEventRequest): Promise<TrackEventResponse>;

  // State Management
  getState(userId: string): Promise<AwakeningState | null>;

  // Discovery Paths
  startDiscoveryPath(userId: string, pathId: string): Promise<boolean>;
  completeDiscoveryStage(userId: string, pathId: string, stageId: string): Promise<boolean>;

  // Showcase
  submitToShowcase(userId: string, item: Partial<ShowcaseItem>): Promise<{ success: boolean; itemId?: string }>;
  getInspirationFeed(userId: string, feedType: string, limit?: number): Promise<InspirationFeed>;

  // Events
  onExperienceUnlocked: Event<AwakeningExperience>;
  onStageProgression: Event<{ from: string; to: string }>;
  onPersonaEvolution: Event<{ from: string; to: string }>;
  onRecommendationUpdate: Event<AwakeningRecommendation[]>;
}

export type AwakeningServiceFactory = (path: string) => AwakeningServiceProxy;

// ============================================================================
// AWAKENING BACKEND SERVICE
// ============================================================================

@injectable()
export class AwakeningBackendService {

  protected readonly onExperienceUnlockedEmitter = new Emitter<AwakeningExperience>();
  protected readonly onStageProgressionEmitter = new Emitter<{ from: string; to: string }>();
  protected readonly onPersonaEvolutionEmitter = new Emitter<{ from: string; to: string }>();
  protected readonly onRecommendationUpdateEmitter = new Emitter<AwakeningRecommendation[]>();

  readonly onExperienceUnlocked = this.onExperienceUnlockedEmitter.event;
  readonly onStageProgression = this.onStageProgressionEmitter.event;
  readonly onPersonaEvolution = this.onPersonaEvolutionEmitter.event;
  readonly onRecommendationUpdate = this.onRecommendationUpdateEmitter.event;

  // In production, this would connect to the awakening worker
  // For now, it provides a local implementation

  async trackEvent(request: TrackEventRequest): Promise<TrackEventResponse> {
    // Implementation would forward to awakening worker
    console.log('Tracking event:', request);
    return {
      success: true,
    };
  }

  async getState(userId: string): Promise<AwakeningState | null> {
    // Implementation would fetch from awakening worker
    return null;
  }

  async startDiscoveryPath(userId: string, pathId: string): Promise<boolean> {
    console.log('Starting discovery path:', pathId, 'for user:', userId);
    return true;
  }

  async completeDiscoveryStage(userId: string, pathId: string, stageId: string): Promise<boolean> {
    console.log('Completing stage:', stageId, 'in path:', pathId, 'for user:', userId);
    return true;
  }

  async submitToShowcase(userId: string, item: Partial<ShowcaseItem>): Promise<{ success: boolean; itemId?: string }> {
    console.log('Submitting to showcase:', item, 'for user:', userId);
    return {
      success: true,
      itemId: `item_${Date.now()}`,
    };
  }

  async getInspirationFeed(userId: string, feedType: string, limit?: number): Promise<InspirationFeed> {
    // Implementation would fetch from inspiration worker
    return {
      id: 'feed_1',
      name: 'Community Showcase',
      description: 'Amazing creations from the community',
      type: feedType as any,
      items: [],
      lastUpdated: new Date().toISOString(),
    };
  }

  // Event emitters
  fireExperienceUnlocked(experience: AwakeningExperience): void {
    this.onExperienceUnlockedEmitter.fire(experience);
  }

  fireStageProgression(from: string, to: string): void {
    this.onStageProgressionEmitter.fire({ from, to });
  }

  firePersonaEvolution(from: string, to: string): void {
    this.onPersonaEvolutionEmitter.fire({ from, to });
  }

  fireRecommendationUpdate(recommendations: AwakeningRecommendation[]): void {
    this.onRecommendationUpdateEmitter.fire(recommendations);
  }
}
