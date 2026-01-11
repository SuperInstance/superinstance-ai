# SuperInstance.AI - Design System

**Version**: 1.0.0
**Last Updated**: 2026-01-11
**Status**: Active
**Owner**: Frontend Architecture Team

---

## Overview

The SuperInstance.AI Design System is a comprehensive set of guidelines, components, and tools that ensure consistency across all products. It is built on modern best practices from Linear, Vercel, and Radix UI.

### Design Principles

1. **Progressive Disclosure**: Show complexity only when needed (BEGINNER/INTERMEDIATE/ADVANCED modes)
2. **Keyboard First**: Every feature must be accessible via keyboard
3. **Accessibility Native**: WCAG 2.1 AA compliance by default
4. **Performance First**: 60fps animations, < 100ms interaction response
5. **Dark Mode Primary**: Design for dark mode first, light mode secondary

---

## Design Tokens

### Colors

#### Base Colors (Dark Mode)

```css
/* Primary - Blue for actions, links, primary buttons */
--si-primary-50:  #eff6ff;
--si-primary-100: #dbeafe;
--si-primary-200: #bfdbfe;
--si-primary-300: #93c5fd;
--si-primary-400: #60a5fa;
--si-primary-500: #3b82f6;  /* Default */
--si-primary-600: #2563eb;
--si-primary-700: #1d4ed8;
--si-primary-800: #1e40af;
--si-primary-900: #1e3a8a;

/* Secondary - Slate for neutrals */
--si-slate-50:  #f8fafc;
--si-slate-100: #f1f5f9;
--si-slate-200: #e2e8f0;
--si-slate-300: #cbd5e1;
--si-slate-400: #94a3b8;
--si-slate-500: #64748b;  /* Default */
--si-slate-600: #475569;
--si-slate-700: #334155;
--si-slate-800: #1e293b;
--si-slate-900: #0f172a;

/* Semantic Colors */
--si-bg-primary:   #0f172a;   /* Main background */
--si-bg-secondary: #1e293b;   /* Panel background */
--si-bg-tertiary:  #334155;   /* Input background */
--si-bg-hover:     #1e293b;   /* Hover state */
--si-bg-active:    #2563eb;   /* Active/selected */

--si-border-subtle: #334155;  /* Subtle borders */
--si-border-default: #475569; /* Default borders */
--si-border-strong:  #64748b; /* Emphasized borders */

--si-text-primary:   #f1f5f9; /* High emphasis */
--si-text-secondary: #94a3b8; /* Medium emphasis */
--si-text-muted:     #64748b; /* Low emphasis */
--si-text-disabled:  #475569; /* Disabled */

/* Functional Colors */
--si-success: #10b981;
--si-success-light: #d1fae5;
--si-warning: #f59e0b;
--si-warning-light: #fef3c7;
--si-danger:  #ef4444;
--si-danger-light:  #fee2e2;
--si-info:    #06b6d4;
--si-info-light:   #cffafe;

/* AI Accent - Purple for AI-related elements */
--si-ai-primary:   #8b5cf6;
--si-ai-secondary: #a78bfa;
--si-ai-muted:     #c4b5fd;
```

#### Light Mode Overrides

```css
[data-theme="light"] {
  --si-bg-primary:   #ffffff;
  --si-bg-secondary: #f8fafc;
  --si-bg-tertiary:  #f1f5f9;
  --si-bg-hover:     #f1f5f9;
  --si-bg-active:    #3b82f6;

  --si-border-subtle: #e2e8f0;
  --si-border-default: #cbd5e1;
  --si-border-strong:  #94a3b8;

  --si-text-primary:   #0f172a;
  --si-text-secondary: #475569;
  --si-text-muted:     #94a3b8;
  --si-text-disabled:  #cbd5e1;
}
```

### Typography

#### Font Families

```css
--font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
             "Helvetica Neue", Arial, sans-serif;
--font-mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas,
             "Liberation Mono", monospace;
--font-display: "Inter", system-ui, sans-serif;
```

#### Type Scale

```css
/* Font Sizes (rem units) */
--text-xs:   0.75rem;   /* 12px */
--text-sm:   0.875rem;  /* 14px */
--text-base: 1rem;      /* 16px */
--text-lg:   1.125rem;  /* 18px */
--text-xl:   1.25rem;   /* 20px */
--text-2xl:  1.5rem;    /* 24px */
--text-3xl:  1.875rem;  /* 30px */
--text-4xl:  2.25rem;   /* 36px */

/* Font Weights */
--font-light: 300;
--font-normal: 400;
--font-medium: 500;
--font-semibold: 600;
--font-bold: 700;

/* Line Heights */
--leading-tight: 1.25;
--leading-snug: 1.375;
--leading-normal: 1.5;
--leading-relaxed: 1.625;
--leading-loose: 2;
```

#### Typography Component Classes

| Class | Size | Weight | Usage |
|-------|------|--------|-------|
| `si-h1` | 2.25rem | 700 | Page titles |
| `si-h2` | 1.875rem | 600 | Section headers |
| `si-h3` | 1.5rem | 600 | Subsection headers |
| `si-h4` | 1.25rem | 500 | Component headers |
| `si-body` | 1rem | 400 | Body text |
| `si-body-sm` | 0.875rem | 400 | Secondary text |
| `si-caption` | 0.75rem | 500 | Captions, labels |

### Spacing

```css
/* Spacing Scale (4px base unit) */
--space-0:   0;
--space-1:   0.25rem;  /* 4px */
--space-2:   0.5rem;   /* 8px */
--space-3:   0.75rem;  /* 12px */
--space-4:   1rem;     /* 16px */
--space-5:   1.25rem;  /* 20px */
--space-6:   1.5rem;   /* 24px */
--space-8:   2rem;     /* 32px */
--space-10:  2.5rem;   /* 40px */
--space-12:  3rem;     /* 48px */
--space-16:  4rem;     /* 64px */
--space-20:  5rem;     /* 80px */
--space-24:  6rem;     /* 96px */
```

### Border Radius

```css
--radius-none: 0;
--radius-sm:   0.125rem;  /* 2px */
--radius-base: 0.25rem;   /* 4px */
--radius-md:   0.375rem;  /* 6px */
--radius-lg:   0.5rem;    /* 8px */
--radius-xl:   0.75rem;   /* 12px */
--radius-2xl:  1rem;      /* 16px */
--radius-full: 9999px;
```

### Shadows

```css
--shadow-xs:   0 1px 2px rgba(0, 0, 0, 0.05);
--shadow-sm:   0 1px 3px rgba(0, 0, 0, 0.1), 0 1px 2px rgba(0, 0, 0, 0.06);
--shadow-base: 0 4px 6px rgba(0, 0, 0, 0.1), 0 2px 4px rgba(0, 0, 0, 0.06);
--shadow-md:   0 10px 15px rgba(0, 0, 0, 0.1), 0 4px 6px rgba(0, 0, 0, 0.05);
--shadow-lg:   0 20px 25px rgba(0, 0, 0, 0.1), 0 10px 10px rgba(0, 0, 0, 0.04);
--shadow-xl:   0 25px 50px rgba(0, 0, 0, 0.25);

/* Inner shadows for inputs */
--shadow-inner: inset 0 2px 4px rgba(0, 0, 0, 0.06);
```

### Z-Index Scale

```css
--z-dropdown:    1000;
--z-sticky:      1020;
--z-fixed:       1030;
--z-modal-backdrop: 1040;
--z-modal:       1050;
--z-popover:     1060;
--z-tooltip:     1070;
```

### Transitions

```css
--transition-fast:   150ms cubic-bezier(0.4, 0, 0.2, 1);
--transition-base:   200ms cubic-bezier(0.4, 0, 0.2, 1);
--transition-slow:   300ms cubic-bezier(0.4, 0, 0.2, 1);

/* Easing functions */
--ease-out: cubic-bezier(0, 0, 0.2, 1);
--ease-in: cubic-bezier(0.4, 0, 1, 1);
--ease-in-out: cubic-bezier(0.4, 0, 0.2, 1);
```

---

## Component Specification

### Button

**Purpose**: Primary action trigger
**Accessibility**: WCAG 2.1 AA compliant, keyboard accessible

**Variants**:

| Variant | Background | Text | Border | Usage |
|---------|------------|------|--------|-------|
| `primary` | `--si-bg-active` | white | none | Primary actions |
| `secondary` | `--si-bg-tertiary` | `--si-text-primary` | `--si-border-default` | Secondary actions |
| `ghost` | transparent | `--si-text-primary` | none | Tertiary actions |
| `danger` | `--si-danger` | white | none | Destructive actions |

**Sizes**:

| Size | Padding | Font Size | Icon Size |
|------|---------|-----------|-----------|
| `sm` | 0.375rem 0.75rem | 0.75rem | 0.875rem |
| `md` | 0.5rem 1rem | 0.875rem | 1rem |
| `lg` | 0.625rem 1.25rem | 1rem | 1.125rem |

**States**:

```css
.si-button {
  /* Base styles */
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  border-radius: var(--radius-md);
  font-weight: var(--font-medium);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.si-button:hover {
  filter: brightness(1.1);
}

.si-button:active {
  transform: scale(0.98);
}

.si-button:focus-visible {
  outline: 2px solid var(--si-primary-500);
  outline-offset: 2px;
}

.si-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  pointer-events: none;
}
```

### Input

**Purpose**: Text/data entry
**Accessibility**: Labeled by default, error states announced

**Variants**:

| Variant | Border | Background | Focus |
|---------|--------|------------|-------|
| `default` | `--si-border-default` | `--si-bg-tertiary` | `--si-primary-500` |
| `error` | `--si-danger` | `--si-bg-tertiary` | `--si-danger` |
| `success` | `--si-success` | `--si-bg-tertiary` | `--si-success` |

**States**:

```css
.si-input {
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--si-border-default);
  border-radius: var(--radius-md);
  background: var(--si-bg-tertiary);
  color: var(--si-text-primary);
  font-size: var(--text-sm);
  transition: all var(--transition-fast);
}

.si-input:focus {
  outline: none;
  border-color: var(--si-primary-500);
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.si-input:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.si-input[aria-invalid="true"] {
  border-color: var(--si-danger);
}
```

### Card

**Purpose**: Content container with visual hierarchy
**Accessibility**: Landmark role when appropriate

**Variants**:

| Variant | Background | Border | Shadow |
|---------|------------|--------|--------|
| `default` | `--si-bg-secondary` | `--si-border-subtle` | `--shadow-sm` |
| `elevated` | `--si-bg-secondary` | `--si-border-subtle` | `--shadow-md` |
| `outlined` | `--si-bg-secondary` | `--si-border-default` | none |

```css
.si-card {
  background: var(--si-bg-secondary);
  border: 1px solid var(--si-border-subtle);
  border-radius: var(--radius-lg);
  padding: var(--space-6);
  box-shadow: var(--shadow-sm);
}

.si-card-header {
  padding-bottom: var(--space-4);
  border-bottom: 1px solid var(--si-border-subtle);
  margin-bottom: var(--space-4);
}

.si-card-title {
  font-size: var(--text-lg);
  font-weight: var(--font-semibold);
  color: var(--si-text-primary);
}

.si-card-body {
  color: var(--si-text-secondary);
}
```

### Dialog/Modal

**Purpose**: Focused user interactions
**Accessibility**: Focus trap, ESC to close, aria-modal

```css
.si-dialog-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.7);
  z-index: var(--z-modal-backdrop);
  animation: fadeIn 150ms var(--ease-out);
}

.si-dialog-content {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: var(--si-bg-secondary);
  border: 1px solid var(--si-border-default);
  border-radius: var(--radius-xl);
  padding: var(--space-6);
  box-shadow: var(--shadow-xl);
  z-index: var(--z-modal);
  max-width: min(500px, 90vw);
  width: 100%;
  animation: slideIn 150ms var(--ease-out);
}

.si-dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--space-4);
}

.si-dialog-title {
  font-size: var(--text-xl);
  font-weight: var(--font-semibold);
}

.si-dialog-close {
  background: transparent;
  border: none;
  color: var(--si-text-muted);
  cursor: pointer;
  padding: var(--space-1);
  border-radius: var(--radius-md);
}

.si-dialog-close:hover {
  background: var(--si-bg-hover);
}
```

### Tooltip

**Purpose**: Contextual help
**Accessibility**: Keyboard hover, aria-describedby

```css
.si-tooltip {
  position: absolute;
  background: var(--si-slate-800);
  color: var(--si-text-primary);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md);
  font-size: var(--text-xs);
  white-space: nowrap;
  z-index: var(--z-tooltip);
  pointer-events: none;
}

.si-tooltip::before {
  content: '';
  position: absolute;
  border: 6px solid transparent;
}

.si-tooltip[data-position="top"]::before {
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  border-top-color: var(--si-slate-800);
}
```

### Toast/Notification

**Purpose**: Non-intrusive feedback
**Accessibility**: Live region, role="status"

**Variants**:

| Variant | Background | Icon | Auto-dismiss |
|---------|------------|------|--------------|
| `info` | `--si-bg-secondary` + `--si-info` border | info-circle | 5s |
| `success` | `--si-bg-secondary` + `--si-success` border | check-circle | 3s |
| `warning` | `--si-bg-secondary` + `--si-warning` border | warning | 5s |
| `error` | `--si-bg-secondary` + `--si-danger` border | error-circle | manual |

```css
.si-toast {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-4);
  background: var(--si-bg-secondary);
  border-left: 4px solid;
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-lg);
  min-width: 300px;
  animation: slideInRight 300ms var(--ease-out);
}

.si-toast--info { border-color: var(--si-info); }
.si-toast--success { border-color: var(--si-success); }
.si-toast--warning { border-color: var(--si-warning); }
.si-toast--error { border-color: var(--si-danger); }
```

### Skeleton Loading

**Purpose**: Perceived performance improvement
**Accessibility**: aria-busy, role="status"

```css
.si-skeleton {
  background: linear-gradient(
    90deg,
    var(--si-bg-tertiary) 25%,
    var(--si-bg-hover) 50%,
    var(--si-bg-tertiary) 75%
  );
  background-size: 200% 100%;
  border-radius: var(--radius-md);
  animation: skeleton-loading 1.5s ease-in-out infinite;
}

@keyframes skeleton-loading {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
```

---

## Layout System

### Container

```css
.si-container {
  width: 100%;
  max-width: 1280px;
  margin: 0 auto;
  padding: 0 var(--space-4);
}

.si-container--narrow {
  max-width: 768px;
}

.si-container--wide {
  max-width: 1536px;
}
```

### Grid

```css
.si-grid {
  display: grid;
  gap: var(--space-4);
}

.si-grid--cols-2 { grid-template-columns: repeat(2, 1fr); }
.si-grid--cols-3 { grid-template-columns: repeat(3, 1fr); }
.si-grid--cols-4 { grid-template-columns: repeat(4, 1fr); }

.si-grid--gap-sm { gap: var(--space-2); }
.si-grid--gap-md { gap: var(--space-4); }
.si-grid--gap-lg { gap: var(--space-6); }
```

### Flex

```css
.si-flex {
  display: flex;
}

.si-flex--row { flex-direction: row; }
.si-flex--col { flex-direction: column; }

.si-flex--items-center { align-items: center; }
.si-flex--items-start { align-items: flex-start; }
.si-flex--items-end { align-items: flex-end; }

.si-flex--justify-between { justify-content: space-between; }
.si-flex--justify-center { justify-content: center; }
.si-flex--justify-end { justify-content: flex-end; }

.si-flex--gap-sm { gap: var(--space-2); }
.si-flex--gap-md { gap: var(--space-4); }
.si-flex--gap-lg { gap: var(--space-6); }
```

---

## Iconography

### Icon Set

We use [Lucide React](https://lucide.dev/) for consistent, accessible icons.

**Usage**:

```tsx
import { IconName } from 'lucide-react';

<IconName className="si-icon" size={16} />
```

**Icon Sizes**:

| Size | Pixels | Usage |
|------|--------|-------|
| `xs` | 12px | Tiny indicators |
| `sm` | 16px | Inline with text |
| `md` | 20px | Buttons, list items |
| `lg` | 24px | Section headers |
| `xl` | 32px | Hero icons |

### Custom Icons

For game dev specific icons, we extend with custom SVGs:

- `si-godot`: Godot engine icon
- `si-node-graph`: Node graph visualization
- `si-asset-generator`: Asset generation
- `si-character`: Character/AI icons

---

## Animation Library

### Standard Animations

```css
/* Fade */
@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes fadeOut {
  from { opacity: 1; }
  to { opacity: 0; }
}

/* Slide */
@keyframes slideInUp {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes slideInRight {
  from {
    opacity: 0;
    transform: translateX(100%);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

/* Scale */
@keyframes scaleIn {
  from {
    opacity: 0;
    transform: scale(0.95);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

/* Spin */
@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
```

### Reduced Motion Support

```css
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

---

## Accessibility Standards

### Color Contrast

All text must meet WCAG 2.1 AA standards:

- **Normal text**: 4.5:1 contrast ratio
- **Large text**: 3:1 contrast ratio
- **UI components**: 3:1 contrast ratio

### Focus States

All interactive elements must have visible focus indicators:

```css
*:focus-visible {
  outline: 2px solid var(--si-primary-500);
  outline-offset: 2px;
}

/* Remove default outline for mouse users */
*:focus:not(:focus-visible) {
  outline: none;
}
```

### Screen Reader Support

```tsx
// Proper semantic HTML
<button aria-label="Close dialog" aria-describedby="dialog-description">
  <IconX aria-hidden="true" />
</button>

// Live regions for dynamic content
<div role="status" aria-live="polite" aria-atomic="true">
  {statusMessage}
</div>
```

### Keyboard Navigation

- Tab: Navigate forward
- Shift+Tab: Navigate backward
- Enter/Space: Activate buttons
- Escape: Close modals/dropdowns
- Arrow keys: Navigate lists/menus

---

## Migration Guide

### From Current CSS to Design System

**Before**:

```css
.my-button {
  background-color: #3b82f6;
  color: white;
  padding: 8px 16px;
  border-radius: 6px;
}
```

**After**:

```tsx
import { Button } from '@superinstance/ui';

<Button variant="primary" size="md">
  Click me
</Button>
```

---

## Resources

### Related Documentation

- [Component Library](./COMPONENT_LIBRARY.md)
- [Frontend Architecture](./FRONTEND_ARCHITECTURE.md)
- [Accessibility Statement](./ACCESSIBILITY_STATEMENT.md)

### External References

- [Radix UI Primitives](https://www.radix-ui.com/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Lucide Icons](https://lucide.dev/)
- [Linear Design System](https://linear.app/design)
- [Vercel Design](https://vercel.com/design)

---

## Change Log

| Date | Version | Changes | Author |
|------|---------|---------|--------|
| 2026-01-11 | 1.0.0 | Initial design system specification | Frontend Architecture Team |
