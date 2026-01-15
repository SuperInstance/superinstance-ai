# @superinstance/customization

**User Customization Framework for SuperInstance.AI**

A comprehensive, real-time UX adaptation framework that allows gamers, students, game-makers, educators, and developers to tailor their experience for better effectiveness, productivity, and entertainment.

## Vision

> "Our application will be a profound awakening of creative spirit in people who are both novice and advanced, creative and constructive."

## Features

### 🎭 Multi-Persona Support

Pre-built profiles optimized for different user types:
- **Gamers** - Fast, intuitive controls with instant feedback
- **Students** - Learning-friendly with tutorials and guidance
- **Game Makers** - Powerful tools for content creation
- **Educators** - Teaching tools with analytics
- **Developers** - Code-focused with debugging tools

### 🔧 Six Customization Dimensions

1. **Interface Layout** - Draggable/resizable panels, workspace presets
2. **Interaction Style** - Voice/text/click-first, shortcuts, gestures
3. **Visual Preferences** - Themes, colors, animations, accessibility
4. **AI Assistance Level** - Beginner to expert assistance
5. **Workflow Preferences** - Auto-save, multitasking, history
6. **Learning Style** - Visual/textual/hands-on, challenge level

### 🤖 Real-Time Adaptation

AI-powered behavior analysis that:
- Tracks user interactions and patterns
- Generates personalized optimization suggestions
- Adapts UI to user behavior automatically
- Learns preferences over time

### ♿ Accessibility First

Comprehensive accessibility features:
- High contrast mode
- Screen reader support
- Color blind modes
- Adjustable text/UI scaling
- Reduced motion support
- Keyboard navigation

## Installation

```bash
npm install @superinstance/customization
```

## Quick Start

```tsx
import { CustomizationPanel, useCustomizationStore } from '@superinstance/customization';

function App() {
  return (
    <div>
      <CustomizationPanel
        onProfileChange={(profileId) => console.log('Profile changed:', profileId)}
        showSuggestions={true}
      />
    </div>
  );
}

// Access customization state anywhere
function MyComponent() {
  const theme = useCustomizationStore((state) => state.activeProfile?.visual.themeMode);
  const updateVisual = useCustomizationStore((state) => state.updateVisual);

  return (
    <button onClick={() => updateVisual({ themeMode: 'dark' })}>
      Toggle Dark Mode
    </button>
  );
}
```

## Core Concepts

### UserProfile

The central data structure containing all customization settings:

```typescript
interface UserProfile {
  id: string;
  name: string;
  persona: UserPersona;
  experienceLevel: ExperienceLevel;
  layout: InterfaceLayout;
  interaction: InteractionPreferences;
  aiAssistance: AIAssistanceConfig;
  visual: VisualPreferences;
  workflow: WorkflowPreferences;
  learning: LearningPreferences;
  metadata: ProfileMetadata;
  createdAt: Date;
  modifiedAt: Date;
}
```

### State Management

Built on Zustand with Immer for immutable updates:

```typescript
import { useCustomizationStore } from '@superinstance/customization';

// Read state
const activeProfile = useCustomizationStore((state) => state.activeProfile);

// Update state
const updateVisual = useCustomizationStore((state) => state.updateVisual);

// Update with immer
updateVisual((state) => {
  state.visual.themeMode = 'dark';
  state.visual.textScale = 1.2;
});
```

### Profile Management

```typescript
import { profileManager } from '@superinstance/customization';

// Quick setup with persona
const gamerProfile = await profileManager.quickSetup('gamer', 'My Gaming Profile');

// Clone and customize
const clonedProfile = profileManager.cloneProfile(gamerProfile.id, 'Custom Gamer');

// Export/import
const json = profileManager.exportProfile(clonedProfile.id);
const imported = profileManager.importProfile(json);
```

### Real-Time Adaptation

```typescript
import { adaptationEngine } from '@superinstance/customization';

// Start automatic adaptation
adaptationEngine.start();

// Or manually track behavior
useCustomizationStore.getState().trackBehavior({
  action: 'save-file',
  timestamp: new Date(),
  context: { interactionType: 'keyboard' },
  duration: 1500,
  success: true,
});

// Generate suggestions
adaptationEngine.analyzeAndSuggest();
```

## Components

### CustomizationPanel

Main customization UI component:

```tsx
<CustomizationPanel
  className="custom-class"
  onProfileChange={(profileId) => console.log('Changed:', profileId)}
  showSuggestions={true}
/>
```

### Sub-Components

- `ProfileSelector` - Profile management UI
- `LayoutCustomizer` - Panel configuration
- `InteractionCustomizer` - Input preferences
- `VisualCustomizer` - Theme and appearance
- `WorkflowCustomizer` - Task management
- `AICustomizer` - AI assistance settings
- `LearningCustomizer` - Tutorial preferences
- `SuggestionPanel` - Adaptation suggestions

## API Reference

### Store Methods

```typescript
// Profile management
setActiveProfile(profileId: string): void
createProfile(profile: Partial<UserProfile>): UserProfile
updateProfile(profileId: string, updates: Partial<UserProfile>): void
deleteProfile(profileId: string): void
duplicateProfile(profileId: string, newName: string): UserProfile

// Layout management
updateLayout(layout: Partial<InterfaceLayout>): void
resetLayout(): void

// Visual management
updateVisual(visual: Partial<VisualPreferences>): void
resetVisual(): void

// Interaction management
updateInteraction(interaction: Partial<InteractionPreferences>): void
resetInteraction(): void

// AI assistance
updateAIAssistance(aiAssistance: Partial<AIAssistanceConfig>): void
resetAIAssistance(): void

// Workflow
updateWorkflow(workflow: Partial<WorkflowPreferences>): void
resetWorkflow(): void

// Learning
updateLearning(learning: Partial<LearningPreferences>): void
resetLearning(): void

// Behavior tracking
trackBehavior(behavior: BehaviorTrackingData): void
clearBehaviorHistory(): void

// Adaptation
generateSuggestions(): void
applySuggestion(suggestionId: string): void
dismissSuggestion(suggestionId: string): void
enableRealTimeAdaptation(): void
disableRealTimeAdaptation(): void
```

### Utility Functions

```typescript
import {
  profileToJSON,
  profileFromJSON,
  validateProfile,
  cloneProfile,
  mergeProfiles,
  filterByPersona,
  filterByTags,
  sortByName,
  searchProfiles,
  calculateCompatibility,
  recommendProfiles,
  debounce,
  throttle,
} from '@superinstance/customization';
```

## TypeScript Support

Fully typed with TypeScript:

```typescript
import type {
  UserProfile,
  UserPersona,
  ExperienceLevel,
  InterfaceLayout,
  InteractionPreferences,
  VisualPreferences,
  WorkflowPreferences,
  LearningPreferences,
  AIAssistanceConfig,
  CustomizationEvent,
  BehaviorTrackingData,
  AdaptationSuggestion,
} from '@superinstance/customization';
```

## Styling

Import styles in your application:

```typescript
import '@superinstance/customization/src/styles/customization.css';
```

Customize CSS variables:

```css
:root {
  --customization-primary: #6366f1;
  --customization-background: #1e1e2e;
  --customization-surface: #2a2a3c;
  --customization-border: #3a3a4c;
  --customization-text: #e4e4e7;
  --customization-radius: 8px;
}
```

## Browser Support

- Chrome/Edge 90+
- Firefox 88+
- Safari 14+
- Mobile browsers (iOS Safari, Chrome Mobile)

## Performance

- **Setup time:** <2 minutes for basic customization
- **Profile switch:** <500ms
- **State updates:** <16ms (60fps)
- **Storage:** ~50KB per profile
- **Memory:** ~5MB for 10 profiles

## Accessibility

WCAG 2.1 AA compliant with support for:

- Screen readers (NVDA, JAWS, VoiceOver)
- Keyboard navigation
- High contrast mode
- Color blind modes (Protanopia, Deuteranopia, Tritanopia)
- Adjustable text scaling (50%-200%)
- Reduced motion

## Contributing

We welcome contributions! Please see our [Contributing Guide](../../CONTRIBUTING.md) for details.

### Development

```bash
# Clone the repository
git clone https://github.com/SuperInstance/SuperInstance-ai.git

# Install dependencies
npm install

# Run development server
npm run dev

# Run tests
npm test

# Build
npm run build
```

### Code Style

- TypeScript for type safety
- ESLint for linting
- Prettier for formatting
- Conventional Commits for commit messages

## Documentation

- [User Guide](../../../docs/user/CUSTOMIZATION_GUIDE.md) - End-user documentation
- [Developer API](../../../docs/developer/CUSTOMIZATION_API.md) - API reference
- [Storybook](https://storybook.superinstance.ai) - Component examples

## License

MIT License - see [LICENSE](../../LICENSE) file for details

## Support

- **Documentation:** [docs.superinstance.ai](https://docs.superinstance.ai)
- **Community:** [community.superinstance.ai](https://community.superinstance.ai)
- **Discord:** [discord.gg/superinstance](https://discord.gg/superinstance)
- **Email:** [support@superinstance.ai](mailto:support@superinstance.ai)

## Roadmap

### v1.1.0 (Q1 2026)
- [ ] Cloud profile synchronization
- [ ] Community profile marketplace
- [ ] Advanced analytics dashboard
- [ ] Mobile-optimized UI

### v1.2.0 (Q2 2026)
- [ ] AI-powered profile recommendations
- [ ] Collaborative profiles
- [ ] Profile versioning and rollback
- [ ] Custom theme builder

### v2.0.0 (Q3 2026)
- [ ] Cross-application profiles
- [ ] Plugin system for custom dimensions
- [ ] Advanced accessibility features
- [ ] Real-time collaboration on profiles

## Acknowledgments

Built with:
- [Zustand](https://github.com/pmndrs/zustand) - State management
- [Immer](https://github.com/immerjs/immer) - Immutable state
- [Radix UI](https://www.radix-ui.com/) - Accessible components
- [Lucide](https://lucide.dev/) - Icons

---

**Remember:** Every layer is a mill. Every agent is a millwright. Every creator is a god of their own world.

Made with ❤️ by the SuperInstance.AI team
