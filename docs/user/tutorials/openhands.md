# OpenHands Integration - AI-Powered Coding

Learn to use OpenHands, your AI software engineer assistant in Theia IDE.

---

## What is OpenHands?

OpenHands is an AI-powered coding assistant that can:
- Read and write files in your workspace
- Execute terminal commands
- Search your codebase
- Run tests
- Explain code
- Generate code from descriptions
- Debug issues

**Think of it as**: A junior developer who works instantly, never sleeps, and knows your entire codebase.

---

## Before You Begin

### Prerequisites

- Theia IDE with Creator Mode unlocked
- A workspace/project to work with
- Basic understanding of programming concepts

### What You'll Learn

1. OpenHands panel interface
2. Backend options (Cloudflare, OpenHands, Ollama)
3. Common coding tasks
4. MCP tools available
5. Best practices for AI coding

**Time Required**: 20 minutes

---

## Part 1: Setting Up OpenHands

### Backend Options

OpenHands supports three backends:

| Backend | Cost | Speed | Privacy | Best For |
|---------|------|-------|---------|----------|
| **Cloudflare Workers** | Free tier available | Fast | Medium | General use, testing |
| **OpenHands Cloud** | $0.20/1K tokens | Fast | Low | Complex tasks, production |
| **Ollama (Local)** | Free | Variable | High | Privacy-sensitive projects |

### Configuration

1. Open Settings: `Ctrl+,` (Cmd+, on Mac)
2. Navigate to: **Extensions** → **si-openhands**
3. Configure your backend:

```json
{
  "si-openhands": {
    "backend": "cloudflare",
    "cloudflareAccountId": "your-account-id",
    "cloudflareApiToken": "your-token",
    "timeout": 30000,
    "debug": false
  }
}
```

**For OpenHands Cloud:**
```json
{
  "backend": "openhands",
  "openhandsUrl": "https://api.openhands.ai",
  "openhandsApiKey": "sk-your-api-key"
}
```

**For Ollama (Local):**
```json
{
  "backend": "ollama",
  "ollamaUrl": "http://localhost:11434",
  "ollamaModel": "codellama:latest"
}
```

### Opening the Panel

- **Menu**: View → OpenHands Panel
- **Keyboard**: `Ctrl+Shift+O` (Cmd+Shift+O on Mac)
- **Command Palette**: `Ctrl+Shift+P` → "OpenHands: Toggle Panel"

---

## Part 2: The Interface

### Panel Layout

```
┌─────────────────────────────────────────────────────────────┐
│  OpenHands                              [▾ Settings] [Clear]│
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Chat History                                               │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  User: How do I create a REST API?                 │   │
│  │                                                     │   │
│  │  OpenHands: I'll help you create a REST API...     │   │
│  │  [Code block with implementation]                   │   │
│  │                                                     │   │
│  │  Tool calls:                                       │   │
│  │  ✅ file_write - created server.ts                 │   │
│  │  ✅ command_execute - ran npm install              │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  User: Now add authentication                      │   │
│  │                                                     │   │
│  │  OpenHands: [Generating...]                        │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  [�──────────────────────────────────────────────────]     │
│  [Type your message...]                    [Send ▶]       │
└─────────────────────────────────────────────────────────────┘
```

### Message Types

| Indicator | Meaning |
|-----------|---------|
| 👤 | Your message |
| 🤖 | AI response |
| 🛠️ | Tool call made |
| ✅ | Tool succeeded |
| ❌ | Tool failed |
| 💡 | Suggestion |

---

## Part 3: MCP Tools

### Available Tools

OpenHands exposes Model Context Protocol (MCP) tools:

| Tool | What It Does | Example |
|------|--------------|---------|
| `file_read` | Read file contents | "Show me the main.ts file" |
| `file_write` | Create/update files | "Create a new component" |
| `command_execute` | Run terminal commands | "Install the dependencies" |
| `workspace_search` | Search codebase | "Find all usages of useState" |
| `run_test` | Execute tests | "Run the test suite" |
| `list_files` | Browse workspace | "Show me the project structure" |
| `get_diff` | View git changes | "What did I change?" |
| `get_info` | Workspace details | "What framework is this?" |

### Using Tools

Tools are automatically called when needed:

```
You: "Create a React component for a user profile card"

OpenHands:
[Tool: file_read] package.json - checking for React
[Tool: file_write] src/components/UserProfileCard.tsx - creating component
[Tool: file_write] src/components/UserProfileCard.test.tsx - creating tests
[Tool: command_execute] npm test -- UserProfileCard - running tests

✅ Created UserProfileCard component with tests. All tests passing.
```

---

## Part 4: Common Tasks

### Task 1: Creating a New File

**Prompt:**
```
"Create a TypeScript utility file with a debounce function"
```

**What happens:**
1. OpenHands analyzes your project structure
2. Determines the best location
3. Creates the file with proper types
4. Adds JSDoc comments
5. May create a test file

**Result:**
```typescript
// src/utils/debounce.ts

/**
 * Debounces a function call.
 * @param fn The function to debounce
 * @param delay Delay in milliseconds
 * @returns Debounced function
 */
export function debounce<T extends (...args: any[]) => any>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}
```

### Task 2: Explaining Code

**Prompt:**
```
"Explain how the authentication middleware works"
```

**What happens:**
1. OpenHands reads the relevant file
2. Analyzes the code flow
3. Provides a clear explanation
4. May suggest improvements

### Task 3: Finding and Fixing Bugs

**Prompt:**
```
"The user list isn't loading. Help me debug it."
```

**What happens:**
1. OpenHands searches for user list components
2. Reads the implementation
3. Checks for common issues
4. May run tests to reproduce
5. Suggests or applies fixes

### Task 4: Refactoring

**Prompt:**
```
"Refactor the User class to use composition over inheritance"
```

**What happens:**
1. Analyzes current structure
2. Plans the refactoring
3. Shows you the plan first
4. Applies changes if approved
5. Runs tests to verify

### Task 5: Writing Tests

**Prompt:**
```
"Write unit tests for the AuthService"
```

**What happens:**
1. Reads the AuthService code
2. Identifies testable functions
3. Creates comprehensive tests
4. Runs the tests
5. Reports coverage

---

## Part 5: Workflows

### Workflow: Building a New Feature

```
1. Describe the feature
   "Add a dark mode toggle to the settings page"

2. OpenHands proposes implementation
   - Reads current settings component
   - Shows plan for changes
   - Estimates work

3. Approve and iterate
   - Make adjustments to the plan
   - Ask for alternative approaches

4. Generate code
   - Creates/modifies files
   - Adds tests
   - Updates documentation

5. Review and refine
   - You review the changes
   - Request adjustments
   - Ask for explanations

6. Test and verify
   - Run tests
   - Check for issues
   - Deploy when ready
```

### Workflow: Debugging Session

```
1. Describe the problem
   "Tests are failing on the checkout flow"

2. OpenHands investigates
   - Runs tests to see failures
   - Examines error messages
   - Reads related code

3. Identifies root cause
   - Explains what's wrong
   - Shows the problematic code

4. Proposes fix
   - Suggests solution
   - Explains why it works

5. Applies and verifies
   - Makes the change
   - Re-runs tests
   - Confirms fix
```

---

## Part 6: Best Practices

### Writing Good Prompts

| Effective Prompt | Why It Works |
|------------------|--------------|
| "Create a REST endpoint for user creation with validation" | Specific task, clear scope |
| "Refactor this function to be more readable" | Clear goal, defined scope |
| "Find all TODOs in the codebase and list them" | Specific search target |
| "Write tests for the payment service, cover success and failure cases" | Clear requirements |

| Weak Prompt | Issue |
|-------------|-------|
| "Fix the code" | No context |
| "Make it better" | No specific goal |
| "Do the thing" | Too vague |

### Tips for Success

1. **Be Specific** - Include file names, function names, expected behavior
2. **Provide Context** - Explain what you're trying to achieve
3. **Iterate** - Start simple, add complexity gradually
4. **Review** - Always review AI-generated code
5. **Test** - Run tests after changes
6. **Learn** - Ask "why" to understand the AI's reasoning

### When to Use OpenHands

| Task | OpenHands | Manual |
|------|-----------|--------|
| Boilerplate code | ✅ Great | Tedious |
| Debugging | ✅ Fast | Time-consuming |
| Refactoring | ✅ Good | Careful |
| Architecture decisions | 🔶 Consult | You decide |
| Creative features | 🔶 Ideas | You create |
| Critical fixes | ⚠️ Verify | You control |

**Legend:** ✅ Excellent | 🔶 Use as assistant | ⚠️ Review carefully

---

## Part 7: Keyboard Shortcuts

### Chat Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+Enter` | Send message |
| `Shift+Enter` | New line in message |
| `Ctrl+K` | Insert code snippet |
| `Ctrl+Shift+K` | Show diff preview |
| `Ctrl+/` | Focus chat input |
| `Ctrl+L` | Clear chat history |

### Command Shortcuts

Type these in the chat for quick actions:

| Command | Action |
|---------|--------|
| `/help` | Show available commands |
| `/clear` | Clear conversation |
| `/save` | Save conversation to file |
| `/test` | Run tests |
| `/diff` | Show git diff |
| `/explain [file]` | Explain a file |

---

## Part 8: Troubleshooting

### Common Issues

| Issue | Solution |
|-------|----------|
| "Backend not responding" | Check settings, verify API key |
| "Tool execution failed" | Check file permissions, verify paths |
| "Response too slow" | Try different backend, reduce context |
| "Code doesn't work" | Ask for explanation, iterate |
| "Can't access files" | Check workspace folder permissions |

### Getting Help

**In OpenHands:**
- Type `/help` for commands
- Ask "What can you do?" for capabilities

**External:**
- [OpenHands Documentation](https://docs.superinstance.ai/openhands)
- [Community Discord](https://discord.superinstance.ai)
- [GitHub Issues](https://github.com/SuperInstance/superinstance.ai/issues)

---

## Summary

OpenHands is your AI coding companion that can:

- Read and write files
- Execute commands
- Run tests
- Search code
- Explain code
- Generate implementations

**Remember:**
- Be specific in your requests
- Review all generated code
- Iterate to improve results
- Use as an assistant, not a replacement
- Learn from its explanations

---

**Next:** [Workflow Editor Tutorial](workflow-editor.md)
