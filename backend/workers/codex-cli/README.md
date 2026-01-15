# Codex CLI Integration Worker

UI/UX code generation worker for SuperInstance.AI using Codex CLI integration.

## Features

- **Natural Language to UI**: Describe your UI in plain English and get working code
- **Multiple Frameworks**: Support for React, Vue, Svelte, and Godot
- **Real-time Preview**: See your UI as it's being generated
- **Godot Integration**: Generate game UI scenes and scripts
- **Voice Commands**: Process voice input for UI generation
- **Accessibility First**: WCAG AA/AAA compliant code generation
- **Responsive Design**: Mobile-first, responsive UIs out of the box

## Quick Start

### Installation

```bash
npm install
npm run build
wrangler publish
```

### Configuration

Create a `wrangler.toml` file:

```toml
name = "codex-cli-worker"
main = "dist/index.js"
compatibility_date = "2024-01-01"

[vars]
API_URL = "https://api.openai.com/v1"
ENABLE_PREVIEW = "true"

[[kv_namespaces]]
binding = "KV"
id = "your-kv-namespace-id"

[[r2_buckets]]
binding = "R2"
bucket_name = "codex-cache"
```

### Usage

#### Generate UI Component

```bash
curl -X POST https://your-worker.workers.dev/api/generate/ui \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Create a responsive navigation bar with logo and menu items",
    "options": {
      "framework": "react",
      "language": "typescript",
      "styling": "tailwind",
      "accessibility": "aa",
      "responsiveness": "all"
    }
  }'
```

#### Generate Godot UI Scene

```bash
curl -X POST https://your-worker.workers.dev/api/generate/godot \
  -H "Content-Type: application/json" \
  -d '{
    "godotRequest": {
      "type": "dialog",
      "scenePath": "res://ui/login_dialog.tscn",
      "rootNode": "LoginDialog",
      "elements": [
        {
          "type": "LineEdit",
          "name": "EmailInput",
          "properties": {"placeholder": "Enter email"}
        },
        {
          "type": "LineEdit",
          "name": "PasswordInput",
          "properties": {"secret": true, "placeholder": "Enter password"}
        },
        {
          "type": "Button",
          "name": "LoginButton",
          "properties": {"text": "Login"}
        }
      ],
      "scripts": true
    },
    "prompt": "Create a login dialog with email and password fields"
  }'
```

#### Process Voice Command

```bash
curl -X POST https://your-worker.workers.dev/api/voice/command \
  -H "Content-Type: application/json" \
  -d '{
    "transcript": "Make me a game HUD with health bar and score display",
    "intent": {
      "action": "create",
      "target": "game HUD",
      "specifications": {
        "components": ["healthBar", "scoreDisplay"]
      }
    },
    "confidence": 0.95
  }'
```

## API Endpoints

### POST /api/generate/ui
Generate UI component from natural language description.

### POST /api/generate/godot
Generate Godot UI scene file (.tscn) and optional GDScript.

### POST /api/generate/html
Generate HTML/CSS interface for web-based games.

### POST /api/refine/ui
Refine existing UI code with feedback.

### POST /api/voice/command
Process voice command for UI generation.

### GET /api/status/:id
Get generation status by request ID.

### GET /api/providers
Get available providers and capabilities.

## Examples

### Example 1: React Button Component

```javascript
const response = await fetch('https://your-worker.workers.dev/api/generate/ui', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    prompt: 'Create a button with primary, secondary, and danger variants',
    options: {
      framework: 'react',
      language: 'typescript',
      styling: 'tailwind',
      accessibility: 'aa',
    },
  }),
});

const data = await response.json();
console.log(data.code); // Generated React component
```

### Example 2: Godot Game HUD

```javascript
const hudResponse = await fetch('https://your-worker.workers.dev/api/generate/godot', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    godotRequest: {
      type: 'hud',
      scenePath: 'res://ui/game_hud.tscn',
      rootNode: 'GameHUD',
      elements: [
        {
          type: 'ProgressBar',
          name: 'HealthBar',
          properties: { maxValue: 100, value: 100 },
        },
        {
          type: 'Label',
          name: 'ScoreLabel',
          properties: { text: 'Score: 0' },
        },
      ],
      signals: [
        {
          name: 'health_changed',
          target: 'GameHUD',
          method: '_on_health_changed',
        },
      ],
      scripts: true,
    },
    prompt: 'Create a game HUD with health bar and score display',
  }),
});

const hudData = await hudResponse.json();
console.log(hudData.files); // Generated .tscn and .gd files
```

### Example 3: Refine Existing UI

```javascript
const refineResponse = await fetch('https://your-worker.workers.dev/api/refine/ui', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    originalCode: 'const Button = () => <button>Click</button>;',
    feedback: 'Make it green and add a hover effect with scale transform',
    options: {
      framework: 'react',
      styling: 'tailwind',
    },
  }),
});

const refinedData = await refineResponse.json();
console.log(refinedData.code); // Refined component
```

## Supported Frameworks

### Frontend
- React (TypeScript/JavaScript)
- Vue (TypeScript/JavaScript)
- Svelte (TypeScript/JavaScript)
- Angular (TypeScript/JavaScript)

### Styling
- Tailwind CSS
- Plain CSS
- Styled Components
- Emotion

### Game Engines
- Godot (GDScript + .tscn scenes)

## Development

### Local Development

```bash
npm run dev
```

This starts the worker in development mode with hot reloading.

### Testing

```bash
npm test              # Run tests
npm run test:ui       # Run tests with UI
npm run test:coverage # Run tests with coverage
```

### Building

```bash
npm run build         # Build for production
npm run build:watch   # Build with watch mode
```

## Deployment

### Deploy to Cloudflare Workers

```bash
wrangler publish
```

### Deploy to Staging

```bash
wrangler publish --env staging
```

### Deploy to Production

```bash
wrangler publish --env production
```

## Performance

- Average generation time: <5 seconds for simple components
- Complex UIs: <30 seconds
- Godot scenes: <20 seconds
- HTML/CSS: <15 seconds

## License

MIT

## Support

For issues and feature requests, please visit:
https://github.com/SuperInstance/SuperInstance-ai/issues
