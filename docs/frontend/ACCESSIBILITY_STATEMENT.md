# SuperInstance.AI - Accessibility Statement

**Version**: 1.0.0
**Last Updated**: 2026-01-11
**Status**: Active Commitment
**Compliance Target**: WCAG 2.1 AA

---

## Our Commitment

SuperInstance.AI is committed to ensuring digital accessibility for all users, including those with disabilities. We believe that a great developer tool should be usable by everyone, regardless of their abilities or the assistive technologies they use.

### Accessibility Vision

> **"Accessibility is not a feature, it's a fundamental aspect of our product quality."**

We aim to exceed WCAG 2.1 AA standards and provide an inclusive experience for:

- Users with visual impairments (blindness, low vision, color blindness)
- Users with motor impairments (limited mobility, repetitive stress injuries)
- Users with cognitive impairments (ADHD, dyslexia, autism)
- Users who are deaf or hard of hearing
- Users who prefer keyboard navigation over mouse
- Users using screen readers, magnifiers, or other assistive technologies

---

## Current Status

### Compliance Level

| Standard | Target | Current | Gap |
|----------|--------|---------|-----|
| **WCAG 2.1 Level A** | 100% | ~65% | 35% |
| **WCAG 2.1 Level AA** | 100% | ~45% | 55% |
| **WCAG 2.1 Level AAA** | Best Effort | ~15% | 85% |

### Known Accessibility Issues

| Issue | Severity | Impact | Target Fix |
|-------|----------|--------|------------|
| Missing ARIA labels on buttons | High | Screen reader users | Q1 2026 |
| No keyboard navigation for node graph | Critical | Keyboard-only users | Q1 2026 |
| Poor color contrast in some areas | Medium | Low vision users | Q1 2026 |
| Focus indicators not visible | High | Keyboard users | Q1 2026 |
| No skip links | Medium | Keyboard users | Q1 2026 |
| Missing alt text on icons | High | Screen reader users | Q1 2026 |
| Modal focus not trapped | High | Screen reader users | Q1 2026 |
| No error announcements | Medium | Screen reader users | Q2 2026 |

---

## Accessibility Features

### Currently Implemented

- [x] Basic keyboard navigation (Tab, Enter, Escape)
- [x] High contrast dark mode
- [x] Resizable text (browser zoom to 200%)
- [x] Semantic HTML structure
- [x] Focus management in modals (partial)

### Planned (Q1 2026)

- [ ] Complete ARIA label coverage
- [ ] Full keyboard shortcuts
- [ ] Visible focus indicators
- [ ] Skip navigation links
- [ ] Screen reader testing
- [ ] Color contrast validation
- [ ] Error boundary announcements
- [ ] Live regions for dynamic content

### Planned (Q2 2026)

- [ ] Customizable keyboard shortcuts
- [ ] Voice commands
- [ ] Reduced motion mode
- [ ] High contrast mode
- [ ] Text spacing customization
- [ ] Dyslexia-friendly font option

---

## WCAG 2.1 AA Compliance Checklist

### Perceivable

| Guideline | Success Criterion | Status | Notes |
|-----------|------------------|--------|-------|
| **1.1 Text Alternatives** | 1.1.1 Non-text Content | Partial | Some images lack alt text |
| **1.2 Time-Based Media** | 1.2.1 Audio-only & Video-only | N/A | No video content currently |
| **1.3 Adaptable** | 1.3.1 Info and Relationships | Partial | Needs proper heading hierarchy |
| **1.3 Adaptable** | 1.3.2 Meaningful Sequence | Good | Logical reading order |
| **1.3 Adaptable** | 1.3.3 Sensory Characteristics | Good | Not dependent on color alone |
| **1.4 Distinguishable** | 1.4.1 Use of Color | Partial | Some color-only indicators |
| **1.4 Distinguishable** | 1.4.2 Audio Control | N/A | No auto-playing audio |
| **1.4 Distinguishable** | 1.4.3 Contrast (Minimum) | Partial | Some text below 4.5:1 |
| **1.4 Distinguishable** | 1.4.4 Resize Text | Good | 200% zoom works |
| **1.4 Distinguishable** | 1.4.5 Images of Text | Good | No text in images |
| **1.4 Distinguishable** | 1.4.10 Reflow | Good | Responsive at 320px |
| **1.4 Distinguishable** | 1.4.11 Contrast (Enhanced) | Poor | Not targeting AAA |
| **1.4 Distinguishable** | 1.4.12 Text Spacing | Poor | Not customizable |

### Operable

| Guideline | Success Criterion | Status | Notes |
|-----------|------------------|--------|-------|
| **2.1 Keyboard Accessible** | 2.1.1 Keyboard | Partial | Some features keyboard-only |
| **2.1 Keyboard Accessible** | 2.1.2 No Keyboard Trap | Good | No known traps |
| **2.1 Keyboard Accessible** | 2.1.4 Character Key Shortcuts | Planned | Need customization |
| **2.2 Enough Time** | 2.2.1 Timing Adjustable | Good | No time limits |
| **2.2 Enough Time** | 2.2.2 Pause, Stop, Hide | N/A | No moving content |
| **2.3 Seizures and Physical Reactions** | 2.3.1 Three Flashes or Below | Good | No flashing content |
| **2.3 Seizures and Physical Reactions** | 2.3.2 Three Flashes | Good | N/A |
| **2.4 Navigable** | 2.4.1 Bypass Blocks | Planned | Need skip links |
| **2.4 Navigable** | 2.4.2 Page Titled | Good | All pages have titles |
| **2.4 Navigable** | 2.4.3 Focus Order | Partial | Some issues in modals |
| **2.4 Navigable** | 2.4.4 Link Purpose | Good | Descriptive link text |
| **2.4 Navigable** | 2.4.5 Multiple Ways | Partial | Could improve navigation |
| **2.4 Navigable** | 2.4.6 Headings and Labels | Partial | Inconsistent heading levels |
| **2.4 Navigable** | 2.4.7 Focus Visible | Poor | Focus indicator weak |

### Understandable

| Guideline | Success Criterion | Status | Notes |
|-----------|------------------|--------|-------|
| **3.1 Readable** | 3.1.1 Language of Page | Good | lang attribute set |
| **3.1 Readable** | 3.1.2 Language of Parts | Planned | Need for code snippets |
| **3.1 Readable** | 3.1.3 Unusual Words | Planned | Add glossary |
| **3.1 Readable** | 3.1.4 Abbreviations | Good | Few abbreviations |
| **3.1 Readable** | 3.1.5 Reading Level | Good | Technical audience |
| **3.1 Readable** | 3.1.6 Pronunciation | N/A | No pronunciation needed |
| **3.2 Predictable** | 3.2.1 On Focus | Good | No unexpected changes |
| **3.2 Predictable** | 3.2.2 On Input | Good | No unexpected changes |
| **3.2 Predictable** | 3.2.3 Consistent Navigation | Good | Consistent layout |
| **3.2 Predictable** | 3.2.4 Consistent Identification | Good | Consistent icons |
| **3.3 Input Assistance** | 3.3.1 Error Identification | Partial | Need clearer errors |
| **3.3 Input Assistance** | 3.3.2 Labels or Instructions | Partial | Need better labels |
| **3.3 Input Assistance** | 3.3.3 Error Suggestion | Planned | Need helpful messages |
| **3.3 Input Assistance** | 3.3.4 Error Prevention | Planned | Need confirmations |

### Robust

| Guideline | Success Criterion | Status | Notes |
|-----------|------------------|--------|-------|
| **4.1 Compatible** | 4.1.1 Parsing | Good | Valid HTML |
| **4.1 Compatible** | 4.1.2 Name, Role, Value | Partial | Need more ARIA |
| **4.1 Compatible** | 4.1.3 Status Messages | Planned | Need live regions |

---

## Keyboard Shortcuts

### Global Shortcuts

| Shortcut | Action | Alternative |
|----------|--------|-------------|
| `Tab` / `Shift+Tab` | Navigate forward/backward | Mouse click |
| `Enter` / `Space` | Activate focused element | Click |
| `Escape` | Close modal/drawer | Click close button |
| `Cmd/Ctrl+Shift+P` | Open command palette | Click menu |
| `Cmd/Ctrl+K` | Quick open | Navigate to file |
| `Cmd/Ctrl+/` | Show keyboard shortcuts | View menu |

### Creator Mode Shortcuts

| Shortcut | Action | Context |
|----------|--------|---------|
| `Cmd/Ctrl+1` | Focus OpenHands panel | Creator Mode |
| `Cmd/Ctrl+2` | Focus Editor panel | Creator Mode |
| `Cmd/Ctrl+3` | Focus Godot panel | Creator Mode |
| `Cmd/Ctrl+J` | Toggle terminal | Creator Mode |
| `F5` | Play/pause Godot scene | Godot focused |
| `Cmd/Ctrl+S` | Save current file | Global |

---

## Screen Reader Support

### Tested Screen Readers

| Screen Reader | Platform | Status | Notes |
|---------------|----------|--------|-------|
| **NVDA** | Windows | Planned | Q1 2026 testing |
| **JAWS** | Windows | Planned | Q1 2026 testing |
| **VoiceOver** | macOS | Planned | Q1 2026 testing |
| **Narrator** | Windows | Planned | Q2 2026 testing |
| **TalkBack** | Android | Planned | Q3 2026 (mobile) |
| **VoiceAssistant** | iOS | Planned | Q3 2026 (mobile) |

### Screen Reader Optimization Plan

1. **Q1 2026**: Basic NVDA testing, ARIA label implementation
2. **Q2 2026**: Full screen reader testing, live regions
3. **Q3 2026**: Advanced navigation, landmarks, regions

---

## Testing Methodology

### Automated Testing

We use the following tools for automated accessibility testing:

- **Axe DevTools**: Core accessibility rules scanning
- **Lighthouse**: Overall accessibility score
- **WAVE**: Visual accessibility feedback
- **pa11y**: CI/CD accessibility testing

### Manual Testing

Our manual testing process includes:

1. **Keyboard-only navigation**: Complete all workflows without mouse
2. **Screen reader testing**: Verify all features with NVDA/JAWS
3. **Color contrast testing**: Verify 4.5:1 ratio for text
4. **Zoom testing**: Verify functionality at 200% zoom
5. **Browser testing**: Test across Chrome, Firefox, Safari, Edge

### User Testing

We conduct accessibility user testing with:

- Users who are blind or low vision
- Users with motor impairments
- Users with cognitive differences
- Users who rely on keyboard navigation

---

## Accessibility Roadmap

### Q1 2026: Foundation

- [ ] Implement complete ARIA labels
- [ ] Add visible focus indicators
- [ ] Fix color contrast issues
- [ ] Implement skip links
- [ ] Add live regions for dynamic content
- [ ] Begin screen reader testing

### Q2 2026: Enhancement

- [ ] Customizable keyboard shortcuts
- [ ] High contrast mode
- [ ] Reduced motion support
- [ ] Enhanced error messages
- [ ] Complete screen reader support

### Q3 2026: Advanced

- [ ] Voice command integration
- [ ] Dyslexia-friendly fonts
- [ ] Text spacing controls
- [ ] Mobile accessibility
- [ ] Accessibility analytics

---

## Support & Feedback

### Reporting Accessibility Issues

If you encounter an accessibility barrier, please report it:

- **Email**: accessibility@superinstance.ai
- **GitHub**: https://github.com/SuperInstance/SuperInstance-ai/issues
- **Discord**: #accessibility channel

Please include:
- Description of the issue
- Assistive technology used (if any)
- Steps to reproduce
- Browser and version

### Response Commitment

We aim to respond to accessibility issues within:

- **Critical** (blocks usage): 24 hours
- **High** (significant impact): 48 hours
- **Medium** (usable with difficulty): 1 week
- **Low** (minor inconvenience): 2 weeks

---

## Resources

### Internal Documentation

- [Design System](./DESIGN_SYSTEM.md) - Accessibility guidelines
- [Component Library](./COMPONENT_LIBRARY.md) - Accessible components
- [UX Roadmap](./UX_2026_ROADMAP.md) - Accessibility milestones

### External Resources

- [WCAG 2.1 Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)
- [ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/)
- [WebAIM Accessibility Checklist](https://webaim.org/standards/wcag/checklist)
- [Axe DevTools Guide](https://www.deque.com/axe/devtools/)

### Training

All frontend developers receive accessibility training:

- **Onboarding**: Basic accessibility principles
- **Quarterly**: Accessibility best practices updates
- **Before Release**: Accessibility review required

---

## Legal Compliance

### Applicable Standards

- **Americans with Disabilities Act (ADA)**: Title III
- **European Accessibility Act (EAA)**: Compliance by June 2025
- **Section 508**: US federal procurement
- **WCAG 2.1 AA**: Our target standard

### Certification

We aim to achieve:

- [ ] VPAT (Voluntary Product Accessibility Template)
- [ ] Accessibility audit by third party
- [ ] Continuous compliance monitoring

---

## Change Log

| Date | Version | Changes | Author |
|------|---------|---------|--------|
| 2026-01-11 | 1.0.0 | Initial accessibility statement | Frontend Architecture Team |

---

**Next Review**: 2026-04-01
**Accessibility Owner**: TBD
