# Asset 3D Worker

3D asset generation Cloudflare Worker for [StudyLoG.AI](https://studylog.ai) and [DMLoG.AI](https://dmlog.ai).

## Features

- **Text-to-3D Generation**: Generate 3D models from text descriptions
- **Image-to-3D Conversion**: Create 3D models from 2D images
- **Multiple Provider Support**: Meshy AI (primary), Tripo AI, CSM AI (fallback)
- **Model Processing**: Optimization, format conversion, texture processing
- **Voxelization**: Convert models to voxel format for Luanti (Minetest) blocks
- **Godot 4.x Integration**: Runtime import configuration and hot-reload support
- **Cost Tracking**: Real-time cost estimation and usage tracking
- **Caching**: KV-based caching for repeated requests
- **Batch Processing**: Generate multiple assets in parallel

## Architecture

```
                     Request
                        |
                        v
                +---------------+
                |   Router      |
                +---------------+
                        |
            +-----------+-----------+
            |                       |
            v                       v
    +---------------+       +---------------+
    |   Cache       |       | Provider      |
    |   (KV)        |       | Selection     |
    +---------------+       +---------------+
                                    |
                    +---------------+---------------+
                    |               |               |
                    v               v               v
            +-----------+   +-----------+   +-----------+
            |  Meshy    |   |  Tripo    |   |   CSM     |
            |  (Primary)|   | (Fallback)|   | (Fallback)|
            +-----------+   +-----------+   +-----------+
                    |
                    v
            +---------------+
            |   Processor   |
            +---------------+
                    |
        +-----------+-----------+
        |                       |
        v                       v
+---------------+       +---------------+
|  Voxelizer    |       |  Storage      |
|  (Optional)   |       |  (R2)         |
+---------------+       +---------------+
        |
        v
+---------------+
|   Response    |
+---------------+
```

## Setup

### Prerequisites

- Node.js 18+
- Wrangler CLI
- Cloudflare account with Workers, R2, KV, and D1 enabled

### Installation

```bash
cd workers/asset-3d
npm install
```

### Configuration

1. Copy `wrangler.toml` and update with your IDs:

```bash
# Create R2 bucket
wrangler r2 bucket create superinstance-3d-assets

# Create KV namespace
wrangler kv:namespace create ASSET_3D_CACHE
# Update wrangler.toml with the returned IDs

# Create D1 database
wrangler d1 create asset-3d-tracker
# Update wrangler.toml with the returned database ID

# Run schema migration
wrangler d1 execute asset-3d-tracker --file=./schema.sql
```

2. Set API secrets:

```bash
# Primary provider
wrangler secret put MESHY_API_KEY

# Fallback providers (optional)
wrangler secret put TRIPO_API_KEY
wrangler secret put CSM_API_KEY
```

### Deployment

```bash
npm run deploy
```

### Local Development

```bash
npm run dev
```

## API Usage

### Generate 3D Asset

```bash
POST /generate
Content-Type: application/json

{
  "mode": "text-to-3d",
  "prompt": "A fantasy sword with ornate engravings and a glowing blue gem in the hilt",
  "tier": "medium",
  "format": "glb",
  "style": "fantasy",
  "voxelize": false,
  "autoRig": false,
  "userId": "user_123",
  "product": "dmlog"
}
```

Response:

```json
{
  "assetId": "asset_xxx",
  "taskId": "meshy_task_xxx",
  "provider": "meshy",
  "status": "pending",
  "estimatedTime": 60
}
```

### Check Status

```bash
GET /status/{assetId}
```

### Download Asset

```bash
GET /download/{assetId}?format=glb
```

### Cost Estimation

```bash
POST /estimate
Content-Type: application/json

{
  "mode": "text-to-3d",
  "prompt": "A crystal sword",
  "tier": "high",
  "voxelize": true
}
```

### Batch Generation

```bash
POST /batch
Content-Type: application/json

{
  "batchId": "batch_001",
  "requests": [
    { "mode": "text-to-3d", "prompt": "Sword", "tier": "medium" },
    { "mode": "text-to-3d", "prompt": "Shield", "tier": "medium" }
  ],
  "maxParallel": 2
}
```

## File Structure

```
asset-3d/
├── index.ts              # Main Cloudflare Worker entry point
├── types.ts              # TypeScript type definitions
├── meshy-client.ts       # Meshy AI API client
├── fallback-providers.ts # Tripo AI and CSM AI clients
├── model-processor.ts    # Model processing pipeline
├── voxelizer.ts          # Voxel conversion for Luanti
├── package.json          # Dependencies
├── wrangler.toml         # Cloudflare configuration
├── tsconfig.json         # TypeScript config
└── schema.sql            # D1 database schema
```

## Cost Estimates

| Tier      | Meshy AI | Tripo AI | CSM AI    | Time    |
|-----------|----------|----------|-----------|---------|
| Low       | $0.10    | $0.05    | $0.03     | 30s     |
| Medium    | $0.20    | $0.10    | $0.08     | 60s     |
| High      | $0.50    | $0.25    | $0.20     | 180s    |

Voxelization adds ~$0.01-0.05 depending on resolution.

## Godot Integration

Generated models include Godot 4.x import configuration:

```gdscript
# Import path format
res://assets/3d/{asset_name}_{timestamp}.glb

# Import options
- generate_tangents: true
- generate_lods: true (medium/high tier)
- compress: true
- import_animations: true (if available)
```

## Luanti Integration

Voxel models can be exported as:

- **.vox** - MagicaVoxel format
- **.qb** - Qubicle format
- **JSON** - Custom format with block mappings

Block type mapping supports:
- Stone, Dirt, Grass, Wood, Leaves
- Water, Sand, Glass, Brick
- Metal, Gold, Diamond, Wool
- Custom block types

## License

MIT

## Author

SuperInstance.AI - [https://superinstance.ai](https://superinstance.ai)
