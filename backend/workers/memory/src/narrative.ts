/**
 * Autobiographical Narrative Generation
 *
 * Generates coherent narrative summaries from episodic memories.
 * Organizes memories into chapters based on temporal progression.
 */

import { MemoryConsolidationEngine } from '../../../studylog-github/backend/lib/memory-system';
import type { NarrativeChapter } from '../../../studylog-github/backend/lib/memory-system';
import type { Env } from './index';

/**
 * Narrative configuration
 */
export interface NarrativeConfig {
  // Number of memories per chapter
  chapterSize: number;

  // Include only landmarks
  landmarksOnly: boolean;

  // Include emotional analysis
  includeEmotions: boolean;

  // Maximum chapters to generate
  maxChapters: number;
}

/**
 * Narrative generation result
 */
export interface NarrativeResult {
  studentId: string;
  chapters: NarrativeChapter[];
  summary: string;
  totalMemories: number;
  landmarksCount: number;
  themes: string[];
  emotionalArc: {
    period: string;
    averageValence: number;
    trend: 'improving' | 'declining' | 'stable';
  }[];
  generatedAt: number;
}

/**
 * Default narrative configuration
 */
export const DEFAULT_NARRATIVE_CONFIG: NarrativeConfig = {
  chapterSize: 10,
  landmarksOnly: false,
  includeEmotions: true,
  maxChapters: 10,
};

/**
 * Generate autobiographical narrative for a student
 */
export async function generateNarrative(
  env: Env,
  studentId: string,
  config: NarrativeConfig = DEFAULT_NARRATIVE_CONFIG
): Promise<NarrativeResult> {
  const { getMemoryEngine } = await import('../../../studylog-github/backend/lib/memory-system');
  const engine = getMemoryEngine();

  // Load student profile
  await loadStudentProfile(env.DB, engine, studentId);

  // Generate base narrative
  const baseNarrative = engine.generateAutobiographicalNarrative(studentId);

  // Calculate emotional arc
  const emotionalArc = calculateEmotionalArc(baseNarrative.chapters);

  return {
    studentId,
    chapters: baseNarrative.chapters.slice(0, config.maxChapters),
    summary: baseNarrative.summary,
    totalMemories: baseNarrative.totalMemories,
    landmarksCount: baseNarrative.landmarksCount,
    themes: baseNarrative.themes,
    emotionalArc,
    generatedAt: Date.now(),
  };
}

/**
 * Generate narrative for a specific time period
 */
export async function generatePeriodNarrative(
  env: Env,
  studentId: string,
  startDate: number,
  endDate: number
): Promise<NarrativeResult> {
  // Fetch memories for the period
  const memories = await env.DB
    .prepare(
      'SELECT * FROM memories WHERE student_id = ? AND timestamp >= ? AND timestamp <= ? ORDER BY timestamp ASC'
    )
    .bind(studentId, startDate, endDate)
    .all();

  if (memories.results.length === 0) {
    return {
      studentId,
      chapters: [],
      summary: 'No memories found for this period',
      totalMemories: 0,
      landmarksCount: 0,
      themes: [],
      emotionalArc: [],
      generatedAt: Date.now(),
    };
  }

  // Group into chapters
  const chapterSize = Math.max(5, Math.floor(memories.results.length / 5));
  const chapters: NarrativeChapter[] = [];

  for (let i = 0; i < memories.results.length; i += chapterSize) {
    const chapterMemories = memories.results.slice(i, i + chapterSize);
    const chapterLandmarks = chapterMemories.filter((m: any) => m.is_temporal_landmark);

    chapters.push({
      period: getPeriodName(i, memories.results.length),
      timeRange: {
        start: chapterMemories[0].timestamp,
        end: chapterMemories[chapterMemories.length - 1].timestamp,
      },
      memories: chapterMemories,
      themes: extractThemes(chapterMemories),
      growthSummary: summarizeGrowth(chapterMemories),
      landmarkEvents: chapterLandmarks.map((m: any) => m.content),
    });
  }

  return {
    studentId,
    chapters,
    summary: `Narrative for period ${new Date(startDate).toLocaleDateString()} to ${new Date(endDate).toLocaleDateString()}`,
    totalMemories: memories.results.length,
    landmarksCount: memories.results.filter((m: any) => m.is_temporal_landmark).length,
    themes: extractThemes(memories.results),
    emotionalArc: calculateEmotionalArc(chapters),
    generatedAt: Date.now(),
  };
}

/**
 * Get narrative highlights (key moments)
 */
export async function getNarrativeHighlights(
  env: Env,
  studentId: string,
  limit = 10
): Promise<{
  landmarks: Array<{
    id: string;
    content: string;
    timestamp: number;
    type: string;
    reason: string;
  }>;
  breakthroughs: string[];
  challenges: string[];
  achievements: string[];
}> {
  // Get temporal landmarks
  const landmarks = await env.DB
    .prepare(
      'SELECT id, content, timestamp, landmark_type, landmark_reason FROM memories WHERE student_id = ? AND is_temporal_landmark = 1 ORDER BY timestamp DESC LIMIT ?'
    )
    .bind(studentId, limit)
    .all();

  // Get breakthrough moments (high positive valence)
  const breakthroughs = await env.DB
    .prepare(
      'SELECT content FROM memories WHERE student_id = ? AND emotional_valence > 0.5 ORDER BY emotional_valence DESC LIMIT ?'
    )
    .bind(studentId, Math.floor(limit / 2))
    .all();

  // Get challenges (negative valence)
  const challenges = await env.DB
    .prepare(
      'SELECT content FROM memories WHERE student_id = ? AND emotional_valence < -0.3 ORDER BY emotional_valence ASC LIMIT ?'
    )
    .bind(studentId, Math.floor(limit / 2))
    .all();

  // Get achievements (high importance)
  const achievements = await env.DB
    .prepare(
      'SELECT content FROM memories WHERE student_id = ? AND importance >= 8 ORDER BY importance DESC LIMIT ?'
    )
    .bind(studentId, limit)
    .all();

  return {
    landmarks: landmarks.results.map((row: any) => ({
      id: row.id,
      content: row.content,
      timestamp: row.timestamp,
      type: row.landmark_type,
      reason: row.landmark_reason,
    })),
    breakthroughs: breakthroughs.results.map((r: any) => r.content),
    challenges: challenges.results.map((r: any) => r.content),
    achievements: achievements.results.map((r: any) => r.content),
  };
}

// ============================================================================
// Helper Functions
// ============================================================================

async function loadStudentProfile(
  db: D1Database,
  engine: MemoryConsolidationEngine,
  studentId: string
): Promise<void> {
  const episodicResult = await db
    .prepare('SELECT * FROM memories WHERE student_id = ? AND memory_type = ?')
    .bind(studentId, 'episodic')
    .all();

  const semanticResult = await db
    .prepare('SELECT * FROM semantic_memories WHERE student_id = ?')
    .bind(studentId)
    .all();

  const proceduralResult = await db
    .prepare('SELECT * FROM procedural_memories WHERE student_id = ?')
    .bind(studentId)
    .all();

  const profileResult = await db
    .prepare('SELECT * FROM learning_profiles WHERE student_id = ?')
    .bind(studentId)
    .first();

  if (!profileResult && episodicResult.results.length === 0) {
    return;
  }

  const state = {
    profiles: {
      [studentId]: {
        episodicMemories: episodicResult.results,
        semanticMemories: semanticResult.results,
        proceduralMemories: proceduralResult.results,
        workingMemory: JSON.parse((profileResult?.working_memory as string) || '[]'),
        shortTermMemory: JSON.parse((profileResult?.short_term_memory as string) || '[]'),
        longTermMemory: JSON.parse((profileResult?.long_term_memory as string) || '[]'),
        totalImportanceAccumulated: (profileResult?.total_importance as number) || 0,
        lastConsolidation: (profileResult?.last_consolidation as number) || Date.now(),
        consolidationCount: (profileResult?.consolidation_count as number) || 0,
        landmarks: [],
        memoriesByTopic: JSON.parse((profileResult?.memories_by_topic as string) || '{}'),
        avgRetention: (profileResult?.avg_retention as number) || 1.0,
      },
    },
    globalConsolidations: 0,
  };

  engine.restoreState(state);
}

function calculateEmotionalArc(
  chapters: NarrativeChapter[]
): Array<{ period: string; averageValence: number; trend: 'improving' | 'declining' | 'stable' }> {
  return chapters.map((chapter, i) => {
    const avgValence =
      chapter.memories.reduce((sum, m) => sum + (m as any).emotional_valence || 0, 0) /
      chapter.memories.length;

    let trend: 'improving' | 'declining' | 'stable' = 'stable';
    if (i > 0) {
      const prevValence =
        chapters[i - 1].memories.reduce(
          (sum, m) => sum + (m as any).emotional_valence || 0,
          0
        ) / chapters[i - 1].memories.length;
      const diff = avgValence - prevValence;
      trend = diff > 0.2 ? 'improving' : diff < -0.2 ? 'declining' : 'stable';
    }

    return {
      period: chapter.period,
      averageValence: Math.round(avgValence * 100) / 100,
      trend,
    };
  });
}

function getPeriodName(index: number, total: number): string {
  const progress = index / total;
  if (progress < 0.2) return 'Getting Started';
  if (progress < 0.4) return 'Building Foundations';
  if (progress < 0.6) return 'Gaining Momentum';
  if (progress < 0.8) return 'Deepening Understanding';
  return 'Mastery and Refinement';
}

function extractThemes(memories: any[]): string[] {
  const themes: string[] = [];
  const topics = memories.map((m) => m.topic).filter(Boolean);
  const uniqueTopics = [...new Set(topics)];
  themes.push(...uniqueTopics.slice(0, 3));

  const avgEmotion =
    memories.reduce((sum, m) => sum + (m.emotional_valence || 0), 0) / memories.length;
  if (avgEmotion > 0.3) themes.push('Positive Experience');
  if (avgEmotion < -0.3) themes.push('Overcoming Challenges');

  return [...new Set(themes)];
}

function summarizeGrowth(memories: any[]): string {
  const successes = memories.filter((m) => (m.emotional_valence || 0) > 0).length;
  const total = memories.length;
  const successRate = total > 0 ? successes / total : 0;

  if (successRate > 0.7) return 'Strong progress with many successes';
  if (successRate > 0.4) return 'Mixed experiences with learning moments';
  return 'Challenging period requiring persistence';
}
