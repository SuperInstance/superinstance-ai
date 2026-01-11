# SuperInstance.AI - Frontend Architecture

**Version**: 1.0.0
**Last Updated**: 2026-01-11
**Status**: Active
**Owner**: Frontend Architecture Team

---

## Overview

The SuperInstance.AI frontend is built on Eclipse Theia, extended with React-based widgets and components. This document describes the current architecture and the planned evolution toward a modern, scalable frontend.

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                         User Browser/Desktop                       │
├─────────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐            │
│  │ Creator Mode │    │ OpenHands   │    │ Asset Gen   │            │
│  │   Widget    │    │   Widget    │    │   Widget    │            │
│  │ (React)     │    │ (React)     │    │ (React)     │            │
│  └──────┬──────┘    └──────┬──────┘    └──────┬──────┘            │
│         │                  │                  │                     │
│         └──────────────────┴──────────────────┘                     │
│                            │                                        │
│                    ┌───────▼───────┐                                │
│                    │  Theia Shell  │                                │
│                    │ (TypeScript)  │                                │
│                    └───────┬───────┘                                │
│                            │                                        │
│  ┌─────────────────────────┼─────────────────────────┐              │
│  │                         │                         │              │
│  ▼                         ▼                         ▼              │
│ ┌─────────┐          ┌─────────┐          ┌─────────────┐         │
│ │ Backend │          │ Backend │          │   Backend   │         │
│ │ Workers │          │ Workers │          │   Workers   │         │
│ └─────────┘          └─────────┘          └─────────────┘         │
│                                                                     │
│  Extensions: si-creator-mode, si-openhands, si-asset-generator,    │
│  si-workflow-editor, si-agent-director, si-multi-model, etc.      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Technology Stack

### Current Stack

| Layer | Technology | Version | Status |
|-------|-----------|---------|--------|
| **IDE Framework** | Eclipse Theia | 1.x | Active |
| **UI Framework** | React | 18.x | Active |
| **Language** | TypeScript | 5.x | Active |
| **Styling** | CSS | Custom | Needs Migration |
| **State** | React Hooks | Built-in | Inconsistent |
| **Build** | Webpack | Theia bundled | Legacy |
| **Testing** | None | - | Missing |

### Target Stack (2026)

| Layer | Technology | Rationale | Target |
|-------|-----------|-----------|--------|
| **Component Library** | Radix UI | Accessible, unstyled | Q1 |
| **Styling** | Tailwind CSS | Design tokens, utility-first | Q1 |
| **State Management** | Zustand | Simple, TypeScript-first | Q1 |
| **Build Tool** | Vite | Fast, modern | Q2 |
| **Testing** | Vitest + Testing Library | Fast, component-focused | Q2 |
| **Real-Time** | Yjs + WebSocket | CRDT-based sync | Q3 |
| **Forms** | React Hook Form | Performant, type-safe | Q1 |
| **Data Fetching** | TanStack Query | Caching, background updates | Q2 |
| **Virtualization** | TanStack Virtual | Large lists, nodes | Q2 |

---

## Project Structure

### Current Structure

```
apps/theia-ide/extensions/
├── si-asset-generator/          # ComfyUI-style node canvas
│   ├── src/browser/
│   │   ├── AssetGeneratorWidget.tsx
│   │   ├── GeneratorNode.tsx
│   │   ├── NodeLibrary.tsx
│   │   └── style/
│   │       └── asset-generator.css
│   └── package.json
├── si-creator-mode/             # 3-column Creator Mode
│   ├── src/browser/
│   │   ├── CreatorModeWidget.tsx
│   │   ├── components/
│   │   │   ├── OpenHandsPanel.tsx
│   │   │   ├── EditorPanel.tsx
│   │   │   └── GodotPanel.tsx
│   │   └── style/
│   │       └── creator-mode.css
│   └── package.json
├── si-openhands/                # OpenHands AI integration
│   ├── src/browser/
│   │   ├── OpenHandsWidget.ts
│   │   └── ...
│   └── package.json
├── si-workflow-editor/          # Visual workflow builder
├── si-agent-director/           # Agent orchestration UI
├── si-multi-model/              # Multi-model router UI
├── si-outcome-tracker/          # Progress dashboard
├── si-digital-tutor/            # AI tutor widget
├── si-bazaar/                   # Community marketplace
├── si-gassist/                  # Voice assistant
├── si-cost-analytics/           # Cost tracking
└── si-setup-wizard/             # Initial setup
```

### Proposed Unified Package Structure

```
packages/
├── ui/                          # Shared component library
│   ├── src/
│   │   ├── components/          # Base components
│   │   │   ├── button/
│   │   │   ├── input/
│   │   │   ├── dialog/
│   │   │   ├── toast/
│   │   │   └── ...
│   │   ├── layout/              # Layout components
│   │   │   ├── panel/
│   │   │   ├── grid/
│   │   │   └── flex/
│   │   ├── hooks/               # Custom hooks
│   │   │   ├── useKeyboard.ts
│   │   │   ├── useTheme.ts
│   │   │   ├── useStore.ts
│   │   │   └── useWebSocket.ts
│   │   ├── lib/                 # Utilities
│   │   │   ├── cn.ts           # clsx + tailwind-merge
│   │   │   └── focus-scope.ts
│   │   └── styles/              # Global styles
│   │       └── globals.css
│   ├── package.json
│   └── tailwind.config.js
├── state/                       # Global state management
│   ├── src/
│   │   ├── stores/
│   │   │   ├── ui.ts
│   │   │   ├── editor.ts
│   │   │   ├── workflow.ts
│   │   │   └── collaboration.ts
│   │   └── types.ts
│   └── package.json
└── config/                      # Shared configuration
    ├── tsconfig.base.json
    ├── vite.config.ts
    └── tailwind.config.ts
```

---

## Component Architecture

### Component Hierarchy

```
App (Theia Shell)
└── CreatorModeWidget
    ├── LayoutToolbar
    ├── PanelContainer
    │   ├── OpenHandsPanel
    │   │   ├── ChatTab
    │   │   ├── TerminalTab
    │   │   └── FilesTab
    │   ├── EditorPanel
    │   │   ├── MarkdownEditor
    │   │   ├── AssetGenerator
    │   │   └── NodeGraph
    │   └── GodotPanel
    │       ├── GodotToolbar
    │       ├── SceneTree
    │       ├── Viewport
    │       └── Inspector
    └── ModeIndicator
```

### Component Patterns

#### 1. Compound Components

For complex widgets like Creator Mode:

```tsx
// Usage
<CreatorMode mode="advanced">
  <CreatorMode.Toolbar />
  <CreatorMode.Panels>
    <CreatorMode.Panel position="left">
      <OpenHandsPanel />
    </CreatorMode.Panel>
    <CreatorMode.Panel position="center">
      <EditorPanel />
    </CreatorMode.Panel>
    <CreatorMode.Panel position="right">
      <GodotPanel />
    </CreatorMode.Panel>
  </CreatorMode.Panels>
</CreatorMode>
```

#### 2. Render Props

For flexible component composition:

```tsx
<NodeGraph
  nodes={nodes}
  connections={connections}
  renderNode={(node) => <CustomNode node={node} />}
  renderConnection={(conn) => <CustomConnection conn={conn} />}
/>
```

#### 3. Provider Pattern

For context and state:

```tsx
<ThemeProvider>
  <ShortcutProvider>
    <CollaborationProvider>
      <App />
    </CollaborationProvider>
  </ShortcutProvider>
</ThemeProvider>
```

---

## State Management Strategy

### State Types

| State Type | Scope | Solution | Example |
|------------|-------|----------|---------|
| **UI State** | Local | React useState | Panel visibility, toggle states |
| **Form State** | Component | React Hook Form | Asset parameters |
| **Server State** | Global | TanStack Query | Workflows, templates |
| **Shared State** | Global | Zustand | User settings, layout |
| **URL State** | Browser | URLSearchParams | Filters, view mode |

### Zustand Store Example

```typescript
// stores/ui.ts
import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';

interface UIState {
  // Theme
  theme: 'dark' | 'light';
  setTheme: (theme: 'dark' | 'light') => void;

  // Layout
  panelSizes: {
    left: string;
    center: string;
    right: string;
  };
  setPanelSize: (panel: 'left' | 'center' | 'right', size: string) => void;

  // Panels
  activePanel: 'chat' | 'terminal' | 'files' | 'editor' | 'godot';
  setActivePanel: (panel: UIState['activePanel']) => void;

  // Modal
  modalOpen: boolean;
  modalContent: React.ReactNode | null;
  openModal: (content: React.ReactNode) => void;
  closeModal: () => void;
}

export const useUIStore = create<UIState>()(
  subscribeWithSelector((set, get) => ({
    theme: 'dark',
    setTheme: (theme) => set({ theme }),

    panelSizes: { left: '25%', center: '35%', right: '40%' },
    setPanelSize: (panel, size) =>
      set((state) => ({
        panelSizes: { ...state.panelSizes, [panel]: size }
      })),

    activePanel: 'chat',
    setActivePanel: (activePanel) => set({ activePanel }),

    modalOpen: false,
    modalContent: null,
    openModal: (modalContent) => set({ modalOpen: true, modalContent }),
    closeModal: () => set({ modalOpen: false, modalContent: null }),
  }))
);
```

---

## Data Fetching Strategy

### TanStack Query Implementation

```typescript
// hooks/useWorkflows.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { workflowsAPI } from '@/lib/api/workflows';

export function useWorkflows() {
  return useQuery({
    queryKey: ['workflows'],
    queryFn: workflowsAPI.list,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}

export function useWorkflow(id: string) {
  return useQuery({
    queryKey: ['workflows', id],
    queryFn: () => workflowsAPI.get(id),
    enabled: !!id,
  });
}

export function useCreateWorkflow() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: workflowsAPI.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
    },
  });
}
```

---

## Performance Optimization

### Code Splitting

```typescript
// Lazy load heavy components
const AssetGeneratorWidget = React.lazy(
  () => import('./AssetGeneratorWidget')
);

const GodotPanel = React.lazy(
  () => import('./components/GodotPanel')
);

// Usage with Suspense
<Suspense fallback={<LoadingPanel />}>
  <AssetGeneratorWidget />
</Suspense>
```

### Virtualization

```typescript
// For large lists (nodes, files, templates)
import { useVirtualizer } from '@tanstack/react-virtual';

function NodeList({ nodes }: { nodes: Node[] }) {
  const parentRef = React.useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: nodes.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 80, // Estimated row height
    overscan: 5,
  });

  return (
    <div ref={parentRef} style={{ height: '400px', overflow: 'auto' }}>
      <div style={{ height: `${virtualizer.getTotalSize()}px` }}>
        {virtualizer.getVirtualItems().map((item) => (
          <div
            key={item.key}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: `${item.size}px`,
              transform: `translateY(${item.start}px)`,
            }}
          >
            <NodeCard node={nodes[item.index]} />
          </div>
        ))}
      </div>
    </div>
  );
}
```

### Memoization

```typescript
import { memo, useMemo, useCallback } from 'react';

// Memo expensive components
export const NodeCard = memo(function NodeCard({ node }: { node: Node }) {
  // Memo expensive calculations
  const metadata = useMemo(() => calculateMetadata(node), [node]);

  // Stable callbacks
  const handleClick = useCallback(() => {
    selectNode(node.id);
  }, [node.id]);

  return <div onClick={handleClick}>{/* ... */}</div>;
});
```

---

## Real-Time Architecture

### WebSocket Integration

```typescript
// hooks/useWebSocket.ts
import { useEffect, useRef } from 'react';

interface WebSocketMessage {
  type: 'sync' | 'presence' | 'cursor';
  data: unknown;
}

export function useWebSocket(url: string) {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    function connect() {
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('WebSocket connected');
      };

      ws.onmessage = (event) => {
        const message: WebSocketMessage = JSON.parse(event.data);
        handleMessage(message);
      };

      ws.onclose = () => {
        console.log('WebSocket disconnected, reconnecting...');
        reconnectTimeoutRef.current = setTimeout(connect, 3000);
      };

      ws.onerror = (error) => {
        console.error('WebSocket error:', error);
      };
    }

    connect();

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      wsRef.current?.close();
    };
  }, [url]);

  const send = useCallback((message: WebSocketMessage) => {
    wsRef.current?.send(JSON.stringify(message));
  }, []);

  return { send };
}
```

### Yjs CRDT Integration

```typescript
// hooks/useYjsDocument.ts
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';

export function useYjsDocument(docId: string) {
  const ydoc = new Y.Doc();

  const provider = new WebsocketProvider(
    'wss://d1.superinstance.ai/crdt',
    docId,
    ydoc,
    {
      connect: true,
    }
  );

  const yText = ydoc.getText('content');

  return {
    ydoc,
    yText,
    provider,
    isConnected: provider.wsconnected,
    users: provider.awareness.getStates(),
  };
}
```

---

## Testing Strategy

### Unit Testing (Vitest)

```typescript
// components/__tests__/Button.test.tsx
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { Button } from '../Button';

describe('Button', () => {
  it('renders children', () => {
    render(<Button>Click me</Button>);
    expect(screen.getByText('Click me')).toBeInTheDocument();
  });

  it('calls onClick when clicked', () => {
    const handleClick = vi.fn();
    render(<Button onClick={handleClick}>Click me</Button>);

    screen.getByText('Click me').click();
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('is disabled when disabled prop is true', () => {
    render(<Button disabled>Click me</Button>);
    expect(screen.getByRole('button')).toBeDisabled();
  });
});
```

### Integration Testing

```typescript
// workflows/__tests__/workflow-creation.test.tsx
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WorkflowCreator } from '../WorkflowCreator';

describe('Workflow Creation', () => {
  it('creates a new workflow', async () => {
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <WorkflowCreator />
      </QueryClientProvider>
    );

    // Fill in form
    screen.getByLabelText('Name').type('Test Workflow');
    screen.getByLabelText('Description').type('A test workflow');

    // Submit
    screen.getByRole('button', { name: 'Create' }).click();

    // Wait for success
    await waitFor(() => {
      expect(screen.getByText('Workflow created!')).toBeInTheDocument();
    });
  });
});
```

---

## Build & Bundle Strategy

### Vite Configuration

```typescript
// vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@superinstance/ui': path.resolve(__dirname, '../ui/src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'radix': ['@radix-ui/react-dialog', '@radix-ui/react-dropdown-menu'],
          'canvas': ['react-flow-renderer', 'dagre'],
        },
      },
    },
    chunkSizeWarningLimit: 500,
  },
  optimizeDeps: {
    include: ['react', 'react-dom'],
  },
});
```

---

## Migration Path

### Phase 1: Foundation (Q1 2026)

- [ ] Set up shared component package
- [ ] Migrate to Tailwind CSS
- [ ] Implement Zustand stores
- [ ] Add Radix UI components
- [ ] Set up Vitest testing

### Phase 2: Features (Q2 2026)

- [ ] Implement TanStack Query
- [ ] Add TanStack Virtual for lists
- [ ] Migrate to React Hook Form
- [ ] Add command palette
- [ ] Implement keyboard shortcuts

### Phase 3: Real-Time (Q3 2026)

- [ ] WebSocket integration
- [ ] Yjs CRDT setup
- [ ] Multiplayer cursors
- [ ] Presence indicators

---

## Appendix: Dependencies

### Required Packages

```json
{
  "dependencies": {
    "@radix-ui/react-dialog": "latest",
    "@radix-ui/react-dropdown-menu": "latest",
    "@radix-ui/react-toast": "latest",
    "@radix-ui/react-tooltip": "latest",
    "@tanstack/react-query": "latest",
    "@tanstack/react-virtual": "latest",
    "class-variance-authority": "latest",
    "clsx": "latest",
    "lucide-react": "latest",
    "react-hook-form": "latest",
    "tailwind-merge": "latest",
    "zustand": "latest"
  },
  "devDependencies": {
    "@testing-library/react": "latest",
    "@testing-library/user-event": "latest",
    "@vitejs/plugin-react": "latest",
    "autoprefixer": "latest",
    "postcss": "latest",
    "tailwindcss": "latest",
    "vitest": "latest",
    "vite": "latest"
  }
}
```

---

## Change Log

| Date | Version | Changes | Author |
|------|---------|---------|--------|
| 2026-01-11 | 1.0.0 | Initial architecture specification | Frontend Architecture Team |
