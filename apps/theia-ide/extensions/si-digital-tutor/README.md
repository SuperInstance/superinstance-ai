# si-digital-tutor - Digital Tutor Extension for Theia IDE

An AI-powered learning companion for the Theia IDE that provides contextual code explanations, interactive quizzes, step-by-step tutorials, and personalized learning paths.

## Features

### Code Explanation
- **Inline Code Analysis**: Get detailed explanations of any code snippet
- **Key Points Extraction**: Automatically identifies and explains important concepts
- **Related Concepts**: Links to relevant programming concepts and documentation
- **Difficulty Assessment**: Adapts explanations to your skill level

### Interactive Quizzes
- **Topic-Specific Quizzes**: Generate quizzes on any programming topic
- **Multiple Question Types**: Multiple choice, true/false, fill-in-the-blank
- **Immediate Feedback**: Get instant feedback with detailed explanations
- **Progress Tracking**: Track your quiz scores and learning progress

### Tutorial System
- **Step-by-Step Learning**: Guided tutorials with hands-on exercises
- **Code Examples**: Real-world code samples with explanations
- **Progress Tracking**: Mark your progress and continue where you left off
- **Difficulty Levels**: From beginner to advanced content

### Concept Dictionary
- **Comprehensive Definitions**: Browse programming concepts and terminology
- **Code Examples**: See concepts in action with example code
- **Related Topics**: Explore interconnected concepts
- **Common Misconceptions**: Learn about common mistakes and how to avoid them

### Learning Paths
- **Personalized Journeys**: AI-generated learning paths based on your goals
- **Visual Progress Map**: See your learning journey as a node graph
- **Prerequisites**: Understand what you need to learn next
- **Multiple Domains**: Support for programming, AI/ML, web dev, game dev, and more

### Progress Tracking
- **XP System**: Earn experience points for completing activities
- **Skill Levels**: Track your proficiency in different areas
- **Streaks**: Maintain daily learning streaks
- **Badges**: Collect achievement badges for milestones
- **Statistics**: View detailed learning statistics

## Installation

The extension is part of the SuperInstance.AI project. To use it:

```bash
# From the project root
pnpm install
pnpm build
```

## Usage

### Opening the Digital Tutor

1. In Theia IDE, go to **View > Digital Tutor**
2. Or use the command palette: `Ctrl+Shift+P` → `Open Digital Tutor`

### Explaining Code

1. Navigate to the **Explain** tab
2. Paste your code or click **Load Sample**
3. Select the programming language
4. Click **Explain Code** to get a detailed analysis

### Taking a Quiz

1. Navigate to the **Quiz** tab
2. Select a topic or enter a custom topic
3. Choose difficulty level and number of questions
4. Click **Start Quiz** to begin

### Browsing Tutorials

1. Navigate to the **Learn** tab
2. Browse available tutorials by domain
3. Click **Start** on any tutorial to begin
4. Complete steps to earn XP and track progress

### Exploring Concepts

1. Navigate to the **Concepts** tab
2. Search for specific concepts or browse by domain
3. Click any concept card to see detailed information
4. Explore related concepts and examples

### Creating a Learning Path

1. Navigate to the **Path** tab
2. Select your learning domains (programming, AI/ML, etc.)
3. Set your learning goals and time availability
4. Click **Generate Learning Path** to create a personalized path

## Tutor Customization

### Avatar Selection
Choose a mascot to guide your learning:
- **Owl**: Wise and friendly
- **Robot**: Tech-focused assistant
- **Cat**: Playful companion
- **Fox**: Clever guide
- **Custom**: Use your own image URL

### Personality Options
- **Friendly**: Warm and approachable
- **Professional**: Formal and precise
- **Encouraging**: Motivating and positive
- **Concise**: Brief and to the point
- **Detailed**: Thorough explanations
- **Playful**: Fun and gamified

## Commands

| Command ID | Description |
|------------|-------------|
| `studylog.digital-tutor.open` | Open the Digital Tutor panel |
| `studylog.digital-tutor.explain-code` | Open tutor with code explainer active |
| `studylog.digital-tutor.quiz` | Open tutor with quiz mode active |

## Architecture

### Backend Service (`src/node/`)
- `digital-tutor-backend-module.ts`: Backend module registration
- `digital-tutor-backend-service.ts`: JSON-RPC service implementation

### Frontend Service (`src/browser/`)
- `digital-tutor-frontend-module.ts`: Frontend module registration
- `digital-tutor-frontend-service.ts`: Frontend service for backend communication
- `TutorWidget.tsx`: Main widget component
- `WelcomePanel.tsx`: Home screen with quick actions
- `CodeExplainer.tsx`: Code explanation interface
- `QuizPanel.tsx`: Interactive quiz component
- `TutorialView.tsx`: Tutorial browser and viewer
- `ConceptViewer.tsx`: Concept dictionary browser
- `LearningPath.tsx`: Learning path visualization
- `TutorSettings.tsx`: Settings customization panel
- `ProgressView.tsx`: User progress dashboard

### Common Types (`src/common/`)
- `TutorTypes.ts`: Complete type definitions for all tutor features
- `TutorEngine.ts`: Core tutoring logic and embedded knowledge base

## File Structure

```
si-digital-tutor/
├── src/
│   ├── browser/
│   │   ├── style/
│   │   │   └── tutor.css          # Complete styling
│   │   ├── CodeExplainer.tsx       # Code explanation UI
│   │   ├── ConceptViewer.tsx       # Concept dictionary
│   │   ├── LearningPath.tsx        # Learning path visualization
│   │   ├── ProgressView.tsx        # Progress dashboard
│   │   ├── QuizPanel.tsx           # Interactive quizzes
│   │   ├── TutorialView.tsx        # Tutorial viewer
│   │   ├── TutorSettings.tsx       # Settings panel
│   │   ├── TutorWidget.tsx         # Main widget
│   │   ├── WelcomePanel.tsx        # Home screen
│   │   ├── digital-tutor-frontend-module.ts
│   │   └── digital-tutor-frontend-service.ts
│   ├── common/
│   │   ├── TutorEngine.ts          # Core tutoring engine
│   │   └── TutorTypes.ts           # Type definitions
│   └── node/
│       ├── digital-tutor-backend-module.ts
│       └── digital-tutor-backend-service.ts
├── package.json
└── README.md
```

## API

### TutorCapabilities Interface

The tutor implements the following capabilities:

```typescript
interface TutorCapabilities {
  explainCode(request: ExplainCodeRequest): Promise<Explanation>;
  suggestImprovement(request: SuggestImprovementRequest): Promise<Suggestion[]>;
  generateQuiz(request: GenerateQuizRequest): Promise<Quiz>;
  annotateErrors(request: AnnotateErrorsRequest): Promise<Annotation[]>;
  recommendTutorial(request: RecommendTutorialRequest): Promise<Tutorial[]>;
  trackProgress(request: TrackProgressRequest): Promise<Progress>;
  generateLearningPath(request: GeneratePathRequest): Promise<LearningPath>;
  getConcept(conceptId: string): Promise<Concept | null>;
  searchConcepts(query: string): Promise<Concept[]>;
  getProgress(userId: string): Promise<Progress>;
  updateSettings(settings: Partial<TutorSettings>): Promise<void>;
}
```

## Contributing

This extension is part of the SuperInstance.AI project. See the main [CONTRIBUTING.md](../../CONTRIBUTING.md) for guidelines.

## License

MIT

---

**SuperInstance.AI** - The Minecraft of generative agent-based open worlds
