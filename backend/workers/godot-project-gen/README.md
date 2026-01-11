# Godot Project Generator

Worker for generating Godot Engine projects for SuperInstance.AI mills.

## Overview

This worker generates complete Godot projects from `Millfile.toml` specifications, supporting multiple engine templates (MicroVerse 2D, Luanti voxel, OpenRTS 3D) with automatic asset bundling, packaging, and deployment.

## Features

- **Template-Based Generation**: Pre-built templates for different simulation types
- **Millfile.toml Support**: Declarative project configuration
- **Asset Bundling**: Automatic inclusion of textures, shaders, models
- **Project Packaging**: ZIP/tar.gz export for download
- **Playground Deployment**: Direct deployment to web playground
- **Tutorial Generation**: Optional interactive tutorials
- **AI Attribution**: Track AI vs human work contributions

## Installation

```bash
pnpm install
```

## Development

```bash
pnpm dev
```

## Deployment

```bash
pnpm deploy
```

## API Endpoints

### POST /api/godot/generate

Generate a new Godot project.

**Request:**
```json
{
  "millfile": {
    "mill": {
      "format": 1,
      "name": "Neural Network Simulation",
      "description": "Learn how neural networks process tokens",
      "author": "learner123",
      "tier": 2,
      "tags": ["education", "ai"]
    },
    "engine": {
      "type": "microverse",
      "version": "4.3",
      "render_mode": "2d"
    },
    "learning": {
      "phase": "cognitive-mill",
      "concepts": ["neural_networks", "backpropagation"],
      "difficulty": 3,
      "estimated_time": "2h"
    },
    "ai": {
      "model": "claude-opus-4-5",
      "work_ratio": 0.73,
      "verified": true,
      "agent_system": true,
      "memory_enabled": true
    },
    "permissions": {
      "fork_enabled": true,
      "merge_enabled": true,
      "commercial_use": false,
      "attribution_required": true
    }
  },
  "template": "microverse",
  "customAssets": true,
  "includeTutorial": true
}
```

**Response:**
```json
{
  "success": true,
  "projectId": "microverse-a1b2c3d4-kx9yz",
  "downloadUrl": "https://cdn.superinstance.ai/projects/microverse-a1b2c3d4-kx9yz/project.zip",
  "checksum": "abc123def456",
  "size": 1048576,
  "millfile": { ... }
}
```

### POST /api/godot/scaffold

Add features to existing project.

**Request:**
```json
{
  "projectId": "microverse-a1b2c3d4-kx9yz",
  "features": ["ai_agents", "memory_system", "shaders"],
  "removeDefaults": false
}
```

### GET /api/godot/templates

List all available templates.

**Response:**
```json
{
  "success": true,
  "templates": [
    {
      "id": "microverse",
      "name": "MicroVerse 2D",
      "description": "2D educational simulation with token flow visualization",
      "engine": "microverse",
      "tags": ["education", "2d", "visualization"],
      "difficulty": 2
    }
  ],
  "count": 3
}
```

### POST /api/godot/millfile

Generate, parse, or validate Millfile.toml.

**Actions:**
- `generate`: Convert Millfile object to TOML
- `parse`: Parse TOML to Millfile object
- `validate`: Validate Millfile structure
- `from-natural-language`: Generate Millfile from description

**Request (generate):**
```json
{
  "action": "generate",
  "millfile": { ... }
}
```

**Request (from-natural-language):**
```json
{
  "action": "from-natural-language",
  "description": "I want to create a simulation about neural networks with token visualization"
}
```

### POST /api/godot/assets/bundle

Bundle project assets.

**Request:**
```json
{
  "millfile": { ... }
}
```

### GET /api/godot/download/:projectId

Download generated project.

**Query Parameters:**
- `format`: `zip` (default) or `tar.gz`

### POST /api/godot/deploy/playground

Deploy project to web playground.

**Request:**
```json
{
  "projectId": "microverse-a1b2c3d4-kx9yz"
}
```

**Response:**
```json
{
  "success": true,
  "playgroundUrl": "https://play.superinstance.ai/microverse-a1b2c3d4-kx9yz",
  "websocketUrl": "wss://play.superinstance.ai/microverse-a1b2c3d4-kx9yz/ws",
  "status": "deployed"
}
```

## Millfile.toml Specification

### Mill Metadata

```toml
[mill]
format = 1                    # Millfile version
name = "My Simulation"
description = "Educational sim about neural networks"
author = "username"
tier = 2                      # 1=experimental, 2=working, 3=verified, 4=excellent
tags = ["education", "ai"]
created_at = "2024-01-11T00:00:00Z"
updated_at = "2024-01-11T00:00:00Z"
```

### Engine Configuration

```toml
[engine]
type = "microverse"           # microverse, luanti, openrts
version = "4.3"               # Godot version
render_mode = "2d"            # 2d, 3d, hybrid
physics = "godot"             # godot, bullet, custom
```

### Learning Configuration

```toml
[learning]
phase = "cognitive-mill"      # cognitive-mill, intelligence-ranch, sitka-sound, digital-twins
concepts = ["neural_networks", "backpropagation"]
difficulty = 3                # 1-10
estimated_time = "2h"
prerequisites = ["basic_math", "programming_basics"]
```

### AI Configuration

```toml
[ai]
model = "claude-opus-4-5"
work_ratio = 0.73             # 0.0-1.0 (73% AI work)
verified = true               # AI-generated code verified
agent_system = true           # Include biological agents
memory_enabled = true         # Enable memory system
```

### Permissions

```toml
[permissions]
fork_enabled = true
merge_enabled = true
commercial_use = false
attribution_required = true
```

## Templates

### MicroVerse 2D

- **Purpose**: Educational simulations with token flow visualization
- **Features**:
  - Token flow shaders
  - Attention heatmaps
  - Neural network visualization
  - Interactive tutorials
- **Best for**: Cognitive Mill phase, AI education

### Luanti Voxel

- **Purpose**: 3D voxel-based world building
- **Features**:
  - Voxel terrain generation
  - Block-based building
  - Agent pathfinding
  - Resource systems
- **Best for**: Intelligence Ranch, agent breeding

### OpenRTS 3D

- **Purpose**: Real-time strategy simulations
- **Features**:
  - Unit command systems
  - AI coordination
  - Multi-agent scenarios
  - Game theory demonstrations
- **Best for**: Sitka Sound, multi-agent systems

## Project Structure

Generated projects include:

```
my-simulation/
├── Millfile.toml              # Project specification
├── project.godot              # Godot project config
├── scenes/
│   ├── main.tscn             # Main scene
│   ├── tutorial.tscn         # Optional tutorial
│   └── token.tscn            # Token/nodes
├── scripts/
│   ├── main.gd               # Main logic
│   ├── token_manager.gd      # Token management
│   └── tutorial.gd           # Tutorial script
├── assets/
│   ├── shaders/              # Custom shaders
│   ├── textures/             # Textures
│   └── materials/            # Materials
└── icon.svg                  # Project icon
```

## Cloudflare Workers

This worker uses:
- **R2 Buckets**:
  - `PROJECTS_BUCKET`: Store generated projects
  - `ASSETS_BUCKET`: Store shared assets
- **KV** (optional): Cache templates
- **Durable Objects** (optional): Long-running playground sessions

## Testing

```bash
pnpm test
```

## License

MIT

## Contributing

1. Fork repository
2. Create feature branch
3. Submit PR with Millfile.toml
