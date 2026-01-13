# Voice Pipeline Integration Guide

**SuperInstance.AI Voice Pipeline** - Complete STT/TTS integration for in-game vibe-coding.

---

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Quick Start](#quick-start)
- [API Reference](#api-reference)
- [Theia IDE Integration](#theia-ide-integration)
- [VibeCoder Integration](#vibecoder-integration)
- [Push-to-Talk Mode](#push-to-talk-mode)
- [Voice Activation Mode](#voice-activation-mode)
- [Interruption Handling](#interruption-handling)
- [Visual Feedback](#visual-feedback)
- [Troubleshooting](#troubleshooting)

---

## Overview

The Voice Pipeline worker provides real-time speech-to-text, command recognition, and text-to-speech capabilities for the SuperInstance platform. It enables "speak to code" functionality where users can give voice commands that generate code, assets, and modify game scenes in real-time.

### Key Features

| Feature | Description | Status |
|---------|-------------|--------|
| **Whisper STT** | OpenAI Whisper API for speech-to-text | ✅ Complete |
| **ElevenLabs TTS** | High-quality text-to-speech responses | ✅ Complete |
| **VAD Interruption** | Voice Activity Detection for interrupting AI | ✅ Complete |
| **Command Recognition** | Pattern matching for code, Godot, asset commands | ✅ Complete |
| **WebSocket Streaming** | Real-time bidirectional audio streaming | ✅ Complete |
| **Push-to-Talk** | Hold spacebar to record | ✅ Complete |
| **Voice Activation** | Auto-detect speech start/end | ✅ Complete |
| **Theia Integration** | Full IDE integration with visual feedback | ✅ Complete |

---

## Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                         VOICE PIPELINE ARCHITECTURE                  │
├──────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌──────────┐    ┌──────────────┐    ┌──────────────┐              │
│  │  Client  │◄──►│ WebSocket    │◄──►│ STT (Whisper)│              │
│  │ (Theia)  │    │   Endpoint   │    │   Service    │              │
│  └──────────┘    └──────────────┘    └──────────────┘              │
│       │                   │                      │                   │
│       │                   ▼                      ▼                   │
│       │            ┌──────────────┐    ┌──────────────┐              │
│       │            │    Voice     │    │   Command    │              │
│       │            │   Pipeline   │◄───│    Parser    │              │
│       │            │              │    └──────────────┘              │
│       │            └──────────────┘                                    │
│       │                   │                      │                   │
│       │                   ▼                      ▼                   │
│       │            ┌──────────────┐    ┌──────────────┐              │
│       └───────────►│ TTS (11Labs) │◄───│VibeCoder     │              │
│                    │   Service    │    │Integration   │              │
│                    └──────────────┘    └──────────────┘              │
│                                                                      │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │              Interruption Handler (VAD)                     │    │
│  └─────────────────────────────────────────────────────────────┘    │
│                                                                      │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Quick Start

### 1. Environment Setup

Set up the required secrets in Cloudflare Workers:

```bash
# Navigate to voice-pipeline worker
cd backend/workers/voice-pipeline

# Install dependencies
pnpm install

# OpenAI API Key for Whisper STT
wrangler secret put OPENAI_API_KEY

# ElevenLabs API Key for TTS
wrangler secret put ELEVENLABS_API_KEY

# Optional: JWT secret for authentication
wrangler secret put JWT_SECRET

# Optional: VibeCoder service URL
wrangler secret put VIBECODER_URL
```

### 2. Deploy the Worker

```bash
pnpm build
wrangler publish
```

### 3. Configure Theia Extension

In your Theia IDE extension:

```typescript
import { VoicePipelineClient } from './VoicePipelineClient';

const voiceClient = new VoicePipelineClient({
  url: 'wss://your-worker.workers.dev/ws/voice',
  token: 'your-auth-token',
  inputMode: 'push-to-talk',
  ttsEnabled: true,
  enableInterruption: true,
});

await voiceClient.connect();
```

---

## API Reference

### REST API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/voice/command | Send voice command |
| POST | /api/voice/interrupt | Signal interruption |
| GET | /api/voice/health | Health check |
| GET | /api/voice/voices | Get TTS voices |
| GET | /api/voice/models | Get STT/TTS models |
| GET | /api/voice/config | Get configuration |
| POST | /api/voice/config | Update configuration |
| WS | /ws/voice | Real-time streaming |

### WebSocket Messages

#### Client -> Server

```typescript
// Send audio chunk
{
  type: 'audio',
  sessionId: 'session-123',
  timestamp: 1234567890,
  data: {
    chunk: 'base64-encoded-audio...',
    format: 'wav',
    isStreaming: true
  }
}

// Send interrupt signal
{
  type: 'interrupt',
  sessionId: 'session-123',
  timestamp: 1234567890,
  data: {}
}

// Update config
{
  type: 'config',
  sessionId: 'session-123',
  timestamp: 1234567890,
  data: { /* config */ }
}
```

#### Server -> Client

```typescript
// Status update
{
  type: 'status',
  sessionId: 'session-123',
  timestamp: 1234567890,
  data: {
    status: 'listening' | 'processing' | 'responding' | 'idle' | 'error',
    sessionActive: true
  }
}

// Transcription result
{
  type: 'text',
  sessionId: 'session-123',
  timestamp: 1234567890,
  data: {
    text: 'create a function to move the player',
    confidence: 0.95
  }
}

// Recognized command
{
  type: 'command',
  sessionId: 'session-123',
  timestamp: 1234567890,
  data: {
    id: 'cmd-123',
    type: 'code',
    intent: 'write_code',
    parameters: { /* ... */ },
    confidence: 0.95,
    rawText: 'create a function to move the player'
  }
}

// AI response
{
  type: 'response',
  sessionId: 'session-123',
  timestamp: 1234567890,
  data: {
    text: "I'll create that function for you.",
    audioData: 'base64-encoded-audio...',
    duration: 3.5
  }
}

// Interrupt confirmation
{
  type: 'interrupt',
  sessionId: 'session-123',
  timestamp: 1234567890,
  data: {
    interrupted: true
  }
}
```

---

## Theia IDE Integration

### VoicePipelineClient

The main client for communicating with the voice pipeline worker.

```typescript
import { VoicePipelineClient } from './VoicePipelineClient';

const client = new VoicePipelineClient({
  url: 'wss://voice-pipeline.superinstance.ai/ws/voice',
  token: 'your-token',
  inputMode: 'push-to-talk',
  ttsEnabled: true,
  enableInterruption: true,
});

// Connect
await client.connect();

// Listen for events
client.on('connected', () => console.log('Connected'));
client.on('transcript', (data) => console.log('Heard:', data.text));
client.on('command', (cmd) => console.log('Command:', cmd));
client.on('response', (data) => console.log('Response:', data.text));
client.on('interrupted', () => console.log('Interrupted!'));

// Send audio
client.sendAudioChunk(audioBuffer);

// Interrupt
client.interrupt();

// Disconnect
client.disconnect();
```

### VoiceStateIndicator Component

Visual feedback component for voice states.

```tsx
import { VoiceStateIndicator } from './VoiceStateIndicator';

<VoiceStateIndicator
  state={voiceState}
  volume={volumeLevel}
  isInterruptible={isPlayingAudio}
  inputMode="push-to-talk"
  transcript={currentTranscript}
  onClick={() => voiceClient.interrupt()}
/>
```

---

## VibeCoder Integration

### VibeCoderVoiceIntegration Service

Combines voice pipeline with VibeCoder for voice-to-code.

```typescript
import { VibeCoderVoiceIntegration } from './VibeCoderVoiceIntegration';

const integration = new VibeCoderVoiceIntegration({
  voicePipelineUrl: 'wss://voice-pipeline.workers.dev/ws/voice',
  inputMode: 'push-to-talk',
  vibeCoderEnabled: true,
  autoApplyChanges: false,
  showDiffPreview: true,
  enableHotReload: true,
  ttsEnabled: true,
  speakCodeChanges: true,
  enableInterruption: true,
});

// Set VibeCoder service
integration.setVibeCoderService(vibeCoderService);

// Initialize
await integration.initialize();

// Listen for events
integration.on('transcript', (text) => {
  console.log('Heard:', text);
});

integration.on('code-request', (request) => {
  console.log('Processing:', request);
});

integration.on('diff-preview', (changes) => {
  // Show diff in UI
  showDiffPanel(changes);
});

integration.on('hot-reload-triggered', () => {
  console.log('Hot reload triggered');
});

// Start listening
integration.startListening();
```

### Supported Voice Commands

#### Code Commands

- "Create a function called [name] that [does something]"
- "Add a variable for [purpose]"
- "Refactor this code to [goal]"
- "Write a class for [purpose]"
- "Generate code for [description]"

#### Godot Commands

- "Create a new 3D scene called [name]"
- "Add a [node type] node"
- "Connect signal [signal] to function [function]"
- "Reload the current scene"
- "Run the game"

#### Asset Commands

- "Generate a sprite for [description]"
- "Create a 3D model of [object]"
- "Make a texture for [surface]"

#### System Commands

- "Save the project"
- "Run the game"
- "Stop the game"
- "Open [file/path]"

---

## Push-to-Talk Mode

### Configuration

```typescript
const client = new VoicePipelineClient({
  inputMode: 'push-to-talk',
  // ...
});
```

### Implementation

```typescript
// Keyboard handler
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !e.repeat) {
    e.preventDefault();
    voiceClient.startListening();
  }
});

document.addEventListener('keyup', (e) => {
  if (e.code === 'Space') {
    voiceClient.stopListening();
  }
});
```

### Visual Feedback

Show a recording indicator while spacebar is held:

```tsx
<div className={`ptt-indicator ${isListening ? 'active' : ''}`}>
  <i className="fa fa-microphone" />
  <span>Hold SPACE to speak</span>
</div>
```

---

## Voice Activation Mode

### Configuration

```typescript
const client = new VoicePipelineClient({
  inputMode: 'voice-activation',
  vadEnabled: true,
  vadThreshold: 0.5, // 0-1, higher = less sensitive
  // ...
});
```

### VAD Settings

```typescript
interface VADConfig {
  enabled: boolean;
  threshold: number;        // Speech detection threshold (0-1)
  speechThreshold: number;  // Minimum speech duration (ms)
  silenceDuration: number;  // Silence before ending (ms)
}

const vadConfig: VADConfig = {
  enabled: true,
  threshold: 0.5,
  speechThreshold: 250,
  silenceDuration: 1000,
};
```

### Visual Feedback

Show live waveform during voice activation:

```tsx
<VoiceStateIndicator
  state="listening"
  volume={currentVolume}
  inputMode="voice-activation"
/>
```

---

## Interruption Handling

### How It Works

1. **Phrase-based interruption**: Saying "stop", "cancel", "never mind" stops playback
2. **VAD-based interruption**: Speaking during TTS playback triggers interrupt
3. **Manual interruption**: Click the indicator or press escape key

### Configuration

```typescript
const client = new VoicePipelineClient({
  enableInterruption: true,
  // ...
});

// Custom interrupt phrases
const interruptHandler = new InterruptionHandler({
  enabled: true,
  interruptPhrasePatterns: [
    /stop/i,
    /cancel/i,
    /never mind/i,
    /wait/i,
    /shut up/i,
  ],
  vadEnabled: true,
  vadThreshold: 0.5,
  minInterruptDuration: 0.2,
});
```

### Handling Interrupt Events

```typescript
client.on('interrupted', () => {
  // Stop any ongoing operations
  cancelCodeGeneration();

  // Update UI
  setVoiceState('interrupted');

  // Show feedback
  showMessage('Voice command interrupted');
});
```

### Interruptible Indicator

Show visual cue when AI is speaking:

```tsx
<VoiceStateIndicator
  state="responding"
  isInterruptible={true}
  onClick={() => voiceClient.interrupt()}
/>
```

---

## Visual Feedback

### Voice States

| State | Description | Visual |
|-------|-------------|--------|
| `idle` | Ready to listen | Gray mic icon |
| `connecting` | Connecting to server | Orange spinner |
| `connected` | Connected, ready | Green dot |
| `listening` | Recording audio | Green waveform |
| `processing` | Transcribing/analyzing | Blue spinner |
| `responding` | Playing TTS audio | Purple speaker |
| `interrupted` | Playback stopped | Orange pause |
| `error` | Error occurred | Red X |
| `disconnected` | Lost connection | Gray offline |

### Volume Meter

```tsx
<div className="volume-meter">
  <div
    className="volume-bar"
    style={{ width: `${volume * 100}%` }}
  />
</div>
```

### Waveform Visualization

The `VoiceStateIndicator` component includes real-time waveform visualization:

```tsx
<VoiceStateIndicator
  state="listening"
  volume={analyser.getVolume()}
/>
```

---

## Troubleshooting

### Common Issues

**Issue: Poor transcription accuracy**

- Ensure microphone quality is good
- Check sample rate matches (16kHz recommended)
- Enable noise suppression
- Speak clearly and at moderate pace

```typescript
const config = {
  sampleRate: 16000,
  noiseSuppression: true,
  echoCancellation: true,
  autoGainControl: true,
};
```

**Issue: Commands not recognized**

- Check command patterns in `CommandParser.ts`
- Use exact command phrases
- Enable debug logging to see matched patterns

**Issue: TTS sounds robotic**

- Try different voices (rachel, charlie recommended)
- Adjust stability and similarity settings
- Use multilingual model for better prosody

```typescript
const ttsConfig = {
  voiceId: '21m00Tcm4TlvDq8ikWAM', // Rachel
  modelId: 'eleven_multilingual_v2',
  stability: 0.5,
  similarityBoost: 0.75,
};
```

**Issue: Interruption not working**

- Check VAD threshold (lower = more sensitive)
- Ensure session is marked as interruptible
- Verify audio is being sent during playback
- Check interrupt phrase patterns

**Issue: WebSocket connection fails**

- Verify worker is deployed
- Check authentication token
- Ensure CORS is configured
- Check firewall/network settings

### Debug Logging

Enable debug logging:

```typescript
const client = new VoicePipelineClient({
  // ...
});

client.on('log', (message) => {
  console.log('[VoicePipeline]', message);
});

client.on('state-changed', (state) => {
  console.log('[VoicePipeline] State:', state);
});
```

---

## Performance Tips

1. **Batch audio chunks**: Send in 100-250ms chunks for low latency
2. **Use streaming**: WebSocket streaming reduces latency vs REST
3. **Adjust VAD**: Tune threshold for your environment
4. **Cache voices**: Pre-fetch TTS voices
5. **Enable compression**: Use Opus encoding for audio

---

## File Structure

```
backend/workers/voice-pipeline/
├── src/
│   ├── index.ts                    # Main entry point
│   ├── types.ts                    # Type definitions
│   ├── pipeline/
│   │   └── VoicePipeline.ts        # Main pipeline orchestration
│   ├── stt/
│   │   └── WhisperService.ts       # OpenAI Whisper integration
│   ├── tts/
│   │   └── ElevenLabsService.ts    # ElevenLabs TTS integration
│   ├── interruption/
│   │   └── InterruptionHandler.ts  # VAD-based interruption
│   ├── parser/
│   │   └── CommandParser.ts        # Command pattern matching
│   ├── integration/
│   │   └── VibeCoderClient.ts      # VibeCoder integration
│   ├── audio/
│   │   └── AudioProcessor.ts       # Audio processing utilities
│   └── routes/
│       └── index.ts                # HTTP/WebSocket routes
├── wrangler.toml                   # Cloudflare Workers config
└── package.json

apps/theia-ide/extensions/si-gassist/
├── src/
│   ├── browser/
│   │   ├── VoicePipelineClient.ts  # WebSocket client
│   │   ├── VoiceStateIndicator.tsx # Visual feedback
│   │   ├── VibeCoderVoiceIntegration.ts  # VibeCoder integration
│   │   ├── VoiceAssistantPanel.tsx # Main UI
│   │   ├── VisualFeedback.tsx      # Waveform visualization
│   │   └── SpeechRecognition.ts    # Browser STT (fallback)
│   └── common/
│       └── GassistTypes.ts         # Shared types
└── package.json
```

---

## License

MIT License - SuperInstance.AI
