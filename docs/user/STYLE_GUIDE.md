# SuperInstance.AI Documentation Style Guide

Guidelines for creating consistent, clear, and user-friendly documentation.

---

## Table of Contents

1. [Voice and Tone](#voice-and-tone)
2. [Writing Guidelines](#writing-guidelines)
3. [Formatting Standards](#formatting-standards)
4. [Structure and Organization](#structure-and-organization)
5. [Technical Writing Best Practices](#technical-writing-best-practices)
6. [Accessibility in Documentation](#accessibility-in-documentation)
7. [Templates](#templates)

---

## Voice and Tone

### Our Voice

SuperInstance.AI documentation should be:

| Attribute | Description | Example |
|-----------|-------------|---------|
| **Encouraging** | Support learners at all levels | "Let's explore..." not "You must..." |
| **Clear** | Simple language, avoid jargon | Use "shows connections" not "visualizes attention matrices" |
| **Empowering** | Enable users to build and create | "Every user graduates to building mills" |
| **Precise** | Accurate technical information | Exact key combinations, specific parameters |
| **Human** | Conversational but professional | Avoid robotic language, embrace warmth |

### Tone Guidelines

**DO:**
- Use active voice ("Click the button" not "The button is clicked")
- Address the reader directly ("You will see..." not "The user will see...")
- Use contractions naturally ("You'll," "It's," "Don't")
- Include occasional personality ("Now for the fun part...")
- Be concise but complete

**DON'T:**
- Use jargon without explanation
- Talk down to the reader
- Over-explain simple concepts
- Use humor that could confuse
- Make assumptions about prior knowledge

---

## Writing Guidelines

### Language Style

**Be Direct:**
```
Good: Open the Settings panel.
Bad: The user should proceed to open the Settings panel.
```

**Use Simple Words:**
```
Good: Use the Asset Generator to create models.
Bad: Leverage the Asset Generator utility to facilitate model creation.
```

**Write Short Sentences:**
```
Good: Click Generate. The AI creates your asset. Review the result.
Bad: After clicking the Generate button, the AI will proceed to create your asset, which you can then review.
```

### Active Voice

| Passive (Avoid) | Active (Use) |
|-----------------|--------------|
| The file is saved when... | Save the file when... |
| An error will be displayed... | You'll see an error... |
| The model can be exported... | Export the model... |
| Settings are configured in... | Configure settings in... |

### Second Person

Always address the reader as "you":

```
Good: You can create up to 10 assets per day.
Bad: Users can create up to 10 assets per day.
```

---

## Formatting Standards

### Markdown Conventions

#### Headings

```markdown
# H1 - Document title (one per document)
## H2 - Major sections
### H3 - Subsections
#### H4 - Detailed breakdowns
```

**Rules:**
- Use sentence case for headings (except proper nouns)
- Don't skip heading levels (H1 → H3 is wrong)
- End headings with punctuation only if they're questions
- Keep headings under 60 characters

#### Emphasis

```markdown
**Bold** for UI elements, buttons, keys
*Italic* for: terms, titles, emphasis
`Code` for: commands, file names, technical terms
```

**Examples:**
- Click the **Save** button
- The *Cognitive Mill* is where...
- Use `Ctrl+S` to save
- The `package.json` file contains...

#### Lists

**Bulleted lists** for unordered items:
```markdown
- Item one
- Item two
  - Nested item
  - Another nested item
- Item three
```

**Numbered lists** for sequences:
```markdown
1. First step
2. Second step
3. Third step
```

**Definition lists** for terms:
```markdown
Term
: Definition

Another term
: Another definition
```

#### Code Blocks

**Inline code:** `` `code` ``

**Fenced blocks:**
````markdown
```javascript
function example() {
  return "Hello";
}
```
````

**With syntax highlighting:** Specify language after opening fence.

#### Links

```markdown
[Link text](url)
[Link text](url "Hover title")
```

**External links:** Include full URL
**Internal links:** Use relative paths

#### Tables

```markdown
| Header 1 | Header 2 | Header 3 |
|----------|----------|----------|
| Cell 1   | Cell 2   | Cell 3   |
```

**Rules:**
- Include table headers
- Align numbers right, text left
- Keep tables under 6 columns for readability

#### Blockquotes

```markdown
> Important note or warning
```

**Use for:**
- Tips
- Warnings
- Important notes
- User quotes

---

## Structure and Organization

### Document Structure

Every document should follow this structure:

```markdown
# Title

Brief introduction (1-2 sentences)

## Table of Contents (if document is long)

## Main Sections
### Subsections as needed

## Summary/Conclusion

## Related Resources/Links
```

### Section Organization

**Problem-Solution Format:**
```markdown
## [Task Name]

**What you'll do:** Brief description
**Time required:** X minutes
**Prerequisites:** What you need first

### Steps
1. Step one
2. Step two
3. Step three

### Expected Result
What you should see
```

**Concept-Explanation-Example Format:**
```markdown
## [Concept Name]

**Definition:** Clear explanation

**Why it matters:** Practical importance

**Example:**
```
Concrete example showing the concept
```
```

### Progression

Structure content for progressive disclosure:

1. **Start simple** - Basic concepts first
2. **Build complexity** - Add details gradually
3. **Provide context** - Explain why before how
4. **Show examples** - Concrete before abstract
5. **Summarize** - Recap key points

---

## Technical Writing Best Practices

### Procedures and Instructions

**Format every procedure consistently:**

```markdown
### [Action Name]

1. **Navigate:** Location → Sub-location
2. **Action:** What to click/type
3. **Result:** What happens
```

**Example:**
```markdown
### Creating a New Project

1. **Navigate:** File → New Project
2. **Action:** Click "New Project" button
3. **Result:** Project creation dialog opens
4. **Action:** Enter project name and click "Create"
5. **Result:** New project opens in workspace
```

### Keyboard Shortcuts

**Format:** `Key` or `Ctrl/Cmd + Key`

**Examples:**
- `Ctrl+S` - Save
- `Ctrl/Cmd + C` - Copy (Windows/Mac)
- `F5` - Function key

**Rules:**
- Show both platforms when different: `Ctrl/Cmd`
- Use `+` between combination keys
- Capitalize function keys: `F1`, `Enter`, `Esc`
- Spell out special keys: `Space`, `Tab`, `Shift`

### UI Elements

**Buttons and Controls:**
- Use bold: Click **Save**
- Use exact label text
- Include icons if helpful

**Menus and Paths:**
- Use arrows: File → Save As → PNG
- Bold menu items: Navigate to **Settings** → **Appearance**

**Fields and Inputs:**
- Use bold for labels: Enter your name in the **Name** field
- Use code for input text: Type `example.com` in the **URL** field

### Notes, Tips, Warnings

**Use consistent styling:**

```markdown
> **Tip:** Helpful suggestion for better results

> **Note:** Additional information worth knowing

> **Warning:** Important caution to prevent problems

> **Remember:** Key concept to reinforce
```

### Code Examples

**Good code examples:**
```markdown
```javascript
// Create a new agent
const agent = new Agent({
  type: 'captain',
  personality: 'helpful'
});

// Start the conversation
await agent.start();
```
```

**Guidelines:**
- Include comments explaining key lines
- Use consistent indentation (2 spaces)
- Show realistic, working examples
- Keep examples under 20 lines

---

## Accessibility in Documentation

### Writing for Screen Readers

**Descriptive Links:**
```markdown
Good: [Learn about Creator Mode](creator-mode.md)
Bad: [Click here](creator-mode.md)
```

**Alt Text for Images:**
```markdown
![Screenshot of the Asset Generator interface showing the node library on the left](asset-generator-ui.png)
```

**Heading Hierarchy:**
- Use proper heading order (H1 → H2 → H3)
- Don't skip levels
- Make headings descriptive

### Language Clarity

**For International Readers:**
- Avoid idioms and slang
- Explain cultural references
- Use simple sentence structures
- Define technical terms

**Example:**
```markdown
Good: The AI responds quickly, like a fast runner.
Bad: The AI responds quickly, lickety-split.
```

### Color and Visuals

**Don't rely on color alone:**
```markdown
Good: Click the green **Go** button to proceed.
Bad: Click the green button to proceed.

Good: Errors are shown in red with a warning icon.
Bad: Errors are shown in red.
```

---

## Templates

### Tutorial Template

```markdown
# [Feature Name] Tutorial

[One sentence description of what users will learn/do]

---

## What You'll Learn

- [Learning objective 1]
- [Learning objective 2]
- [Learning objective 3]

**Time Required:** X minutes

---

## Prerequisites

- [Prerequisite 1]
- [Prerequisite 2]

---

## [Section 1: Title]

[Brief introduction to the section]

### Step-by-Step

1. **Action:** [What to do]
2. **Result:** [What happens]

[Repeat as needed]

---

## Summary

[Brief recap of what was covered]

---

## Next Steps

- [Related tutorial 1]
- [Related tutorial 2]

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| [Issue 1] | [Solution 1] |
| [Issue 2] | [Solution 2] |
```

### Reference Page Template

```markdown
# [Topic Name] Reference

[One sentence description]

---

## Overview

[Brief overview of the topic]

---

## [Category 1]

| Item | Description | Example |
|------|-------------|---------|
| [Item 1] | [Description] | [Example] |
| [Item 2] | [Description] | [Example] |

---

## [Category 2]

[Detailed explanations with examples]

---

## See Also

- [Related topic 1](link)
- [Related topic 2](link)
```

### Getting Started Guide Template

```markdown
# [Feature/Product] - First Session

[Brief, welcoming introduction]

---

## Before You Begin

### What You'll Learn

- [Learning objective 1]
- [Learning objective 2]

### What You'll Need

- [Requirement 1]
- [Requirement 2]

**Time Commitment:** X minutes

---

## Step 1: [Step Title]

[Clear instructions]

**Visual cue:** [What users will see]

---

## [Continue with steps...]

---

## What's Next?

- [Next step 1]
- [Next step 2]

---

## Getting Help

- [Help resource 1]
- [Help resource 2]
```

---

## Review Checklist

Before publishing documentation, verify:

### Content
- [ ] Title accurately describes content
- [ ] Introduction sets clear expectations
- [ ] All steps are numbered and sequential
- [ ] Code examples are tested and accurate
- [ ] Screenshots/images are current and clear
- [ ] Links work and go to correct destinations
- [ ] Technical terms are defined on first use

### Structure
- [ ] Proper heading hierarchy (no skipped levels)
- [ ] Consistent formatting throughout
- [ ] Table of contents if document is long
- [ ] Summary/conclusion included
- [ ] Related resources listed

### Accessibility
- [ ] All images have alt text
- [ ] Links are descriptive (not "click here")
- [ ] Color is not the only indicator
- [ ] Tables have row/column headers
- [ ] Code blocks have language specified

### Style
- [ ] Active voice used throughout
- [ ] Second person ("you") consistently
- [ ] Short sentences and paragraphs
- [ ] No jargon without explanation
- [ ] Consistent terminology

### Proofreading
- [ ] No spelling errors
- [ ] No grammatical errors
- [ ] Proper capitalization
- [ ] Consistent punctuation
- [ ] Numbers under 10 spelled out (except for measurements)

---

## Glossary of Terms

| Term | Definition | Usage |
|------|------------|-------|
| **Agent** | AI entity that performs tasks | Always lowercase unless part of proper noun |
| **Escalation Engine** | System for routing between AI tiers | Capitalized |
| **Cognitive Mill** | StudyLoG.AI learning module | Capitalized |
| **Vibe Coding** | Natural language to workflow | Capitalized |
| **OpenHands** | AI coding assistant feature | Capitalized |

---

## Resources for Writers

- [Markdown Guide](https://www.markdownguide.org/)
- [WCAG Accessibility Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)
- [Google Developer Documentation Style Guide](https://developers.google.com/tech-writing/one)
- [Microsoft Writing Style Guide](https://docs.microsoft.com/en-us/style-guide/)

---

**Last Updated:** January 11, 2026
**Maintained By:** Documentation Team
**Questions?** Contact [docs@superinstance.ai](mailto:docs@superinstance.ai)
