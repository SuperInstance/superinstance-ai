# Character Context Library

Stage 1: Context Library for LoRA Training Pipeline

## Overview

Centralized character/agent configuration with version tracking and maturity metrics. This worker serves as the source of truth for character sheets and tracks when characters are ready for LoRA fine-tuning.

## Features

- Character sheet CRUD with version history
- Interaction logging for maturity tracking
- Maturity level calculation (0-5)
- Training readiness checking
- Active adapter management
- Product and character type support

## Quick Start

```bash
# Install dependencies
pnpm install

# Setup D1 database
wrangler d1 create character-context-db
# Update database_id in wrangler.toml
wrangler d1 execute character-context-db --file=schema.sql --local

# Start dev server
pnpm dev
```

## API Endpoints

### Characters

```
POST   /api/characters                  # Create character
GET    /api/characters                  # List characters
GET    /api/characters/:id              # Get character
PUT    /api/characters/:id              # Update character (new version)
DELETE /api/characters/:id              # Deactivate character
GET    /api/characters/:id/versions     # Get version history
GET    /api/characters/:id/maturity     # Check maturity status
```

### Interactions

```
GET    /api/characters/:id/interactions # Get recent interactions
POST   /api/interactions                # Log interaction
```

### Training

```
GET    /api/training/ready              # Get characters ready for training
POST   /api/training/jobs               # Submit training job
GET    /api/training/jobs               # List training jobs
```

## Maturity Thresholds

| Character Type | Level 1 | Level 2 | Level 3 (LoRA) | Level 4 | Level 5 |
|----------------|---------|---------|----------------|---------|---------|
| Tutor          | 200     | 1,000   | 2,500          | 5,000   | 15,000  |
| NPC            | 500     | 2,500   | 5,000          | 10,000  | 25,000  |
| Agent          | 1,000   | 5,000   | 10,000         | 25,000  | 50,000  |

## Example Usage

### Create a Character

```bash
curl -X POST https://character-context.your-subdomain.workers.dev/api/characters \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Albert Einstein",
    "description": "Physics tutor",
    "baseModel": "meta-llama/Llama-3.1-8B",
    "baseModelProvider": "cloudflare",
    "systemPrompt": "You are Albert Einstein, a brilliant physicist...",
    "product": "studylog",
    "characterType": "tutor",
    "personalityTraits": {
      "traits": [
        {"name": "curious", "strength": 0.9},
        {"name": "patient", "strength": 0.8}
      ]
    }
  }'
```

### Log an Interaction

```bash
curl -X POST https://character-context.your-subdomain.workers.dev/api/interactions \
  -H "Content-Type: application/json" \
  -d '{
    "characterId": "char_123",
    "userMessage": "Explain relativity",
    "characterResponse": "Relativity is about how space and time...",
    "contextType": "tutorial",
    "module": "physics"
  }'
```

### Check Maturity

```bash
curl https://character-context.your-subdomain.workers.dev/api/characters/char_123/maturity
```

## Database Schema

See `schema.sql` for complete schema. Key tables:

- `character_sheets` - Character configurations
- `character_version_history` - Version tracking
- `character_interactions` - Interaction logs
- `maturity_thresholds` - Threshold definitions
- `lora_adapters` - Trained adapter metadata
- `lora_training_jobs` - Training queue

## License

MIT
