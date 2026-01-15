# ParaCodex Code Extracts

This directory contains extracted and adapted code patterns from ParaCodex, annotated to explain WHY each component is clever and HOW to integrate it into SuperInstance.AI.

## Directory Structure

```
paracodex-extracts/
├── loop-classifier/     # Loop classification taxonomy
├── data-strategy/        # Data strategy selection (A/B/C)
├── artifact-manager/     # Artifact-driven planning
└── profile-optimizer/    # Profile-guided optimization
```

## Purpose

These extracts demonstrate:
1. **Why** ParaCodex's approach is clever
2. **How** to adapt it for game development
3. **What** integration challenges to expect
4. **Where** to use it in SuperInstance.AI

## Key Insights

### Loop Classification
- **Why**: Converts qualitative analysis into discrete decisions
- **Adaptation**: Game loops instead of GPU kernels
- **Use Case**: Physics simulation, AI behavior, rendering

### Data Strategy
- **Why**: Prevents #1 performance pitfall (data thrashing)
- **Adaptation**: Game assets instead of GPU arrays
- **Use Case**: Texture streaming, mesh caching, audio buffers

### Artifact Planning
- **Why**: Externalizes reasoning for reproducibility
- **Adaptation**: Vibe-coding sessions
- **Use Case**: Session documentation, reproducibility

### Profile Optimization
- **Why**: Evidence-based optimization vs guesswork
- **Adaptation**: Game profiling instead of GPU profiling
- **Use Case**: Real-time performance optimization

## Usage

Each subdirectory contains:
- `original.md` - Original ParaCodex code/pattern
- `adapted.ts` - Adapted for SuperInstance.AI
- `integration.md` - Integration guide
- `examples.md` - Usage examples

See individual directories for details.
