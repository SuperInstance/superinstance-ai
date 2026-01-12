# Asset Generation Worker

On-demand game asset generation worker for SuperInstance.AI. Connects multiple AI providers for unified 2D art, 3D model, and audio generation with provider fallback, caching, and cost tracking.

## Features

- **Multiple Provider Support**: Connects to 10+ providers with automatic fallback
- **Generation Queue**: Status tracking for long-running jobs
- **R2 Caching**: Store generated assets with automatic cache hits
- **Cost Tracking**: Per-generation cost estimation and usage analytics
- **Style Consistency**: Same prompts + style presets = similar results

## Supported Providers

### 2D Image Generation
| Provider | Best For | Cost | Speed |
|----------|----------|------|-------|
| Rosebud AI | Pixel art, sprites | $0.02/gen | 15s |
| Leonardo AI | Icons, UI, sprites | $0.01/gen | 20s |

### 3D Model Generation
| Provider | Best For | Cost | Speed |
|----------|----------|------|-------|
| Hunyuan | Environments, terrain | $0.10/gen | 60s |
| Tripo AI | Characters, rigged models | $0.08/gen | 90s |

### Audio Generation
| Provider | Best For | Cost | Speed |
|----------|----------|------|-------|
| ElevenLabs | Voice, SFX, ambient | $0.30/1K chars | 500ms |

## Installation

```bash
pnpm install
pnpm build
```

## Configuration

Set up environment variables via wrangler secrets:

```bash
# 2D Providers
wrangler secret put ROSEBUD_API_KEY
wrangler secret put LEONARDO_API_KEY

# 3D Providers
wrangler secret put HUNYUAN_API_KEY
wrangler secret put TRIPO_API_KEY

# Audio Providers
wrangler secret put ELEVENLABS_API_KEY

# Optional CDN
wrangler secret put CDN_DOMAIN
```

## Deployment

```bash
# Development
pnpm dev

# Deploy to production
pnpm deploy

# Deploy to staging
pnpm deploy:staging
```

## API Reference

### POST /api/asset/2d - Generate 2D Art

```json
{
  "prompt": "pixel art wizard character",
  "style": "pixel_art",
  "width": 512,
  "height": 512,
  "format": "png",
  "quality": "high"
}
```

### POST /api/asset/3d - Generate 3D Model

```json
{
  "prompt": "fantasy castle environment",
  "modelType": "environment",
  "format": "glb",
  "quality": "high",
  "textured": true
}
```

### POST /api/asset/audio - Generate Audio

```json
{
  "prompt": "magical spell sound effect",
  "audioType": "sfx",
  "duration": 3,
  "format": "mp3"
}
```

### GET /api/asset/status/:id - Check Generation Status

### GET /api/asset/providers - List Available Providers

### POST /api/asset/batch - Batch Generate

### GET /api/asset/usage - Get Usage Statistics

## License

MIT
