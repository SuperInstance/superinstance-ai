# Asset Audio Worker API Documentation

The Asset Audio Worker provides comprehensive audio generation and processing services with support for multiple TTS/STT providers and NVIDIA ACE integration for lip sync data generation.

**Base URL**: `https://api.superinstance.ai`

**Worker URL**: `/` (asset-audio-worker)

---

## Overview

This worker provides:

- **Text-to-Speech (TTS)** with multiple providers (ElevenLabs, Coqui, NVIDIA ACE/Riva, OpenAI)
- **Speech-to-Text (STT)** with Whisper (OpenAI, Local)
- **Voice cloning and management**
- **Lip sync data generation for Godot**
- **Audio caching for cost optimization**
- **Tier-based routing for subscription management**

---

## Authentication

All endpoints require authentication:

```
Authorization: Bearer <jwt_token>
```

---

## Health Check

### GET /health

Health check endpoint.

**Response:**

```typescript
{
  status: 'healthy';
  providers: {
    elevenlabs: boolean;
    coqui: boolean;
    nvidia_ace: boolean;
    nvidia_riva: boolean;
    whisper: boolean;
  };
  cache: {
    enabled: boolean;
    stats: CacheStats;
  };
}
```

---

## TTS Endpoints

### POST /api/v1/tts

Generate audio from text using TTS.

**Request Body:**

```typescript
{
  text: string;
  voice_profile: string | { voice_id: string };
  quality?: 'low' | 'medium' | 'high' | 'ultra';
  format?: 'mp3' | 'wav' | 'pcm';
  speed?: number;
  pitch?: number;
  enable_timestamps?: boolean;
  return_as_base64?: boolean;
}
```

**Response:**

Returns audio data with headers:
```
Content-Type: audio/mpeg
X-Cache: HIT | MISS
X-Provider: elevenlabs | coqui | nvidia_ace | local
X-Duration: 1.234
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/v1/tts \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Welcome to SuperInstance.AI!",
    "voice_profile": "21m00Tcm4TlvDq8ikWAM",
    "quality": "high",
    "format": "mp3"
  }' \
  --output audio.mp3
```

---

### POST /api/v1/batch-tts

Generate multiple TTS requests.

**Request Body:**

```typescript
{
  requests: Array<{
    text: string;
    voice_profile: string | { voice_id: string };
    quality?: string;
    format?: string;
  }>;
}
```

**Response:**

```typescript
{
  results: Array<{
    audio: ArrayBuffer;
    duration_seconds: number;
    metadata?: Record<string, unknown>;
  } | Error>;
  total_duration: number;
  total_cost_usd: number;
  processing_time_ms: number;
}
```

---

### POST /api/v1/tiers/tts

Route TTS request based on user tier.

**Request Body:**

```typescript
{
  user_id: string;
  request: {
    text: string;
    voice_profile: string | { voice_id: string };
    quality?: 'low' | 'medium' | 'high' | 'ultra';
    format?: 'mp3' | 'wav' | 'pcm';
  };
}
```

**Response:**

```typescript
{
  providers: string[];
  warnings: string[];
  estimated_cost: number;
}
```

---

## STT Endpoints

### POST /api/v1/stt

Transcribe audio to text.

**Request Body:**

```typescript
{
  audio: string | ArrayBuffer;  // Base64 or ArrayBuffer
  language?: string;
  provider?: 'whisper_openai' | 'whisper_local' | 'nvidia_riva';
  enable_timestamps?: boolean;
  enable_word_confidence?: boolean;
  enable_diarization?: boolean;
  vocabulary?: string[];
  prompt_hint?: string;
}
```

**Response:**

```typescript
{
  text: string;
  language: string;
  duration_seconds: number;
  segments?: Array<{
    start: number;
    end: number;
    text: string;
    confidence?: number;
  }>;
  metadata: {
    provider: string;
    estimated_cost_usd: number;
  };
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/v1/stt \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "audio": "data:audio/wav;base64,UklGRiQAAABXQVZF...",
    "language": "en",
    "enable_timestamps": true
  }'
```

---

### POST /api/v1/batch-stt

Transcribe multiple audio files.

**Request Body:**

```typescript
{
  requests: Array<{
    audio: string | ArrayBuffer;
    language?: string;
    provider?: string;
  }>;
}
```

**Response:**

```typescript
{
  results: Array<TranscriptionResult | Error>;
  total_duration: number;
  total_cost_usd: number;
  processing_time_ms: number;
}
```

---

### POST /api/v1/tiers/stt

Route STT request based on user tier.

**Request Body:**

```typescript
{
  user_id: string;
  request: {
    audio: string | ArrayBuffer;
    language?: string;
  };
}
```

---

## Lip Sync Endpoints

### POST /api/v1/lip-sync

Generate lip sync data (blendshapes/visemes) for audio.

**Request Body:**

```typescript
{
  audio: string | ArrayBuffer;
  generate_blendshapes?: boolean;
  generate_visemes?: boolean;
  fps?: number;
}
```

**Response:**

```typescript
{
  visemes?: Array<{
    time: number;
    viseme: string;
    weight: number;
  }>;
  blendshapes?: Array<{
    time: number;
    shapes: {
      jawOpen: number;
      mouthSmileLeft: number;
      mouthSmileRight: number;
      mouthFrownLeft: number;
      mouthFrownRight: number;
      lipsUpperClose: number;
      lipsLowerClose: number;
      // ... more blend shapes
    };
  }>;
  metadata: {
    duration_seconds: number;
    fps: number;
    blendshape_count: number;
    viseme_count: number;
    provider: 'nvidia_ace' | 'local-fallback';
    processing_time_ms: number;
  };
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/v1/lip-sync \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "audio": "data:audio/wav;base64,...",
    "generate_blendshapes": true,
    "generate_visemes": true,
    "fps": 30
  }'
```

---

### POST /api/v1/godot/blendshapes

Get blend shapes formatted for Godot.

**Request Body:**

```typescript
{
  audio: string | ArrayBuffer;
  fps?: number;
}
```

**Response:**

Returns Godot-formatted JSON:
```json
{
  "frames": [
    {
      "time": 0.0,
      "blend_shapes": {
        "jaw_open": 0.0,
        "mouth_smile_left": 0.1
        // ... 52 ARKit blend shapes
      }
    }
  ]
}
```

---

## Voice Management

### GET /api/v1/voices

Get available voice profiles.

**Response:**

```typescript
{
  voices: Array<{
    voice_id: string;
    name: string;
    category: string;
    provider: 'elevenlabs' | 'coqui' | 'nvidia';
    language?: string;
    gender?: string;
    age?: string;
    description?: string;
  }>;
}
```

---

## NVIDIA Riva Endpoints

### POST /api/v1/riva/tts

Generate speech using NVIDIA Riva.

**Request Body:**

```typescript
{
  text: string;
  voice_profile: string;
  language?: string;  // Default: 'en-US'
  user_id?: string;   // For usage tracking
}
```

---

### POST /api/v1/riva/stt

Transcribe using NVIDIA Riva.

**Request Body:**

```typescript
{
  audio: string | ArrayBuffer;
  language?: string;
  user_id?: string;   // For usage tracking
}
```

---

### GET /api/v1/riva/languages

Get supported languages and costs.

**Response:**

```typescript
{
  languages: Array<{
    code: string;
    name: string;
    tts: boolean;
    stt: boolean;
  }>;
  voices: VoiceProfile[];
  costs: {
    gpu_subscription_annual: number;
    tts_per_character: number;
    stt_per_minute: number;
  };
}
```

---

## Cache Management

### GET /api/v1/cache/stats

Get cache statistics.

**Response:**

```typescript
{
  hits: number;
  misses: number;
  hit_rate: number;
  size_bytes: number;
  entry_count: number;
}
```

---

### DELETE /api/v1/cache/clear

Clear the audio cache.

**Response:**

```typescript
{
  success: true;
}
```

---

## Tier Management

### GET /api/v1/tiers

Get all subscription tiers.

**Response:**

```typescript
{
  tiers: {
    free: TierCapabilities;
    basic: TierCapabilities;
    premium: TierCapabilities;
    enterprise: TierCapabilities;
  };
}
```

**TierCapabilities:**

```typescript
{
  tts_providers: string[];
  stt_providers: string[];
  monthly_quota: {
    tts_characters: number;
    stt_minutes: number;
  };
  quality_max: 'low' | 'medium' | 'high' | 'ultra';
}
```

---

### POST /api/v1/tiers/usage

Get usage stats for a user.

**Request Body:**

```typescript
{
  user_id: string;
}
```

**Response:**

```typescript
{
  tier: 'free' | 'basic' | 'premium' | 'enterprise';
  capabilities: TierCapabilities;
  usage: {
    tts_characters_used: number;
    stt_minutes_used: number;
    period_start: number;
  };
  remaining: {
    tts_characters: number;
    stt_minutes: number;
  } | null;
}
```

---

## Provider Comparison

| Provider | Quality | Latency | Cost | Best For |
|----------|---------|---------|------|----------|
| ElevenLabs | Excellent | Medium | High ($0.30/1k chars) | Natural voices |
| Coqui | Good | Low | Low (RTX) | Real-time |
| NVIDIA ACE | Excellent | Low | Medium | Lip sync |
| NVIDIA Riva | Excellent | Low | Low (GPU sub) | Enterprise |
| OpenAI | Good | Low | Low ($0.015/1k chars) | General TTS |
| Whisper (OpenAI) | Good | Medium | Medium ($0.006/30s) | Accuracy |
| Whisper (Local) | Good | High | Free (RTX) | Privacy |

---

## Cost Estimation

### TTS Cost Formula

```
cost_per_char = base_rate * quality_multiplier
total_cost = char_count / 1000 * cost_per_char
```

| Provider | Base Rate | Quality Multiplier |
|----------|-----------|-------------------|
| ElevenLabs | $0.30 | 1.0x (standard), 1.5x (high) |
| NVIDIA ACE | $0.10 | 1.0x |
| OpenAI | $0.015 | 1.0x |

### STT Cost Formula

```
cost = duration_minutes * rate_per_minute
```

| Provider | Rate |
|----------|------|
| Whisper (OpenAI) | $0.006/30s |
| NVIDIA Riva | $0.002/min (GPU sub) |

---

## Rate Limits

| Endpoint | Limit |
|----------|-------|
| POST /api/v1/tts | 60/minute per user |
| POST /api/v1/stt | 30/minute per user |
| POST /api/v1/lip-sync | 20/minute per user |
| All other endpoints | 100/minute per user |

---

## Error Responses

All errors follow the standard format:

```typescript
{
  error: {
    code: 'INVALID_REQUEST' | 'PROVIDER_ERROR' | 'CACHE_ERROR';
    message: string;
    provider?: string;
  };
}
```

| Status | Code | Description |
|--------|------|-------------|
| 400 | INVALID_REQUEST | Invalid request parameters |
| 401 | AUTH_FAILED | Authentication required |
| 429 | RATE_LIMIT_EXCEEDED | Rate limit exceeded |
| 500 | PROVIDER_ERROR | Provider error |
| 503 | SERVICE_UNAVAILABLE | Provider not configured |

---

## See Also

- [MCP Server Worker](./mcp-server.md) - Model Context Protocol
- [Godot Integration Worker](./godot-integration.md) - Godot bridge

---

*Last updated: 2026-01-11*
