# Preference Learning Worker

**Closed-Loop Generative Pipeline** for learning player preferences through behavioral observation.

## Overview

Instead of asking players what they like, this system observes their behavior and dynamically adjusts generative outputs to match their **implicit preferences**.

## Architecture

```
                              ┌─────────────────────────────────────┐
                              │     Preference Learning Worker       │
                              ├─────────────────────────────────────┤
                              │                                     │
┌─────────────┐   TRACKING   │  ┌───────────────────────────────┐  │
│   Player    │ ───────────▶ │  │   Preference Capture Layer     │  │
│  Activity   │   dwell time  │  │  - Track dwell time            │  │
└─────────────┘   equip/use   │  │  - Track asset usage           │  │
                  favorite/    │  │  - Assign weights (+5/-5)      │  │
                  delete       │  │  - Store embeddings in D1      │  │
                              │  └───────────────────────────────┘  │
                              │                 │                   │
                              │                 ▼                   │
                              │  ┌───────────────────────────────┐  │
                              │  │   Preference Analysis Layer    │  │
                              │  │   (LangGraph Cyclic Graph)     │  │
                              │  │                               │  │
                              │  │  COLLECT ──▶ ANALYZE          │  │
                              │  │     ▲          │              │  │
                              │  │     │          ▼              │  │
                              │  │   APPLY ◀── VALIDATE           │  │
                              │  │                               │  │
                              │  │  - Pull top 50 Interest Vectors│  │
                              │  │  - VLM "Critic" for style     │  │
                              │  │  - Generate style summaries   │  │
                              │  └───────────────────────────────┘  │
                              │                 │                   │
                              │                 ▼                   │
                              │  ┌───────────────────────────────┐  │
                              │  │   Generative Steering Layer    │  │
                              │  │                               │  │
                              │  │  Dynamic LoRA Weight Mixing:   │  │
                              │  │  ┌─────────────────────────┐  │  │
                              │  │  │ LoRA_Industrial: 0.8    │  │  │
                              │  │  │ LoRA_Noir: 0.6          │  │  │
                              │  │  │ LoRA_Personal: 0.9      │  │  │
                              │  │  └─────────────────────────┘  │  │
                              │  └───────────────────────────────┘  │
                              │                 │                   │
                              │                 ▼                   │
                              │  ┌───────────────────────────────┐  │
                              │  │   Fine-Tuning Loop             │  │
                              │  │   (NVIDIA NeMo PEFT)           │  │
                              │  │                               │  │
                              │  │  1. Batch high-weight assets  │  │
                              │  │  2. 5-min training session    │  │
                              │  │  3. Create Player Style LoRA  │  │
                              │  └───────────────────────────────┘  │
                              └─────────────────────────────────────┘
                                              │
                                              ▼
                              ┌─────────────────────────────────────┐
                              │   Personalized Generated Assets     │
                              │   matched to player preferences    │
                              └─────────────────────────────────────┘
```

## Components

### 1. Preference Capture Layer (`preference-capture.ts`)

Tracks player interactions and converts them into preference signals.

**Interaction Weights:**
| Action | Weight | Description |
|--------|--------|-------------|
| Favorite | +5.0 | Strong positive signal |
| Share | +3.0 | Social validation |
| Remix | +4.0 | Creative engagement |
| Equip/Use | +1.0 to +1.5 | Active usage |
| View | +0.1 | Passive interest |
| Dwell | +0.05/sec | Time spent viewing |
| Delete | -5.0 | Strong negative signal |
| Hide | -2.0 | Soft rejection |
| Report | -10.0 | Very strong negative |

**Key Functions:**
- `trackInteraction()` - Record player behavior
- `updateInterestVector()` - Aggregate preferences per asset
- `getPlayerSummary()` - Get lightweight preference overview

### 2. Preference Analysis Layer (`preference-analysis.ts`)

LangGraph-inspired cyclic graph for periodic preference analysis.

**Analysis Cycle:**
1. **COLLECT**: Pull top 50 interest vectors from D1
2. **ANALYZE**: Send asset samples to VLM for style interpretation
3. **GENERATE**: Create style summary and LoRA recommendations
4. **VALIDATE**: Cross-check against hold-out behavior data
5. **APPLY**: Update player profile

**VLM Integration:**
- Anthropic Claude 3.7 Sonnet (default)
- OpenAI GPT-4o Vision
- Local models via NVIDIA NIM

**Output Example:**
```json
{
  "styleSummary": "Industrial/Neon cyberpunk with dark mechanical elements",
  "primaryStyles": [
    { "style": "cyberpunk", "confidence": 0.92 },
    { "style": "industrial", "confidence": 0.87 },
    { "style": "dark", "confidence": 0.81 }
  ],
  "colorPalette": {
    "dominant": ["#0a0a0a", "#1a1a2e", "#00ff9f"],
    "accent": ["#ff006e", "#00f0ff"],
    "avoid": ["#ffcc00", "#ff69b4"]
  }
}
```

### 3. Generative Steering Layer (`generative-steering.ts`)

Dynamic LoRA weight mixing for personalized generation.

**Base Models:**
- Stable Diffusion 3.5 (default)
- Flux.1-Turbo
- Stable Diffusion XL

**Adapter Library:**
- **Art Styles**: pixel_art, low_poly, realistic, cartoon, anime, watercolor, oil_painting, vector_art, voxel
- **Themes**: cyberpunk, fantasy, scifi, horror, industrial, nature, urban, medieval, steampunk, retro, gothic, minimalism
- **Color/Mood**: dark, light, neon, pastel, monochrome, vibrant, muted
- **Quality**: high_detail, clean, rough
- **Personal**: Player-trained LoRA

**Weight Calculation:**
```typescript
loraWeights = {
  baseModel: 'stable-diffusion-3.5',
  adapterWeights: {
    cyberpunk: 0.92,
    industrial: 0.87,
    dark: 0.81,
    neon: 0.75,
    personal: 0.90
  },
  usePersonalizedLoRA: true,
  personalizedLoRAVersion: 3
}
```

### 4. Fine-Tuning Loop (`lora-finetuning.ts`)

Creates player-specific LoRA adapters from high-weight assets.

**Training Process:**
1. Collect 100+ assets with weight >= 3.0
2. Prepare captions from asset metadata
3. Run 5-minute PEFT training via NeMo
4. Validate generated outputs
5. Store personalized LoRA for player

**Configuration:**
```typescript
{
  steps: 500-1000,
  learningRate: 0.0004,
  rank: 32,
  alpha: 32,
  batchSize: 4,
  maxTimeSeconds: 300  // 5 minutes
}
```

## API Endpoints

### Tracking

```bash
# Track interaction
POST /api/preference/track
{
  "playerId": "player_123",
  "assetId": "asset_456",
  "interactionType": "favorite",
  "dwellTimeMs": 5000,
  "assetMetadata": {
    "id": "asset_456",
    "category": "sprite",
    "styleTags": ["cyberpunk", "neon", "dark"],
    "colors": ["#0a0a0a", "#00ff9f"]
  }
}

# Get player profile
GET /api/preference/profile?playerId=player_123

# Get style summary
GET /api/preference/style?playerId=player_123
```

### Generation

```bash
# Generate with preferences
POST /api/preference/generate
{
  "playerId": "player_123",
  "prompt": "futuristic weapon",
  "variations": 4,
  "targetCategory": "weapon",
  "width": 512,
  "height": 512
}
```

### Training

```bash
# Start personalized LoRA training
POST /api/preference/train
{
  "playerId": "player_123"
}

# Get training status
GET /api/preference/training/{jobId}

# List training jobs
GET /api/preference/training?playerId=player_123
```

### Privacy

```bash
# Get privacy settings
GET /api/preference/privacy?playerId=player_123

# Update privacy settings
PUT /api/preference/privacy
{
  "playerId": "player_123",
  "allowTracking": true,
  "allowPersonalizedTraining": true,
  "allowAnonymousSharing": false
}

# Request data deletion (GDPR)
DELETE /api/preference/data
{
  "playerId": "player_123",
  "verificationToken": "...",
  "deleteOptions": {
    "interactions": true,
    "profile": true,
    "personalizedModels": true,
    "trainingData": true
  }
}
```

## Database Schema

Uses **Cloudflare D1** with planned **pgvector** support.

**Key Tables:**
- `preference_events` - Individual interactions
- `interest_vectors` - Aggregated player-asset preferences
- `player_profiles` - Computed preference profiles
- `analysis_queue` - Pending preference analyses
- `lora_training_jobs` - Personalized LoRA training
- `privacy_settings` - Per-player privacy controls

See `schema.sql` for complete schema.

## Privacy Considerations

### Default Settings
- **Anonymization**: Player IDs are hashed by default
- **Retention**: 365 days default
- **Minimum Data**: 10 interactions before analysis
- **Opt-in**: Personalized training requires consent

### Data Minimization
- Only aggregate weights stored (not raw behavior)
- Embeddings optionally anonymized
- No personally identifiable information collected

### User Control
```typescript
{
  allowTracking: true,           // Can disable all tracking
  allowPersonalizedTraining: true, // Can disable LoRA training
  allowAnonymousSharing: false,   // Opt-in for data sharing
  retentionDays: 365,            // Configurable retention
  anonymizeEmbeddings: true       // Hash embeddings
}
```

### GDPR Compliance
- `DELETE /api/preference/data` for full data deletion
- Verification token required
- Granular deletion options
- Processing time < 30 days

## Deployment

### Prerequisites
```bash
npm install -g wrangler
```

### Database Setup
```bash
# Create D1 database
wrangler d1 create studylog_preferences

# Run migrations
wrangler d1 execute studylog_preferences --file=schema.sql
```

### Vectorize Setup (Optional)
```bash
# Create vector index
wrangler vectorize create preference-embeddings
```

### Deploy Worker
```bash
npm run build
wrangler publish
```

### Environment Variables
Set in `wrangler.toml` or Cloudflare dashboard:

| Variable | Default | Description |
|----------|---------|-------------|
| `VLM_PROVIDER` | anthropic | VLM provider (anthropic, openai, local) |
| `VLM_MODEL` | claude-3-7-sonnet | Model to use |
| `VLM_API_KEY` | - | API key for VLM |
| `NIM_ENDPOINT` | http://localhost:8000 | NVIDIA NIM endpoint |
| `TRAINING_SERVICE_URL` | http://localhost:8080 | Training service URL |
| `MAX_INTEREST_VECTORS` | 50 | Vectors per analysis |
| `STYLE_SUMMARY_INTERVAL_HOURS` | 6 | Analysis frequency |
| `LORA_TRAIN_MIN_SAMPLES` | 100 | Min assets for training |

## Integration Example

```typescript
// Frontend: Track when player favorites an asset
await fetch('/api/preference/track', {
  method: 'POST',
  body: JSON.stringify({
    playerId: user.id,
    assetId: asset.id,
    interactionType: 'favorite',
    assetMetadata: {
      id: asset.id,
      category: 'sprite',
      styleTags: asset.styles,
      colors: asset.colors
    }
  })
});

// Creator Mode: Generate with learned preferences
const result = await fetch('/api/preference/generate', {
  method: 'POST',
  body: JSON.stringify({
    playerId: user.id,
    prompt: 'sci-fi character',
    targetCategory: 'character'
  })
});

const { assets, usedWeights } = await result.json();
// assets contains personalized generations
// usedWeights shows which LoRAs were applied
```

## Scheduled Tasks

| Cron | Task | Description |
|------|------|-------------|
| `0 * * * *` | Analysis Queue | Process pending preference analyses |
| `0 */6 * * *` | Style Summaries | Generate comprehensive style summaries |
| `0 2 * * *` | Training Queue | Train personalized LoRAs |
| `0 3 * * 0` | Cleanup | Delete old data (weekly) |

## Performance

**Targets:**
- Interaction tracking: < 100ms
- Preference profile: < 200ms
- Style generation: < 5s (via NIM)
- LoRA training: ~5 minutes

**Scaling:**
- D1: 5,000 reads/writes per second
- Vectorize: 1M+ vectors
- KV: Unlimited cache

## Files Created

| File | Description |
|------|-------------|
| `src/types.ts` | Complete type definitions |
| `src/preference-capture.ts` | Behavioral tracking layer |
| `src/preference-analysis.ts` | LangGraph analysis cycle |
| `src/generative-steering.ts` | LoRA weight mixing |
| `src/lora-finetuning.ts` | Personalized LoRA training |
| `src/preference-routes.ts` | API route handlers |
| `src/index.ts` | Main worker entry point |
| `schema.sql` | Database schema |
| `package.json` | Dependencies |
| `wrangler.toml` | Worker configuration |
| `tsconfig.json` | TypeScript config |

## License

MIT
