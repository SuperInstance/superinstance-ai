# SuperInstance.AI - Customization API Reference

Developer documentation for integrating and extending the customization framework.

## Table of Contents

- [Installation](#installation)
- [Quick Start](#quick-start)
- [Core Concepts](#core-concepts)
- [State Management](#state-management)
- [Components](#components)
- [Hooks](#hooks)
- [API Reference](#api-reference)
- [Extending the Framework](#extending-the-framework)
- [Best Practices](#best-practices)

## Installation

```bash
# Install the customization package
npm install @superinstance/customization

# Install UI components with customization support
npm install @superinstance/ui-components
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
```

## Core Concepts

### UserProfile

The central data structure containing all customization settings.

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

### UserPersona

Predefined user categories:

```typescript
enum UserPersona {
  GAMER = 'gamer',
  STUDENT = 'student',
  GAME_MAKER = 'game_maker',
  EDUCATOR = 'educator',
  DEVELOPER = 'developer',
}
```

### Customization Dimensions

Six customizable dimensions:

1. **Layout** - Panel positions, sizes, visibility
2. **Interaction** - Input methods, shortcuts, gestures
3. **Visual** - Theme, colors, animations, accessibility
4. **AI Assistance** - Help level, hints, learning
5. **Workflow** - Auto-save, multitasking, history
6. **Learning** - Tutorial frequency, challenge level

## State Management

### Using Zustand Store

```typescript
import { useCustomizationStore } from '@superinstance/customization';

function MyComponent() {
  const activeProfile = useCustomizationStore((state) => state.activeProfile);
  const updateVisual = useCustomizationStore((state) => state.updateVisual);
  const updateLayout = useCustomizationStore((state) => state.updateLayout);

  const handleThemeChange = (theme: ThemeMode) => {
    updateVisual({ themeMode: theme });
  };

  return <div>{/* ... */}</div>;
}
```

### Store Methods

#### Profile Management

```typescript
// Set active profile
setActiveProfile(profileId: string): void

// Create new profile
createProfile(profile: Omit<UserProfile, 'id' | 'createdAt' | 'modifiedAt'>): UserProfile

// Update profile
updateProfile(profileId: string, updates: Partial<UserProfile>): void

// Delete profile
deleteProfile(profileId: string): void

// Duplicate profile
duplicateProfile(profileId: string, newName: string): UserProfile

// Import/export
importProfile(profileData: UserProfile): void
exportProfile(profileId: string): UserProfile | null
```

#### Layout Management

```typescript
// Update layout
updateLayout(layout: Partial<InterfaceLayout>): void

// Reset to defaults
resetLayout(): void
```

#### Visual Management

```typescript
// Update visual preferences
updateVisual(visual: Partial<VisualPreferences>): void

// Reset to defaults
resetVisual(): void
```

#### Interaction Management

```typescript
// Update interaction preferences
updateInteraction(interaction: Partial<InteractionPreferences>): void

// Reset to defaults
resetInteraction(): void
```

#### AI Assistance Management

```typescript
// Update AI assistance
updateAIAssistance(aiAssistance: Partial<AIAssistanceConfig>): void

// Reset to defaults
resetAIAssistance(): void
```

#### Workflow Management

```typescript
// Update workflow preferences
updateWorkflow(workflow: Partial<WorkflowPreferences>): void

// Reset to defaults
resetWorkflow(): void
```

#### Learning Management

```typescript
// Update learning preferences
updateLearning(learning: Partial<LearningPreferences>): void

// Reset to defaults
resetLearning(): void
```

#### Behavior Tracking

```typescript
// Track user behavior
trackBehavior(behavior: BehaviorTrackingData): void

// Clear history
clearBehaviorHistory(): void
```

#### Adaptation

```typescript
// Generate suggestions
generateSuggestions(): void

// Apply suggestion
applySuggestion(suggestionId: string): void

// Dismiss suggestion
dismissSuggestion(suggestionId: string): void

// Enable/disable real-time adaptation
enableRealTimeAdaptation(): void
disableRealTimeAdaptation(): void
```

## Components

### CustomizationPanel

Main customization UI component.

```tsx
import { CustomizationPanel } from '@superinstance/customization';

<CustomizationPanel
  className="custom-class"
  onProfileChange={(profileId) => console.log('Changed:', profileId)}
  showSuggestions={true}
/>
```

**Props:**

- `className?: string` - Additional CSS classes
- `onProfileChange?: (profileId: string) => void` - Profile change callback
- `showSuggestions?: boolean` - Show adaptation suggestions

### CustomizablePanel

Resizable, collapsible panel component.

```tsx
import { CustomizablePanel } from '@superinstance/ui-components';

<CustomizablePanel
  id="my-panel"
  title="My Panel"
  defaultPosition={PanelPosition.LEFT}
  defaultSize={300}
  resizable={true}
  collapsible={true}
  onResize={(size) => console.log('Resized:', size)}
>
  <p>Panel content</p>
</CustomizablePanel>
```

**Props:**

- `id: string` - Unique panel identifier
- `title: string` - Panel title
- `children: React.ReactNode` - Panel content
- `defaultPosition?: PanelPosition` - Initial position
- `defaultSize?: number | string` - Initial size
- `defaultVisible?: boolean` - Initial visibility
- `resizable?: boolean` - Allow resizing
- `collapsible?: boolean` - Allow collapsing
- `floating?: boolean` - Allow floating/dragging
- `minSize?: number` - Minimum size
- `maxSize?: number` - Maximum size
- `onVisibilityChange?: (visible: boolean) => void` - Visibility callback
- `onResize?: (size: number) => void` - Resize callback
- `onPositionChange?: (position: PanelPosition) => void` - Position callback

### CustomizableToolbar

Flexible toolbar component.

```tsx
import { CustomizableToolbar, ToolbarItem } from '@superinstance/ui-components';

const items: ToolbarItem[] = [
  {
    id: 'save',
    icon: <SaveIcon />,
    label: 'Save',
    action: () => saveFile(),
    shortcut: 'Ctrl+S',
  },
  // ... more items
];

<CustomizableToolbar
  id="main-toolbar"
  items={items}
  position="top"
  iconSize={24}
  showLabels={true}
  onItemClick={(itemId) => console.log('Clicked:', itemId)}
/>
```

**Props:**

- `id: string` - Unique toolbar identifier
- `items: ToolbarItem[]` - Toolbar items
- `position?: 'top' | 'bottom' | 'left' | 'right'` - Toolbar position
- `iconSize?: number` - Icon size in pixels
- `showLabels?: boolean` - Show text labels
- `compact?: boolean` - Compact mode
- `onItemClick?: (itemId: string) => void` - Item click callback

### CustomizableButton

Adaptive button component.

```tsx
import { CustomizableButton } from '@superinstance/ui-components';

<CustomizableButton
  variant="primary"
  size="large"
  icon={<SaveIcon />}
  onClick={handleClick}
>
  Save Changes
</CustomizableButton>
```

**Props:**

- `variant?: 'primary' | 'secondary' | 'ghost' | 'danger'` - Button style
- `size?: 'small' | 'medium' | 'large'` - Button size
- `icon?: React.ReactNode` - Icon element
- `iconPosition?: 'left' | 'right'` - Icon position
- `loading?: boolean` - Loading state
- `fullWidth?: boolean` - Full width button
- `children?: React.ReactNode` - Button text
- `disabled?: boolean` - Disabled state
- `onClick?: () => void` - Click handler

## Hooks

### useCustomization

Convenient hook for accessing customization state.

```typescript
import { useCustomization } from '@superinstance/customization';

function MyComponent() {
  const { profile, updateVisual, updateLayout } = useCustomization();

  return <div>{/* ... */}</div>;
}
```

### useProfile

Hook for profile-specific operations.

```typescript
import { useProfile } from '@superinstance/customization';

function ProfileDisplay() {
  const { profile, switchProfile, createProfile } = useProfile();

  return (
    <div>
      <h1>{profile?.name}</h1>
      <button onClick={() => switchProfile('other-profile-id')}>Switch</button>
    </div>
  );
}
```

### useAdaptation

Hook for real-time adaptation features.

```typescript
import { useAdaptation } from '@superinstance/customization';

function AdaptationIndicator() {
  const { suggestions, applySuggestion, dismissSuggestion, isAdapting } = useAdaptation();

  return (
    <div>
      {isAdapting && <span>AI is adapting...</span>}
      {suggestions.map((s) => (
        <div key={s.id}>
          <h3>{s.title}</h3>
          <button onClick={() => applySuggestion(s.id)}>Apply</button>
          <button onClick={() => dismissSuggestion(s.id)}>Dismiss</button>
        </div>
      ))}
    </div>
  );
}
```

## API Reference

### ProfileManager

```typescript
class ProfileManager {
  // Initialize with default profiles
  async initialize(): Promise<void>

  // Create profile from template
  createProfileFromTemplate(
    templateId: string,
    profileName: string,
    customizations?: Partial<UserProfile>
  ): UserProfile

  // Quick profile creation
  async quickSetup(persona: UserPersona, name?: string): Promise<UserProfile>

  // Clone profile
  cloneProfile(profileId: string, newName: string): UserProfile

  // Delete profile
  deleteProfile(profileId: string): void

  // Switch active profile
  switchProfile(profileId: string): void

  // Export/import
  exportProfile(profileId: string): string
  importProfile(profileJson: string): UserProfile

  // Profile queries
  getAllProfiles(): UserProfile[]
  getProfile(profileId: string): UserProfile | undefined
  getActiveProfile(): UserProfile | null
  searchProfilesByTags(tags: string[]): UserProfile[]
  searchProfilesByPersona(persona: UserPersona): UserProfile[]

  // Community features
  rateProfile(profileId: string, rating: number): void
  incrementDownloads(profileId: string): void
}
```

### AdaptationEngine

```typescript
class AdaptationEngine {
  // Start/stop adaptation
  start(): void
  stop(): void

  // Manual analysis
  analyzeAndSuggest(): void

  // Generate suggestions
  generateSuggestions(behaviors: BehaviorTrackingData[]): AdaptationSuggestion[]
}
```

### Utility Functions

```typescript
// Profile utilities
import {
  profileToJSON,
  profileFromJSON,
  validateProfile,
  cloneProfile,
  mergeProfiles,
  getProfileDisplayName,
  filterByPersona,
  filterByTags,
  sortByName,
  sortByModifiedDate,
  searchProfiles,
  calculateCompatibility,
  recommendProfiles,
  formatProfileForExport,
  parseProfileFromImport,
  debounce,
  throttle,
} from '@superinstance/customization';
```

## Extending the Framework

### Creating Custom Profile Templates

```typescript
import { ProfileTemplate, UserPersona } from '@superinstance/customization';

const myCustomTemplate: ProfileTemplate = {
  id: 'my-custom-template',
  name: 'My Custom Profile',
  description: 'Optimized for my specific use case',
  persona: UserPersona.DEVELOPER,
  featured: false,
  defaultProfile: {
    // ... profile configuration
  } as Partial<UserProfile>,
  customizable: ['layout', 'interaction', 'visual'],
};

// Register the template
import { profileManager } from '@superinstance/customization';
profileManager.createTemplate(profileId, myCustomTemplate);
```

### Creating Custom Suggestion Generators

```typescript
import { AdaptationEngine, BehaviorTrackingData, AdaptationSuggestion } from '@superinstance/customization';

class CustomAdaptationEngine extends AdaptationEngine {
  protected generateCustomSuggestions(behaviors: BehaviorTrackingData[]): AdaptationSuggestion[] {
    // Analyze behavior and generate custom suggestions
    const suggestions: AdaptationSuggestion[] = [];

    // Your custom logic here

    return suggestions;
  }
}
```

### Creating Custom Components

```tsx
import { useCustomizationStore } from '@superinstance/customization';

function MyCustomComponent() {
  const visual = useCustomizationStore((state) => state.activeProfile?.visual);

  // Component adapts to visual preferences
  const style = {
    fontSize: `${visual.textScale * 16}px`,
    fontFamily: visual.fontFamily,
    animationDuration: visual.animationLevel === 'none' ? '0s' : '0.3s',
  };

  return <div style={style}>My content</div>;
}
```

## Best Practices

### 1. Profile Structure

Keep profiles focused on user preferences, not application state:

```typescript
// ✅ Good
interface UserProfile {
  preferences: {
    theme: string;
    layout: string;
  };
}

// ❌ Bad
interface UserProfile {
  openFiles: string[];
  lastPosition: { x: number; y: number };
}
```

### 2. Performance

Use selective store subscriptions:

```typescript
// ✅ Good - Subscribes to specific values
const theme = useCustomizationStore((state) => state.activeProfile?.visual.themeMode);

// ❌ Bad - Subscribes to entire store
const state = useCustomizationStore();
```

### 3. Persistence

Always validate imported profiles:

```typescript
try {
  const profile = JSON.parse(jsonString);
  if (validateProfile(profile)) {
    importProfile(profile);
  }
} catch (error) {
  console.error('Invalid profile:', error);
}
```

### 4. Accessibility

Respect user accessibility settings:

```typescript
const visual = useCustomizationStore((state) => state.activeProfile?.visual);

<MyComponent
  reduceMotion={visual.accessibility.reduceMotion}
  highContrast={visual.accessibility.highContrast}
/>
```

### 5. Real-Time Adaptation

Don't overwhelm users with suggestions:

```typescript
// Limit suggestions to 3-5 at a time
const topSuggestions = suggestions
  .sort((a, b) => b.confidence - a.confidence)
  .slice(0, 5);
```

## TypeScript Support

All components and APIs are fully typed:

```typescript
import type {
  UserProfile,
  UserPersona,
  ExperienceLevel,
  InterfaceLayout,
  InteractionPreferences,
  VisualPreferences,
  // ... all types exported
} from '@superinstance/customization';
```

## Testing

```typescript
import { renderHook, act } from '@testing-library/react';
import { useCustomizationStore } from '@superinstance/customization';

test('updates visual theme', () => {
  const { result } = renderHook(() => useCustomizationStore());

  act(() => {
    result.current.updateVisual({ themeMode: 'dark' });
  });

  expect(result.current.activeProfile?.visual.themeMode).toBe('dark');
});
```

## Contributing

When contributing to the customization framework:

1. Follow TypeScript best practices
2. Add JSDoc comments to public APIs
3. Write tests for new features
4. Update documentation
5. Ensure accessibility compliance

## License

MIT License - see LICENSE file for details

---

For more information, visit [docs.superinstance.ai](https://docs.superinstance.ai) or join our [Discord community](https://discord.gg/superinstance).
