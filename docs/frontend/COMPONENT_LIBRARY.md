# SuperInstance.AI - Component Library

**Version**: 1.0.0
**Last Updated**: 2026-01-11
**Status**: Planning
**Owner**: Frontend Architecture Team

---

## Overview

The SuperInstance.AI Component Library is a collection of reusable, accessible React components built on Radix UI primitives and styled with Tailwind CSS. These components are shared across all Theia extensions and ensure UI consistency.

### Design Principles

1. **Composable**: Components work together via compound patterns
2. **Accessible**: WCAG 2.1 AA compliant by default
3. **Customizable**: Theming via CSS variables
4. **Type-Safe**: Full TypeScript support
5. **Performance**: Optimized for 60fps rendering

---

## Component Catalog

### Layout Components

#### SplitPane

Resizable panel container for Creator Mode layout.

```tsx
import { SplitPane } from '@superinstance/ui';

<SplitPane
  direction="horizontal"
  defaultSizes={[25, 50, 25]}
  minSizes={[200, 400, 200]}
>
  <SplitPane.Pane>
    <OpenHandsPanel />
  </SplitPane.Pane>
  <SplitPane.Pane>
    <EditorPanel />
  </SplitPane.Pane>
  <SplitPane.Pane>
    <GodotPanel />
  </SplitPane.Pane>
</SplitPane>
```

**Props**:

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `direction` | `'horizontal' \| 'vertical'` | `'horizontal'` | Resize direction |
| `defaultSizes` | `number[]` | - | Initial panel sizes (percentages) |
| `minSizes` | `number[]` | - | Minimum panel sizes (pixels) |
| `onResize` | `(sizes: number[]) => void` | - | Resize callback |
| `children` | `ReactNode` | - | SplitPane.Pane components |

#### Panel

Container panel with header, body, and optional footer.

```tsx
import { Panel } from '@superinstance/ui';

<Panel title="Chat" actions={<ActionButtons />}>
  <ChatMessages />
</Panel>
```

**Props**:

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `title` | `string` | - | Panel title |
| `actions` | `ReactNode` | - | Header action buttons |
| `children` | `ReactNode` | - | Panel content |
| `variant` | `'default' \| 'elevated' \| 'outlined'` | `'default'` | Visual style |
| `className` | `string` | - | Additional classes |

---

### Form Components

#### Input

Text input with validation and accessibility.

```tsx
import { Input } from '@superinstance/ui';

<Input
  label="Email"
  type="email"
  placeholder="user@example.com"
  error={errors.email}
  required
/>
```

**Props**:

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `label` | `string` | - | Input label |
| `error` | `string` | - | Error message |
| `required` | `boolean` | `false` | Required indicator |
| `disabled` | `boolean` | `false` | Disabled state |
| `leftElement` | `ReactNode` | - | Icon/element on left |
| `rightElement` | `ReactNode` | - | Icon/element on right |

#### Select

Dropdown select with keyboard navigation.

```tsx
import { Select } from '@superinstance/ui';

<Select
  value={model}
  onChange={setModel}
  options={[
    { value: 'gpt-4', label: 'GPT-4' },
    { value: 'claude', label: 'Claude' },
    { value: 'local', label: 'Local (Ollama)' },
  ]}
  placeholder="Select AI model"
/>
```

#### Switch

Toggle switch for boolean values.

```tsx
import { Switch } from '@superinstance/ui';

<Switch
  checked={enabled}
  onChange={setEnabled}
  label="Enable notifications"
/>
```

#### Slider

Range slider with value display.

```tsx
import { Slider } from '@superinstance/ui';

<Slider
  value={temperature}
  onChange={setTemperature}
  min={0}
  max={1}
  step={0.1}
  label="Temperature"
/>
```

---

### Feedback Components

#### Toast

Notification toast with auto-dismiss.

```tsx
import { toast } from '@superinstance/ui';

// Usage
toast.success('Workflow saved!');
toast.error('Failed to save', { description: error.message });
toast.info('New version available');
toast.warning('Storage almost full');

// Custom
toast({
  title: 'Custom message',
  description: 'With details',
  action: { label: 'Undo', onClick: () => {} },
});
```

#### Dialog

Modal dialog with focus trap.

```tsx
import { Dialog } from '@superinstance/ui';

<Dialog open={open} onOpenChange={setOpen}>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Confirm Delete</Dialog.Title>
      <Dialog.Description>
        This action cannot be undone.
      </Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer>
      <Dialog.Cancel>Cancel</Dialog.Cancel>
      <Dialog.Action variant="danger">Delete</Dialog.Action>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog>
```

#### Progress

Progress indicator for operations.

```tsx
import { Progress } from '@superinstance/ui';

// Determinate
<Progress value={60} max={100} />

// Indeterminate
<Progress />

// With label
<Progress value={60} label="Generating assets..." />
```

#### Skeleton

Loading placeholder with shimmer effect.

```tsx
import { Skeleton } from '@superinstance/ui';

<Skeleton className="h-4 w-full" />
<Skeleton className="h-12 w-12 rounded-full" />
<Skeleton className="h-64 w-full" />
```

---

### Navigation Components

#### Tabs

Tabbed interface with keyboard navigation.

```tsx
import { Tabs } from '@superinstance/ui';

<Tabs defaultValue="chat">
  <Tabs.List>
    <Tabs.Trigger value="chat">Chat</Tabs.Trigger>
    <Tabs.Trigger value="terminal">Terminal</Tabs.Trigger>
    <Tabs.Trigger value="files">Files</Tabs.Trigger>
  </Tabs.List>
  <Tabs.Content value="chat">
    <ChatPanel />
  </Tabs.Content>
  <Tabs.Content value="terminal">
    <TerminalPanel />
  </Tabs.Content>
  <Tabs.Content value="files">
    <FilesPanel />
  </Tabs.Content>
</Tabs>
```

#### Command Palette

Keyboard-driven command search.

```tsx
import { CommandPalette } from '@superinstance/ui';

<CommandPalette open={open} onOpenChange={setOpen}>
  <CommandPalette.Input placeholder="Type a command..." />
  <CommandPalette.List>
    <CommandPalette.Group heading="File">
      <CommandPalette.Item onSelect={() => saveFile()}>
        <IconFile />
        Save File
      </CommandPalette.Item>
    </CommandPalette.Group>
  </CommandPalette.List>
</CommandPalette>
```

---

### Data Display Components

#### Table

Accessible data table with sorting and pagination.

```tsx
import { Table } from '@superinstance/ui';

<Table
  data={workflows}
  columns={[
    { key: 'name', label: 'Name', sortable: true },
    { key: 'type', label: 'Type', filterable: true },
    { key: 'status', label: 'Status' },
  ]}
  onRowClick={(row) => navigate(`/workflows/${row.id}`)}
/>
```

#### Tree

Hierarchical tree with expand/collapse.

```tsx
import { Tree } from '@superinstance/ui';

<Tree
  data={fileTree}
  onSelect={handleSelect}
  defaultExpanded={['/src', '/assets']}
/>
```

#### Badge

Status badge with color variants.

```tsx
import { Badge } from '@superinstance/ui';

<Badge variant="success">Ready</Badge>
<Badge variant="warning">In Progress</Badge>
<Badge variant="error">Failed</Badge>
<Badge variant="info">New</Badge>
```

---

### Specialized Components

#### NodeCard

Node graph component for Asset Generator.

```tsx
import { NodeCard } from '@superinstance/ui';

<NodeCard
  node={node}
  selected={selected}
  onSelect={() => selectNode(node.id)}
  inputs={node.inputs}
  outputs={node.outputs}
/>
```

#### CodeBlock

Syntax-highlighted code display.

```tsx
import { CodeBlock } from '@superinstance/ui';

<CodeBlock
  language="typescript"
  code={sourceCode}
  showLineNumbers
/>
```

#### VirtualList

Virtualized list for large datasets.

```tsx
import { VirtualList } from '@superinstance/ui';

<VirtualList
  items={largeDataset}
  itemHeight={80}
  renderItem={(item) => <ListItem data={item} />}
/>
```

---

## Component API Patterns

### Compound Components

For complex widgets:

```tsx
<Modal>
  <Modal.Header>...</Modal.Header>
  <Modal.Body>...</Modal.Body>
  <Modal.Footer>...</Modal.Footer>
</Modal>
```

### AsChild Pattern

For Radix-style composition:

```tsx
<Dialog.Trigger asChild>
  <Button variant="primary">Open</Button>
</Dialog.Trigger>
```

### Slot Pattern

Flexible content composition:

```tsx
<Card>
  <Card.Header slot="header">
    <Card.Title>Workflow</Card.Title>
    <Card.Actions>...</Card.Actions>
  </Card.Header>
  <Card.Content>...</Card.Content>
</Card>
```

---

## Theming

### Theme Configuration

```typescript
// theme.ts
export const theme = {
  colors: {
    primary: { /* ... */ },
    slate: { /* ... */ },
  },
  borderRadius: {
    sm: '0.125rem',
    md: '0.375rem',
    lg: '0.5rem',
  },
  fontSize: {
    xs: '0.75rem',
    sm: '0.875rem',
    base: '1rem',
  },
};
```

### Custom Theme Example

```css
/* custom-theme.css */
:root {
  --si-primary-500: #3b82f6;
  --si-bg-primary: #0f172a;
  /* ... */
}
```

---

## Storybook Integration

### Component Stories

```tsx
// stories/Button.stories.tsx
import type { Meta, StoryObj } from '@storybook/react';
import { Button } from '@superinstance/ui';

const meta: Meta<typeof Button> = {
  title: 'Components/Button',
  component: Button,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof Button>;

export const Primary: Story = {
  args: {
    variant: 'primary',
    children: 'Click me',
  },
};

export const Secondary: Story = {
  args: {
    variant: 'secondary',
    children: 'Click me',
  },
};
```

---

## Migration Guide

### Migrating Existing Components

**Before (current CSS)**:

```tsx
<div className="si-button si-button-primary">
  Click me
</div>
```

**After (component library)**:

```tsx
import { Button } from '@superinstance/ui';

<Button variant="primary">Click me</Button>
```

---

## Performance Considerations

### Lazy Loading

```tsx
import { lazy } from 'react';

const HeavyComponent = lazy(() =>
  import('@superinstance/ui').then(m => ({ default: m.HeavyComponent }))
);
```

### Code Splitting

Components are automatically code-split by route/feature.

---

## Related Documentation

- [Design System](./DESIGN_SYSTEM.md) - Visual design tokens
- [Frontend Architecture](./FRONTEND_ARCHITECTURE.md) - Architecture patterns
- [Accessibility Statement](./ACCESSIBILITY_STATEMENT.md) - A11y guidelines

---

## Change Log

| Date | Version | Changes | Author |
|------|---------|---------|--------|
| 2026-01-11 | 1.0.0 | Initial component library specification | Frontend Architecture Team |
