# si-gassist - Voice Assistant Extension

Voice-controlled AI assistant for Theia IDE with speech-to-text, natural language command parsing, and command execution.

## Features

- **Speech-to-Text**: Web Speech API integration with browser fallbacks
- **Natural Language Processing**: Parse voice commands using regex patterns and fuzzy matching
- **Command Execution**: Execute IDE operations, generate code, run tests, and more
- **Multi-Language Support**: English, Spanish, French, German, Italian, Portuguese, Chinese, Japanese, Korean
- **Visual Feedback**: Real-time audio waveform visualization
- **Command History**: Track and re-execute previous voice commands
- **Voice Settings**: Configure speech recognition sensitivity, voice output, and accessibility options

## Installation

```bash
cd apps/theia-ide/extensions/si-gassist
pnpm install
pnpm build
```

## Voice Commands

### Code Generation

- `"Generate a function called sortByAge"` - Create a new function
- `"Create a class called User"` - Create a new class
- `"Generate a React component for the header"` - Create a UI component
- `"Create tests for validateEmail"` - Generate unit tests

### Code Manipulation

- `"Refactor this code"` - Improve code quality and readability
- `"Optimize this code"` - Improve performance
- `"Explain this code"` - Get code explanation

### Navigation

- `"Open file User.ts"` - Open a specific file
- `"Search for apiUrl"` - Search the codebase
- `"Find references to User"` - Find all usages
- `"Go to definition of calculateTotal"` - Navigate to definition

### Testing

- `"Run tests"` - Execute all tests
- `"Run test called validateLogin"` - Run specific test
- `"Debug the failing test"` - Debug test failures

### Analytics

- `"Show cost analytics"` - Open cost dashboard
- `"Show outcome tracker"` - Open progress tracker
- `"Show agent director"` - Open agent dashboard

### Marketplace

- `"Open bazaar"` - Open Bazaar Marketplace
- `"Search bazaar for Godot scenes"` - Search marketplace

### General

- `"Explain transformers"` - Get AI concept explanation
- `"What is a closure"` - Ask a question
- `"Help"` - Show available commands
- `"Cancel"` - Cancel current operation

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+Shift+V` | Toggle Voice Assistant |

## Architecture

### Components

- **`VoiceAssistantPanel.tsx`** - Main UI component with voice controls
- **`SpeechRecognition.ts`** - Web Speech API wrapper with fallbacks
- **`CommandParser.ts`** - NLP command parsing using regex and fuzzy matching
- **`VoiceCommands.ts`** - Command handlers for all supported intents
- **`VisualFeedback.tsx`** - Audio waveform visualization
- **`CommandHistory.tsx`** - Command history viewer with search
- **`LanguageSelector.tsx`** - Multi-language selection
- **`SettingsPanel.tsx`** - Voice settings configuration

### Services

- **`GassistFrontendService.ts`** - Frontend service coordinating all components
- **`GassistBackendService.ts`** - Backend service for server-side processing

### Types

- **`GassistTypes.ts`** - TypeScript interfaces for all voice assistant types

## File Structure

```
si-gassist/
├── src/
│   ├── common/
│   │   ├── GassistTypes.ts      # Type definitions
│   │   └── index.ts
│   ├── browser/
│   │   ├── style/
│   │   │   └── gassist.css      # Component styling
│   │   ├── VoiceAssistantPanel.tsx    # Main UI component
│   │   ├── SpeechRecognition.ts       # Speech recognition service
│   │   ├── CommandParser.ts           # NLP parser
│   │   ├── VoiceCommands.ts           # Command handlers
│   │   ├── VisualFeedback.tsx         # Waveform visualization
│   │   ├── CommandHistory.tsx         # History viewer
│   │   ├── LanguageSelector.tsx       # Language picker
│   │   ├── SettingsPanel.tsx          # Settings UI
│   │   ├── GassistFrontendService.ts  # Frontend service
│   │   └── si-gassist-frontend-module.ts
│   └── node/
│       ├── GassistBackendService.ts    # Backend service
│       └── si-gassist-backend-module.ts
├── package.json
├── tsconfig.json
└── README.md
```

## Browser Support

| Feature | Chrome | Edge | Safari | Firefox |
|---------|--------|------|--------|---------|
| Speech Recognition | Full | Full | Full | None |
| Speech Synthesis | Full | Full | Full | Full |
| Web Audio API | Full | Full | Full | Full |

**Note**: For browsers without Speech Recognition support, a manual input fallback is provided.

## Configuration

### Voice Settings

```typescript
{
  speechRecognition: {
    language: 'en-US',
    continuous: true,
    interimResults: true,
    maxAlternatives: 3,
    sensitivity: 0.5,
    autoStart: false,
    timeout: 5000
  },
  voiceOutput: {
    enabled: true,
    language: 'en-US',
    rate: 1,
    pitch: 1,
    volume: 0.8
  },
  commands: {
    historyEnabled: true,
    historySize: 100,
    autoExecute: false,
    confirmBeforeExecute: true,
    showInterimResults: true
  },
  ui: {
    theme: 'auto',
    position: 'bottom-right',
    compactMode: false,
    showVisualizer: true
  }
}
```

## Development

```bash
# Watch mode for development
pnpm watch

# Build for production
pnpm build

# Clean build artifacts
pnpm clean
```

## Testing

The extension includes comprehensive command patterns for:

- Code generation (functions, classes, components, tests)
- Code manipulation (refactoring, optimization)
- Code explanation
- File navigation
- Testing operations
- Analytics dashboard access
- Marketplace interaction

## Contributing

When adding new voice commands:

1. Add the intent to `GassistTypes.ts`
2. Add patterns to `CommandParser.ts`
3. Add handler to `VoiceCommands.ts`
4. Update documentation in `README.md`

## License

MIT

## Author

SuperInstance.AI - https://superinstance.ai
