# Semantic Memory Worker

Stage 2: Semantic Memory for LoRA Training Pipeline

## Overview

Experience logging with RAG retrieval for training data preparation. This worker generates embeddings for interactions, assesses quality, and prepares training datasets.

## Features

- Embedding generation (OpenAI, Anthropic, Cloudflare)
- Semantic search with Vectorize
- Quality assessment for training data
- Duplicate detection and removal
- Training dataset preparation (JSON, JSONL, QLoRA formats)
- Batch processing support

## Quick Start

```bash
# Install dependencies
pnpm install

# Setup Vectorize index
wrangler vectorize create interaction-embeddings --dimension=1536 --metric=cosine
# Update index_name in wrangler.toml

# Start dev server
pnpm dev
```

## API Endpoints

```
POST   /api/embeddings/store            # Store embedding
POST   /api/embeddings/batch            # Batch store embeddings
POST   /api/search/similar              # Semantic search
POST   /api/quality/assess              # Assess quality
GET    /api/training/data/:characterId  # Get training dataset
POST   /api/training/prepare            # Prepare training data
POST   /api/deduplicate/analyze         # Analyze duplicates
POST   /api/deduplicate/apply           # Apply deduplication
```

## Example Usage

### Store Embedding

```bash
curl -X POST https://semantic-memory.your-subdomain.workers.dev/api/embeddings/store \
  -H "Content-Type: application/json" \
  -d '{
    "interactionId": "inter_123",
    "characterId": "char_123",
    "text": "User: Explain relativity\nAssistant: Relativity is...",
    "contextType": "tutorial",
    "module": "physics",
    "qualityScore": 0.8
  }'
```

### Semantic Search

```bash
curl -X POST https://semantic-memory.your-subdomain.workers.dev/api/search/similar \
  -H "Content-Type: application/json" \
  -d '{
    "characterId": "char_123",
    "query": "Explain quantum physics",
    "limit": 10,
    "threshold": 0.7
  }'
```

### Get Training Data

```bash
curl "https://semantic-memory.your-subdomain.workers.dev/api/training/data/char_123?minQualityScore=0.7&excludeDuplicates=true&format=qlora"
```

## Quality Assessment

The quality assessment considers:

1. **Response Length** (20-2000 chars optimal)
2. **Helpfulness** (user feedback)
3. **User Rating** (1-5 scale)
4. **Completeness** (addresses the question)

Quality scores map to labels:
- 0.85+ = excellent
- 0.70+ = good
- 0.50+ = acceptable
- < 0.50 = needs_improvement

## Output Formats

### JSON
Full-featured export with metadata

### JSONL
One JSON record per line

### QLoRA
Instruction fine-tuning format:
```json
{
  "instruction": "Provide helpful guidance for the user to learn:",
  "input": "Module: physics\nUser: Explain relativity",
  "output": "Assistant: Relativity is about..."
}
```

## License

MIT
