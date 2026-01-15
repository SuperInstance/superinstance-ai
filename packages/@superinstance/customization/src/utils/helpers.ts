/**
 * User Customization Framework - Utility Functions
 */

import { UserProfile, UserPersona, ExperienceLevel } from '../core/types';

/**
 * Convert profile to JSON
 */
export function profileToJSON(profile: UserProfile): string {
  return JSON.stringify(profile, null, 2);
}

/**
 * Parse profile from JSON
 */
export function profileFromJSON(json: string): UserProfile {
  return JSON.parse(json);
}

/**
 * Validate profile structure
 */
export function validateProfile(profile: any): profile is UserProfile {
  return (
    profile &&
    typeof profile === 'object' &&
    typeof profile.id === 'string' &&
    typeof profile.name === 'string' &&
    Object.values(UserPersona).includes(profile.persona) &&
    Object.values(ExperienceLevel).includes(profile.experienceLevel) &&
    profile.layout &&
    profile.interaction &&
    profile.aiAssistance &&
    profile.visual &&
    profile.workflow &&
    profile.learning &&
    profile.metadata
  );
}

/**
 * Generate profile ID
 */
export function generateProfileId(): string {
  return `profile-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Clone profile
 */
export function cloneProfile(profile: UserProfile): UserProfile {
  return JSON.parse(JSON.stringify(profile));
}

/**
 * Merge profiles (profile2 overrides profile1)
 */
export function mergeProfiles(profile1: UserProfile, profile2: Partial<UserProfile>): UserProfile {
  return {
    ...profile1,
    ...profile2,
    layout: { ...profile1.layout, ...profile2.layout },
    interaction: { ...profile1.interaction, ...profile2.interaction },
    aiAssistance: { ...profile1.aiAssistance, ...profile2.aiAssistance },
    visual: { ...profile1.visual, ...profile2.visual },
    workflow: { ...profile1.workflow, ...profile2.workflow },
    learning: { ...profile1.learning, ...profile2.learning },
    metadata: { ...profile1.metadata, ...profile2.metadata },
  };
}

/**
 * Get profile display name
 */
export function getProfileDisplayName(profile: UserProfile): string {
  return profile.name || `${profile.persona} Profile`;
}

/**
 * Check if profile is default
 */
export function isDefaultProfile(profile: UserProfile): boolean {
  return profile.metadata.isTemplate || false;
}

/**
 * Get profile tags
 */
export function getProfileTags(profile: UserProfile): string[] {
  return profile.metadata.tags || [];
}

/**
 * Filter profiles by persona
 */
export function filterByPersona(profiles: UserProfile[], persona: UserPersona): UserProfile[] {
  return profiles.filter((p) => p.persona === persona);
}

/**
 * Filter profiles by tags
 */
export function filterByTags(profiles: UserProfile[], tags: string[]): UserProfile[] {
  return profiles.filter((p) => tags.some((tag) => getProfileTags(p).includes(tag)));
}

/**
 * Sort profiles by name
 */
export function sortByName(profiles: UserProfile[]): UserProfile[] {
  return [...profiles].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Sort profiles by modified date
 */
export function sortByModifiedDate(profiles: UserProfile[]): UserProfile[] {
  return [...profiles].sort(
    (a, b) => new Date(b.modifiedAt).getTime() - new Date(a.modifiedAt).getTime()
  );
}

/**
 * Search profiles
 */
export function searchProfiles(profiles: UserProfile[], query: string): UserProfile[] {
  const lowerQuery = query.toLowerCase();
  return profiles.filter(
    (p) =>
      p.name.toLowerCase().includes(lowerQuery) ||
      p.metadata.description?.toLowerCase().includes(lowerQuery) ||
      getProfileTags(p).some((tag) => tag.toLowerCase().includes(lowerQuery))
  );
}

/**
 * Calculate profile compatibility score
 */
export function calculateCompatibility(
  profile1: UserProfile,
  profile2: UserProfile
): number {
  let score = 0;
  let factors = 0;

  // Persona match
  if (profile1.persona === profile2.persona) {
    score += 30;
  }
  factors++;

  // Experience level proximity
  const levelDiff = Math.abs(
    Object.values(ExperienceLevel).indexOf(profile1.experienceLevel) -
      Object.values(ExperienceLevel).indexOf(profile2.experienceLevel)
  );
  score += Math.max(0, 20 - levelDiff * 5);
  factors++;

  // Layout similarity
  if (profile1.layout.preset === profile2.layout.preset) {
    score += 15;
  }
  factors++;

  // Interaction style
  if (profile1.interaction.style === profile2.interaction.style) {
    score += 15;
  }
  factors++;

  // Visual preferences
  if (profile1.visual.themeMode === profile2.visual.themeMode) {
    score += 10;
  }
  factors++;

  // AI assistance level
  if (profile1.aiAssistance.level === profile2.aiAssistance.level) {
    score += 10;
  }
  factors++;

  return Math.round(score);
}

/**
 * Recommend profiles based on behavior
 */
export function recommendProfiles(
  allProfiles: UserProfile[],
  userBehavior: {
    preferredStyle?: string;
    errorRate?: number;
    sessionDuration?: number;
    multitaskingFrequency?: number;
  }
): UserProfile[] {
  const scores = allProfiles.map((profile) => {
    let score = 0;

    // Style preference
    if (userBehavior.preferredStyle === profile.interaction.style) {
      score += 30;
    }

    // Error rate suggests assistance level
    if (userBehavior.errorRate !== undefined) {
      if (userBehavior.errorRate > 0.3 && profile.aiAssistance.level === 'guided') {
        score += 25;
      } else if (userBehavior.errorRate < 0.1 && profile.aiAssistance.level === 'on_demand') {
        score += 25;
      }
    }

    // Session duration suggests visual settings
    if (userBehavior.sessionDuration && userBehavior.sessionDuration > 3600) {
      if (profile.visual.accessibility.reduceMotion) {
        score += 20;
      }
    }

    // Multitasking suggests workflow
    if (userBehavior.multitaskingFrequency && userBehavior.multitaskingFrequency > 0.5) {
      if (profile.workflow.multitasking === 'unlimited') {
        score += 25;
      }
    }

    return { profile, score };
  });

  return scores
    .sort((a, b) => b.score - a.score)
    .filter((s) => s.score > 0)
    .slice(0, 5)
    .map((s) => s.profile);
}

/**
 * Format profile for export
 */
export function formatProfileForExport(profile: UserProfile): string {
  const exportData = {
    ...profile,
    exportedAt: new Date().toISOString(),
    version: '1.0.0',
  };

  return JSON.stringify(exportData, null, 2);
}

/**
 * Parse profile from import
 */
export function parseProfileFromImport(json: string, validate = true): UserProfile {
  const data = JSON.parse(json);

  if (validate && !validateProfile(data)) {
    throw new Error('Invalid profile structure');
  }

  // Remove export metadata
  const { exportedAt, ...profile } = data;

  // Generate new ID and timestamps
  return {
    ...profile,
    id: generateProfileId(),
    createdAt: new Date(),
    modifiedAt: new Date(),
  };
}

/**
 * Debounce function
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null;

  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

/**
 * Throttle function
 */
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle: boolean;

  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}
