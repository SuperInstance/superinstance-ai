import { describe, expect, test } from 'vitest';
import { createTestStudent, createTestPuzzle } from './fixtures';
import { calculateSkillGap } from '../../workers/skill-mill/lib/skill-gap';

describe('Curriculum Flow: Maya to Dolphin Detector', () => {
  test('Calculates correct gap for Week 8 student', async () => {
    const maya = createTestStudent({
      curriculum_week: 8,
      skills: { computer_vision: 0.15, system_integration: 0.45 },
      interests: { marine_biology: 0.85 }
    });

    const gap = await calculateSkillGap(maya, curriculum_targets.week_8);
    
    expect(gap.vector.computer_vision).toBeGreaterThan(0.20);
    expect(gap.interest_alignment).toBeGreaterThan(0.80);
    expect(gap.urgency).toBeGreaterThan(0.7); // Deadline soon
  });

  test('Reranker prefers marine-themed puzzles', async () => {
    const candidates = await retrieveCandidates(maya.gap_vector);
    const reranked = await rerank(candidates, maya.preferences);
    
    const topPick = reranked[0];
    expect(topPick.puzzle.interest_tags.marine_biology).toBeGreaterThan(0.5);
    expect(topPick.puzzle.id).toContain('dolphin');
  });
});