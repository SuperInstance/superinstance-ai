# Migrating to OpenHands MCP

**Version:** 1.0.0
**Last Updated:** 2026-01-11
**Target Audience:** AI engineers, Backend developers, Tool developers

## Overview

This guide helps you migrate from direct LLM API calls to **OpenHands MCP (Model Context Protocol)** for agentic coding capabilities. OpenHands provides structured tools for file operations, code execution, and development workflows.

### Why OpenHands MCP?

- **Structured Tools**: Pre-built tools for common coding tasks
- **Standard Protocol**: Model Context Protocol for broad IDE support
- **Sandboxing**: Safe code execution environments
- **Streaming Responses**: Real-time output from code execution
- **Multi-Language Support**: Python, JavaScript, Go, Rust, and more
- **Git Integration**: Built-in version control operations
- **Testing Integration**: Run tests and parse results

### What's Changing

| Before | After |
|--------|-------|
| Direct LLM API calls | MCP tool calls |
| Custom code executors | OpenHands sandbox |
| Manual file operations | MCP filesystem tools |
| Custom git wrappers | MCP git tools |
| Ad-hoc code generation | Structured workflows |

---

## Before/After: Code Examples

### Example 1: Simple Code Generation

**Before (Direct LLM API):**

```typescript
// Generate code directly from LLM
async function generateCode(prompt: string): Promise<string> {
  const response = await openai.chat.completions.create({
    model: 'gpt-4',
    messages: [
      { role: 'system', content: 'You are a code generator.' },
      { role: 'user', content: `Write a function to: ${prompt}` }
    ]
  });

  return response.choices[0].message.content;
}

// Usage
const code = await generateCode('sort an array of numbers');
// Need to manually extract code from markdown, validate, etc.
```

**After (OpenHands MCP):**

```typescript
import { MCPServer } from '@superinstance/mcp-server';

// Use MCP code execution tool
async function generateAndRunCode(prompt: string): Promise<{
  code: string;
  output: string;
  error?: string;
}> {
  const server = new MCPServer();

  // Generate code using LLM with MCP tools available
  const codeResult = await server.callTool('code_execution', {
    language: 'python',
    code: await generateCodeWithMCP(prompt),
    timeout: 30000
  });

  return {
    code: codeResult.code,
    output: codeResult.stdout,
    error: codeResult.stderr
  };
}

async function generateCodeWithMCP(prompt: string): Promise<string> {
  // LLM with MCP tool access
  const response = await openai.chat.completions.create({
    model: 'gpt-4',
    tools: mcpServer.getTools(),  // MCP tools available
    messages: [
      { role: 'system', content: 'Use available tools to write and test code.' },
      { role: 'user', content: prompt }
    ]
  });

  return extractCodeFromResponse(response);
}
```

### Example 2: File Operations

**Before (Custom File Handler):**

```typescript
// Custom file operations
class CodeFileHandler {
  async writeFile(path: string, content: string): Promise<void> {
    // Validation
    if (!this.isValidPath(path)) {
      throw new Error('Invalid path');
    }

    // Backup existing
    if (await this.exists(path)) {
      await this.backup(path);
    }

    // Write
    await fs.writeFile(path, content, 'utf-8');
  }

  async readFile(path: string): Promise<string> {
    return await fs.readFile(path, 'utf-8');
  }

  // Custom implementations for each operation
}
```

**After (MCP Filesystem Tools):**

```typescript
import { MCPServer } from '@superinstance/mcp-server';

// Use MCP filesystem tools
async function writeCodeFile(path: string, content: string): Promise<void> {
  const server = new MCPServer();

  await server.callTool('write_file', {
    path,
    content,
    createParents: true,  // Auto-create directories
    backup: true          // Auto-backup existing
  });
}

async function readCodeFile(path: string): Promise<string> {
  const server = new MCPServer();

  const result = await server.callTool('read_file', { path });
  return result.content;
}

// Batch operations
async function writeMultipleFiles(files: Array<{path: string, content: string}>) {
  const server = new MCPServer();

  await Promise.all(
    files.map(file =>
      server.callTool('write_file', file)
    )
  );
}
```

### Example 3: Code Execution with Testing

**Before (Custom Executor):**

```typescript
// Custom code executor
class CodeExecutor {
  async executePython(code: string): Promise<{output: string, error: string}> {
    // Spawn process
    const process = spawn('python', ['-c', code]);

    // Collect output
    let output = '';
    let error = '';

    process.stdout.on('data', (data) => { output += data; });
    process.stderr.on('data', (data) => { error += data; });

    // Wait for completion
    await new Promise((resolve, reject) => {
      process.on('close', resolve);
      process.on('error', reject);
    });

    return { output, error };
  }

  // Need separate implementations for each language
}
```

**After (MCP Execution Tools):**

```typescript
import { MCPServer } from '@superinstance/mcp-server';

// Use MCP execution tools
async function executeCode(code: string, language: string): Promise<{
  output: string;
  error: string;
  exitCode: number;
}> {
  const server = new MCPServer();

  const result = await server.callTool('execute_code', {
    code,
    language,  // 'python', 'javascript', 'go', 'rust', etc.
    timeout: 30000,
    memoryLimit: '512m'
  });

  return {
    output: result.stdout,
    error: result.stderr,
    exitCode: result.exit_code
  };
}

// Execute with tests
async function executeWithTests(
  code: string,
  tests: string
): Promise<{passed: boolean, results: TestResult[]}> {
  const server = new MCPServer();

  const result = await server.callTool('run_tests', {
    code,
    tests,
    framework: 'pytest',  // or 'jest', 'go test', etc.
    verbose: true
  });

  return {
    passed: result.summary.passed === result.summary.total,
    results: result.test_results
  };
}
```

### Example 4: Git Operations

**Before (Custom Git Wrapper):**

```typescript
// Custom git operations
class GitHelper {
  async createBranch(branchName: string): Promise<void> {
    await exec('git', ['checkout', '-b', branchName]);
  }

  async commit(message: string): Promise<void> {
    await exec('git', ['add', '.']);
    await exec('git', ['commit', '-m', message]);
  }

  async getStatus(): Promise<GitStatus> {
    const output = await exec('git', ['status', '--porcelain']);
    // Parse output...
  }
}
```

**After (MCP Git Tools):**

```typescript
import { MCPServer } from '@superinstance/mcp-server';

// Use MCP git tools
async function createFeatureBranch(name: string): Promise<void> {
  const server = new MCPServer();

  await server.callTool('git_create_branch', {
    name,
    base: 'main',
    switch: true
  });
}

async function commitChanges(message: string, files?: string[]): Promise<void> {
  const server = new MCPServer();

  if (files) {
    await server.callTool('git_stage', { files });
  } else {
    await server.callTool('git_stage_all');
  }

  await server.callTool('git_commit', { message });
}

async function getGitStatus(): Promise<{
  branch: string;
  staged: string[];
  modified: string[];
  untracked: string[];
}> {
  const server = new MCPServer();

  return await server.callTool('git_status', {});
}
```

### Example 5: Complete Agentic Workflow

**Before (Manual Coordination):**

```typescript
// Manual workflow orchestration
async function implementFeature(description: string): Promise<void> {
  // 1. Generate code
  const code = await generateCode(description);

  // 2. Write files
  await writeFiles(parseFiles(code));

  // 3. Run tests
  const testResult = await runTests();

  // 4. Handle failures
  if (!testResult.passed) {
    const fixes = await generateFixes(testResult);
    await applyFixes(fixes);
  }

  // 5. Commit
  await commit('Implement feature');
}
```

**After (MCP Workflow):**

```typescript
import { MCPServer, AgentWorkflow } from '@superinstance/mcp-server';

// Structured workflow with MCP
async function implementFeature(description: string): Promise<void> {
  const server = new MCPServer();
  const workflow = new AgentWorkflow(server);

  const result = await workflow.execute('feature_implementation', {
    steps: [
      {
        name: 'analyze_requirements',
        tools: ['read_file', 'search_code'],
        prompt: `Analyze requirements for: ${description}`
      },
      {
        name: 'generate_code',
        tools: ['code_execution', 'write_file'],
        depends_on: ['analyze_requirements']
      },
      {
        name: 'run_tests',
        tools: ['run_tests', 'read_file'],
        depends_on: ['generate_code']
      },
      {
        name: 'fix_failures',
        tools: ['code_execution', 'write_file'],
        condition: 'tests.failed',
        depends_on: ['run_tests']
      },
      {
        name: 'commit_changes',
        tools: ['git_stage', 'git_commit'],
        depends_on: ['fix_failures']
      }
    ]
  });

  return result.final_state;
}
```

---

## Step-by-Step Migration

### Step 1: Install MCP Server

```bash
# Install SuperInstance MCP server
pnpm add @superinstance/mcp-server

# Or install OpenHands MCP
pnpm add @openhands/mcp
```

### Step 2: Initialize MCP Server

```typescript
// src/mcp-server.ts
import { MCPServer } from '@superinstance/mcp-server';

export const mcpServer = new MCPServer({
  // Configuration
  workspace: '/path/to/workspace',
  sandbox: {
    enabled: true,
    timeout: 30000,
    memoryLimit: '512m'
  },
  git: {
    autoCommit: false,
    defaultBranch: 'main'
  }
});

// Initialize
await mcpServer.initialize();
```

### Step 3: Register Custom Tools

```typescript
// Register SuperInstance-specific tools
mcpServer.registerTool('studylog_generate_puzzle', {
  description: 'Generate an AI puzzle for StudyLoG',
  parameters: {
    type: 'object',
    properties: {
      topic: { type: 'string' },
      difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] }
    },
    required: ['topic']
  },
  handler: async (params) => {
    // Custom implementation
    return {
      puzzle: await generatePuzzle(params.topic, params.difficulty),
      tests: await generateTests(params.topic)
    };
  }
});
```

### Step 4: Update LLM Calls to Use MCP Tools

```typescript
// Before
const response = await openai.chat.completions.create({
  model: 'gpt-4',
  messages: [{ role: 'user', content: prompt }]
});

// After - with MCP tools
const response = await openai.chat.completions.create({
  model: 'gpt-4',
  tools: mcpServer.getOpenAITools(),
  tool_choice: 'auto',
  messages: [{ role: 'user', content: prompt }]
});

// Handle tool calls
if (response.choices[0].message.tool_calls) {
  for (const toolCall of response.choices[0].message.tool_calls) {
    const result = await mcpServer.callTool(
      toolCall.function.name,
      JSON.parse(toolCall.function.arguments)
    );
    // Use result...
  }
}
```

### Step 5: Replace Custom Executors

```typescript
// Before
const executor = new CustomPythonExecutor();
const result = await executor.execute(code);

// After
const result = await mcpServer.callTool('execute_code', {
  code,
  language: 'python',
  timeout: 30000
});
```

### Step 6: Replace File Operations

```typescript
// Before
await fs.writeFile(path, content);
const content = await fs.readFile(path, 'utf-8');

// After
await mcpServer.callTool('write_file', { path, content });
const result = await mcpServer.callTool('read_file', { path });
```

### Step 7: Add MCP to IDE Integration

```typescript
// For Theia IDE integration
import { TheiaMCPBridge } from '@superinstance/theia-mcp';

const bridge = new TheiaMCPBridge(mcpServer);

// Expose tools to Theia
theiaExtension.registerMCPTools(bridge.getTools());
```

---

## Breaking Changes

### 1. Tool Response Format

**Before:**
```typescript
interface CustomResult {
  data: any;
  error?: string;
}
```

**After:**
```typescript
interface MCPToolResult {
  content: Array<{
    type: 'text' | 'image' | 'resource';
    text?: string;
    data?: string;
  }>;
  isError?: boolean;
}
```

### 2. Error Handling

**Before:**
```typescript
try {
  return await customOperation();
} catch (error) {
  return { success: false, error: error.message };
}
```

**After:**
```typescript
const result = await mcpServer.callTool('operation', params);
if (result.isError) {
  // Handle error from result.content[0].text
}
```

### 3. Streaming Responses

**Before:**
```typescript
const stream = await openai.chat.completions.create({
  model: 'gpt-4',
  stream: true
});

for await (const chunk of stream) {
  // Handle chunk
}
```

**After:**
```typescript
const stream = await mcpServer.streamTool('execute_code', {
  code,
  language: 'python'
});

for await (const chunk of stream) {
  // Handle stdout/stderr in real-time
  if (chunk.type === 'stdout') {
    console.log(chunk.data);
  }
}
```

---

## Best Practices

### 1. Validate Tool Results

```typescript
const result = await mcpServer.callTool('execute_code', params);

// Always check for errors
if (result.isError) {
  throw new MCPError(result.content[0].text);
}

// Validate expected structure
if (!result.content[0].text) {
  throw new Error('Unexpected result format');
}
```

### 2. Use Timeouts Appropriately

```typescript
// Set timeouts based on operation type
const timeouts = {
  quick: 5000,      // Code validation, linting
  normal: 30000,    // Test execution, file operations
  long: 120000      // Large code generation, training
};

await mcpServer.callTool('execute_code', {
  code: largeCode,
  timeout: timeouts.long
});
```

### 3. Implement Retry Logic

```typescript
async function callToolWithRetry(
  toolName: string,
  params: any,
  maxRetries = 3
) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await mcpServer.callTool(toolName, params);
    } catch (error) {
      if (i === maxRetries - 1) throw;

      // Exponential backoff
      await sleep(Math.pow(2, i) * 1000);
    }
  }
}
```

### 4. Cache Tool Results

```typescript
const cache = new LRUCache<string, MCPToolResult>({ max: 100 });

async function cachedToolCall(
  toolName: string,
  params: any
): Promise<MCPToolResult> {
  const key = `${toolName}:${JSON.stringify(params)}`;

  let result = cache.get(key);
  if (!result) {
    result = await mcpServer.callTool(toolName, params);
    cache.set(key, result);
  }

  return result;
}
```

### 5. Monitor Tool Usage

```typescript
// Track tool usage for analytics
mcpServer.on('tool_called', (event) => {
  analytics.track('mcp_tool_call', {
    tool: event.tool,
    duration: event.duration,
    success: !event.error,
    timestamp: Date.now()
  });
});
```

---

## Troubleshooting

### Issue: "Tool not found"

**Problem:** Tool not registered or name mismatch

**Solution:**
```typescript
// List available tools
const tools = await mcpServer.listTools();
console.log('Available tools:', tools.map(t => t.name));

// Use exact tool name
await mcpServer.callTool('exact_tool_name', params);
```

### Issue: "Sandbox timeout"

**Problem:** Code execution taking too long

**Solution:**
```typescript
// Increase timeout or optimize code
await mcpServer.callTool('execute_code', {
  code: optimizedCode,
  timeout: 60000  // 60 seconds
});

// Or use async execution
const jobId = await mcpServer.callTool('execute_code_async', {
  code,
  callback_url: '/api/results'
});
```

### Issue: "File not found"

**Problem:** Path resolution issues

**Solution:**
```typescript
// Use absolute paths or workspace-relative paths
await mcpServer.callTool('write_file', {
  path: '/absolute/path/to/file.py',  // Absolute
  // or
  path: 'src/relative/path.py',      // Workspace-relative
  content
});

// List workspace to understand structure
const workspace = await mcpServer.callTool('list_workspace', {});
```

### Issue: "Git operation failed"

**Problem:** Git repository not initialized or wrong branch

**Solution:**
```typescript
// Check git status first
const status = await mcpServer.callTool('git_status', {});

if (!status.initialized) {
  await mcpServer.callTool('git_init', {});
}

// Ensure correct branch
if (status.branch !== targetBranch) {
  await mcpServer.callTool('git_checkout', { branch: targetBranch });
}
```

---

## Migration Checklist

### Pre-Migration

- [ ] Audit current code generation/execution patterns
- [ ] Identify custom file operations
- [ ] Map git operations to MCP tools
- [ ] Install MCP dependencies
- [ ] Configure MCP server

### Migration

- [ ] Initialize MCP server
- [ ] Register custom tools
- [ ] Replace direct LLM calls with MCP-augmented calls
- [ ] Migrate file operations
- [ ] Migrate code execution
- [ ] Migrate git operations
- [ ] Update IDE integration

### Post-Migration

- [ ] Test all tool operations
- [ ] Verify error handling
- [ ] Check sandbox security
- [ ] Monitor tool usage
- [ ] Update documentation
- [ ] Remove old code

---

## Estimated Migration Effort

| Component | Estimated Time | Lines of Code |
|-----------|----------------|---------------|
| MCP server setup | 1-2 hours | ~50 LOC |
| Custom tool registration | 2-4 hours | ~100 LOC |
| LLM call migration | 2-3 hours | ~80 LOC |
| File operation migration | 2-3 hours | ~60 LOC |
| Code execution migration | 2-4 hours | ~100 LOC |
| Git operation migration | 1-2 hours | ~50 LOC |
| Testing and validation | 4-6 hours | ~150 LOC |
| **Total** | **1-2 days** | ~590 LOC |

---

## Resources

- [MCP Specification](https://modelcontextprotocol.io/)
- [OpenHands Documentation](https://docs.openhands.ai/)
- [SuperInstance MCP Server](/backend/workers/mcp-server/)
- [Theia MCP Integration](/apps/theia-ide/extensions/si-openhands/)

---

*Document Version: 1.0.0*
*For: SuperInstance.AI Project*
*Related: AGENT_ORCHESTRATION_PLAN.md, MIGRATING_TO_LANGGRAPH.md*
