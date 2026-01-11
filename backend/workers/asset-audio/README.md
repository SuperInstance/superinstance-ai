# Asset Audio Worker

Audio generation and processing worker for StudyLoG.AI and DMLoG.AI.

## Features

- **Text-to-Speech (TTS)**
  - ElevenLabs (premium, ultra-realistic)
  - NVIDIA ACE (integrated with Audio2Face)
  - Coqui TTS (open source, self-hosted)
  - OpenAI TTS (balanced quality)
  - Local Web Speech API (browser fallback)

- **Speech-to-Text (STT)**
  - OpenAI Whisper API (high accuracy)
  - Local Whisper (free, self-hosted)
  - Multi-language support
  - Timestamp generation
  - Speaker diarization support

- **Lip Sync Generation**
  - NVIDIA ACE Audio2Face integration
  - ARKit blend shapes output
  - Godot-compatible JSON format
  - Viseme animation data

- **Voice Management**
  - Voice cloning (ElevenLabs, Coqui)
  - Voice profiles with settings
  - Multi-language voices
  - Custom vocabulary

- **Cost Optimization**
  - Smart provider routing
  - Multi-tier caching (memory, KV, R2)
  - Cost estimation per request
  - Budget limits

## API Endpoints

### Health Check
```
GET /health
```

### Text-to-Speech
```
POST /api/v1/tts
Content-Type: application/json

{
  "text": "Hello, world!",
  "voice_profile": "your-voice-id",
  "quality": "high",
  "format": "mp3",
  "speed": 1.0
}
```

### Speech-to-Text
```
POST /api/v1/stt
Content-Type: application/json

{
  "audio": "base64-encoded-audio",
  "language": "en",
  "enable_timestamps": true
}
```

### Lip Sync
```
POST /api/v1/lip-sync
Content-Type: application/json

{
  "audio": "base64-encoded-audio",
  "generate_blendshapes": true,
  "fps": 30
}
```

### Godot Blend Shapes
```
POST /api/v1/godot/blendshapes
Content-Type: application/json

{
  "audio": "base64-encoded-audio",
  "fps": 60
}
```

## Environment Variables

```bash
# ElevenLabs
ELEVENLABS_API_KEY=your_key_here

# NVIDIA ACE
NVIDIA_ACE_API_KEY=your_key_here
NVIDIA_ACE_API_URL=https://api.nvcf.nvidia.com/v2/nvcf/pexec/functions
NVIDIA_ACE_FUNCTION_ID=your_function_id

# OpenAI
OPENAI_API_KEY=your_key_here

# Coqui TTS (self-hosted)
COQUI_TTS_URL=http://localhost:5002/api

# Cache
CACHE_TTL_SECONDS=3600
```

## Deployment

```bash
# Development
pnpm dev

# Deploy to Cloudflare
pnpm deploy
```

## Provider Costs

| Provider | TTS Cost | STT Cost | Notes |
|----------|----------|----------|-------|
| ElevenLabs | $0.30/1k chars | - | Best quality |
| NVIDIA ACE | $0.10/1k chars | - | With lip sync |
| Coqui | Free (self-hosted) | - | Good quality |
| OpenAI TTS | $0.015/1k chars | - | Fast |
| Whisper | - | $0.006/min | High accuracy |
| Whisper Local | - | Free | Self-hosted |
