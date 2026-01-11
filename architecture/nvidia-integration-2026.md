# NVIDIA CES 2026 Tech Stack for SuperInstance

## Alignment: From Cloudflare Mill to NVIDIA Forge

**Core Principle**: Cloudflare Workers AI remains the **free-tier foundation** for accessibility (Chromebooks, schools). NVIDIA tech is the **upgrade path** for students with local RTX/Jetson hardware and schools with DGX Spark appliances.

---

## 1. NVIDIA Nsight Copilot: The Architect Agent

### What CES 2026 Announced
**Nsight Copilot** is an AI assistant for CUDA/C++ development, integrated into VS Code and Nsight Compute profiler. It provides:
- **CUDA-aware code generation** from natural language
- **Performance analysis**: "Why is this kernel memory-bound?"
- **Interactive transformation**: Auto-optimize kernels for Tensor Cores

### SuperInstance Integration
**Use Case**: When student enters Stage 4 (CUDA kernels for Jetson), ACE becomes a **wrapper around Nsight Copilot**.

#### Implementation
```typescript
// extensions/si-agent-architect/src/browser/architect-service.ts
export class ArchitectAgent {
  async suggestKernelOptimization(code: string): Promise&lt;Suggestion&gt; {
    // If student has local RTX 5090, use Nsight Copilot API
    if (await this.nvGpuService.isAvailable()) {
      return await this.nvGpuService.callNsightCopilot({
        code,
        action: 'optimize_memory_access',
        target: 'rtx_5090'
      });
    } else {
      // Fallback: Cloudflare Workers AI
      return await this.cloudflareAI.run('@cf/nvidia/cuda-opt-7b', { code });
    }
  }
}