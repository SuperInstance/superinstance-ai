# Asset Generation Pipeline

Complete in-game asset generation with AI providers for 2D art, 3D models, and audio.

## Overview

The Asset Generation Pipeline provides unified access to multiple AI providers for generating game assets on-demand. It supports:

- **2D Art**: Sprites, textures, concept art, UI elements
- **3D Models**: Characters, props, environments, voxel art
- **Audio**: Voice acting, sound effects, ambient sounds, music

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Theia IDE Frontend                          │
│  ┌────────────────┐  ┌──────────────────┐  ┌────────────────────┐  │
│  │ Node Canvas    │  │ Vibe Coding      │  │ Preview Panel      │  │
│  │ (ComfyUI-style)│  │ (Natural Language)│  │ (Cost/Approval)   │  │
│  └────────┬───────┘  └────────┬─────────┘  └────────┬───────────┘  │
│           │                   │                      │              │
└───────────┼───────────────────┼──────────────────────┼──────────────┘
            │                   │                      │
            ▼                   ▼                      ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      Asset Generation Worker                        │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │                    AssetPipeline                              │  │
│  │  - Job Queue Management                                       │  │
│  │  - Provider Selection (Priority/Cost/Speed)                  │  │
│  │  - Caching (R2)                                              │  │
│  │  - Cost Tracking                                              │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                              │                                      │
│      ┌───────────────────────┼───────────────────────┐              │
│      ▼                       ▼                       ▼              │
│  ┌─────────┐          ┌──────────┐           ┌──────────┐           │
│  │   2D    │          │    3D    │           │  Audio   │           │
│  │Providers│          │Providers │           │Providers │           │
│  └─────────┘          └──────────┘           └──────────┘           │
└─────────────────────────────────────────────────────────────────────┘
            │                   │                      │
            ▼                   ▼                      ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      Cloudflare Workers                            │
│  - D1 (Job Storage)                                                │
│  - R2 (Asset Storage)                                              │
│  - KV (Cache)                                                      │
└─────────────────────────────────────────────────────────────────────┘
            │
            ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      Godot Hot-Reload                              │
│  Assets imported directly into running game                        │
└─────────────────────────────────────────────────────────────────────┘
```

## Supported Providers

### 2D Image Generation

| Provider | Use Case | Cost | Speed | Quality |
|----------|----------|------|-------|---------|
| **Rosebud AI** | Game sprites, pixel art | $0.005 | ~5s | Good |
| **Leonardo AI** | Production art, textures | $0.008 | ~10s | Excellent |
| **Midjourney** | Concept art, landscapes | $0.05 | ~45s | Outstanding |

### 3D Model Generation

| Provider | Use Case | Cost | Speed | Output Format |
|----------|----------|------|-------|---------------|
| **Hunyuan 3D** | Production models | $0.02 | ~60s | GLB/GLTF |
| **Tripo AI** | Quick prototypes | $0.01 | ~30s | GLB |
| **Meshy AI** | Organic shapes | $0.015 | ~45s | GLB/OBJ |

### Audio Generation

| Provider | Use Case | Cost | Speed | Quality |
|----------|----------|------|-------|---------|
| **ElevenLabs** | Character voices | $0.0003/char | ~100ms | Studio |
| **Coqui XTTS** | Open-source TTS | Free | ~200ms | Good |
| **NVIDIA Riva** | Enterprise TTS | $0.0002/char | ~100ms | Enterprise |

## Usage

### Basic Generation

```typescript
import { createAssetPipeline, AssetType } from '@superinstance/asset-generation';

const pipeline = createAssetPipeline(env);

// Generate a pixel art sprite
const result = await pipeline.generate({
  assetType: AssetType.IMAGE_2D,
  userId: 'user_123',
  sessionId: 'session_456',
  prompt: 'A brave knight in shining armor',
  style: Image2DStyle.PIXEL_ART,
  width: 64,
  height: 64,
  quality: QualityTier.HIGH,
});

console.log(result.data.images[0].url);
```

### Cost Estimation

```typescript
// Estimate cost before generation
const estimatedCost = pipeline.estimateCost({
  assetType: AssetType.MODEL_3D,
  prompt: 'A fantasy castle',
  quality: QualityTier.ULTRA,
});

console.log(`Estimated cost: $${estimatedCost.toFixed(4)}`);
```

### Workflow-Based Generation

```typescript
// Using the node graph workflow
const workflow: AssetWorkflow = {
  id: 'workflow_1',
  name: 'Character Sprite Generator',
  assetType: AssetType.SPRITE_PIXEL,
  nodes: [
    {
      id: 'prompt',
      type: NodeType.PROMPT,
      position: { x: 50, y: 100 },
      values: { text: 'A brave knight', strength: 1.0 },
    },
    {
      id: 'style',
      type: NodeType.LORA,
      position: { x: 50, y: 250 },
      values: { model: 'pixel-art-xl', weight: 0.8 },
    },
    {
      id: 'output',
      type: NodeType.OUTPUT_PREVIEW,
      position: { x: 400, y: 175 },
    },
  ],
  connections: [
    { id: 'conn1', sourceId: 'prompt', sourcePort: 'output', targetId: 'style', targetPort: 'input' },
    { id: 'conn2', sourceId: 'style', sourcePort: 'output', targetId: 'output', targetPort: 'input' },
  ],
  metadata: {
    createdAt: Date.now(),
    template: false,
  },
};

const result = await pipeline.generateFromWorkflow(workflow);
```

## API Endpoints

### Worker Endpoints

```typescript
// Generate asset
POST /api/assets/generate
{
  "assetType": "image_2d",
  "prompt": "A magical forest",
  "style": "concept_art",
  "quality": "high",
  "provider": "auto"  // or specific provider
}

// Get job status
GET /api/assets/jobs/{jobId}

// Cancel job
DELETE /api/assets/jobs/{jobId}

// Get usage stats
GET /api/assets/stats?userId={userId}&timeRange=86400000

// List available providers
GET /api/assets/providers

// Estimate cost
POST /api/assets/estimate
{
  "assetType": "model_3d",
  "prompt": "A dragon",
  "quality": "ultra"
}
```

## Godot Integration

Assets can be automatically imported into Godot projects:

```typescript
import { createGodotIntegration } from '@superinstance/asset-generation';

const godot = createGodotIntegration(env);

// Import generated 3D model
const result = await godot.importModel3D(generatedAsset, 'res://assets/models/');

// Result includes:
// - .glb file in project
// - Generated .tscn scene file
// - .import file with proper settings
```

### WebSocket Hot-Reload

For in-game vibe-coding, assets can be hot-reloaded:

```gdscript
# In Godot
extends Node3D

func _ready():
    # Connect to asset generation WebSocket
    _ws.connect_to_url("ws://localhost:9876/godot/hot-reload")
    _ws.message_received.connect(_on_asset_generated)

func _on_asset_generated(message):
    var data = JSON.parse_string(message)
    if data.type == 'asset_generated':
        _load_asset(data.assetId, data.url)

func _load_asset(asset_id, url):
    # Download and load asset
    var texture = load_texture_from_url(url)
    $Sprite2D.texture = texture
```

## Cost Management

### Cost Tracking

The pipeline tracks all generation costs per user:

```typescript
const stats = await pipeline.getUsageStats('user_123', 86400000);

console.log(`
  Total Generations: ${stats.totalGenerations}
  Success Rate: ${(stats.successfulGenerations / stats.totalGenerations * 100).toFixed(1)}%
  Total Cost: $${stats.totalCost.toFixed(2)}
  By Provider:
    ${Object.entries(stats.byProvider).map(([p, s]) => `- ${p}: $${s.totalCost.toFixed(2)}`).join('\n    ')}
`);
```

### Budget Limits

Set budget limits per user:

```typescript
const config: PipelineConfig = {
  maxConcurrentJobs: 5,
  maxRetries: 3,
  cacheEnabled: true,
  selectionStrategy: SelectionStrategy.COST,  // Prefer cheaper providers
  userBudgetLimit: 10.00,  // $10 per month
};

const pipeline = createAssetPipeline(env, config);
```

## Vibe Coding Integration

The asset generator integrates with the vibe-coding workflow:

```typescript
// User speaks: "Make this area a dense forest with glowing mushrooms"
// Vibe-coding agent interprets and generates assets:

const vibeRequest: VibeCodingRequest = {
  prompt: 'dense forest with glowing mushrooms',
  context: {
    location: 'current_game_area',
    style: 'mystical_fantasy',
    lighting: 'bioluminescent',
  },
};

const workflow = await pipeline.buildWorkflowFromVibe(vibeRequest);
const results = await pipeline.generateFromWorkflow(workflow);

// Assets include:
// - Forest background texture
// - Mushroom sprite (3 variations)
// - Glowing particle effect
// - Ambient forest soundscape
```

## Configuration

### Environment Variables

```bash
# 2D Providers
ROSEBUD_API_KEY=sk-...
LEONARDO_API_KEY=...
MIDJOURNEY_API_KEY=...

# 3D Providers
HUNYUAN_API_KEY=...
TRIPO_API_KEY=...
MESHY_API_KEY=...

# Audio Providers
ELEVENLABS_API_KEY=...
COQUI_API_KEY=...
NVIDIA_API_KEY=...

# Storage
ASSETS_R2_BUCKET=superinstance-assets
CDN_DOMAIN=cdn.superinstance.ai
```

### Provider Selection Strategies

```typescript
enum SelectionStrategy {
  PRIORITY,  // Use highest priority provider first
  COST,      // Use cheapest provider
  SPEED,     // Use fastest provider
  RELIABILITY,  // Use most reliable provider
}
```

## Templates

Pre-built workflow templates for common game assets:

- **Character Sprite**: Prompt -> LoRA -> Upscale -> Save
- **Tile Set**: Generate -> Variations -> Seamless -> Export
- **3D Prop**: Text-to-3D -> Optimize -> Rig -> Export
- **Sound Effect**: Prompt -> Generate -> Normalize -> Loop

## Monitoring

All generations are tracked for analytics:

```typescript
// Real-time generation status
const job = await pipeline.getJobStatus('job_123');

console.log(`
  Status: ${job.status}
  Progress: ${job.progress}%
  Provider: ${job.currentProvider}
  ETA: ${new Date(job.estimatedCompletion).toLocaleString()}
`);
```

## Best Practices

1. **Cache First**: Enable caching to avoid regenerating identical assets
2. **Quality Tiers**: Start with `medium` quality for previews, upgrade later
3. **Batch Generation**: Generate multiple variations at once for better value
4. **Provider Fallback**: Let the pipeline try cheaper providers first
5. **Budget Alerts**: Set up alerts when approaching budget limits

## Integration with Theia IDE

The `si-asset-generator` extension provides:

1. **Node Canvas**: ComfyUI-style visual workflow editor
2. **Vibe Coding**: Natural language to workflow
3. **Preview Panel**: Real-time asset preview with cost estimation
4. **Template Library**: Pre-built workflows for common assets
5. **Asset Library**: Browse and reuse generated assets

## Future Enhancements

- [ ] Real-time generation streaming
- [ ] Multi-step refinement workflows
- [ ] Asset versioning and rollback
- [ ] Collaborative asset sharing
- [ ] AI-assisted prompt improvement
- [ ] Style training from user assets
