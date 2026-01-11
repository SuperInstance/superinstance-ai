# NVIDIA ACE Integration for OpenRTS Tier

## Overview

This document describes the NVIDIA ACE integration for the SuperInstance.AI platform, specifically for the **OpenRTS** subscription tier.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    SuperInstance.AI Backend                     │
├─────────────────────────────────────────────────────────────────┤
│  ┌─────────────────────────────────────────────────────────┐    │
│  │            Asset Audio Worker (CF Worker)                │    │
│  │  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐     │    │
│  │  │ Audio2Face   │ │  Riva TTS    │ │  Riva STT    │     │    │
│  │  │  (NIM API)   │ │  (NIM API)   │ │  (NIM API)   │     │    │
│  │  └──────────────┘ └──────────────┘ └──────────────┘     │    │
│  │  ┌──────────────────────────────────────────────┐      │    │
│  │  │         Tiered Router (Cost-Aware)            │      │    │
│  │  └──────────────────────────────────────────────┘      │    │
│  └─────────────────────────────────────────────────────────┘    │
│                              │                                    │
│                              ▼                                    │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │         Godot MicroVerse (ACE Animation Plugin)         │    │
│  │  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐     │    │
│  │  │ Blendshape   │ │  Animation   │ │  Lip Sync    │     │    │
│  │  │   Player     │ │   Importer   │ │  Utilities   │     │    │
│  │  └──────────────┘ └──────────────┘ └──────────────┘     │    │
│  └─────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
                    ┌─────────────────┐
                    │  NVIDIA NIM     │
                    │  (GPU Cluster)  │
                    └─────────────────┘
```

## Components

### 1. Audio2Face Client (`nvidia-ace.ts`)

**Location**: `/backend/workers/asset-audio/nvidia-ace.ts`

Generates facial animation from audio using NVIDIA ACE Audio2Face.

**Features**:
- ARKit blendshape generation (52 standard blendshapes)
- Viseme-based lip sync
- Basic emotion inference (local fallback)
- Godot-compatible JSON export

**API**: `POST /api/v1/lip-sync` or `POST /api/v1/godot/blendshapes`

### 2. Riva Speech Client (`riva-client.ts`)

**Location**: `/backend/workers/asset-audio/riva-client.ts`

Provides TTS and STT services using NVIDIA Riva via NIM.

**Features**:
- **TTS**: Neural voice synthesis with 11 built-in voices
- **STT**: Streaming speech-to-text with 26+ languages
- Speaker diarization
- Word-level timestamps
- Custom vocabulary support

**Supported Languages**:
en-US, en-GB, es-ES, es-US, fr-FR, de-DE, it-IT, pt-BR, pt-PT, ru-RU, zh-CN, ja-JP, ko-KR, ar-AE, hi-IN, nl-NL, pl-PL, sv-SE, da-DK, no-NO, fi-FI, el-GR, tr-TR, cs-CZ, ro-RO, uk-UA, th-TH, vi-VN, id-ID, ms-MY, he-IL

**API Endpoints**:
- `POST /api/v1/riva/tts` - Text-to-Speech
- `POST /api/v1/riva/stt` - Speech-to-Text
- `GET /api/v1/riva/languages` - Supported languages

### 3. Tiered Router (`tiered-router.ts`)

**Location**: `/backend/workers/asset-audio/tiered-router.ts`

Cost-aware routing based on subscription tier.

**Tiers**:
| Tier | Monthly Cost | TTS Providers | STT Providers | Features |
|------|-------------|---------------|---------------|----------|
| **MicroVerse** | Free | Piper, Local | Whisper Local | Basic lip sync |
| **Luanti** | $10 | ElevenLabs, OpenAI, Coqui | Whisper OpenAI, Local | Enhanced lip sync, multi-language |
| **OpenRTS** | $100 + $4,500 GPU | Riva, ACE, All providers | Riva, All providers | Premium lip sync, streaming, voice cloning |

**API Endpoints**:
- `GET /api/v1/tiers` - Get all tier capabilities
- `POST /api/v1/tiers/tts` - Get TTS routing for user
- `POST /api/v1/tiers/stt` - Get STT routing for user
- `POST /api/v1/tiers/usage` - Get user usage stats

### 4. Godot ACE Animation Plugin

**Location**: `/godot-microverse/addons/ace_animation/`

Godot 4.x addon for blendshape animation from ACE data.

**Components**:
- `plugin.gd` - Editor plugin
- `ace_animation.gd` - Singleton with animation utilities
- `importer.gd` - Custom importer for .aceanim files
- `panel.gd` - Editor panel for previewing animations

**Usage in GDScript**:
```gdscript
# Generate animation from audio
var audio_path = "res://audio/dialogue.wav"
var animation = await ACEAnimation.generate_from_audio(audio_path, "default", 60)

# Apply to mesh
var mesh = $Character/FaceMesh
ACEAnimation.apply_blendshapes(mesh, animation.blendshapes[0].shapes)

# Create player
var player = ACEAnimation.create_blendshape_player(mesh, animation)
player.play()
```

## Cost Considerations

### OpenRTS Tier Costs

| Service | Cost |
|---------|------|
| Monthly Subscription | $100 |
| NVIDIA NIM GPU (annual) | $4,500/GPU/year |
| TTS (Riva) | Included in GPU subscription |
| STT (Riva) | $0.02/minute |
| Audio2Face (ACE) | Included in GPU subscription |

### Usage Quotas

| Tier | TTS Characters | STT Minutes |
|------|---------------|-------------|
| MicroVerse | Unlimited (local) | Unlimited (local) |
| Luanti | 100,000/month | 100/month |
| OpenRTS | 1,000,000/month | 1,000/month |

## Environment Configuration

### Required Secrets

```bash
# NVIDIA ACE / Audio2Face
wrangler secret put NVIDIA_ACE_API_KEY
wrangler secret put NVIDIA_ACE_FUNCTION_ID

# NVIDIA Riva (Speech Services)
wrangler secret put NVIDIA_RIVA_API_KEY
wrangler secret put NVIDIA_RIVA_TTS_MODEL  # Optional
wrangler secret put NVIDIA_RIVA_STT_MODEL  # Optional
```

### Optional Configuration

```bash
# Cache settings
CACHE_TTL_SECONDS=3600

# Default tier
DEFAULT_TIER=microverse
```

## API Examples

### Generate Lip Sync (OpenRTS)

```bash
curl -X POST https://audio-worker.superinstance.ai/api/v1/lip-sync \
  -H "Content-Type: application/json" \
  -d '{
    "audio": "data:audio/wav;base64,...",
    "generate_blendshapes": true,
    "fps": 60
  }'
```

### Riva TTS (OpenRTS)

```bash
curl -X POST https://audio-worker.superinstance.ai/api/v1/riva/tts \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Hello, this is a test.",
    "voice_profile": "en-US-female-1",
    "language": "en-US",
    "quality": "high"
  }'
```

### Riva STT (OpenRTS)

```bash
curl -X POST https://audio-worker.superinstance.ai/api/v1/riva/stt \
  -H "Content-Type: application/json" \
  -d '{
    "audio": "data:audio/wav;base64,...",
    "language": "en-US",
    "enable_word_timestamps": true
  }'
```

### Tier-Aware Routing

```bash
curl -X POST https://audio-worker.superinstance.ai/api/v1/tiers/tts \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "user_123",
    "request": {
      "text": "Hello, world!",
      "quality": "high"
    }
  }'
```

Response includes providers and cost warnings:
```json
{
  "providers": ["nvidia_riva", "elevenlabs"],
  "warnings": [
    {
      "type": "premium_feature",
      "tier": "luanti",
      "feature_requested": "TTS provider: nvidia_riva",
      "upgrade_tier": "openrts",
      "estimated_cost": 0.0015,
      "message": "Using premium provider nvidia_riva. Estimated cost: $0.0015. Upgrade to OpenRTS for included quota."
    }
  ],
  "estimated_cost": 0.0015
}
```

## Deployment

### Deploy Audio Worker

```bash
cd /mnt/c/cognitivemill/backend/workers/asset-audio
pnpm deploy
```

### Deploy to Production

```bash
wrangler publish --env production
```

## Testing

### Unit Tests

```bash
cd /mnt/c/cognitivemill/backend/workers/asset-audio
pnpm test
```

### Integration Tests

```bash
# Test Riva connection
curl https://audio-worker.superinstance.ai/health

# Test Audio2Face
curl -X POST https://audio-worker.superinstance.ai/api/v1/lip-sync \
  -H "Content-Type: application/json" \
  -d '{"audio": "base64...", "generate_blendshapes": true}'
```

## References

- [NVIDIA ACE Documentation](https://developer.nvidia.com/ace)
- [NVIDIA Riva Documentation](https://developer.nvidia.com/riva)
- [NVIDIA NIM Documentation](https://developer.nvidia.com/nim)
- [ARKit Blend Shapes](https://developer.apple.com/documentation/arkit/arfaceanchor/blendshapelocations)
- [Godot 4.x Documentation](https://docs.godotengine.org/en/stable/)

## License

MIT

---

**SuperInstance.AI** - Building the Minecraft of generative agent-based open worlds.
