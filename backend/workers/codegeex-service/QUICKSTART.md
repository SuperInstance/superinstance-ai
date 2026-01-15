# CodeGeeX Quick Start Guide

Get up and running with CodeGeeX integration in 5 minutes.

## Installation

```bash
# Install the package
pnpm install @superinstance/codegeex-service

# Or add to your package.json
pnpm add @superinstance/codegeex-service
```

## Setup

### 1. Get Your API Key

Visit [CodeGeeX](https://codegeex.cn/) and sign up for an API key.

### 2. Configure Environment

Create a `.env` file:

```bash
CODEGEEX_API_KEY=your_api_key_here
CODEGEEX_MODEL=codegeex-4-all-9b
```

### 3. Initialize Service

```typescript
import { createCodeGeeXService } from '@superinstance/codegeex-service';

const service = createCodeGeeXService({
  apiKey: process.env.CODEGEEX_API_KEY!,
  defaultModel: 'codegeex-4-all-9b',
});
```

## Basic Usage

### Generate a Function

```typescript
const response = await service.generateCode({
  mode: 'function',
  language: 'typescript',
  prompt: 'Create a function to validate email addresses',
});

console.log(response.code);
```

### Generate a Class

```typescript
const response = await service.generateCode({
  mode: 'class',
  language: 'typescript',
  prompt: 'Create a User class with authentication methods',
  options: {
    includeComments: true,
    includeTests: true,
  },
});
```

### Refactor Code

```typescript
const refactored = await service.refactorCode({
  code: originalCode,
  language: 'javascript',
  refactorType: 'modernize',
});
```

### Analyze Code

```typescript
const analysis = await service.analyzeCode({
  code: sourceCode,
  language: 'typescript',
  analysisTypes: ['complexity', 'security', 'performance'],
});
```

## Game Development

### Generate Game System

```typescript
import { GameAutomation } from '@superinstance/codegeex-service';

const gameAuto = new GameAutomation(service);

const inventory = await gameAuto.generateInventorySystem({
  gameEngine: 'godot',
  language: 'gdscript',
  maxItems: 20,
  stackingEnabled: true,
});
```

### Generate Complete Game

```typescript
const game = await gameAuto.generateCompleteGame({
  name: 'MyGame',
  description: 'An epic RPG adventure',
  genre: 'RPG',
  gameEngine: 'godot',
  language: 'gdscript',
  systems: ['inventory', 'dialogue', 'quest', 'combat'],
});
```

## Power User Features

### Batch Generation

```typescript
import { PowerUserFeatures } from '@superinstance/codegeex-service';

const powerUser = new PowerUserFeatures(service);

const batch = await service.generateBatch({
  requests: [
    { mode: 'class', language: 'typescript', prompt: 'User class' },
    { mode: 'class', language: 'typescript', prompt: 'Product class' },
    { mode: 'function', language: 'typescript', prompt: 'API handler' },
  ],
});
```

### Automated Code Review

```typescript
const review = await powerUser.automatedCodeReview(
  sourceCode,
  'typescript'
);
```

### Generate Tests

```typescript
const tests = await powerUser.generateTestSuite(
  sourceCode,
  'typescript'
);
```

## Next Steps

- 📖 Read the [full documentation](README.md)
- 🎮 Try [game development examples](examples/game-development.ts)
- 💻 Check [basic usage examples](examples/basic-usage.ts)
- 🔧 Explore [configuration options](README.md#configuration)

## Troubleshooting

### API Key Issues
- Verify your API key is correct
- Check your API quota
- Ensure network connectivity

### Performance Issues
- Enable caching for repeated requests
- Use batch processing for multiple files
- Adjust timeout settings

### Code Quality Issues
- Specify quality level explicitly
- Provide more context in prompts
- Use appropriate generation mode

## Support

- 📚 [Documentation](README.md)
- 🐛 [Issues](https://github.com/SuperInstance/SuperInstance-ai/issues)
- 💬 [Discord](https://discord.gg/superinstance)

---

**Happy Coding! 🚀**
