# SuperInstance.AI Demo Application

A "Hello World" style demo showcasing the SuperInstance.AI platform's capabilities - specifically the **Cognitive Mill**, the first stage of StudyLoG.AI that teaches users how AI language models work through interactive visualization.

## Demo Overview

This demo demonstrates:

1. **Agentic Coding with LangGraph** - Multi-agent workflow coordination
2. **Godot Integration** - 3D visualization of token flow through neural networks
3. **Multi-Agent Coordination** - Biological agents (Whale, Captain, Deckhand) working together
4. **Asset Generation Pipeline** - Token flow visualization and attention mechanisms
5. **6-Tier Memory System** - Working, Episodic, Semantic, Procedural, Reflection, Identity

## Features Demonstrated

### Interactive Tutorial
- Step-by-step guide through AI concepts
- Visual explanations of token flow, attention, and neural networks
- Quiz-based knowledge assessment
- XP and progress tracking

### Live Visualizations
- **Token Flow**: Watch tokens flow through transformer layers
- **Attention Weights**: See how tokens attend to each other
- **Neural Network**: Explore layer architecture and neuron counts
- **Multi-Agent Workflow**: Visualize biological agent coordination

### Character Integration
- **Toki the AI Tutor**: Friendly guide through the tutorial
- Biological agent descriptions (Zooplankton, Herring, Deckhand, Captain, Whale)
- Memory tier explanations

## Project Structure

```
demo-application/
├── godot/                 # Godot Engine 3D visualization
│   ├── scenes/           # GDScript scenes
│   │   ├── main.gd       # Main demo controller
│   │   ├── token.gd      # Token entity
│   │   ├── token_spawner.gd
│   │   ├── network_visualizer.gd
│   │   └── camera_controller.gd
│   ├── shaders/          # Custom shaders
│   └── project.godot     # Godot project file
├── src/                  # React frontend
│   ├── components/       # React components
│   │   ├── WelcomeScreen.tsx
│   │   ├── TutorialScreen.tsx
│   │   ├── TokenFlowVisualization.tsx
│   │   ├── AttentionVisualization.tsx
│   │   ├── NeuralNetworkVisualization.tsx
│   │   ├── WorkflowVisualization.tsx
│   │   └── CompletionScreen.tsx
│   ├── data/            # Tutorial content
│   │   ├── character.ts
│   │   ├── tutorial.ts
│   │   └── tokenFlowData.ts
│   ├── store/           # Zustand state management
│   ├── types/           # TypeScript types
│   └── main.tsx
├── public/              # Static assets
├── package.json
├── vite.config.ts
├── tailwind.config.js
└── README.md
```

## Quick Start

### Prerequisites

- Node.js 18+
- npm or pnpm

### Installation

```bash
# Navigate to demo directory
cd examples/demo-application

# Install dependencies
npm install
# or
pnpm install
```

### Development

```bash
# Start development server
npm run dev

# Open browser to http://localhost:3000
```

### Build for Production

```bash
# Build static site
npm run build

# Preview production build
npm run preview
```

### Running Godot Scene (Optional)

```bash
# Navigate to Godot project
cd godot

# Open in Godot Engine 4.5+
godot --path /path/to/demo-application/godot

# Or use the installed binary
/mnt/c/cognitivemill/Godot_v4.5.1-stable_linux.x86_64 --path .
```

## Deployment

### Cloudflare Pages

```bash
# Install Wrangler CLI
npm install -g wrangler

# Login to Cloudflare
wrangler login

# Deploy
wrangler pages deploy dist --project-name=superinstance-demo
```

### Manual Deployment

1. Build the project: `npm run build`
2. Upload the `dist/` folder to your hosting service
3. Ensure SPA routing is configured (all routes -> index.html)

## Tutorial Content

The demo includes 7 tutorial steps covering:

1. **Welcome** - Introduction to the Cognitive Mill concept
2. **Tokens** - Understanding tokens as the atoms of language
3. **Attention** - How models focus on relevant information
4. **Neural Layers** - The transformer architecture
5. **Biological Agents** - The SuperInstance agent hierarchy
6. **Memory Systems** - 6-tier hierarchical memory
7. **Multi-Agent Coordination** - LangGraph workflow orchestration

## Character: Toki the AI Tutor

**Toki** is your guide through the Cognitive Mill. With personality traits optimized for learning:

- High Openness (0.85) - Curious and exploratory
- High Conscientiousness (0.75) - Thorough and organized
- Moderate Extraversion (0.65) - Friendly and engaging
- High Agreeableness (0.90) - Patient and supportive
- Low Neuroticism (0.20) - Calm and confident

## Integration with SuperInstance.AI

### Backend Workers

The demo can integrate with:

- **LangGraph Worker** (`/backend/workers/langgraph/`) - Workflow orchestration
- **Godot Integration Worker** (`/backend/workers/godot-integration/`) - 3D scene control
- **Session Worker** (`/backend/workers/session/`) - Learning session management

### Theia IDE Extensions

Related Theia extensions:
- `si-digital-tutor` - Digital tutor widget
- `si-workflow-editor` - Visual workflow editor
- `si-multi-model` - Model routing interface

## Configuration

Environment variables (optional for demo mode):

```env
# Enable backend integration
VITE_SUPERINSTANCE_API_URL=https://api.superinstance.ai
VITE_LANGGRAPH_WORKER_URL=https://langgraph-worker.superinstance.ai
VITE_GODOT_WORKER_URL=https://godot-worker.superinstance.ai

# Demo mode (default, no backend required)
VITE_DEMO_MODE=true
```

## Demo Script

To run the full demo experience:

1. **Start Screen** - Click "Start Learning"
2. **Tutorial** - Progress through 7 learning steps
3. **Visualizations** - Interact with live demos
4. **Quiz** - Answer 5 assessment questions
5. **Completion** - View results and earned XP

Estimated time: 5-10 minutes

## Technologies Used

- **React 18** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool
- **Tailwind CSS** - Styling
- **Zustand** - State management
- **Godot Engine 4.5** - 3D visualization

## License

MIT

## Links

- [SuperInstance.AI](https://superinstance.ai)
- [StudyLoG.AI](https://studylog.ai)
- [GitHub Repository](https://github.com/SuperInstance/cognitivemill)
