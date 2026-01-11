/**
 * Unit tests for Autobiographical Narrative (narrative.ts)
 *
 * Tests cover:
 * - Narrative configuration
 * - Narrative generation from memories
 * - Period-specific narratives
 * - Narrative highlights
 * - Helper functions (emotional arc, themes, growth)
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  DEFAULT_NARRATIVE_CONFIG,
  type NarrativeConfig,
  type NarrativeResult,
  extractThemes,
  summarizeGrowth,
  getPeriodName,
  calculateEmotionalArc,
} from './narrative';

// Mock narrative chapter data
const mockMemories = [
  { content: 'First learning session', emotional_valence: 0.5, topic: 'learning', timestamp: Date.now() - 100000, is_temporal_landmark: false },
  { content: 'Solved difficult problem', emotional_valence: 0.8, topic: 'problem-solving', timestamp: Date.now() - 90000, is_temporal_landmark: true },
  { content: 'Struggled with concept', emotional_valence: -0.3, topic: 'learning', timestamp: Date.now() - 80000, is_temporal_landmark: false },
  { content: 'Breakthrough moment', emotional_valence: 0.9, topic: 'learning', timestamp: Date.now() - 70000, is_temporal_landmark: true },
  { content: 'Helped peer', emotional_valence: 0.6, topic: 'collaboration', timestamp: Date.now() - 60000, is_temporal_landmark: false },
];

describe('Narrative Module', () => {
  describe('DEFAULT_NARRATIVE_CONFIG', () => {
    it('should have correct default values', () => {
      expect(DEFAULT_NARRATIVE_CONFIG.chapterSize).toBe(10);
      expect(DEFAULT_NARRATIVE_CONFIG.landmarksOnly).toBe(false);
      expect(DEFAULT_NARRATIVE_CONFIG.includeEmotions).toBe(true);
      expect(DEFAULT_NARRATIVE_CONFIG.maxChapters).toBe(10);
    });
  });

  describe('NarrativeConfig interface', () => {
    it('should accept valid configuration', () => {
      const config: NarrativeConfig = {
        chapterSize: 15,
        landmarksOnly: true,
        includeEmotions: false,
        maxChapters: 5,
      };

      expect(config.chapterSize).toBe(15);
      expect(config.landmarksOnly).toBe(true);
    });
  });

  describe('NarrativeResult interface', () => {
    it('should accept valid result', () => {
      const result: NarrativeResult = {
        studentId: 'student-123',
        chapters: [],
        summary: 'Test summary',
        totalMemories: 100,
        landmarksCount: 10,
        themes: ['learning', 'growth'],
        emotionalArc: [],
        generatedAt: Date.now(),
      };

      expect(result.studentId).toBe('student-123');
      expect(result.totalMemories).toBe(100);
      expect(result.landmarksCount).toBe(10);
    });
  });
});

describe('Helper Functions', () => {
  describe('getPeriodName', () => {
    it('should return correct period names based on progress', () => {
      expect(getPeriodName(0, 100)).toBe('Getting Started');
      expect(getPeriodName(15, 100)).toBe('Building Foundations');
      expect(getPeriodName(45, 100)).toBe('Gaining Momentum');
      expect(getPeriodName(75, 100)).toBe('Deepening Understanding');
      expect(getPeriodName(90, 100)).toBe('Mastery and Refinement');
    });

    it('should handle edge cases', () => {
      expect(getPeriodName(0, 1)).toBe('Getting Started');
      expect(getPeriodName(99, 100)).toBe('Mastery and Refinement');
    });
  });

  describe('extractThemes', () => {
    it('should extract topics from memories', () => {
      const themes = extractThemes(mockMemories);
      expect(themes).toContain('learning');
      expect(themes).toContain('problem-solving');
      expect(themes).toContain('collaboration');
    });

    it('should limit themes to 3 unique topics', () => {
      const manyMemories = [
        { topic: 'a', emotional_valence: 0.5 },
        { topic: 'b', emotional_valence: 0.5 },
        { topic: 'c', emotional_valence: 0.5 },
        { topic: 'd', emotional_valence: 0.5 },
      ] as any[];

      const themes = extractThemes(manyMemories);
      expect(themes.length).toBeLessThanOrEqual(4); // 3 topics + potential emotion theme
    });

    it('should add emotion-based themes', () => {
      const positiveMemories = [
        { topic: 'test', emotional_valence: 0.8 },
        { topic: 'test', emotional_valence: 0.7 },
      ] as any[];

      const themes = extractThemes(positiveMemories);
      expect(themes).toContain('Positive Experience');
    });

    it('should add challenge theme for negative valence', () => {
      const negativeMemories = [
        { topic: 'test', emotional_valence: -0.5 },
        { topic: 'test', emotional_valence: -0.7 },
      ] as any[];

      const themes = extractThemes(negativeMemories);
      expect(themes).toContain('Overcoming Challenges');
    });

    it('should handle empty memories array', () => {
      const themes = extractThemes([]);
      expect(themes).toEqual([]);
    });

    it('should handle memories without topics', () => {
      const noTopicMemories = [
        { emotional_valence: 0.5 },
        { emotional_valence: 0.3 },
      ] as any[];

      const themes = extractThemes(noTopicMemories);
      expect(Array.isArray(themes)).toBe(true);
    });
  });

  describe('summarizeGrowth', () => {
    it('should return strong progress for high success rate', () => {
      const successfulMemories = [
        { emotional_valence: 0.8 },
        { emotional_valence: 0.9 },
        { emotional_valence: 0.7 },
        { emotional_valence: 0.6 },
      ] as any[];

      const summary = summarizeGrowth(successfulMemories);
      expect(summary).toContain('Strong progress');
    });

    it('should return mixed experience for moderate success rate', () => {
      const mixedMemories = [
        { emotional_valence: 0.6 },
        { emotional_valence: -0.2 },
        { emotional_valence: 0.4 },
        { emotional_valence: -0.1 },
      ] as any[];

      const summary = summarizeGrowth(mixedMemories);
      expect(summary).toContain('Mixed experiences');
    });

    it('should return challenging period for low success rate', () => {
      const challengingMemories = [
        { emotional_valence: -0.5 },
        { emotional_valence: -0.7 },
        { emotional_valence: -0.3 },
      ] as any[];

      const summary = summarizeGrowth(challengingMemories);
      expect(summary).toContain('Challenging period');
    });

    it('should handle empty memories array', () => {
      const summary = summarizeGrowth([]);
      expect(summary).toBe('Challenging period requiring persistence'); // 0/0 success rate
    });
  });

  describe('calculateEmotionalArc', () => {
    it('should calculate emotional arc for chapters', () => {
      const chapters = [
        {
          period: 'Chapter 1',
          timeRange: { start: Date.now() - 2000, end: Date.now() - 1000 },
          memories: [
            { emotional_valence: 0.2 },
            { emotional_valence: 0.4 },
          ] as any[],
          themes: [],
          growthSummary: '',
          landmarkEvents: [],
        },
        {
          period: 'Chapter 2',
          timeRange: { start: Date.now() - 1000, end: Date.now() },
          memories: [
            { emotional_valence: 0.6 },
            { emotional_valence: 0.8 },
          ] as any[],
          themes: [],
          growthSummary: '',
          landmarkEvents: [],
        },
      ];

      const arc = calculateEmotionalArc(chapters);

      expect(arc).toHaveLength(2);
      expect(arc[0].period).toBe('Chapter 1');
      expect(arc[0].averageValence).toBeCloseTo(0.3, 1);
      expect(arc[1].averageValence).toBeCloseTo(0.7, 1);
    });

    it('should detect improving trend', () => {
      const chapters = [
        {
          period: 'Chapter 1',
          memories: [{ emotional_valence: 0.2 }] as any[],
          timeRange: { start: 0, end: 1 },
          themes: [],
          growthSummary: '',
          landmarkEvents: [],
        },
        {
          period: 'Chapter 2',
          memories: [{ emotional_valence: 0.8 }] as any[],
          timeRange: { start: 1, end: 2 },
          themes: [],
          growthSummary: '',
          landmarkEvents: [],
        },
      ];

      const arc = calculateEmotionalArc(chapters);
      expect(arc[1].trend).toBe('improving');
    });

    it('should detect declining trend', () => {
      const chapters = [
        {
          period: 'Chapter 1',
          memories: [{ emotional_valence: 0.8 }] as any[],
          timeRange: { start: 0, end: 1 },
          themes: [],
          growthSummary: '',
          landmarkEvents: [],
        },
        {
          period: 'Chapter 2',
          memories: [{ emotional_valence: 0.2 }] as any[],
          timeRange: { start: 1, end: 2 },
          themes: [],
          growthSummary: '',
          landmarkEvents: [],
        },
      ];

      const arc = calculateEmotionalArc(chapters);
      expect(arc[1].trend).toBe('declining');
    });

    it('should detect stable trend', () => {
      const chapters = [
        {
          period: 'Chapter 1',
          memories: [{ emotional_valence: 0.5 }] as any[],
          timeRange: { start: 0, end: 1 },
          themes: [],
          growthSummary: '',
          landmarkEvents: [],
        },
        {
          period: 'Chapter 2',
          memories: [{ emotional_valence: 0.6 }] as any[],
          timeRange: { start: 1, end: 2 },
          themes: [],
          growthSummary: '',
          landmarkEvents: [],
        },
      ];

      const arc = calculateEmotionalArc(chapters);
      expect(arc[1].trend).toBe('stable');
    });

    it('should return stable for first chapter', () => {
      const chapters = [
        {
          period: 'First',
          memories: [{ emotional_valence: 0.5 }] as any[],
          timeRange: { start: 0, end: 1 },
          themes: [],
          growthSummary: '',
          landmarkEvents: [],
        },
      ];

      const arc = calculateEmotionalArc(chapters);
      expect(arc[0].trend).toBe('stable');
    });

    it('should round average valence to 2 decimal places', () => {
      const chapters = [
        {
          period: 'Chapter 1',
          memories: [
            { emotional_valence: 0.33333 },
            { emotional_valence: 0.66666 },
          ] as any[],
          timeRange: { start: 0, end: 1 },
          themes: [],
          growthSummary: '',
          landmarkEvents: [],
        },
      ];

      const arc = calculateEmotionalArc(chapters);
      expect(arc[0].averageValence).toBe(0.5);
    });

    it('should handle empty chapter', () => {
      const chapters = [
        {
          period: 'Empty',
          memories: [] as any[],
          timeRange: { start: 0, end: 1 },
          themes: [],
          growthSummary: '',
          landmarkEvents: [],
        },
      ];

      const arc = calculateEmotionalArc(chapters);
      expect(arc[0].averageValence).toBeNaN();
    });
  });
});

describe('Module exports', () => {
  it('should export DEFAULT_NARRATIVE_CONFIG', () => {
    expect(DEFAULT_NARRATIVE_CONFIG).toBeDefined();
  });

  it('should export helper functions', () => {
    expect(typeof extractThemes).toBe('function');
    expect(typeof summarizeGrowth).toBe('function');
    expect(typeof getPeriodName).toBe('function');
    expect(typeof calculateEmotionalArc).toBe('function');
  });
});
