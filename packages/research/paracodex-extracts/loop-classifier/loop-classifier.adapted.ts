/**
 * ParaCodex Loop Classification - Adapted for Game Loops
 *
 * WHY THIS IS CLEVER:
 * 1. Converts qualitative loop analysis into discrete classification
 * 2. Prevents parallelization of unsafe loops (Type E)
 * 3. Maps each type to specific optimization patterns
 * 4. Reduces data thrashing through explicit strategy
 *
 * PARACODEX ORIGINAL:
 * - Types A-G for GPU parallelization
 * - Decision tree based on loop characteristics
 * - Maps to OpenMP pragmas
 *
 * SUPERINSTANCE.AI ADAPTATION:
 * - Same taxonomy for game loops
 * - Maps to Godot/GPU patterns
 * - Adds game-specific patterns (physics, AI, rendering)
 */

// Original ParaCodex loop types
export enum ParaCodexLoopType {
  TYPE_A = 'DENSE',                    // Constant bounds, data-parallel
  TYPE_B = 'SPARSE_CSR',              // Inner bound varies
  TYPE_C1 = 'ITERATIVE_SOLVERS',       // Stage-dependent with scratch swap
  TYPE_C2 = 'MULTIGRID',              // Hierarchical level traversal
  TYPE_D = 'HISTOGRAM',               // Indirect writes
  TYPE_E = 'RECURRENCE',              // Loop-carried dependencies (NOT parallelizable)
  TYPE_F = 'REDUCTION',               // Scalar accumulation
  TYPE_G = 'STENCIL'                  // Neighbor access
}

// Game-specific loop types (extension of ParaCodex)
export enum GameLoopType {
  PHYSICS_UPDATE = 'PHYSICS_UPDATE',           // Parallel with collision detection
  AI_BEHAVIOR = 'AI_BEHAVIOR',                 // Parallel independent NPCs
  RENDERING = 'RENDERING',                     // GPU-friendly parallel
  ANIMATION = 'ANIMATION',                     // Parallel bone updates
  PATHFINDING = 'PATHFINDING',                 // Parallel independent paths
  PARTICLE_SYSTEM = 'PARTICLE_SYSTEM',         // Embarrassingly parallel
  AUDIO_PROCESSING = 'AUDIO_PROCESSING',       // Parallel audio streams
  SCRIPT_EXECUTION = 'SCRIPT_EXECUTION',       // Sequential (Type E)
  STATE_MACHINE = 'STATE_MACHINE',             // Stage-dependent (Type C)
  NETWORK_SYNC = 'NETWORK_SYNC'               // Sequential (Type E)
}

export interface GameLoop {
  name: string;
  iterations: number;
  accessPattern: 'dense' | 'sparse' | 'stencil' | 'reduction';
  dependencies: string[];
  isStageDependent: boolean;
  hasIndirectWrites: boolean;
  hasLoopCarriedDep: boolean;
  priority: 'CRITICAL' | 'IMPORTANT' | 'SECONDARY' | 'AVOID';
}

export interface LoopClassification {
  loop: GameLoop;
  type: GameLoopType | ParaCodexLoopType;
  parallelizable: boolean;
  pattern: string;
  reasoning: string;
  expectedSpeedup: number;
}

/**
 * Game Loop Classifier
 *
 * Uses ParaCodex decision tree adapted for game loops
 */
export class GameLoopClassifier {
  /**
   * Classify a game loop using ParaCodex taxonomy
   */
  classify(loop: GameLoop): LoopClassification {
    // ParaCodex decision tree - adapted for games

    // Check 1: Loop-carried dependencies (ParaCodex Type E)
    if (loop.hasLoopCarriedDep) {
      return {
        loop,
        type: ParaCodexLoopType.TYPE_E,
        parallelizable: false,
        pattern: 'SEQUENTIAL_ONLY',
        reasoning: 'Loop-carried dependency prevents parallelization',
        expectedSpeedup: 1.0
      };
    }

    // Check 2: Stage-dependent (ParaCodex Type C)
    if (loop.isStageDependent) {
      return {
        loop,
        type: ParaCodexLoopType.TYPE_C1,
        parallelizable: true,
        pattern: 'OUTER_PARALLEL_INNER_SERIAL',
        reasoning: 'Multi-stage algorithm - outer parallel only',
        expectedSpeedup: 2.0
      };
    }

    // Check 3: Indirect writes (ParaCodex Type D)
    if (loop.hasIndirectWrites) {
      return {
        loop,
        type: ParaCodexLoopType.TYPE_D,
        parallelizable: true,
        pattern: 'PARALLEL_WITH_ATOMIC',
        reasoning: 'Indirect writes require atomic updates',
        expectedSpeedup: 1.5
      };
    }

    // Check 4: Access pattern (ParaCodex Types A, B, F, G)
    switch (loop.accessPattern) {
      case 'stencil':
        return {
          loop,
          type: ParaCodexLoopType.TYPE_G,
          parallelizable: true,
          pattern: 'GPU_KERNEL_WITH_COLLAPSE',
          reasoning: 'Stencil access pattern - GPU-friendly',
          expectedSpeedup: 3.0
        };

      case 'reduction':
        return {
          loop,
          type: ParaCodexLoopType.TYPE_F,
          parallelizable: true,
          pattern: 'PARALLEL_WITH_REDUCTION',
          reasoning: 'Reduction pattern - use parallel reduction',
          expectedSpeedup: 2.5
        };

      case 'sparse':
        return {
          loop,
          type: ParaCodexLoopType.TYPE_B,
          parallelizable: true,
          pattern: 'OUTER_PARALLEL_INNER_CONDITIONAL',
          reasoning: 'Sparse access - outer parallel only',
          expectedSpeedup: 2.0
        };

      default: // dense
        return {
          loop,
          type: ParaCodexLoopType.TYPE_A,
          parallelizable: true,
          pattern: 'FULL_GPU_PARALLEL',
          reasoning: 'No dependencies - fully parallelizable',
          expectedSpeedup: 4.0
        };
    }
  }

  /**
   * Assess loop priority (ParaCodex pattern)
   */
  assessPriority(loop: GameLoop): GameLoop['priority'] {
    const work = loop.iterations * this.estimateOpsPerIteration(loop);

    if (work > 1000000 || loop.priority === 'CRITICAL') {
      return 'CRITICAL';
    } else if (work > 100000 || loop.priority === 'IMPORTANT') {
      return 'IMPORTANT';
    } else if (work > 10000) {
      return 'SECONDARY';
    } else {
      return 'AVOID';
    }
  }

  /**
   * Estimate operations per iteration (ParaCodex pattern)
   */
  private estimateOpsPerIteration(loop: GameLoop): number {
    switch (loop.accessPattern) {
      case 'dense': return 100;
      case 'sparse': return 50;
      case 'stencil': return 200;
      case 'reduction': return 10;
      default: return 50;
    }
  }

  /**
   * Generate optimization plan based on classification
   */
  generateOptimizationPlan(classification: LoopClassification): string {
    if (!classification.parallelizable) {
      return `// ${classification.loop.name} is NOT parallelizable
// Reason: ${classification.reasoning}
// Pattern: ${classification.pattern}

// Keep sequential - no optimization possible
`;
    }

    return `// ${classification.loop.name} optimization
// Type: ${classification.type}
// Expected Speedup: ${classification.expectedSpeedup}x
// Pattern: ${classification.pattern}

// Generated code:
${this.generateOptimizedCode(classification)}
`;
  }

  private generateOptimizedCode(classification: LoopClassification): string {
    switch (classification.pattern) {
      case 'FULL_GPU_PARALLEL':
        return `
// ParaCodex Type A: Full GPU parallelization
#pragma omp target teams loop collapse(2)
for (int i = 0; i < N; i++) {
    for (int j = 0; j < M; j++) {
        result[i][j] = compute(i, j);
    }
}

// Godot equivalent:
@export func compute():
    var threads = RenderingDevice.COMPUTE_THREADS
    var x_groups = ceil(N / float(threads.x))
    var y_groups = ceil(M / float(threads.y))
    rendering_device.compute_list_bind_compute_pipeline(compute_pipeline)
    rendering_device.compute_list_dispatch(x_groups, y_groups, 1)
`;

      case 'OUTER_PARALLEL_INNER_SERIAL':
        return `
// ParaCodex Type C: Stage-dependent algorithms
#pragma omp target teams
for (int k = 0; k < K; k++) {
    for (int j = 0; j < J; j++) {
        // Stage loop MUST be serial
        for (int stage = 0; stage < S; stage++) {
            compute_stage(k, j, stage);
        }
    }
}

// Godot equivalent: Process in parallel, serialize stages
func process_parallel():
    var threads = []
    for k in range(K):
        for j in range(J):
            threads.push(process_stage_serial.bind(k, j))
    await Promise.all(threads)

func process_stage_serial(k, j):
    for stage in range(S):
        compute_stage(k, j, stage)
`;

      case 'PARALLEL_WITH_ATOMIC':
        return `
// ParaCodex Type D: Indirect writes with atomics
#pragma omp target teams loop
for (int i = 0; i < N; i++) {
    int idx = compute_index(i);
    #pragma omp atomic
    result[idx] += value[i];
}

// Godot equivalent: Use shader with atomic operations
// In compute shader:
shared float result[N];
void compute_main(uint idx) {
    int target_idx = compute_index(idx);
    atomicAdd(result[target_idx], value[idx]);
}
`;

      case 'PARALLEL_WITH_REDUCTION':
        return `
// ParaCodex Type F: Reduction pattern
#pragma omp target teams loop reduction(+:sum)
for (int i = 0; i < N; i++) {
    sum += data[i];
}

// Godot equivalent: Use compute shader reduction
// In compute shader:
groupshared float shared_sum[GROUP_SIZE];
void compute_main(uint gid) {
    shared_sum[gid] = data[gid];
    GroupMemoryBarrierWithGroupSync();
    // Parallel reduction in shared memory
    for (uint stride = GROUP_SIZE / 2; stride > 0; stride /= 2) {
        if (gid < stride) {
            shared_sum[gid] += shared_sum[gid + stride];
        }
        GroupMemoryBarrierWithGroupSync();
    }
}
`;

      default:
        return '// No optimization pattern available';
    }
  }
}

// Example usage
const classifier = new GameLoopClassifier();

// Example 1: Physics update loop (parallelizable)
const physicsLoop: GameLoop = {
  name: 'physics_update',
  iterations: 1000,
  accessPattern: 'dense',
  dependencies: [],
  isStageDependent: false,
  hasIndirectWrites: false,
  hasLoopCarriedDep: false,
  priority: 'CRITICAL'
};

const physicsClass = classifier.classify(physicsLoop);
console.log(physicsClass);
// {
//   type: 'DENSE',
//   parallelizable: true,
//   pattern: 'FULL_GPU_PARALLEL',
//   expectedSpeedup: 4.0
// }

// Example 2: Script execution (sequential)
const scriptLoop: GameLoop = {
  name: 'script_execution',
  iterations: 100,
  accessPattern: 'dense',
  dependencies: ['previous_state'],
  isStageDependent: false,
  hasIndirectWrites: false,
  hasLoopCarriedDep: true,  // Sequential!
  priority: 'IMPORTANT'
};

const scriptClass = classifier.classify(scriptLoop);
console.log(scriptClass);
// {
//   type: 'RECURRENCE',
//   parallelizable: false,
//   pattern: 'SEQUENTIAL_ONLY',
//   expectedSpeedup: 1.0
// }

/**
 * INTEGRATION NOTES:
 *
 * 1. Use in Agent Director:
 *    - Classify game loops before optimization
 *    - Generate optimization plans automatically
 *    - Warn about non-parallelizable loops
 *
 * 2. Use in Godot integration:
 *    - Map ParaCodex patterns to Godot compute shaders
 *    - Apply parallelization strategies automatically
 *    - Validate performance improvements
 *
 * 3. Use in performance profiling:
 *    - Compare actual speedup to expected
 *    - Identify mis-classified loops
 *    - Refine classification over time
 */
