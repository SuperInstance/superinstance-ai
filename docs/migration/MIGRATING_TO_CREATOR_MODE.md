# Migrating to Creator Mode 3-Column Layout

**Version:** 1.0.0
**Last Updated:** 2026-01-11
**Target Audience:** Frontend developers, Theia extension developers, UI/UX designers

## Overview

This guide helps you migrate to the **Creator Mode 3-Column Layout** in Theia IDE. This new layout optimizes the creative workflow with dedicated panels for navigation, creation, and preview.

### Why Creator Mode?

- **Optimized Workflow**: Left panel for navigation/inputs, center for creation, right for preview/output
- **Context Awareness**: Each panel shows relevant tools based on current task
- **Flexible Layout**: Collapsible panels with customizable widths
- **Multi-Task Support**: Switch between different creation modes (code, 3D, audio, etc.)
- **Integrated AI**: AI assistance available in each panel
- **Live Preview**: Real-time output in the right panel

### What's Changing

| Before | After |
|--------|-------|
| Single editor area | 3-column layout (Navigation | Editor | Preview) |
| Separate preview window | Integrated right panel |
| Manual tool switching | Context-aware tool palette |
| Static sidebar | Dynamic left panel |

---

## Before/After: Layout Examples

### Example 1: Basic Component Structure

**Before (Single Panel Layout):**

```typescript
// Old: Single panel with editor
interface EditorPanelProps {
  content: string;
  onChange: (content: string) => void;
}

function EditorPanel({ content, onChange }: EditorPanelProps) {
  return (
    <div className="editor-container">
      <Toolbar />
      <MonacoEditor
        value={content}
        onChange={onChange}
        options={{ minimap: { enabled: true } }}
      />
    </div>
  );
}
```

**After (3-Column Layout):**

```typescript
// New: 3-column layout with panels
interface CreatorModeProps {
  content: string;
  onChange: (content: string) => void;
  mode: 'code' | '3d' | 'audio' | 'image';
  previewUrl?: string;
}

function CreatorMode({ content, onChange, mode, previewUrl }: CreatorModeProps) {
  return (
    <div className="creator-mode">
      {/* Left Panel: Navigation & Tools */}
      <LeftPanel
        mode={mode}
        onToolSelect={handleToolSelect}
        onNavigate={handleNavigate}
      />

      {/* Center Panel: Editor/Creation Area */}
      <CenterPanel
        mode={mode}
        content={content}
        onChange={onChange}
        activeTool={activeTool}
      />

      {/* Right Panel: Preview & Output */}
      <RightPanel
        mode={mode}
        previewUrl={previewUrl}
        output={output}
        onExport={handleExport}
      />
    </div>
  );
}
```

### Example 2: Panel Component Structure

**Before (Monolithic Panel):**

```typescript
// Old: Everything in one component
function EditorPanel() {
  return (
    <div className="panel">
      <Toolbox />
      <Editor />
      <Properties />
      <Preview />
      <Console />
    </div>
  );
}
```

**After (Separated Panels):**

```typescript
// Left Panel: Navigation and Tools
function LeftPanel({ mode, onToolSelect }: LeftPanelProps) {
  return (
    <div className="left-panel">
      <NavigationTree />
      <Toolbox mode={mode} onToolSelect={onToolSelect} />
      <AssetLibrary />
    </div>
  );
}

// Center Panel: Main editor
function CenterPanel({ mode, content, onChange }: CenterPanelProps) {
  return (
    <div className="center-panel">
      <EditorToolbar mode={mode} />
      <EditorArea mode={mode} content={content} onChange={onChange} />
      <StatusBar />
    </div>
  );
}

// Right Panel: Preview and output
function RightPanel({ mode, previewUrl, output }: RightPanelProps) {
  return (
    <div className="right-panel">
      <PreviewPane mode={mode} url={previewUrl} />
      <OutputConsole output={output} />
      <PropertiesPanel />
    </div>
  );
}
```

### Example 3: State Management

**Before (Local State):**

```typescript
// Old: Local component state
function Editor() {
  const [content, setContent] = useState('');
  const [selection, setSelection] = useState(null);
  const [tools, setTools] = useState(defaultTools);

  // State is isolated
}
```

**After (Shared Context):**

```typescript
// New: Shared context across panels
interface CreatorContextValue {
  state: CreatorState;
  dispatch: Dispatch<CreatorAction>;
}

const CreatorContext = createContext<CreatorContextValue | null>(null);

function CreatorModeProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(creatorReducer, initialState);

  return (
    <CreatorContext.Provider value={{ state, dispatch }}>
      {children}
    </CreatorContext.Provider>
  );
}

// Components consume context
function LeftPanel() {
  const { state, dispatch } = useContext(CreatorContext)!;

  return (
    <Toolbox
      tools={state.tools}
      activeTool={state.activeTool}
      onToolSelect={(tool) => dispatch({ type: 'SET_TOOL', tool })}
    />
  );
}
```

### Example 4: Responsive Panel Layout

**Before (Fixed Layout):**

```css
/* Old: Fixed width panels */
.panel {
  width: 100%;
  height: 100vh;
}

.sidebar {
  width: 250px;
  position: fixed;
  left: 0;
}
```

**After (Flexible Grid):**

```css
/* New: Flexible 3-column grid */
.creator-mode {
  display: grid;
  grid-template-columns: var(--left-width) 1fr var(--right-width);
  grid-template-rows: 100%;
  height: 100vh;
  width: 100vw;
}

.left-panel {
  grid-column: 1;
  min-width: 200px;
  max-width: 400px;
  width: var(--left-width, 280px);
  resize: horizontal;
  overflow: hidden;
}

.center-panel {
  grid-column: 2;
  min-width: 400px;
}

.right-panel {
  grid-column: 3;
  min-width: 250px;
  max-width: 500px;
  width: var(--right-width, 320px);
  resize: horizontal;
  overflow: hidden;
}

/* Collapsible panels */
.left-panel.collapsed {
  width: 40px;  /* Just icons */
}

.right-panel.collapsed {
  width: 0;
  display: none;
}
```

### Example 5: Mode-Specific Panels

**Before (One-Size-Fits-All):**

```typescript
// Old: Same layout for all modes
function Editor({ mode }: { mode: string }) {
  return <MonacoEditor mode={mode} />;
}
```

**After (Mode-Adaptive):**

```typescript
// New: Different panels per mode
function CenterPanel({ mode, ...props }: CenterPanelProps) {
  switch (mode) {
    case 'code':
      return <CodeEditor {...props} />;
    case '3d':
      return <GodotSceneEditor {...props} />;
    case 'audio':
      return <AudioWaveformEditor {...props} />;
    case 'image':
      return <ImageCanvasEditor {...props} />;
    case 'workflow':
      return <WorkflowGraphEditor {...props} />;
    default:
      return <CodeEditor {...props} />;
  }
}

// Mode-specific right panels
function RightPanel({ mode, ...props }: RightPanelProps) {
  switch (mode) {
    case 'code':
      return <CodePreview {...props} />;
    case '3d':
      return <GodotPreview {...props} />;
    case 'audio':
      return <AudioPlayer {...props} />;
    case 'image':
      return <ImageViewer {...props} />;
    case 'workflow':
      return <WorkflowDebugger {...props} />;
    default:
      return <GenericPreview {...props} />;
  }
}
```

---

## Step-by-Step Migration

### Step 1: Update CSS Grid Layout

```css
/* src/creator-mode/styles/creator-mode.css */
:root {
  --left-panel-width: 280px;
  --right-panel-width: 320px;
  --panel-min-width: 200px;
  --panel-max-width: 500px;
  --header-height: 40px;
  --footer-height: 24px;
}

.creator-mode {
  display: grid;
  grid-template-columns:
    var(--left-panel-width)
    1fr
    var(--right-panel-width);
  grid-template-rows:
    var(--header-height)
    1fr
    var(--footer-height);
  grid-template-areas:
    "header header header"
    "left center right"
    "footer footer footer";
  height: 100vh;
  overflow: hidden;
}

.left-panel {
  grid-area: left;
  border-right: 1px solid var(--border-color);
}

.center-panel {
  grid-area: center;
  display: flex;
  flex-direction: column;
}

.right-panel {
  grid-area: right;
  border-left: 1px solid var(--border-color);
}
```

### Step 2: Create Panel Components

```typescript
// src/creator-mode/components/panels/LeftPanel.tsx
interface LeftPanelProps {
  mode: CreationMode;
  collapsed: boolean;
  onToggle: () => void;
}

export function LeftPanel({ mode, collapsed, onToggle }: LeftPanelProps) {
  return (
    <aside className={`left-panel ${collapsed ? 'collapsed' : ''}`}>
      <PanelHeader onToggle={onToggle} />
      <div className="left-panel-content">
        <NavigationTree mode={mode} />
        <Toolbox mode={mode} />
        <AssetLibrary mode={mode} />
      </div>
    </aside>
  );
}

// src/creator-mode/components/panels/CenterPanel.tsx
interface CenterPanelProps {
  mode: CreationMode;
  content: string;
  onChange: (content: string) => void;
}

export function CenterPanel({ mode, content, onChange }: CenterPanelProps) {
  return (
    <main className="center-panel">
      <EditorToolbar mode={mode} />
      <EditorArea mode={mode} content={content} onChange={onChange} />
      <StatusBar mode={mode} />
    </main>
  );
}

// src/creator-mode/components/panels/RightPanel.tsx
interface RightPanelProps {
  mode: CreationMode;
  collapsed: boolean;
  onToggle: () => void;
  previewUrl?: string;
  output: OutputEntry[];
}

export function RightPanel({
  mode,
  collapsed,
  onToggle,
  previewUrl,
  output
}: RightPanelProps) {
  return (
    <aside className={`right-panel ${collapsed ? 'collapsed' : ''}`}>
      <PanelHeader onToggle={onToggle} position="right" />
      <div className="right-panel-content">
        <PreviewPane mode={mode} url={previewUrl} />
        <OutputConsole entries={output} />
        <PropertiesPanel mode={mode} />
      </div>
    </aside>
  );
}
```

### Step 3: Create Creator Context

```typescript
// src/creator-mode/context/CreatorContext.tsx
interface CreatorState {
  mode: CreationMode;
  activeTool: string | null;
  leftPanelCollapsed: boolean;
  rightPanelCollapsed: boolean;
  panelWidths: {
    left: number;
    right: number;
  };
  content: Record<string, string>;
  output: OutputEntry[];
}

type CreatorAction =
  | { type: 'SET_MODE'; mode: CreationMode }
  | { type: 'SET_TOOL'; tool: string | null }
  | { type: 'TOGGLE_LEFT_PANEL' }
  | { type: 'TOGGLE_RIGHT_PANEL' }
  | { type: 'SET_PANEL_WIDTH'; panel: 'left' | 'right'; width: number }
  | { type: 'SET_CONTENT'; mode: string; content: string }
  | { type: 'ADD_OUTPUT'; entry: OutputEntry };

const initialState: CreatorState = {
  mode: 'code',
  activeTool: null,
  leftPanelCollapsed: false,
  rightPanelCollapsed: false,
  panelWidths: { left: 280, right: 320 },
  content: {},
  output: []
};

function creatorReducer(state: CreatorState, action: CreatorAction): CreatorState {
  switch (action.type) {
    case 'SET_MODE':
      return { ...state, mode: action.mode };
    case 'SET_TOOL':
      return { ...state, activeTool: action.tool };
    case 'TOGGLE_LEFT_PANEL':
      return { ...state, leftPanelCollapsed: !state.leftPanelCollapsed };
    case 'TOGGLE_RIGHT_PANEL':
      return { ...state, rightPanelCollapsed: !state.rightPanelCollapsed };
    case 'SET_PANEL_WIDTH':
      return {
        ...state,
        panelWidths: {
          ...state.panelWidths,
          [action.panel]: action.width
        }
      };
    case 'SET_CONTENT':
      return {
        ...state,
        content: { ...state.content, [action.mode]: action.content }
      };
    case 'ADD_OUTPUT':
      return {
        ...state,
        output: [...state.output, action.entry]
      };
    default:
      return state;
  }
}

export const CreatorContext = createContext<{
  state: CreatorState;
  dispatch: Dispatch<CreatorAction>;
} | null>(null);

export function CreatorModeProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(creatorReducer, initialState);

  return (
    <CreatorContext.Provider value={{ state, dispatch }}>
      {children}
    </CreatorContext.Provider>
  );
}
```

### Step 4: Create Main Layout Component

```typescript
// src/creator-mode/CreatorMode.tsx
export function CreatorMode() {
  const { state } = useContext(CreatorContext)!;

  const handleToggleLeft = () => {
    dispatch({ type: 'TOGGLE_LEFT_PANEL' });
  };

  const handleToggleRight = () => {
    dispatch({ type: 'TOGGLE_RIGHT_PANEL' });
  };

  return (
    <div className="creator-mode">
      <Header mode={state.mode} />

      <div className="creator-mode-main">
        <LeftPanel
          mode={state.mode}
          collapsed={state.leftPanelCollapsed}
          onToggle={handleToggleLeft}
        />
        <CenterPanel
          mode={state.mode}
          content={state.content[state.mode] || ''}
          onChange={(content) => dispatch({
            type: 'SET_CONTENT',
            mode: state.mode,
            content
          })}
        />
        <RightPanel
          mode={state.mode}
          collapsed={state.rightPanelCollapsed}
          onToggle={handleToggleRight}
          output={state.output}
        />
      </div>

      <Footer mode={state.mode} />
    </div>
  );
}
```

### Step 5: Add Resizable Panels

```typescript
// src/creator-mode/components/panels/ResizablePanel.tsx
interface ResizablePanelProps {
  position: 'left' | 'right';
  width: number;
  onResize: (width: number) => void;
  children: ReactNode;
}

export function ResizablePanel({
  position,
  width,
  onResize,
  children
}: ResizablePanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [isResizing, setIsResizing] = useState(false);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing || !panelRef.current) return;

      const rect = panelRef.current.getBoundingClientRect();
      let newWidth: number;

      if (position === 'left') {
        newWidth = e.clientX - rect.left;
      } else {
        newWidth = rect.right - e.clientX;
      }

      // Clamp values
      newWidth = Math.max(200, Math.min(500, newWidth));
      onResize(newWidth);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing, position, onResize]);

  return (
    <div
      ref={panelRef}
      className={`resizable-panel resizable-panel-${position}`}
      style={{ width }}
    >
      {children}
      <div
        className={`resize-handle resize-handle-${position}`}
        onMouseDown={handleMouseDown}
      />
    </div>
  );
}
```

### Step 6: Add Mode Switcher

```typescript
// src/creator-mode/components/ModeSwitcher.tsx
const MODES = [
  { id: 'code', label: 'Code', icon: 'code' },
  { id: '3d', label: '3D Scene', icon: 'cube' },
  { id: 'audio', label: 'Audio', icon: 'waveform' },
  { id: 'image', label: 'Image', icon: 'image' },
  { id: 'workflow', label: 'Workflow', icon: 'flow' },
] as const;

export function ModeSwitcher() {
  const { state, dispatch } = useContext(CreatorContext)!;

  return (
    <div className="mode-switcher">
      {MODES.map((mode) => (
        <button
          key={mode.id}
          className={state.mode === mode.id ? 'active' : ''}
          onClick={() => dispatch({ type: 'SET_MODE', mode: mode.id })}
          title={mode.label}
        >
          <Icon name={mode.icon} />
          <span>{mode.label}</span>
        </button>
      ))}
    </div>
  );
}
```

---

## Breaking Changes

### 1. Panel Communication

**Before:**
```typescript
// Direct props drilling
function Editor({ onPreviewUpdate }: Props) {
  // Direct callback
  onPreviewUpdate(newPreview);
}
```

**After:**
```typescript
// Context-based communication
function Editor() {
  const { dispatch } = useContext(CreatorContext)!;

  dispatch({
    type: 'UPDATE_PREVIEW',
    preview: newPreview
  });
}
```

### 2. Layout Resizing

**Before:**
```typescript
// Manual sizing
<Panel style={{ width: sidebarWidth }} />
```

**After:**
```typescript
// CSS Grid with custom properties
<div style={{
  '--left-panel-width': `${sidebarWidth}px`
} as React.CSSProperties}>
```

### 3. Mode Switching

**Before:**
```typescript
// Component remount on mode change
{mode === 'code' && <CodeEditor />}
{mode === '3d' && <GodotEditor />}
```

**After:**
```typescript
// Single component, internal mode handling
<EditorArea mode={mode} />
```

---

## Best Practices

### 1. Maintain Panel State Independently

```typescript
// Each panel manages its own state
function useLeftPanelState() {
  const [activeSection, setActiveSection] = useState('navigation');
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());

  return {
    activeSection,
    setActiveSection,
    expandedItems,
    toggleItem: (id: string) => {
      setExpandedItems(prev => {
        const next = new Set(prev);
        if (next.has(id)) {
          next.delete(id);
        } else {
          next.add(id);
        }
        return next;
      });
    }
  };
}
```

### 2. Lazy Load Mode-Specific Components

```typescript
// Lazy load heavy components
const GodotSceneEditor = lazy(() =>
  import('./editors/GodotSceneEditor')
);

const AudioWaveformEditor = lazy(() =>
  import('./editors/AudioWaveformEditor')
);

function CenterPanel({ mode, ...props }: CenterPanelProps) {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      {mode === '3d' && <GodotSceneEditor {...props} />}
      {mode === 'audio' && <AudioWaveformEditor {...props} />}
    </Suspense>
  );
}
```

### 3. Debounce Resize Handlers

```typescript
// Debounce panel resize for performance
const debouncedResize = useMemo(
  () => debounce((width: number) => {
    dispatch({ type: 'SET_PANEL_WIDTH', panel: 'left', width });
  }, 100),
  []
);
```

### 4. Use CSS Custom Properties for Theming

```css
/* Theme-aware colors */
:root {
  --panel-bg: var(--vscode-sideBar-background);
  --panel-border: var(--vscode-sideBar-border);
  --panel-header-bg: var(--vscode-sideBarSectionHeader-background);
}

[data-theme="dark"] {
  --panel-bg: #1e1e1e;
  --panel-border: #333333;
}
```

### 5. Persist Layout Preferences

```typescript
// Save user preferences
function useLayoutPersistence() {
  const { state, dispatch } = useContext(CreatorContext)!;

  useEffect(() => {
    // Load saved preferences
    const saved = localStorage.getItem('creator-mode-layout');
    if (saved) {
      const { leftWidth, rightWidth, leftCollapsed, rightCollapsed } = JSON.parse(saved);
      dispatch({ type: 'SET_PANEL_WIDTH', panel: 'left', width: leftWidth });
      dispatch({ type: 'SET_PANEL_WIDTH', panel: 'right', width: rightWidth });
    }
  }, []);

  useEffect(() => {
    // Save on change
    localStorage.setItem('creator-mode-layout', JSON.stringify({
      leftWidth: state.panelWidths.left,
      rightWidth: state.panelWidths.right,
      leftCollapsed: state.leftPanelCollapsed,
      rightCollapsed: state.rightPanelCollapsed,
    }));
  }, [state.panelWidths, state.leftPanelCollapsed, state.rightPanelCollapsed]);
}
```

---

## Troubleshooting

### Issue: "Panels not resizing properly"

**Problem:** CSS Grid not updating with custom properties

**Solution:**
```typescript
// Ensure custom properties are set on container
<div
  className="creator-mode"
  style={{
    '--left-panel-width': `${state.panelWidths.left}px`,
    '--right-panel-width': `${state.panelWidths.right}px`,
  } as React.CSSProperties}
>
```

### Issue: "Content not syncing between panels"

**Problem:** State not propagating through context

**Solution:**
```typescript
// Ensure context is properly wrapped
<CreatorModeProvider>
  <CreatorMode />
</CreatorModeProvider>

// And components use context correctly
const { state, dispatch } = useContext(CreatorContext)!;
```

### Issue: "Performance degradation with large content"

**Problem:** Re-renders on every content change

**Solution:**
```typescript
// Memoize expensive operations
const processedContent = useMemo(
  () => processContent(content, mode),
  [content, mode]
);

// Debounce onChange
const debouncedChange = useMemo(
  () => debounce((value) => dispatch({ type: 'SET_CONTENT', mode, content: value }), 300),
  [mode]
);
```

---

## Migration Checklist

### Pre-Migration

- [ ] Audit existing editor components
- [ ] Identify panel-specific functionality
- [ ] Design mode-specific layouts
- [ ] Plan context structure

### Migration

- [ ] Create CSS Grid layout
- [ ] Implement panel components
- [ ] Set up Creator context
- [ ] Create mode switcher
- [ ] Add resizable panels
- [ ] Implement mode-specific editors
- [ ] Add preview panels

### Post-Migration

- [ ] Test all creation modes
- [ ] Verify panel resizing
- [ ] Check responsive behavior
- [ ] Test keyboard shortcuts
- [ ] Validate persistence
- [ ] Update documentation

---

## Estimated Migration Effort

| Component | Estimated Time | Lines of Code |
|-----------|----------------|---------------|
| CSS Grid layout | 1-2 hours | ~150 LOC |
| Panel components | 3-4 hours | ~400 LOC |
| Creator context | 2-3 hours | ~200 LOC |
| Mode switcher | 1-2 hours | ~100 LOC |
| Resizable panels | 2-3 hours | ~150 LOC |
| Mode-specific editors | 4-6 hours | ~600 LOC |
| Testing and refinement | 4-6 hours | ~200 LOC |
| **Total** | **1-2 days** | ~1800 LOC |

---

## Resources

- [Theia Extension Docs](https://theia-ide.org/docs/authoring_extensions/)
- [CSS Grid Layout](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_Grid_Layout)
- [React Context API](https://react.dev/reference/react/useContext)
- [Creator Mode Extension](/apps/theia-ide/extensions/si-creator-mode/)

---

*Document Version: 1.0.0*
*For: SuperInstance.AI Project*
*Related: THEIA_IDE_EXTENSIONS.md, UI_UX_GUIDELINES.md*
