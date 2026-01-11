# Accessibility Guide

SuperInstance.AI is committed to making our platform accessible to everyone. This guide covers accessibility features and how to use them.

---

## WCAG 2.1 Compliance

SuperInstance.AI aims to meet **WCAG 2.1 Level AA** standards across all products.

| WCAG Principle | Status | Notes |
|---------------|--------|-------|
| Perceivable | ✅ AA | Text alternatives, captions, adaptable content |
| Operable | ✅ AA | Keyboard accessible, no seizures, navigable |
| Understandable | ✅ AA | Readable, predictable, input assistance |
| Robust | ✅ AA | Compatible with assistive technologies |

---

## Screen Reader Support

### Supported Screen Readers

| Screen Reader | Platform | Compatibility |
|---------------|----------|----------------|
| NVDA | Windows | ✅ Full support |
| JAWS | Windows | ✅ Full support |
| VoiceOver | macOS/iOS | ✅ Full support |
| TalkBack | Android | ✅ Full support |
| Narrator | Windows | ✅ Basic support |

### Enabling Screen Reader Mode

**Automatic Detection:**
SuperInstance.AI automatically detects most screen readers and enables optimized mode.

**Manual Enable:**
1. Open Settings (`Ctrl/Cmd + ,`)
2. Navigate to **Accessibility**
3. Enable "Screen Reader Mode"
4. Click "Apply"

### Screen Reader Features

| Feature | Description |
|---------|-------------|
| **Semantic Labels** | All UI elements have meaningful labels |
| **Live Regions** | Dynamic updates are announced |
| **Navigation** | Logical tab order and landmarks |
| **State Announcements** | Toggle states, progress, errors announced |
| **List Announcements** "List of X items" for list/role containers |

### Screen Reader Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl/Cmd + Alt + A` | Enable screen reader mode |
| `Ctrl/Cmd + Alt + S` | Announce current selection |
| `Ctrl/Cmd + Alt + H` | Announce help for current item |
| `Ctrl/Cmd + Alt + K` | Announce available shortcuts |
| `Ctrl/Cmd + Alt + R` | Read from current position |

---

## Keyboard Navigation

### Keyboard Accessibility

All SuperInstance.AI features are fully accessible via keyboard.

### Default Tab Order

The standard tab order follows the visual layout:

```
┌─────────────────────────────────────────────────────────────┐
│  [1] Logo → [2] Search → [3] Profile → [4] Main Menu       │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  [5] Sidebar → [6] Main Content → [7] Right Panel          │
│                                                             │
│  [8] Status Bar → [9] Help Button                          │
└─────────────────────────────────────────────────────────────┘
```

### Keyboard Navigation Patterns

| Pattern | Keys | Description |
|---------|------|-------------|
| **Move Forward** | `Tab` | Move to next focusable element |
| **Move Backward** | `Shift + Tab` | Move to previous element |
| **Activate** | `Enter` or `Space` | Activate focused element |
| **Escape** | `Esc` | Close modal/dropdown, exit mode |
| **Context Menu** | `Menu` or `Shift + F10` | Open context menu |
| **Arrow Keys** | `↑ ↓ ← →` | Navigate within components |

### Component-Specific Navigation

#### Lists and Grids

| Keys | Action |
|------|--------|
| `↑ / ↓` | Move up/down in list |
| `Home` | Jump to first item |
| `End` | Jump to last item |
| `Ctrl/Cmd + Home` | Jump to top of page |
| `Ctrl/Cmd + End` | Jump to bottom of page |
| `Ctrl/Cmd + A` | Select all items |

#### Trees (Hierarchical Lists)

| Keys | Action |
|------|--------|
| `←` | Collapse node or move to parent |
| `→` | Expand node or move to first child |
| `Home` | Jump to first visible node |
| `End` | Jump to last visible node |
| `*` | Expand all siblings |
| `-` | Collapse current node |

#### Tabs

| Keys | Action |
|------|--------|
| `← / →` | Move to previous/next tab |
| `Home` | Jump to first tab |
| `End` | Jump to last tab |
| `Enter` or `Space` | Activate tab |

#### Modals and Dialogs

| Keys | Action |
|------|--------|
| `Tab` | Move within modal (trapped focus) |
| `Esc` | Close modal |
| `Enter` | Confirm primary action |

---

## Visual Accessibility

### High Contrast Mode

Enable high contrast for better visibility:

**Keyboard:** `Ctrl/Cmd + Alt + H`

**Or via Settings:**
1. Open Settings
2. Navigate to **Accessibility** → **Visual**
3. Enable "High Contrast Mode"

### Color Blindness Support

Built-in color modes for different types of color blindness:

| Mode | Best For |
|------|----------|
| **Protanopia** (Red-weak) | Red color blindness |
| **Deuteranopia** (Green-weak) | Green color blindness |
| **Tritanopia** (Blue-weak) | Blue color blindness |
| **Monochromacy** | Complete color blindness |

**Enable via Settings:**
1. Open Settings
2. Navigate to **Accessibility** → **Visual**
3. Select color mode from dropdown

### Font Sizing

Adjust text size independently of browser zoom:

| Option | Scale |
|--------|-------|
| Small | 90% |
| Normal (default) | 100% |
| Large | 120% |
| Extra Large | 150% |

**Enable via Settings:**
1. Open Settings
2. Navigate to **Accessibility** → **Visual**
3. Select font size

### Text Spacing

Adjust line and letter spacing:

```
Line Height: 1.5 (default), 1.75, 2.0
Letter Spacing: Normal, Wide, Extra Wide
Word Spacing: Normal, Wide, Extra Wide
```

**Enable via Settings:**
1. Open Settings
2. Navigate to **Accessibility** → **Visual**
3. Adjust spacing sliders

---

## Dark/Light Mode

### Toggling Themes

**Keyboard:** `Ctrl/Cmd + Alt + D`

**Or via Settings:**
1. Open Settings
2. Navigate to **Appearance**
3. Select "Light" or "Dark"

### System Theme Sync

Automatically match your system theme:

1. Open Settings
2. Navigate to **Appearance**
3. Enable "Sync with system"

---

## Focus Indicators

All interactive elements have visible focus indicators:

**Default Focus:** 2px blue outline

**Customize via Settings:**
1. Open Settings
2. Navigate to **Accessibility** → **Visual**
3. Adjust:
   - Focus indicator thickness (1-4px)
   - Focus color
   - Always show focus vs. show on keyboard navigation only

---

## Reduced Motion

### Animations and Transitions

For users who prefer reduced motion:

**Enable via:**
1. Open Settings
2. Navigate to **Accessibility** → **Motion**
3. Enable "Reduced Motion"

This disables or simplifies:
- Page transitions
- Hover animations
- Loading spinners
- Auto-playing videos

### Respect System Preference

SuperInstance.AI respects your OS reduced motion preference:
- **Windows**: Settings → Ease of Access → Display → Show animations
- **macOS**: System Preferences → Accessibility → Display → Reduce motion
- **Linux**: Depends on desktop environment

---

## Audio Accessibility

### Visual Alternatives to Audio

| Audio Feature | Visual Alternative |
|---------------|-------------------|
| Error sounds | Red border, shake animation |
| Success sounds | Green checkmark, toast notification |
| Progress sounds | Progress bar with percentage |
| AI speech | Text transcript in chat panel |

### Captioning

All video content includes captions:
- Auto-generated captions for AI speech
- Manual captions for tutorial videos
- Toggle captions with `C` key

### Volume Controls

| Control | Action |
|---------|--------|
| `Ctrl/Cmd + Up` | Increase volume |
| `Ctrl/Cmd + Down` | Decrease volume |
| `Ctrl/Cmd + M` | Mute/unmute |

---

## Cognitive Accessibility

### Reading Assistance

| Feature | Description |
|---------|-------------|
| **Simple Language Mode** | Simplify UI text (Settings → Accessibility → Language) |
| **Consistent Navigation** | Same layout across all products |
| **Predictable Paths** | Clear workflow steps |
| **Undo on All Actions** | No destructive actions without confirmation |

### Focus Mode

Minimize distractions:

**Enable:** `Ctrl/Cmd + Shift + F`

This hides:
- Non-essential panels
- Notifications
- Background elements

### Timeout Controls

Extended timeouts for sensitive operations:

| Operation | Default Timeout | Extended Timeout |
|-----------|-----------------|------------------|
| Session | 30 minutes | 4 hours |
| Auto-save | 30 seconds | 5 minutes |
| Inactivity warning | 25 minutes | 3.5 hours |

**Enable extended timeouts in Settings.**

---

## Input Flexibility

### Mouse Alternatives

| Input Method | Support |
|--------------|---------|
| Keyboard | ✅ Full support |
| Touch | ✅ Optimized for tablets |
| Voice | ✅ Via G-Assist extension |
| Eye Tracking | 🔄 In development |

### Voice Commands

Via the G-Assist extension:

| Command | Action |
|---------|--------|
| "New file" | Create new file |
| "Save" | Save current work |
| "Open [name]" | Open file/app |
| "Go back" | Navigate back |
| "Help" | Open help |

---

## Custom Accessibility Profile

Create a personalized accessibility profile:

1. Open Settings
2. Navigate to **Accessibility**
3. Adjust all preferences to your needs
4. Click "Save Profile"
5. Name your profile

Your profile syncs across devices and sessions.

---

## Browser Accessibility

### Recommended Browsers

| Browser | Accessibility Score | Notes |
|---------|---------------------|-------|
| Firefox | ⭐⭐⭐⭐⭐ | Best screen reader support |
| Chrome | ⭐⭐⭐⭐ | Good overall support |
| Safari | ⭐⭐⭐⭐ | Best on macOS |
| Edge | ⭐⭐⭐⭐ | Similar to Chrome |

### Browser Zoom

SuperInstance.AI supports up to 400% browser zoom:

| Zoom Level | Use Case |
|------------|----------|
| 100% | Default |
| 150% | Moderate vision needs |
| 200% | Significant magnification |
| 400% | Maximum supported |

---

## Testing Your Accessibility Setup

### Built-In Accessibility Check

Run an accessibility audit:

1. Open Settings
2. Navigate to **Accessibility**
3. Click "Test Accessibility"
4. Review the report

The test checks:
- Screen reader compatibility
- Keyboard navigation
- Color contrast ratios
- Focus indicators
- ARIA labels and roles

---

## Getting Accessibility Help

### Dedicated Support

For accessibility-specific questions:
- **Email**: [a11y@superinstance.ai](mailto:a11y@superinstance.ai)
- **Priority Response**: Within 12 hours
- **Accessibility Office Hours**: Thursdays, 2pm PST

### Reporting Accessibility Issues

Help us improve by reporting issues:

1. Use the keyboard shortcut: `Ctrl/Cmd + Alt + R`
2. Or email: [a11y@superinstance.ai](mailto:a11y@superinstance.ai)
3. Include:
   - Assistive technology used
   - Steps to reproduce
   - Expected behavior
   - Actual behavior

### Community Accessibility Channel

Join our accessibility discussions:
- **Discord**: #accessibility channel
- **GitHub**: [Accessibility issues tag](https://github.com/SuperInstance/superinstance.ai/labels/accessibility)

---

## Accessibility Roadmap

Upcoming accessibility improvements:

| Feature | Status | Timeline |
|---------|--------|----------|
| Eye tracking support | In development | Q2 2026 |
| Enhanced voice commands | In development | Q1 2026 |
| Braille display support | Planned | Q3 2026 |
| WCAG 2.2 compliance | Planned | Q4 2026 |
| More language translations | Ongoing | Continuous |

---

## Resources

### External Resources

- [WCAG 2.1 Overview](https://www.w3.org/WAI/WCAG21/quickref/)
- [ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/)
- [WebAIM Accessibility Resources](https://webaim.org/)

### Internal Resources

- [Keyboard Shortcuts](../reference/keyboard-shortcuts.md)
- [Screen Reader Guide](screen-readers.md)
- [Developer Accessibility](../developers/accessibility.md)

---

**Last Updated:** January 11, 2026
**Accessibility Statement:** [superinstance.ai/accessibility](https://superinstance.ai/accessibility)

**Our Commitment:** We believe in creating technology that empowers everyone. If you face barriers using SuperInstance.AI, please let us know so we can improve.
