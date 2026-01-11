# Data Model Specifications

## Student State Vector

interface StudentStateVector {
  // Core Skills
  mechanical_assembly: number;      // 0.0 - 1.0
  circuit_debugging: number;
  embedded_programming: number;
  computer_vision: number;
  vector_math: number;
  system_integration: number;
  
  // Meta-Skills
  error_recovery: number;
  abstraction_lift: number;
  documentation_reading: number;
  safety_practices: number;
  
  // Interests (-1 to 1)
  interests: {
    marine_biology: number;
    robotics: number;
    agriculture: number;
    art: number;
    aerospace: number;
  };
  
  // Learning Dynamics
  velocity: {
    skill_gain_per_hour: number;
    concept_mastery_half_life: number; // days
  };
}

## Puzzle Vector

interface PuzzleVector {
  id: string;
  fuse_grade: 1 | 2 | 3 | 4;
  skills_taught: Record<string, number>;
  difficulty: {
    conceptual_complexity: number;
    mechanical_complexity: number;
    debugging_complexity: number;
    abstraction_required: number;
  };
  interest_tags: Record<string, number>;
  work_ratio: {
    time_minutes_expected: number;
    grain_reward: number;
    skill_gain_per_minute: number;
    failure_rate_predicted: number;
  };
  prerequisites: string[];
  standards: string[]; // NGSS, CSTA
}