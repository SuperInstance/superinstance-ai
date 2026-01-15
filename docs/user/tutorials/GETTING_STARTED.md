# Getting Started with SuperInstance.AI

Welcome to SuperInstance.AI - the world's first in-game vibe-coding platform! This guide will help you get up and running in just 15 minutes.

## What is SuperInstance.AI?

SuperInstance.AI allows you to step inside your game world and speak your vision into existence using AI agents that modify code, assets, and even the IDE itself in real-time.

### The Vision
> "I want to enter the game and vibe-code from inside the game everything else to make it exactly how I imagine it could be"

## Quick Start (15 Minutes)

### Step 1: Installation
```bash
# Clone the repository
git clone https://github.com/SuperInstance/SuperInstance-ai
cd SuperInstance-ai

# Install dependencies
pnpm install
```

### Step 2: Configure Your Environment
```bash
# Copy environment template
cp .env.example .env

# Edit your .env file with your settings
nano .env
```

Add your configuration:
```env
# Required
OPENAI_API_KEY=your_openai_key
ELEVENLABS_API_KEY=your_elevenlabs_key

# Optional (for enhanced features)
STABILITY_API_KEY=your_stability_key
GOOGLE_CLOUD_KEY=your_google_key

# Development
NODE_ENV=development
PORT=3000
```

### Step 3: Start the Development Server
```bash
# Start all services
pnpm dev

# Or start specific services
pnpm backend:dev    # Backend workers
cd apps/theia-ide   # Theia IDE
yarn watch          # IDE development
```

### Step 4: Access the Platform
- **Theia IDE**: http://localhost:3000
- **Backend API**: http://localhost:8787
- **Documentation**: http://localhost:3000/docs

### Step 5: Create Your First Game Level
1. Open the Theia IDE
2. Create a new project: `File > New Project > Game Level`
3. Enable voice commands: `Ctrl+Shift+V` (or click the microphone)
4. Say: *"Create a fantasy forest with glowing mushrooms"*
5. Watch as the AI generates the level in real-time!

## Core Concepts

### Vibe-Coding
The unique feature that lets you code while playing:
- **Speech-to-Text (STT)**: Capture your voice commands
- **Coding Agent**: Process and execute your commands
- **Text-to-Speech (TTS)**: Provide audio feedback
- **Hot Reload**: See changes instantly in-game

### Three-Engine Progressive System
| Engine | Style | Hardware | Vibe-Coding |
|--------|-------|----------|-------------|
| **MicroVerse** | 2D Pixel Art | Mobile/Tablet | ✅ Full |
| **Luanti** | 3D Voxel | Desktop | ✅ Full |
| **OpenRTS** | 3D Cinematic | RTX PC | ✅ Full |

### Multi-Agent Teams
Deploy teams of AI agents for complex tasks:
- **Level Design Team**: Create complete game levels
- **Code Refactoring Team**: Optimize and improve code
- **Asset Generation Team**: Generate 2D/3D/audio assets

## Your First Session

### 1. Start a Learning Session
```javascript
// Using the API
const response = await fetch('http://localhost:8787/api/session/start', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${your_token}`
  },
  body: JSON.stringify({
    studentIds: ['your_student_id'],
    topic: 'Fantasy Level Design',
    difficulty: 5,
    tags: ['fantasy', 'beginner']
  })
});
```

### 2. Enable Voice Commands
```javascript
// Connect to voice pipeline
const voiceClient = new VoiceClient({
  stt: 'whisper',
  tts: 'elevenlabs',
  language: 'en'
});

// Start listening
voiceClient.startListening();
```

### 3. Vibe-Code Your First Level
Speak these commands:
1. *"Create a new level called 'Mystic Forest'"*
2. *"Add trees and make the area feel magical"*
3. *"Place glowing mushrooms in dark corners"*
4. *"Add a gentle fog effect"*

### 4. Review and Refine
- See your level take shape in real-time
- Provide feedback: *"Make the trees taller"*
- Save your progress: *"Save this level as 'mystic_forest_v1'"*

## Quick Reference

### Common Voice Commands
| Command | Action |
|---------|--------|
| *"Create [level type]"* | Generate a new level |
| *"Add [element]"* | Add game elements |
| *"Make it [adjective]"* | Modify the style |
| *"Save as [name]"* | Save your work |
| *"Undo"* | Revert last change |

### Keyboard Shortcuts
| Shortcut | Action |
|----------|--------|
| `Ctrl+Shift+V` | Toggle voice commands |
| `Ctrl+Shift+I` | Open AI coding assistant |
| `Ctrl+Shift+P` | Command palette |
| `F5` | Hot reload game |

### API Endpoints
- **Session Management**: `/api/session/*`
- **Memory Operations**: `/memory/*`
- **Workflow Execution**: `/execute`
- **Agent Teams**: `/teams/*`

## Next Steps

### 1. Explore Tutorials
- [Level Design Basics](LEVEL_DESIGN.md)
- [Character Creation](CHARACTER_CREATION.md)
- [Voice Coding Mastery](VOICE_CODING.md)
- [Multi-Agent Teams](AGENT_TEAMS.md)

### 2. Advanced Features
- [Self-Modifying IDE](SELF_MODIFYING_IDE.md)
- [Community Marketplace](COMMUNITY_MARKETPLACE.md)
- [Family-Friendly Mode](FAMILY_MODE.md)

### 3. Connect with Community
- **Discord**: [Join our community](https://discord.gg/superinstance)
- **GitHub**: [Contribute to the project](https://github.com/SuperInstance/SuperInstance-ai)
- **YouTube**: [Video tutorials](https://youtube.com/superinstance)

## Troubleshooting

### Common Issues

**Q: Voice commands aren't working**
A: Check your microphone permissions and ensure the voice pipeline is running.

**Q: Level generation is slow**
A: Try simpler commands first. Complex requests may take time to process.

**Q: Can't save my work**
A: Ensure you have proper authentication and the session is active.

### Getting Help

1. **Check the documentation**: [Full API Reference](../../api)
2. **Search existing issues**: [GitHub Issues](https://github.com/SuperInstance/SuperInstance-ai/issues)
3. **Ask the community**: [Discord Server](https://discord.gg/superinstance)
4. **Contact support**: support@superinstance.ai

## Congratulations! 🎉

You've successfully started your journey with SuperInstance.AI. You can now:
- Create game levels using voice commands
- Collaborate with AI agents
- Save and share your creations

Ready to create something amazing? Let's build your dream game together!

---

**Next**: [Level Design Basics](LEVEL_DESIGN.md) →