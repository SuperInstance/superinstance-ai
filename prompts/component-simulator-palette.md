# Build Component: Palette Widget (Stage 1)

## Goal
Create a drag-and-drop palette of electronic components (servo, capacitor, etc.)

## Files
- `extensions/si-simulator/src/browser/palette-widget.tsx`
- `extensions/si-simulator/src/browser/palette-commands.ts`

## Specification

### PaletteWidget
```typescript
interface PaletteWidgetProps {
  onDrop: (component: ComponentType) => void;
  filter?: string; // Filter by component.category
}

// Renders a grid of draggable component cards
// Each card:
// - Icon (from @phosphor-icons/react)
// - Name (e.g., "Servo MG90s")
// - Category badge (e.g., "Actuator")
// - Draggable: onDragStart → setData('component', type)