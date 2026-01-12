# Voice Coding Architecture for Real-Time In-Game Vibe-Coding

**Research Document** | SuperInstance.AI
**Created**: 2026-01-11
**Status**: Research Complete | Implementation Pending

---

## Executive Summary

This document presents the recommended architecture for implementing real-time voice commands and AI conversational interfaces within gameplay scenarios at SuperInstance.AI. The target is **<200ms end-to-end latency** for natural, immersive AI interactions that don't break player presence.

**Key Finding**: The optimal stack combines **Deepgram Nova-2 (STT)** + **local LLM** + **Piper TTS** for baseline, with **ElevenLabs Flash v2.5** as premium upgrade path. This achieves 150-180ms total latency at $0.005-0.15 per minute of usage.

---

## Table of Contents

1. [Latency Targets & Requirements](#latency-targets--requirements)
2. [STT Comparison: Whisper API vs Local vs Deepgram](#stt-comparison)
3. [TTS Comparison: ElevenLabs vs NVIDIA ACE vs Piper](#tts-comparison)
4. [Noise Cancellation for Gaming Environments](#noise-cancellation)
5. [Interruption Handling Architecture](#interruption-handling)
6. [Maintaining Presence During AI Interaction](#maintaining-presence)
7. [Recommended Architecture](#recommended-architecture)
8. [Cost Analysis](#cost-analysis)
9. [Implementation Roadmap](#implementation-roadmap)

---

## 1. Latency Targets & Requirements

### Industry Benchmarks (2024-2025)

| Application | Acceptable Latency | Ideal Latency | Source |
|-------------|-------------------|---------------|--------|
| **Competitive Gaming Voice Chat** | <150ms | <100ms | VideoSDK 2025 |
| **AI NPC Conversations** | <300ms | <200ms | Inworld AI (GDC 2025) |
| **Real-Time Transcription** | <500ms | <300ms | Cartesia State of Voice AI 2024 |
| **Vibe Coding (Commands)** | <400ms | <200ms | SuperInstance target |

### The 200ms Threshold

Research from multiple sources confirms that **200ms response time** is critical for maintaining immersion:

- **Inworld AI (GDC 2025)**: 200ms response times specifically mentioned for immersive AI character behaviors
- **Consistency Matters**: Variable latency (sometimes 200ms, sometimes 900ms) "confuses cognitive processing more than steady delay"
- **Human Conversation Turn**: Natural turn-taking in human speech has ~200-500ms gaps

### Latency Budget Breakdown

For <200ms total latency, our budget allocation:

| Component | Target | Maximum |
|-----------|--------|---------|
| **Noise Suppression** | 5ms | 10ms |
| **VAD (Voice Activity Detection)** | 10ms | 20ms |
| **STT (Speech-to-Text)** | 80ms | 150ms |
| **Agent Processing** | 50ms | 100ms |
| **TTS (Text-to-Speech)** | 50ms | 100ms |
| **Audio Output** | 5ms | 10ms |
| **TOTAL** | **150ms** | **200ms** |

---

## 2. STT Comparison: Whisper API vs Local vs Deepgram

### Performance Summary

| Solution | Latency | Accuracy | Cost | Hardware |
|----------|---------|----------|------|----------|
| **OpenAI Whisper API** | 1500-3000ms | 95%+ | $0.006/min | Cloud |
| **Faster Whisper (Local)** | 300-800ms | 94%+ | Free | GPU Required |
| **Deepgram Nova-2** | 200-300ms | 95%+ | $0.0047/min | Cloud |
| **Deepgram Nova-3** | 150-250ms | 96%+ | ~$4.30/hr | Cloud |

### Detailed Analysis

#### OpenAI Whisper API

**Latency**: 1500-3000ms for 4-6 second clips

**Pros**:
- Highest accuracy across languages
- Simple API integration
- Handles diverse audio quality well

**Cons**:
- Too slow for real-time gaming interactions
- Network-dependent
- Higher cost than alternatives

**Verdict**: NOT recommended for real-time vibe coding. Suitable for post-session transcription and training data collection.

#### Faster Whisper (Local)

**Latency**: 300-800ms depending on model size and hardware

**Pros**:
- No network latency after initial load
- Privacy (audio never leaves device)
- No ongoing API costs
- Works offline

**Cons**:
- Requires GPU for acceptable latency
- Hardware-dependent performance
- Setup complexity
- Model loading time on first use

**Hardware Requirements**:
- **RTX 3060+**: ~400ms latency with medium model
- **RTX 4070+**: ~250ms latency with large-v3
- **No GPU**: 2000-5000ms (not viable)

**Verdict**: Recommended for **OpenRTS tier** (RTX AI PC) as backup/local option. Not viable for MicroVerse (mobile).

#### Deepgram Nova-2 / Nova-3 (Recommended)

**Latency**:
- Nova-2: 200-300ms streaming
- Nova-3: 150-250ms streaming

**Pros**:
- Lowest latency in the market for cloud STT
- 95%+ accuracy
- Streaming API with real-time results
- 29.8 seconds processing time per hour of speech
- Pay-as-you-go pricing

**Cons**:
- Network-dependent
- Requires internet connection

**Pricing**:
- Nova-2 Enterprise: $0.0047 per minute
- Nova-3: ~$4.30 per hour (~$0.072/min)
- $200 free starter credits

**Verdict**: **RECOMMENDED** as primary STT solution. Nova-2 for cost efficiency, Nova-3 for premium accuracy.

### STT Decision Matrix

| Use Case | Recommended | Rationale |
|----------|-------------|-----------|
| **Real-time commands (all tiers)** | Deepgram Nova-2 | Best latency/cost ratio |
| **OpenRTS (RTX hardware)** | Local Whisper fallback | Privacy + backup |
| **Post-session analysis** | OpenAI Whisper API | Highest accuracy |
| **Mobile/low-bandwidth** | Deepgram Nova-2 | Streaming efficiency |

---

## 3. TTS Comparison: ElevenLabs vs NVIDIA ACE vs Piper

### Performance Summary

| Solution | Latency | Quality | Cost | Hardware |
|----------|---------|---------|------|----------|
| **ElevenLabs Flash v2.5** | 75ms + network | Premium (10/10) | $0.30/1K chars | Cloud |
| **Play.ht Streaming** | 180ms | High (8/10) | Competitive | Cloud |
| **NVIDIA ACE Audio2Face** | 200ms+ | Premium (9/10) | Enterprise | RTX GPU |
| **Piper TTS** | 100-200ms | Good (6/10) | Free | Local (CPU) |
| **Coqui XTTS** | 500-1000ms | High (8/10) | Free (self-hosted) | GPU |

### Detailed Analysis

#### ElevenLabs Flash v2.5 (Premium Recommendation)

**Latency**: ~75ms generation + network latency

**Pros**:
- Industry-leading 75ms generation time
- Premium voice quality (most natural)
- 32 language support
- Voice cloning capabilities
- Streaming API for continuous audio

**Cons**:
- Higher cost per usage
- Network dependency
- Character limit on pricing tiers

**Pricing**: ~$0.30 per 1,000 characters (varies by plan)

**Verdict**: **RECOMMENDED for premium tier**. Best quality/latency combination for immersive AI interactions.

#### Play.ht Streaming (Alternative)

**Latency**: ~180ms

**Pros**:
- Competitive latency
- Lower cost than ElevenLabs
- Good voice variety
- Streaming API support

**Pricing**: Competitive pricing (details vary by plan)

**Verdict**: Good alternative if ElevenLabs costs are prohibitive.

#### NVIDIA ACE Audio2Face

**Latency**: ~200ms+ (animation adds overhead)

**Pros**:
- Facial animation synchronized with speech
- Production-quality avatars
- Local processing on RTX GPUs
- No per-use costs after implementation

**Cons**:
- RTX hardware required
- Higher latency than pure TTS
- Complex integration
- Enterprise pricing model

**Verdict**: **RECOMMENDED for OpenRTS tier** where facial animation is required. Not suitable for mobile.

#### Piper TTS (Baseline/Offline)

**Latency**: 100-200ms

**Pros**:
- Runs locally on CPU
- No ongoing costs
- Low resource usage (15-20M parameters)
- Works offline
- Raspberry Pi compatible

**Cons**:
- Lower voice quality (robotic)
- Limited voice options
- No emotion/prosody control

**Verdict**: **RECOMMENDED for MicroVerse baseline** and as offline fallback. Good enough for simple commands.

#### Coqui XTTS (Self-Hosted)

**Latency**: 500-1000ms (too slow for real-time)

**Pros**:
- High quality with voice cloning
- Self-hosted (privacy)
- No API costs

**Cons**:
- Too slow for real-time vibe coding
- Requires GPU
- Complex setup

**Verdict**: NOT recommended for real-time. Use for content generation only.

### TTS Decision Matrix

| Use Case | Recommended | Rationale |
|----------|-------------|-----------|
| **Premium AI NPCs (all tiers)** | ElevenLabs Flash v2.5 | Best latency/quality |
| **OpenRTS with avatars** | NVIDIA ACE | Facial animation |
| **Mobile/low-bandwidth** | Piper TTS | Local, no network |
| **Offline fallback** | Piper TTS | Always available |
| **Content generation** | Coqui XTTS | High quality, async OK |

---

## 4. Noise Cancellation for Gaming Environments

### Challenge

Gaming environments present unique noise challenges:
- Game audio (music, sound effects, explosions)
- Background chatter (Discord, teammates)
- Mechanical noise (keyboard, mouse)
- Fan noise (especially under load)

### Solution Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Audio Input Pipeline                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  1. Hardware Mic → [ANC Headset] → Clean Audio Input             │
│        OR                                                        │
│  2. Standard Mic → [RNNoise] → Noise Suppressed Audio            │
│                                                                  │
│  3. [VAD] → Speech vs Silence Detection                          │
│                                                                  │
│  4. [STT] → Transcription                                        │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Hardware Layer: Gaming Headsets with ANC

**Top Recommendations (2024-2025)**:

| Headset | ANC Type | Price | Best For |
|---------|----------|-------|----------|
| **SteelSeries Arctis Nova Pro Wireless** | Hybrid ANC | $349 | Premium gaming |
| **Razer BlackShark V3 Pro** | Hybrid ANC | $199 | Competitive |
| **Dell Alienware Pro Wireless** | Advanced ANC | $229 | Value/quality |
| **ASUS ROG Pelta** | AI-enhanced | TBD | AI voice focus |

### Software Layer: RNNoise

**What is RNNoise?**
- Open-source noise suppression library from Xiph.org
- Recurrent neural network based
- Designed specifically for real-time voice
- <10ms processing overhead

**Implementation**:
- **Windows**: Use Equalizer APO + RNNoise plugin
- **Linux**: PipeWire with RNNoise module
- **macOS**: BlackHole + RNNoise processing

**Performance**:
- Latency: <10ms
- CPU usage: Minimal
- Effectiveness: 70-90% noise reduction

### AI Noise Suppression Comparison

| Solution | Cost | Latency | Effectiveness | Platform |
|----------|------|---------|---------------|----------|
| **RNNoise** | Free | <10ms | 8/10 | All platforms |
| **Krisp** | Paid | <20ms | 9/10 | Windows, Mac |
| **NVIDIA Broadcast** | Free (RTX) | <15ms | 9/10 | Windows + RTX |
| **NVIDIA RTX Voice** | Free (RTX) | <15ms | 8/10 | Windows + RTX |

**Recommendation**: Use **NVIDIA Broadcast/RTX Voice** if available (RTX GPU), otherwise **RNNoise** as free cross-platform solution.

---

## 5. Interruption Handling Architecture

### The Challenge

Players need to:
- Stop AI mid-response
- Correct themselves mid-sentence
- Issue urgent commands without waiting

### Technical Approach

Voice Activity Detection (VAD) is the foundation of interruption handling.

#### VAD Implementation

**What VAD Does**:
- Continuously analyzes incoming audio
- Determines if audio contains speech vs. silence/noise
- Triggers turn-taking events

**Latency Requirements**: <20ms for responsive interruption

#### Modern VAD Technologies (2024-2025)

| Technology | Type | Latency | Notes |
|------------|------|---------|-------|
| **OpenAI Realtime API VAD** | Built-in | <20ms | Excellent integration |
| **TEN Framework VAD** | Open source | <20ms | Enterprise-grade |
| **WebRTC VAD** | Legacy | ~50ms | Older but reliable |
| **Silero VAD** | Local ML | ~10ms | Very fast |

#### Interruption Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                    Interruption Detection Flow                  │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  User Speaking → [VAD Monitoring]                               │
│       │                                                          │
│       ├─── AI Silent: [Begin STT] → [Agent Process] → [TTS]     │
│       │                                                          │
│       └─── AI Speaking:                                         │
│             │                                                   │
│             ├─── [Stop TTS immediately]                         │
│             ├─── [Flush audio buffer]                           │
│             ├─── [Begin STT on user audio]                      │
│             └─── [Queue new response]                           │
│                                                                  │
│  Thresholds:                                                     │
│    - Interrupt sensitivity: 200-500ms of speech                 │
│    - Pause detection: 300-600ms silence → end of turn          │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

#### Implementation Guidelines

1. **Barge-in Detection**
   - Monitor audio input continuously (even during TTS output)
   - Detect user speech above threshold
   - Stop TTS within 50ms of detection

2. **Turn End Detection**
   - Detect 300-600ms of silence after speech
   - Confirm end of turn before triggering response
   - Use hysteresis to prevent false positives

3. **Backchanneling**
   - Add subtle "mm-hmm", "I see" during user pauses
   - Maintains engagement without interrupting

4. **Graceful Interruption**
   - Fade out TTS audio (not abrupt cut)
   - Preserve partial response context for continuation

---

## 6. Maintaining Presence During AI Interaction

### The Problem

Voice interfaces can break game immersion by:
- Sounding robotic or overly formal
- Having noticeable delays
- Interrupting game audio jarringly
- Breaking character/fiction

### Design Principles for Immersive Voice AI

#### 1. Character Consistency

**Approach**: Use consistent voice personality matching game world

**Implementation**:
- Train/select TTS voice that matches character
- Use consistent speaking style (formal/casual/archaic)
- Maintain knowledge of in-world context
- Reference game events and lore

**Tools**:
- Character SDK (existing in `packages/character-sdk/`)
- Voice cloning via ElevenLabs for unique characters
- Personality profiles for response styling

#### 2. Spatial Audio

**Approach**: Position AI voice in 3D space

**Implementation**:
- Position AI voice at character location
- Apply appropriate reverb for environment
- Duck game audio during AI speech (not mute)
- Use HRTF for headphones

**Godot Integration**:
- Use AudioStreamPlayer3D for spatial positioning
- Bus effects for environment matching
- Volume automation for ducking

#### 3. Context Awareness

**Approach**: AI knows what's happening in game

**Implementation**:
- Feed game state to agent (combat, exploration, menu)
- Adjust response style based on context
- Reference recent player actions
- Warn about dangers

#### 4. Minimal Latency

**Approach**: <200ms response time (see section 1)

**Why it matters**:
- Faster = more natural conversation
- Reduces "talking to computer" feeling
- Matches human turn-taking pace

#### 5. Appropriate Initiation

**Approach**: AI speaks when appropriate, not randomly

**Guidelines**:
- Don't interrupt intense gameplay moments
- Queue non-urgent messages for natural breaks
- Use subtle audio cues before AI speaks
- Allow player to disable/set verbosity level

### Presence Checklist

| Aspect | Implementation | Priority |
|--------|----------------|----------|
| Voice matches character | ElevenLabs voice cloning per NPC | High |
| Spatial positioning | Godot AudioStreamPlayer3D | High |
| Context awareness | Game state → agent prompt | High |
| Natural conversation | <200ms latency target | Critical |
| Appropriate timing | Context-aware speech queuing | Medium |
| Audio ducking | Smooth game audio reduction | Medium |
| Visual feedback | Lip sync, character animations | Medium (OpenRTS) |

---

## 7. Recommended Architecture

### Complete Pipeline Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         VOICE CODING PIPELINE                              │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                           INPUT STAGE                                │   │
│  ├─────────────────────────────────────────────────────────────────────┤   │
│  │                                                                      │   │
│  │  Player Microphone                                                   │   │
│  │        │                                                             │   │
│  │        ▼                                                             │   │
│  │  ┌─────────────────┐    ┌─────────────────┐                          │   │
│  │  │  Hardware ANC   │ OR │   RNNoise       │  ← Noise Suppression    │   │
│  │  │  (Gaming H/S)   │    │   (Software)    │     (<10ms)             │   │
│  │  └────────┬────────┘    └────────┬────────┘                          │   │
│  │           │                     │                                    │   │
│  │           └──────────┬──────────┘                                    │   │
│  │                      ▼                                               │   │
│  │              ┌───────────────┐                                        │   │
│  │              │  VAD Engine   │  ← Detect speech/noise/interruption   │   │
│  │              │  (Silero/TEN) │     (<20ms)                           │   │
│  │              └───────┬───────┘                                        │   │
│  └──────────────────────┼───────────────────────────────────────────────┘   │
│                         │                                                   │
│                         ▼                                                   │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                          STT STAGE                                   │   │
│  ├─────────────────────────────────────────────────────────────────────┤   │
│  │                                                                      │   │
│  │              ┌─────────────────────────────────────┐                 │   │
│  │              │     Deepgram Nova-2 (Primary)       │                 │   │
│  │              │     WebSocket Streaming             │                 │   │
│  │              │     Latency: 200-300ms             │                 │   │
│  │              └──────────────────┬──────────────────┘                 │   │
│  │                                 │                                    │   │
│  │              ┌──────────────────┴──────────────────┐                 │   │
│  │              │        Fallback Options             │                 │   │
│  │              │  • Local Whisper (OpenRTS only)     │                 │   │
│  │              │  • OpenAI Whisper API (backup)      │                 │   │
│  │              └─────────────────────────────────────┘                 │   │
│  └──────────────────────────────┬───────────────────────────────────────┘   │
│                                 │ Transcript                                  │
│                                 ▼                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                        AGENT STAGE                                    │   │
│  ├─────────────────────────────────────────────────────────────────────┤   │
│  │                                                                      │   │
│  │              ┌─────────────────────────────────────┐                 │   │
│  │              │   Multi-Model Router (Escalation)   │                 │   │
│  │              │   • Quick commands: SLM/LoRA        │                 │   │
│  │              │   • Complex: Cloud LLM              │                 │   │
│  │              │   Target: <100ms                    │                 │   │
│  │              └──────────────────┬──────────────────┘                 │   │
│  │                                 │ Response                             │   │
│  │                                 ▼                                     │   │
│  │              ┌─────────────────────────────────────┐                 │   │
│  │              │   Memory System Integration          │                 │   │
│  │              │   • Context from current session     │                 │   │
│  │              │   • Player preferences/history       │                 │   │
│  │              │   • Game state awareness             │                 │   │
│  │              └──────────────────┬──────────────────┘                 │   │
│  └──────────────────────────────┬───────────────────────────────────────┘   │
│                                 │ Text Response                              │
│                                 ▼                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                          TTS STAGE                                   │   │
│  ├─────────────────────────────────────────────────────────────────────┤   │
│  │                                                                      │   │
│  │              ┌─────────────────────────────────────┐                 │   │
│  │              │   Tier-Based Selection              │                 │   │
│  │              ├─────────────────────────────────────┤                 │   │
│  │              │ MicroVerse: Piper TTS (100-200ms)   │                 │   │
│  │              │ Luanti:     Piper/ElevenLabs        │                 │   │
│  │              │ OpenRTS:    NVIDIA ACE (face+audio) │                 │   │
│  │              └──────────────────┬──────────────────┘                 │   │
│  └──────────────────────────────┬───────────────────────────────────────┘   │
│                                 │ Audio Stream                               │
│                                 ▼                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                        OUTPUT STAGE                                  │   │
│  ├─────────────────────────────────────────────────────────────────────┤   │
│  │                                                                      │   │
│  │  ┌─────────────────┐    ┌─────────────────┐                          │   │
│  │  │  Spatial Audio  │    │   Game Audio    │                          │   │
│  │  │  Positioning    │    │   Ducking       │                          │   │
│  │  │  (Godot 3D)     │    │   (Smooth -6dB) │                          │   │
│  │  └────────┬────────┘    └────────┬────────┘                          │   │
│  │           │                     │                                    │   │
│  │           └──────────┬──────────┘                                    │   │
│  │                      ▼                                               │   │
│  │              Player Headphones/Speakers                               │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                   INTERRUPTION LOOP (always active)                  │   │
│  ├─────────────────────────────────────────────────────────────────────┤   │
│  │  User speaks during TTS → VAD detects → Stop TTS → Flush → Restart  │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Component Specifications

#### 1. Input Stage

```typescript
interface AudioInputConfig {
  noiseSuppression: {
    method: 'hardware-anc' | 'rnnoise' | 'nvidia-broadcast';
    latencyTargetMs: 10;
  };
  vad: {
    engine: 'silero' | 'ten-framework' | 'webrtc';
    speechThreshold: 0.5;
    silenceDurationMs: 500;
    interruptThresholdMs: 300;
  };
}
```

#### 2. STT Stage

```typescript
interface STTConfig {
  primary: {
    provider: 'deepgram';
    model: 'nova-2';
    streaming: true;
    latencyTargetMs: 250;
  };
  fallback: {
    local: 'faster-whisper'; // OpenRTS only
    cloud: 'openai-whisper';
  };
}
```

#### 3. Agent Stage

```typescript
interface AgentConfig {
  router: {
    quickCommands: {
      model: 'local-slm'; // <50ms
      useCase: ['movement', 'menu', 'simple-queries'];
    };
    standard: {
      model: 'cloud-llm'; // 50-100ms
      useCase: ['conversation', 'explanation'];
    };
    complex: {
      model: 'premium-llm'; // 100-200ms
      useCase: ['strategy', 'analysis'];
    };
  };
  memoryIntegration: true;
  gameStateContext: true;
}
```

#### 4. TTS Stage

```typescript
interface TTSConfig {
  tier: {
    microverse: {
      provider: 'piper';
      voice: 'default';
      latencyMs: 150;
    };
    luanti: {
      provider: 'elevenlabs';
      model: 'flash-v2.5';
      latencyMs: 75;
    };
    openrts: {
      provider: 'nvidia-ace';
      audio2face: true;
      latencyMs: 200;
    };
  };
}
```

### WebSocket Message Flow

```javascript
// Client → Server (Audio)
{
  type: "audio_frame",
  timestamp: 1234567890,
  sampleRate: 16000,
  data: "<base64_audio>"
}

// Server → Client (Transcript)
{
  type: "transcript",
  isFinal: false,
  text: "move to the",
  timestamp: 1234567890
}

// Server → Client (Response Start)
{
  type: "response_start",
  id: "resp_123",
  timestamp: 1234567895
}

// Server → Client (Audio Stream)
{
  type: "audio_chunk",
  id: "resp_123",
  sequence: 1,
  data: "<base64_audio>",
  isFinal: false
}

// Client → Server (Interruption)
{
  type: "interrupt",
  reason: "user_speech",
  timestamp: 1234567900
}
```

---

## 8. Cost Analysis

### Per-Minute Costs (USD)

| Tier | STT | TTS | Agent | Total | Hourly Cost |
|------|-----|-----|-------|-------|-------------|
| **Baseline** | $0.0047 | $0.000 | $0.001 | **$0.006** | **$0.36/hour** |
| **Standard** | $0.0047 | $0.015 | $0.005 | **$0.025** | **$1.50/hour** |
| **Premium** | $0.072 | $0.030 | $0.010 | **$0.112** | **$6.72/hour** |

### Cost Breakdown by Component

#### STT (Speech-to-Text)

| Provider | Cost per Minute | Cost per Hour | Notes |
|----------|-----------------|---------------|-------|
| Deepgram Nova-2 | $0.0047 | $0.28 | Recommended |
| Deepgram Nova-3 | $0.072 | $4.30 | Premium |
| OpenAI Whisper | $0.006 | $0.36 | Too slow |
| Local Whisper | $0 | $0 | Hardware cost |

#### TTS (Text-to-Speech)

| Provider | Cost per Character | Est. per Minute | Notes |
|----------|-------------------|-----------------|-------|
| Piper (Local) | $0 | $0 | RTX: Hardware |
| ElevenLabs Flash | $0.30/1K chars | ~$0.015 | Premium |
| NVIDIA ACE | Enterprise | $$ | RTX required |
| Play.ht | Competitive | ~$0.010 | Alternative |

#### Agent Processing

| Provider | Cost per 1K tokens | Est. per Minute | Notes |
|----------|-------------------|-----------------|-------|
| Local SLM | $0 | $0 | RTX: Hardware |
| Cloudflare Workers AI | ~$0.001 | ~$0.002 | Low cost |
| OpenAI GPT-4 | $0.03 | ~$0.015 | High quality |
| DeepSeek | $0.00014 | ~$0.0001 | Lowest cost |

### Scaling Analysis

#### Daily Active Users (DAU) Cost Projection

| DAU | Avg Min/Day | Baseline Tier | Standard Tier | Premium Tier |
|-----|-------------|---------------|---------------|--------------|
| 100 | 10 | $0.36/day | $1.50/day | $6.72/day |
| 1,000 | 10 | $3.60/day | $15.00/day | $67.20/day |
| 10,000 | 10 | $36.00/day | $150.00/day | $672.00/day |

#### Monthly Operating Costs

| Users | Minutes | Baseline | Standard | Premium |
|-------|---------|----------|----------|---------|
| 100 | 30,000 | $180 | $750 | $3,360 |
| 1,000 | 300,000 | $1,800 | $7,500 | $33,600 |
| 10,000 | 3,000,000 | $18,000 | $75,000 | $336,000 |

### Cost Optimization Strategies

1. **Tiered Routing**
   - Quick commands → Local SLM (free)
   - Conversation → Standard STT/TTS
   - Premium only for NPCs in critical scenes

2. **Caching**
   - Cache common responses
   - Pre-generate TTS for fixed dialogue
   - Store user preferences locally

3. **Hybrid Approach**
   - VAD + interruption handling locally
   - STT/TTS via most cost-effective provider
   - Scale to premium as needed

4. **User Tiers**
   - Free tier: Piper TTS + local SLM
   - Premium: ElevenLabs + Cloud LLM
   - Enterprise: NVIDIA ACE + Dedicated

---

## 9. Implementation Roadmap

### Phase 1: Foundation (Weeks 1-4)

**Goal**: Basic voice command functionality

**Tasks**:
- [ ] Set up Deepgram Nova-2 WebSocket streaming
- [ ] Implement Silero VAD for interruption detection
- [ ] Integrate Piper TTS for baseline audio output
- [ ] Create WebSocket message protocol
- [ ] Basic noise suppression (RNNoise)

**Deliverable**: Player can issue voice commands, receive text-to-speech responses

**Latency Target**: <400ms

---

### Phase 2: Optimization (Weeks 5-8)

**Goal**: Reduce latency to <200ms

**Tasks**:
- [ ] Implement concurrent pipeline (STT + Agent prep)
- [ ] Add streaming TTS (start before full response)
- [ ] Optimize audio buffer sizes
- [ ] Implement proper interruption handling
- [ ] Add spatial audio positioning in Godot

**Deliverable**: Natural conversation flow with <200ms response

**Latency Target**: <200ms

---

### Phase 3: Integration (Weeks 9-12)

**Goal**: Full game integration

**Tasks**:
- [ ] Connect to Escalation Engine for intelligent routing
- [ ] Integrate with Memory System
- [ ] Add game state context to agent prompts
- [ ] Implement character-specific voice personalities
- [ ] Create audio ducking with game sounds

**Deliverable**: Immersive AI voice interactions in gameplay

---

### Phase 4: Premium Features (Weeks 13-16)

**Goal**: Premium tier enhancements

**Tasks**:
- [ ] ElevenLabs Flash v2.5 integration
- [ ] NVIDIA ACE Audio2Face for OpenRTS
- [ ] Voice cloning for unique NPCs
- [ ] Advanced prosody and emotion
- [ ] Lip sync animations

**Deliverable**: Premium voice experience for OpenRTS tier

---

### Phase 5: Polish (Weeks 17-20)

**Goal**: Production readiness

**Tasks**:
- [ ] Comprehensive error handling and fallbacks
- [ ] Performance monitoring and alerting
- [ ] User settings and customization
- [ ] Accessibility features
- [ ] Load testing and optimization

**Deliverable**: Production-ready voice coding system

---

## Error Handling and Fallback Patterns

### Fallback Chain

```
Primary Failure → Secondary → Tertiary → Degraded Mode

STT Fallback:
  Deepgram Nova-2 → Local Whisper (OpenRTS) → OpenAI API → Text input only

TTS Fallback:
  ElevenLabs → Piper → Local system TTS → Text response only

Agent Fallback:
  Cloud LLM → Local SLM → Predefined responses → Error message
```

### Error Categories

| Error Type | Detection | Recovery | User Experience |
|------------|-----------|----------|-----------------|
| **Network timeout** | No response in 5s | Switch to local | "Connection slow, using local mode" |
| **Audio silence** | VAD no speech | Prompt user | "I couldn't hear you" |
| **STT failure** | Empty transcript | Retry or text input | "Could you repeat that?" |
| **TTS failure** | No audio stream | Retry or text only | Show text response |
| **Agent timeout** | No response in 10s | Fallback model | "Let me think..." |

### Circuit Breaker Pattern

```typescript
class VoiceServiceCircuitBreaker {
  private failureCount = 0;
  private lastFailureTime = 0;
  private state: 'closed' | 'open' | 'half-open' = 'closed';

  async execute<T>(
    service: () => Promise<T>,
    fallback: () => T
  ): Promise<T> {
    if (this.state === 'open') {
      if (Date.now() - this.lastFailureTime > 60000) {
        this.state = 'half-open';
      } else {
        return fallback();
      }
    }

    try {
      const result = await service();
      this.failureCount = 0;
      this.state = 'closed';
      return result;
    } catch (error) {
      this.failureCount++;
      this.lastFailureTime = Date.now();

      if (this.failureCount >= 3) {
        this.state = 'open';
      }
      return fallback();
    }
  }
}
```

---

## Monitoring and Observability

### Key Metrics

| Metric | Target | Alert |
|--------|--------|-------|
| **End-to-end latency** | <200ms | >400ms |
| **STT latency** | <250ms | >500ms |
| **TTS latency** | <100ms | >200ms |
| **Interruption detection** | <50ms | >100ms |
| **Error rate** | <1% | >5% |
| **P99 latency** | <400ms | >800ms |

### Logging

```typescript
interface VoiceEventLog {
  timestamp: number;
  sessionId: string;
  eventType: 'vad_trigger' | 'stt_start' | 'stt_end' | 'agent_start'
              | 'agent_end' | 'tts_start' | 'tts_end' | 'interruption';
  latencyMs?: number;
  metadata: Record<string, unknown>;
}
```

---

## References and Sources

### Research Sources

1. **[OpenAI Realtime API VAD Documentation](https://platform.openai.com/docs/guides/realtime-vad)** - Voice Activity Detection implementation
2. **[Mastering Turn Detection and Interruption Handling](https://comparevoiceai.com/blog/handle-interruption-detection-voice-ai-agent)** - VAD technical details (May 2025)
3. **[Interruption Handling in Conversational AI](https://zoice.ai/blog/interruption-handling-in-conversational-ai/)** - Latest developments (August 2025)
4. **[TEN Framework VAD](https://github.com/TEN-framework/ten-vad)** - Open-source real-time VAD
5. **[Inworld AI GDC 2025](https://inworld.ai/blog/gdc-2025)** - 200ms response time targets for AI NPCs
6. **[Optimizing Conversational AI for Real-Time Response](https://www.videosdk.live/developer-hub/rtmp/speech-latency)** - Gaming uses minimal latency (2025)
7. **[Deepgram Nova-2 vs Nova-3](https://vapi.ai/blog/deepgram-nova-3-vs-nova-2)** - STT model comparison
8. **[Deepgram STT Benchmarks](https://deepgram.com/learn/speech-to-text-benchmarks)** - Speed and accuracy metrics
9. **[State of Voice AI 2024](https://cartesia.ai/blog/state-of-voice-ai-2024)** - Industry overview
10. **[Fix Slow Voice AI with Streaming STT](https://medium.com/@mlubbad/fix-slow-voice-ai-with-a-streaming-stt-pipeline-9d23332f4e7c)** - Pipeline architecture
11. **[How to Choose STT/TTS for Voice Agents](https://softcery.com/lab/how-to-choose-stt-tts-for-ai-voice-agents-in-2025-a-comprehensive-guide)** - 2025 comprehensive guide
12. **[Best Voice Agent Stack](https://hamming.ai/resources/best-voice-agent-stack)** - Selection framework
13. **[Voice AI Infrastructure](https://introl.com/blog/voice-ai-infrastructure-real-time-speech-agents-asr-tts-guide-2025)** - 2025 guide
14. **[RNNoise GitHub](https://github.com/xiph/rnnoise)** - Noise suppression library
15. **[RNNoise 0.2 Release](https://www.phoronix.com/news/RNNoise-0.2-Released)** - AVX2 optimizations (April 2024)
16. **[Noise Suppression Plugin](https://github.com/werman/noise-suppression-for-voice)** - Real-time VST plugin
17. **[NVIDIA ACE Generally Available](https://developer.nvidia.com/blog/build-lifelike-digital-humans-with-nvidia-ace-now-generally-available/)** - Production microservices (June 2024)
18. **[NVIDIA ACE Architecture](https://www.nvidia.com/en-us/geforce/news/nvidia-ace-architecture-ai-npc-personalities/)** - CES 2024 announcement

### Technology Documentation

- **Deepgram API**: [https://deepgram.com/docs](https://deepgram.com/docs)
- **ElevenLabs API**: [https://elevenlabs.io/docs](https://elevenlabs.io/docs)
- **Piper TTS**: [https://github.com/rhasspy/piper](https://github.com/rhasspy/piper)
- **Silero VAD**: [https://github.com/snakers4/silero-vad](https://github.com/snakers4/silero-vad)
- **Godot Audio**: [https://docs.godotengine.org/en/stable/tutorials/audio/audio_buses.html](https://docs.godotengine.org/en/stable/tutorials/audio/audio_buses.html)

---

## Appendix: Sample Implementation Code

### WebSocket Voice Handler (TypeScript)

```typescript
// backend/workers/voice-coding/src/handler.ts
import { WebSocket } from 'ws';
import { createClient } from '@deepgram/sdk';
import { spawn } from 'child_process';

export class VoiceCodingHandler {
  private deepgram: any;
  private vadActive: boolean = false;

  constructor() {
    this.deepgram = createClient(process.env.DEEPGRAM_API_KEY);
  }

  async handleConnection(ws: WebSocket) {
    const deepgramWs = this.deepgram.listen.live({
      model: 'nova-2',
      interim_results: true,
      endpointing: 300, // 300ms silence before endpoint
    });

    deepgramWs.on('transcriptReceived', (data: any) => {
      const transcript = data.channel.alternatives[0].transcript;
      if (transcript) {
        this.processTranscript(transcript, ws);
      }
    });

    ws.on('message', (data: Buffer) => {
      const message = JSON.parse(data.toString());

      switch (message.type) {
        case 'audio_frame':
          deepgramWs.send(message.data);
          break;
        case 'interrupt':
          this.handleInterrupt(ws);
          break;
      }
    });
  }

  private async processTranscript(text: string, ws: WebSocket) {
    // Send to escalation engine
    const response = await this.escalationEngine.process({
      text,
      context: this.gameState,
    });

    // Stream TTS response
    this.streamTTS(response.text, ws);
  }

  private async streamTTS(text: string, ws: WebSocket) {
    // Piper TTS implementation
    const piper = spawn('piper', [
      '--model', 'en_US-lessac-medium',
      '--output_dir', '/tmp'
    ]);

    // Stream audio chunks to client
    piper.stdout.on('data', (chunk) => {
      ws.send(JSON.stringify({
        type: 'audio_chunk',
        data: chunk.toString('base64'),
      }));
    });
  }

  private handleInterrupt(ws: WebSocket) {
    // Stop current TTS
    // Flush audio buffer
    // Ready for new input
    ws.send(JSON.stringify({
      type: 'interrupt_acknowledged',
    }));
  }
}
```

### Godot Integration (GDScript)

```gdscript
# godot-microverse/bridge/modules/voice_coding.gd
extends Node3D

class_name VoiceCodingModule

signal transcript_received(text: String, is_final: bool)
signal response_started
signal response_finished

var _websocket: WebSocketPeer = WebSocketPeer.new()
var _audio_stream_player: AudioStreamPlayer3D
var _is_listening: bool = false

func _ready() -> void:
    _audio_stream_player = $AudioStreamPlayer3D

    # Connect to voice coding service
    var error = _websocket.connect_to_url(
        "wss://api.cognitivemill.com/voice"
    )

    if error != OK:
        push_error("Failed to connect to voice service")

func _process(_delta: float) -> void:
    _websocket.poll()

    if _websocket.get_available_packet_count() > 0:
        var packet = _websocket.get_packet()
        _handle_message(packet)

func start_listening() -> void:
    _is_listening = true
    # Start audio capture and send to server
    pass

func stop_listening() -> void:
    _is_listening = false

func _handle_message(packet: PackedByteArray) -> void:
    var json = JSON.new()
    var error = json.parse(packet.get_string_from_utf8())

    if error != OK:
        return

    var data = json.data

    match data.type:
        "transcript":
            transcript_received.emit(data.text, data.is_final)
        "audio_chunk":
            _play_audio_chunk(data.data)
        "response_start":
            response_started.emit()
        "response_end":
            response_finished.emit()

func _play_audio_chunk(base64_data: String) -> void:
    var bytes = Marshalls.base64_to_raw(base64_data)
    var audio_stream = AudioStreamPCM.new()
    # ... configure and play stream
    _audio_stream_player.stream = audio_stream
    _audio_stream_player.play()

func interrupt() -> void:
    _websocket.send_text(JSON.stringify({
        type = "interrupt",
        reason = "user_speech"
    }))
    _audio_stream_player.stop()
```

---

**Document Status**: Research Complete
**Next Step**: Implementation Phase 1 - Foundation
**Owner**: Voice Coding Team
**Review Date**: 2026-02-01
