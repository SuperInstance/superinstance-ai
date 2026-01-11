# SuperInstance.AI Documentation Style Guide

**Version**: 1.0
**Created**: 2026-01-11
**Owner**: Technical Writing Team
**Applies To**: All SuperInstance.AI documentation

---

## Table of Contents

1. [Principles](#principles)
2. [Voice and Tone](#voice-and-tone)
3. [Structure and Formatting](#structure-and-formatting)
4. [Markdown Conventions](#markdown-conventions)
5. [Code Examples](#code-examples)
6. [Language and Grammar](#language-and-grammar)
7. [Accessibility](#accessibility)
8. [Diagrams and Visuals](#diagrams-and-visuals)
9. [API Documentation](#api-documentation)
10. [Review Checklist](#review-checklist)

---

## Principles

### Core Documentation Values

1. **Clarity First** - Write for understanding, not impressing
2. **Progressive Disclosure** - Start simple, add complexity gradually
3. **Action-Oriented** - Focus on what users can do
4. **Authentic Voice** - Sound human, not robotic
5. **Inclusive Language** - Welcome all readers

### The SuperInstance.AI Voice

| Attribute | Description | Example |
|-----------|-------------|---------|
| **Empowering** | Enable users to build | "You can create..." |
| **Precise** | Accurate without wordiness | Use specific terms |
| **Friendly** | Approachable but professional | "Let's configure..." |
| **Respectful** | Assume reader intelligence | Don't over-explain basics |

---

## Voice and Tone

### General Guidelines

**DO:**
- Use active voice: "Create a session" not "A session is created"
- Address the reader directly: "You can..." not "Users can..."
- Use present tense: "This function returns..." not "This function will return..."
- Be concise: Cut unnecessary words

**DON'T:**
- Use passive voice
- Use "we" excessively
- Over-use intensifiers: "very", "really", "quite"
- Use jargon without explanation
| Use idioms or cultural references

### Tone by Document Type

| Document Type | Tone | Example |
|---------------|------|---------|
| **Tutorial** | Encouraging, step-by-step | "Let's create your first agent..." |
| **Reference** | Neutral, precise | "The `create()` method accepts..." |
| **Concept** | Educational, explanatory | "The Mill metaphor represents..." |
| **Troubleshooting** | Calm, solution-focused | "Here's how to resolve..." |
| **API Docs** | Concise, technical | `POST /api/sessions` |

---

## Structure and Formatting

### Page Structure

Every documentation page should follow this structure:

```markdown
---
title: Page Title
description: One-line SEO description
sidebar_position: 2
tags: [tag1, tag2]
---

# Page Title {#page-title}

Brief introduction paragraph (1-2 sentences explaining what this page covers).

## Prerequisites {#prerequisites}

- Requirement 1
- Requirement 2

## Main Section 1 {#main-section}

Content with clear headings.

### Subsection

More detailed content.

## Quick Example {#quick-example}

[Code example]

## Next Steps {#next-steps}

- [Related link 1](/path/to/page-1)
- [Related link 2](/path/to/page-2)

## Need Help? {#need-help}

- [Discord](https://discord.gg/superinstance)
- [GitHub Issues](https://github.com/SuperInstance/SuperInstance-ai/issues)
```

### Heading Hierarchy

| Level | Markdown | Usage | Example |
|-------|----------|-------|---------|
| 1 | `#` | Page title (auto-generated) | `# Creating Sessions` |
| 2 | `##` | Main sections | `## Prerequisites` |
| 3 | `###` | Subsections | `### Environment Setup` |
| 4 | `####` | Minor divisions | `#### Windows` |
| 5+ | `#####` | Rare - use sparingly | `##### Optional Step` |

**Rules:**
- Start at H2 (H1 is the page title)
- Don't skip levels
- Use sentence case for headings
- Keep headings under 60 characters
| Use anchor links for cross-references

### Section Patterns

#### Prerequisites Section

```markdown
## Prerequisites

Before you begin, ensure you have:

- [ ] Node.js 18+ installed
- [ ] A Cloudflare account
- [ ] Basic TypeScript knowledge

> **Tip**: Don't have a Cloudflare account? [Sign up for free](https://dash.cloudflare.com/sign-up).
```

#### Steps Section

```markdown
## Configure Your Agent

1. **Create an agent configuration file**:
   ```bash
   touch agent.config.json
   ```

2. **Add your credentials**:
   ```json
   {
     "apiKey": "your-api-key"
   }
   ```

3. **Start the agent**:
   ```bash
   pnpm agent start
   ```
```

#### Callout Boxes

```markdown
> **Note**: Additional information that's helpful but not critical.

> **Warning**: Important information that requires attention.

> **Tip**: Suggestion for better usage.

> **Danger**: Critical information about data loss or security.
```

---

## Markdown Conventions

### Standard Markdown

| Element | Syntax | Example |
|---------|--------|---------|
| **Bold** | `**text**` | **Important term** |
| *Italic* | `*text*` | *Technical term* |
| `Code` | `` `text` `` | Use the `create()` method |
| [Links] | `[text](url)` | [API Reference](/api) |
| Images | `![alt](url)` | ![Architecture](/img/arch.png) |

### Advanced Markdown

#### Tables

```markdown
| Method | Description | Returns |
|--------|-------------|---------|
| `create()` | Creates a new session | `Session` |
| `get()` | Retrieves a session | `Session \| null` |
| `delete()` | Deletes a session | `void` |
```

#### Lists

**Ordered lists** (for sequential steps):
```markdown
1. First step
2. Second step
3. Third step
```

**Unordered lists** (for non-sequential items):
```markdown
- Item one
- Item two
- Item three
```

**Task lists** (for checklists):
```markdown
- [ ] Create account
- [ ] Configure settings
- [ ] Deploy to production
```

**Nested lists**:
```markdown
1. Main step
   - Sub-item A
   - Sub-item B
2. Next main step
   1. Numbered sub-step
   2. Another sub-step
```

#### Definition Lists

```markdown
**Session**: A bounded learning interaction with phases and tracking.

**Memory**: Persistent storage of user interactions across sessions.
```

---

## Code Examples

### General Guidelines

1. **Always use syntax highlighting**: Specify language
2. **Show, don't just tell**: Provide working examples
3. **Keep examples focused**: One concept per example
4. **Use realistic values**: `user123` not `foo`
5. **Handle errors**: Show error handling patterns
6. **Add context**: Explain what the code does

### Syntax Highlighting

\`\`\`typescript
import { Session } from '@superinstance/sdk';

const session = await Session.create({
  userId: 'user_123',
  phase: 'learning'
});
\`\`\`

### Code Block Types

| Type | Language | Usage |
|------|----------|-------|
| TypeScript | `typescript` | SDK usage, examples |
| JavaScript | `javascript` | Browser examples |
| Python | `python` | Python SDK |
| Go | `go` | Backend examples |
| Bash | `bash` | Terminal commands |
| JSON | `json` | Configuration files |
| YAML | `yaml` | Configuration files |
| SQL | `sql` | Database queries |

### Code Comments

```typescript
// Import the Session class from the SDK
import { Session } from '@superinstance/sdk';

// Create a new session with user context
const session = await Session.create({
  userId: 'user_123',
  phase: 'learning', // Phase determines available features
});
```

### Inline Code

Use inline code (backticks) for:
- API methods: `createSession()`
- File names: `.env.local`
- Configuration keys: `CLOUDFLARE_API_KEY`
- CLI commands: `pnpm dev`
- Variable names: `session`

### Platform-Specific Examples

#### macOS/Linux

```bash
# Copy the environment template
cp .env.example .env.local

# Edit with nano
nano .env.local
```

#### Windows

```powershell
# Copy the environment template
Copy-Item .env.example .env.local

# Edit with Notepad
notepad .env.local
```

---

## Language and Grammar

### SuperInstance.AI Terminology

| Term | Usage | Notes |
|------|-------|-------|
| **SuperInstance.AI** | Full name on first mention | Use "SuperInstance" or "the platform" after |
| **StudyLoG.AI** | Product name | Not "StudyLog" or "Study Log" |
| **DMLoG.AI** | Product name | Not "DMLog" or "DM Log" |
| **Theia IDE** | IDE name | Not "TheiaIDE" |
| **Agent** | AI entity | Lowercase unless part of proper noun |
| **Session** | Learning interaction | Always lowercase |
| **Worker** | Cloudflare Worker | Always lowercase |
| **Mill** | Metaphorical processing unit | Lowercase, italicize on first use |

### Capitalization

**Capitalize:**
- Product names: SuperInstance.AI, StudyLoG.AI, DMLoG.AI
- Technology names: TypeScript, JavaScript, Cloudflare Workers
- Component names: Session Worker, Memory Worker
- Trade names: GitHub, Docker

**Don't capitalize:**
- Generic terms: api, sdk, cli (unless part of proper noun)
- File extensions: json, yaml, md
- Protocol names: http, websocket
- Seasons: spring, summer, fall, winter

### Punctuation

| Element | Rule | Example |
|---------|------|---------|
| **Period** | Use one space after | End sentence. Next sentence. |
| **Comma** | Oxford comma optional | items, and more |
| **Colon** | One space after | Follow these steps: |
| **Semicolon** | Rare; use em dash or period | |
| **Em dash** | No spaces (Markdown) | `word---word` |
| **En dash** | For ranges | `2023-2026` |
| **Ellipsis** | Three dots, no spaces | `Loading...` |

### Numbers and Measurements

| Type | Rule | Example |
|------|------|---------|
| **0-9** | Spell out | zero, one, nine |
| **10+** | Use numerals | 10, 100, 1000 |
| **Measurements** | Numerals + space + unit | 5 GB, 100 ms |
| **Percentages** | Numerals + % | 50%, 94% |
| **Versions** | v + number | v1.0, v2.3.4 |
| **Ranges** | En dash | 2023-2026, pages 10-15 |

### Dates and Times

```markdown
# Absolute dates
January 11, 2026
2026-01-11 (for code/config)

# Relative dates
in Q2 2026
last week
next month

# Times
2:00 PM EST
14:00 UTC
```

---

## Accessibility

### Writing for Accessibility

#### Alt Text

```markdown
![Architecture diagram showing the three-tier memory system](/img/architecture.png)
```

**Guidelines:**
- Describe the content, not the appearance
- Keep under 125 characters
- Include relevant information
- Don't repeat the caption

#### Link Text

**Bad:**
- Click here
- Read more
- This page

**Good:**
- [Create a session](/sessions/create)
- [Read the API documentation](/api)
- [Memory system overview](/concepts/memory)

#### Color Independence

Don't rely on color alone to convey meaning:

**Bad:**
- Green means success, red means error
- The blue button continues

**Good:**
- Success (check icon) | Error (x icon)
- The Continue button (primary)
- **Bold** for emphasis, not color

### Structural Accessibility

```markdown
## Heading {#anchor-id}

Headings provide structure and allow navigation.

> **Note**: Use callouts for important information.

- Use lists for related items
- Keep paragraphs under 5 lines
- Add whitespace between sections
```

---

## Diagrams and Visuals

### Mermaid Diagrams

#### Flowcharts

```mermaid
flowchart TD
    A[User Request] --> B{Escalation Decision}
    B -->|Low stakes| C[Bot Tier]
    B -->|Medium stakes| D[Brain Tier]
    B -->|High stakes| E[Human Tier]
    C --> F[Response]
    D --> F
    E --> F
```

#### Sequence Diagrams

```mermaid
sequenceDiagram
    participant Client
    participant Gateway
    participant Worker
    Client->>Gateway: POST /api/sessions
    Gateway->>Worker: Forward request
    Worker-->>Gateway: Session created
    Gateway-->>Client: 201 Created
```

#### Architecture Diagrams

```mermaid
graph TB
    subgraph Frontend
        A[Theia IDE]
        B[Web App]
        C[Mobile App]
    end
    subgraph Backend
        D[Gateway]
        E[Workers]
    end
    A --> D
    B --> D
    C --> D
    D --> E
```

### Image Guidelines

| Attribute | Requirement |
|-----------|-------------|
| **Format** | SVG for diagrams, PNG for screenshots |
| **Size** | Max 200KB per image |
| **Width** | Responsive, max 1200px |
| **Theme** | Support both light and dark |
| **Alt Text** | Required for all images |

---

## API Documentation

### Endpoint Documentation Template

```markdown
## Create Session

Creates a new learning session for a user.

### HTTP Request

`POST /api/v1/sessions`

### Request Headers

| Header | Type | Required | Description |
|--------|------|----------|-------------|
| Authorization | string | Yes | Bearer token |
| Content-Type | string | Yes | application/json |

### Request Body

\`\`\`json
{
  "userId": "string",
  "phase": "learning",
  "modules": ["string"]
}
\`\`\`

### Response

\`\`\`json
{
  "success": true,
  "data": {
    "sessionId": "string",
    "status": "active",
    "createdAt": "2026-01-11T00:00:00Z"
  }
}
\`\`\`

### Errors

| Code | Description |
|------|-------------|
| 400 | Invalid request body |
| 401 | Unauthorized |
| 429 | Rate limit exceeded |

### Example

\`\`\`typescript
const response = await fetch('/api/v1/sessions', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    userId: 'user_123',
    phase: 'learning'
  })
});

const session = await response.json();
\`\`\`
```

### Type Documentation Template

```markdown
## Session

Represents a user's learning session with phases and progress tracking.

### Properties

| Property | Type | Description |
|----------|------|-------------|
| id | `string` | Unique session identifier |
| userId | `string` | ID of the user |
| phase | `SessionPhase` | Current phase |
| status | `SessionStatus` | Active, completed, or canceled |
| createdAt | `Date` | Session creation timestamp |

### Methods

#### create()

Creates a new session.

\`\`\`typescript
static create(options: CreateSessionOptions): Promise<Session>
\`\`\`

**Parameters:**
- `options.userId` - The user ID
- `options.phase` - Starting phase

**Returns:** A Promise that resolves to a Session object

**Throws:** `AuthenticationError` if user is not authenticated

### Example

\`\`\`typescript
const session = await Session.create({
  userId: 'user_123',
  phase: 'learning'
});

console.log(session.id); // "sess_abc123"
\`\`\`
```

---

## Review Checklist

### Content Quality

- [ ] Title clearly describes the page
- [ ] Introduction sets expectations
- [ ] Prerequisites are listed
- [ ] Steps are in logical order
- [ ] Code examples are tested
- [ ] Links work and point to correct locations
- [ ] Spelling and grammar are correct
- [ ] Technical accuracy verified

### Structure and Formatting

- [ ] Heading hierarchy is correct (H2 -> H3 -> H4)
- [ ] Headings use sentence case
- [ ] Code blocks have language specified
- [ ] Tables have proper formatting
- [ ] Lists are formatted correctly
- [ ] Callouts use correct syntax

### Accessibility

- [ ] All images have alt text
- [ ] Links have descriptive text
- [ ] Color is not sole means of conveying info
- [ ] Content is keyboard navigable
- [ ] Reading order is logical

### Style Guide Compliance

- [ ] Voice is active and direct
- [ ] Terminology is consistent
- [ ] Capitalization follows rules
- [ ] Numbers and dates formatted correctly
- [ ] Product names used correctly

### Metadata

- [ ] Frontmatter complete
- [ ] Tags added for searchability
- [ ] Description for SEO
- [ ] Sidebar position set

---

## Appendices

### A. Quick Reference

| Element | Format |
|---------|--------|
| Product name | SuperInstance.AI (first), then "the platform" |
| Heading | `## Heading Title` |
| Code inline | \`code\` |
| Code block | \`\`\`language\n\`\`\` |
| Link | `[text](url)` |
| Note | `> **Note**: content` |
| Warning | `> **Warning**: content` |
| Em dash | `word---word` |
| Numbers 0-9 | Spell out: zero, one... nine |
| Numbers 10+ | Numerals: 10, 100, 1000 |
| Measurements | 5 GB, 100 ms |

### B. Common Mistakes

| Mistake | Correction |
|---------|------------|
| "Click here" link | [Create a session](link) |
| Passive voice | Active voice |
| Over-explaining | Assume reader is intelligent |
| Missing alt text | Add descriptive alt text |
| Broken links | Verify all links |
| Inconsistent terms | Use terminology guide |
| Skipping heading levels | Follow H2 -> H3 -> H4 |
| Walls of text | Break into sections |

### C. Templates

#### Tutorial Template

```markdown
---
title: Tutorial Title
description: One-sentence description
---

# Tutorial Title

Learn how to [accomplish specific goal].

## What You'll Build

[Description of what reader will create]

## Prerequisites

- [ ] Prerequisite 1
- [ ] Prerequisite 2

## Step 1: Title

[Content with code examples]

## Step 2: Title

[Content with code examples]

## Next Steps

- [Follow-up tutorial 1](link)
- [Follow-up tutorial 2](link)
```

#### Concept Template

```markdown
---
title: Concept Title
description: One-sentence description
---

# Concept Title

[Explanation of what this concept is and why it matters]

## Overview

[High-level description]

## Key Components

1. **Component 1**: Description
2. **Component 2**: Description
3. **Component 3**: Description

## How It Works

[Detailed explanation with diagrams]

## Related Concepts

- [Related concept 1](link)
- [Related concept 2](link)
```

---

**Last Updated**: 2026-01-11
**Version**: 1.0
**Next Review**: 2026-04-11
