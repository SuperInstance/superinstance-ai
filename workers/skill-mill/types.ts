// Core domain types
export interface StudentStateVector {
  id: string;
  version: number;
  curriculum_track: string;
  curriculum_week: number;
  skills: Record<string, number>;
  meta_skills: Record<string, number>;
  interests: Record<string, number>;
  velocity: {
    skill_gain_per_hour: number;
    concept_mastery_half_life: number; // days
  };
  completed_puzzles: string[];
  next_deadline?: string; // ISO date
  last_active: string; // ISO timestamp
}

export interface PuzzleVector {
  id: string;
  fuse_grade: 1 | 2 | 3 | 4;
  title: string;
  description: string;
  stage: 1 | 2 | 3 | 4;
  components_allowed: string[];
  solution: {
    components: Array<{ id: string; type: string; pins: Record<string, string> }>;
    explanation: string;
  };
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
  prereqs: string[];
  standards: string[];
  alignment_prompt: string;
}

export interface GapVector {
  vector: Record<string, number>;
  urgency: number; // 0.0 to 1.0
  estimated_time_hours: number;
}

export interface CapabilityToken {
  issuer: string;
  subject: string;
  capabilities: {
    max_gpu_concurrent: number;
    can_export_firmware: boolean;
    can_access_bazaar: boolean;
    can_share_hardware: boolean;
  };
  expires: string; // ISO
  signature: string;
}

// Worker environment bindings
export interface Env {
  STUDENT_STATE: D1Database;
  PUZZLE_INDEX: VectorizeIndex;
  PROJECT_STORAGE: R2Bucket;
  AI_GATEWAY: Ai;
  GAP_CACHE: KVNamespace;
  WORKER_SECRET: string;
}

// API request/response types
export interface GeneratePuzzleRequest {
  student_id: string;
  gap_vector: GapVector;
}

export interface GeneratePuzzleResponse {
  puzzle: PuzzleVector;
  adapted_puzzle?: PuzzleVector;
  ace_prompt: string;
  capability_token: CapabilityToken;
}