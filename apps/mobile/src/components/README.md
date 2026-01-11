# StudyLoG.AI Mobile Components

React Native component library for the StudyLoG.AI mobile application. Provides a comprehensive set of UI components for building educational mobile apps with AI agent features, learning progress tracking, and interactive visualizations.

## Overview

This component library includes:

- **Cognitive Mill Components** - Visualizations for neural networks, token flow, and attention mechanisms
- **Agent Components** - UI for managing, training, and breeding AI agents
- **Learning Components** - Lesson viewers, quizzes, progress charts, and achievements
- **Common Components** - Reusable UI primitives (buttons, cards, inputs, modals)
- **Navigation Components** - Navigation structures and links
- **Custom Hooks** - Offline mode, biometrics, agent state, and progress tracking
- **Theme System** - Dark mode support with customizable styling

## Installation

```bash
npm install
```

## Dependencies

Key dependencies required for these components:

```json
{
  "react": ">=18.0.0",
  "react-native": ">=0.70.0",
  "@react-navigation/native": "^6.0.0",
  "@react-navigation/native-stack": "^6.0.0",
  "@react-navigation/bottom-tabs": "^6.0.0",
  "@react-native-community/netinfo": "^9.0.0",
  "@react-native-async-storage/async-storage": "^1.17.0",
  "react-native-svg": "^13.0.0"
}
```

## Directory Structure

```
src/
├── components/
│   ├── cognitive-mill/       # AI visualization components
│   ├── agents/              # Agent management UI
│   ├── learning/            # Learning & progress components
│   ├── common/              # Reusable UI primitives
│   └── navigation/          # Navigation components
├── styles/
│   ├── theme.ts             # Theme configuration
│   └── common.ts            # Common styles
└── hooks/
    ├── useOffline.ts        # Offline mode detection
    ├── useBiometrics.ts     # Biometric authentication
    ├── useAgentState.ts     # Agent state management
    └── useProgress.ts       # Progress tracking
```

## Components

### Cognitive Mill Components

#### TokenFlowVisualization
Animated visualization of token flow through a neural network.

```tsx
import { TokenFlowVisualization } from './components/cognitive-mill/TokenFlowVisualization';

<TokenFlowVisualization
  inputText="The quick brown fox"
  isAnimating={true}
  animationSpeed={2000}
  onTokenTap={(token) => console.log(token)}
/>
```

**Props:**
- `inputText?: string` - Text to tokenize
- `tokens?: Token[]` - Pre-defined tokens
- `layers?: LayerConfig[]` - Network layer configuration
- `isAnimating?: boolean` - Enable animation
- `onTokenTap?: (token) => void` - Token press handler

#### AttentionHeatmap
Interactive heatmap showing attention weights between tokens.

```tsx
import { AttentionHeatmap } from './components/cognitive-mill/AttentionHeatmap';

<AttentionHeatmap
  attentionData={{
    tokens: ['The', 'cat', 'sat'],
    attentionWeights: [[0.5, 0.3, 0.2], ...]
  }}
  interactive={true}
  colorScale="blues"
/>
```

#### NeuralNetworkView
Interactive network diagram with layer visualization.

```tsx
import { NeuralNetworkView } from './components/cognitive-mill/NeuralNetworkView';

<NeuralNetworkView
  networkType="transformer"
  interactive={true}
  onLayerTap={(layer) => console.log(layer)}
/>
```

#### InteractiveExplanation
Expandable explanation cards with rich content types.

```tsx
import { InteractiveExplanation } from './components/cognitive-mill/InteractiveExplanation';

<InteractiveExplanation
  sections={[
    {
      id: 'intro',
      title: 'Introduction',
      items: [{ type: 'text', content: '...' }]
    }
  ]}
/>
```

### Agent Components

#### AgentCard
Display agent information with stats and appearance.

```tsx
import { AgentCard } from './components/agents/AgentCard';

<AgentCard
  agent={myAgent}
  variant="default"
  showStats={true}
  onPress={() => navigate('AgentDetail', { agentId: myAgent.id })}
/>
```

**Variants:** `default`, `compact`, `detailed`, `horizontal`

#### TrainingProgress
Animated training progress with status updates.

```tsx
import { TrainingProgress } from './components/agents/TrainingProgress';

<TrainingProgress
  session={trainingSession}
  onComplete={(result) => console.log(result)}
  onCancel={() => cancelTraining()}
/>
```

#### BreedingSelector
Select two agents to breed with compatibility preview.

```tsx
import { BreedingSelector } from './components/agents/BreedingSelector';

<BreedingSelector
  agents={myAgents}
  selectedIds={[parent1.id, parent2.id]}
  onSelectAgent={(id, slot) => selectAgent(id, slot)}
  onBreed={async (id1, id2) => breedAgents(id1, id2)}
/>
```

#### AgentInventory
Grid inventory with filtering and sorting.

```tsx
import { AgentInventory } from './components/agents/AgentInventory';

<AgentInventory
  agents={allAgents}
  selectedIds={selectedIds}
  onSelectAgent={(agent) => selectAgent(agent)}
  selectionMode={true}
  multiSelect={true}
/>
```

### Learning Components

#### LessonViewer
Scrollable lesson content with progress tracking.

```tsx
import { LessonViewer } from './components/learning/LessonViewer';

<LessonViewer
  lesson={currentLesson}
  progress={lessonProgress}
  onComplete={() => markComplete()}
  onNext={() => nextLesson()}
/>
```

#### QuizComponent
Interactive quiz with multiple question types.

```tsx
import { QuizComponent } from './components/learning/QuizComponent';

<QuizComponent
  questions={quizQuestions}
  passingScore={70}
  showExplanations={true}
  onComplete={(result) => showResults(result)}
/>
```

#### ProgressChart
Various chart visualizations for progress.

```tsx
import { ProgressChart, CircularProgress } from './components/learning/ProgressChart';

// Bar/Line/Pie chart
<ProgressChart
  type="bar"
  data={[{ label: 'Week 1', value: 80 }]}
  title="Weekly Progress"
/>

// Circular progress
<CircularProgress
  progress={75}
  size={120}
  label="Complete"
/>
```

#### AchievementBadge
Achievement display with unlock animations.

```tsx
import { AchievementBadge, AchievementGrid } from './components/learning/AchievementBadge';

// Single badge
<AchievementBadge
  achievement={myAchievement}
  size="lg"
  onPress={() => showDetails()}
/>

// Achievement grid
<AchievementGrid
  achievements={allAchievements}
  filter="unlocked"
  onAchievementPress={(a) => showDetails(a)}
/>
```

### Common Components

#### Button
Reusable button with variants.

```tsx
import { Button, PrimaryButton, IconButton } from './components/common/Button';

<Button
  variant="primary"
  onPress={handlePress}
  loading={isLoading}
>
  Click Me
</Button>
```

**Variants:** `primary`, `secondary`, `outline`, `ghost`, `danger`

#### Card
Reusable card container.

```tsx
import { Card, CardHeader, CardContent } from './components/common/Card';

<Card padding="md">
  <CardHeader title="Card Title" />
  <CardContent>Card content goes here</CardContent>
</Card>
```

#### Input
Text input with variants and validation.

```tsx
import { Input, PasswordInput, SearchInput } from './components/common/Input';

<Input
  label="Email"
  placeholder="Enter email"
  value={email}
  onChange={setEmail}
  error={emailError}
/>

<PasswordInput
  value={password}
  onChange={setPassword}
/>
```

#### Modal
Reusable modal dialog.

```tsx
import { Modal } from './components/common/Modal';

<Modal
  visible={showModal}
  onRequestClose={() => setShowModal(false)}
  title="Dialog Title"
  primaryAction={{
    label: 'Confirm',
    onPress: handleConfirm
  }}
>
  Modal content
</Modal>
```

### Navigation Components

#### AppNavigator
Main stack navigation.

```tsx
import { AppNavigator } from './components/navigation/AppNavigator';

<AppNavigator
  isAuthenticated={user !== null}
  initialRouteName="Home"
/>
```

#### TabNavigator
Bottom tab navigation.

```tsx
import { TabNavigator } from './components/navigation/TabNavigator';

<TabNavigator
  tabs={mainTabs}
  badges={{ Home: 3, Agents: 0 }}
  initialRouteName="Home"
/>
```

#### Link
Navigation link component.

```tsx
import { Link } from './components/navigation/Link';

<Link
  onPress={() => navigate('Details')}
  variant="primary"
>
  View Details
</Link>
```

## Hooks

### useOffline
Offline mode detection and queue management.

```tsx
import { useOffline } from './hooks/useOffline';

const { isOnline, queueSize, processQueue } = useOffline();
```

### useBiometrics
Biometric authentication (Face ID, Touch ID).

```tsx
import { useBiometrics } from './hooks/useBiometrics';

const { isAvailable, authenticate, isEnabled } = useBiometrics();

await authenticate();
```

### useAgentState
Agent state management.

```tsx
import { useAgentState } from './hooks/useAgentState';

const { agents, trainAgent, breedAgents } = useAgentState();
```

### useProgress
Learning progress tracking.

```tsx
import { useProgress } from './hooks/useProgress';

const { progress, completeLesson, unlockAchievement } = useProgress();
```

## Theme

The component library uses a comprehensive theme system with dark mode support.

```tsx
import { useTheme, lightTheme, darkTheme } from './styles/theme';

const theme = useTheme();

// Access theme values
const styles = StyleSheet.create({
  container: {
    backgroundColor: theme.colors.background.primary,
  }
});
```

### Theme Structure

```typescript
interface Theme {
  mode: 'light' | 'dark';
  colors: {
    background: { primary, secondary, tertiary, inverse };
    text: { primary, secondary, tertiary, inverse, disabled };
    border: { default, focus, error, success };
    primary: Record<string, string>;  // 50-900
    secondary: Record<string, string>; // 50-900
    // ... more color palettes
  };
  spacing: Record<string, number>;
  typography: { fontSize, lineHeight, fontWeight, fontFamily };
  borderRadius: Record<string, number>;
  shadows: Record<string, ViewStyle>;
}
```

## Styling

Common styles are available through the `common` stylesheet.

```tsx
import { commonStyles } from './styles/common';

<View style={commonStyles.container}>
  <Text style={commonStyles.h1}>Title</Text>
  <Text style={commonStyles.body}>Body text</Text>
</View>
```

## Platform Support

- **iOS** - Fully supported with Face ID and Touch ID
- **Android** - Fully supported with fingerprint authentication
- **Web** - Partial support (some native features unavailable)

## Best Practices

1. **Always use the theme** - Access colors and spacing through `useTheme()`
2. **Handle loading states** - Use the `loading` prop on buttons and inputs
3. **Provide error messages** - Show user-friendly error messages
4. **Support dark mode** - Test components in both light and dark modes
5. **Handle offline mode** - Use `useOffline` for offline-aware features
6. **Use TypeScript** - All components are fully typed

## Contributing

When adding new components:

1. Create the component file in the appropriate directory
2. Export it from `index.ts` (if creating one)
3. Add TypeScript types for all props
4. Include dark mode support
5. Add this documentation
6. Test on both iOS and Android

## License

MIT
