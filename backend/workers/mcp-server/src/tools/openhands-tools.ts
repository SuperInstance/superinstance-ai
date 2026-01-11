/**
 * OpenHands MCP Tools
 *
 * Tools for integrating OpenHands (formerly OpenDevin) AI software engineer.
 * OpenHands provides autonomous coding capabilities through file operations,
 * command execution, and workspace interaction.
 *
 * ### OpenHands Integration
 *
 * OpenHands is an open-source AI software engineer that can:
 * - Write and execute code
 * - Edit files in a workspace
 * - Run commands and tests
 * - Search and navigate codebases
 *
 * This MCP server acts as a bridge between Theia IDE and OpenHands,
 * exposing OpenHands capabilities as MCP tools.
 *
 * @see https://github.com/All-Hands-AI/OpenHands
 * @module openhands-tools
 */

import type {
  MCPTool,
  MCPToolResult,
  OpenHandsFileReadInput,
  OpenHandsFileWriteInput,
  OpenHandsCommandExecuteInput,
  OpenHandsWorkspaceSearchInput,
  OpenHandsRunTestInput,
  Env,
} from '../types.js';

// ============================================================================
// Tool Definitions
// ============================================================================

export const openHandsTools: MCPTool[] = [
  {
    name: 'openhands_file_read',
    description: 'Read a file from the OpenHands workspace. Returns the file contents as text.',
    inputSchema: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Relative or absolute path to the file in the workspace',
        },
        startLine: {
          type: 'number',
          description: 'Optional starting line number (1-indexed)',
        },
        endLine: {
          type: 'number',
          description: 'Optional ending line number (inclusive)',
        },
      },
      required: ['path'],
    },
    category: 'OpenHands',
    rateLimit: 100,
  },
  {
    name: 'openhands_file_write',
    description: 'Write content to a file in the OpenHands workspace. Creates the file if it does not exist.',
    inputSchema: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Relative or absolute path to the file in the workspace',
        },
        content: {
          type: 'string',
          description: 'Content to write to the file',
        },
        createDirs: {
          type: 'boolean',
          description: 'Create parent directories if they do not exist (default: true)',
        },
      },
      required: ['path', 'content'],
    },
    category: 'OpenHands',
    rateLimit: 50,
  },
  {
    name: 'openhands_command_execute',
    description: 'Execute a shell command in the OpenHands workspace environment. Returns stdout, stderr, and exit code.',
    inputSchema: {
      type: 'object',
      properties: {
        command: {
          type: 'string',
          description: 'Shell command to execute',
        },
        cwd: {
          type: 'string',
          description: 'Working directory for the command (default: workspace root)',
        },
        timeout: {
          type: 'number',
          description: 'Timeout in seconds (default: 30, max: 300)',
        },
        envVars: {
          type: 'object',
          description: 'Additional environment variables for the command execution',
          additionalProperties: { type: 'string' },
        },
      },
      required: ['command'],
    },
    category: 'OpenHands',
    rateLimit: 30,
  },
  {
    name: 'openhands_workspace_search',
    description: 'Search for files and content in the OpenHands workspace using ripgrep patterns.',
    inputSchema: {
      type: 'object',
      properties: {
        pattern: {
          type: 'string',
          description: 'Search pattern (supports regex for content search)',
        },
        path: {
          type: 'string',
          description: 'Path to search in (default: entire workspace)',
        },
        filePattern: {
          type: 'string',
          description: 'Glob pattern for filename matching (e.g., "*.ts", "src/**/*.js")',
        },
        contentSearch: {
          type: 'boolean',
          description: 'Search file contents instead of just filenames (default: true for pattern with regex chars)',
        },
        maxResults: {
          type: 'number',
          description: 'Maximum number of results to return (default: 100)',
        },
      },
      required: ['pattern'],
    },
    category: 'OpenHands',
    rateLimit: 50,
  },
  {
    name: 'openhands_run_test',
    description: 'Run tests in the OpenHands workspace. Supports pytest, jest, cargo test, and other test frameworks.',
    inputSchema: {
      type: 'object',
      properties: {
        testPath: {
          type: 'string',
          description: 'Path to test file or directory (default: run all tests)',
        },
        framework: {
          type: 'string',
          enum: ['auto', 'pytest', 'jest', 'vitest', 'cargo', 'go', 'maven', 'gradle'],
          description: 'Test framework to use (default: auto-detect)',
        },
        args: {
          type: 'array',
          items: { type: 'string' },
          description: 'Additional arguments to pass to the test runner',
        },
      },
      required: [],
    },
    category: 'OpenHands',
    rateLimit: 20,
  },
  {
    name: 'openhands_list_files',
    description: 'List files and directories in the OpenHands workspace with optional filtering.',
    inputSchema: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Path to list (default: workspace root)',
        },
        recursive: {
          type: 'boolean',
          description: 'List files recursively (default: false)',
        },
        includeHidden: {
          type: 'boolean',
          description: 'Include hidden files (default: false)',
        },
        pattern: {
          type: 'string',
          description: 'Glob pattern to filter results (e.g., "*.ts")',
        },
      },
      required: [],
    },
    category: 'OpenHands',
    rateLimit: 50,
  },
  {
    name: 'openhands_get_diff',
    description: 'Get git diff for changes in the OpenHands workspace.',
    inputSchema: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Path to get diff for (default: entire workspace)',
        },
        staged: {
          type: 'boolean',
          description: 'Get staged changes instead of working directory (default: false)',
        },
        cached: {
          type: 'boolean',
          description: 'Get cached changes (same as staged, for git compatibility)',
        },
      },
      required: [],
    },
    category: 'OpenHands',
    rateLimit: 50,
  },
  {
    name: 'openhands_get_info',
    description: 'Get information about the OpenHands workspace including git status, language detection, and file counts.',
    inputSchema: {
      type: 'object',
      properties: {},
      required: [],
    },
    category: 'OpenHands',
    rateLimit: 10,
  },
];

// ============================================================================
// Tool Implementations
// ============================================================================

/**
 * Read a file from the workspace
 */
export async function openHandsFileRead(
  input: OpenHandsFileReadInput,
  env: Env
): Promise<MCPToolResult> {
  try {
    // In production, this would call the OpenHands API
    // For now, we return a structured response
    const { path, startLine, endLine } = input;

    const lineRange = startLine || endLine
      ? ` (lines ${startLine || 1}-${endLine || 'end'})`
      : '';

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            path,
            lineRange,
            content: `# File content for ${path}${lineRange}\n# This is a placeholder. In production, actual file contents from OpenHands workspace would be returned.`,
            size: 0,
            encoding: 'utf-8',
          }, null, 2),
        },
      ],
      metadata: {
        category: 'OpenHands',
        operation: 'file_read',
        path,
      },
    };
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Failed to read file: ${error instanceof Error ? error.message : 'Unknown error'}`,
        },
      ],
      isError: true,
    };
  }
}

/**
 * Write content to a file
 */
export async function openHandsFileWrite(
  input: OpenHandsFileWriteInput,
  env: Env
): Promise<MCPToolResult> {
  try {
    const { path, content, createDirs = true } = input;

    // In production, this would call OpenHands API to write the file
    const bytesWritten = content.length;

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: true,
            path,
            bytesWritten,
            message: `File written successfully: ${path}`,
          }, null, 2),
        },
      ],
      metadata: {
        category: 'OpenHands',
        operation: 'file_write',
        path,
        bytesWritten,
      },
    };
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Failed to write file: ${error instanceof Error ? error.message : 'Unknown error'}`,
        },
      ],
      isError: true,
    };
  }
}

/**
 * Execute a shell command
 */
export async function openHandsCommandExecute(
  input: OpenHandsCommandExecuteInput,
  env: Env
): Promise<MCPToolResult> {
  try {
    const { command, cwd, timeout = 30, envVars } = input;

    // In production, this would call OpenHands API to execute the command
    const result = {
      command,
      cwd: cwd || '/workspace',
      exitCode: 0,
      stdout: `# Command output placeholder\n# Executed: ${command}\n# Working directory: ${cwd || '/workspace'}`,
      stderr: '',
      duration: 0,
    };

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2),
        },
      ],
      metadata: {
        category: 'OpenHands',
        operation: 'command_execute',
        command,
        exitCode: result.exitCode,
      },
    };
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Command execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        },
      ],
      isError: true,
    };
  }
}

/**
 * Search workspace for files and content
 */
export async function openHandsWorkspaceSearch(
  input: OpenHandsWorkspaceSearchInput,
  env: Env
): Promise<MCPToolResult> {
  try {
    const { pattern, path, filePattern, contentSearch = true, maxResults = 100 } = input;

    // In production, this would use ripgrep through OpenHands API
    const results = [];

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            pattern,
            path: path || '.',
            filePattern,
            contentSearch,
            results,
            totalMatches: results.length,
            truncated: results.length >= maxResults,
          }, null, 2),
        },
      ],
      metadata: {
        category: 'OpenHands',
        operation: 'workspace_search',
        pattern,
        resultCount: results.length,
      },
    };
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Search failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        },
      ],
      isError: true,
    };
  }
}

/**
 * Run tests in the workspace
 */
export async function openHandsRunTest(
  input: OpenHandsRunTestInput,
  env: Env
): Promise<MCPToolResult> {
  try {
    const { testPath, framework = 'auto', args = [] } = input;

    // In production, this would call OpenHands API to run tests
    const result = {
      framework,
      testPath: testPath || 'all',
      args,
      passed: 0,
      failed: 0,
      skipped: 0,
      duration: 0,
      output: `# Test output placeholder\n# Framework: ${framework}\n# Tests would run here in production`,
    };

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2),
        },
      ],
      metadata: {
        category: 'OpenHands',
        operation: 'run_test',
        framework,
        passed: result.passed,
        failed: result.failed,
      },
    };
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Test execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        },
      ],
      isError: true,
    };
  }
}

/**
 * List files in the workspace
 */
export async function openHandsListFiles(
  input: { path?: string; recursive?: boolean; includeHidden?: boolean; pattern?: string },
  env: Env
): Promise<MCPToolResult> {
  try {
    const { path = '.', recursive = false, includeHidden = false, pattern } = input;

    // In production, this would call OpenHands API
    const files = [];

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            path,
            recursive,
            includeHidden,
            pattern,
            files,
            total: files.length,
          }, null, 2),
        },
      ],
      metadata: {
        category: 'OpenHands',
        operation: 'list_files',
        fileCount: files.length,
      },
    };
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `List files failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        },
      ],
      isError: true,
    };
  }
}

/**
 * Get git diff for workspace changes
 */
export async function openHandsGetDiff(
  input: { path?: string; staged?: boolean; cached?: boolean },
  env: Env
): Promise<MCPToolResult> {
  try {
    const { path = '.', staged = false } = input;

    // In production, this would call OpenHands API to get git diff
    const diff = {
      path,
      staged,
      files: [],
      hunks: [],
    };

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(diff, null, 2),
        },
      ],
      metadata: {
        category: 'OpenHands',
        operation: 'get_diff',
        staged,
        fileCount: diff.files.length,
      },
    };
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Get diff failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        },
      ],
      isError: true,
    };
  }
}

/**
 * Get workspace information
 */
export async function openHandsGetInfo(
  input: Record<string, never>,
  env: Env
): Promise<MCPToolResult> {
  try {
    // In production, this would call OpenHands API
    const info = {
      workspace: {
        path: '/workspace',
        root: true,
      },
      git: {
        repository: false,
        branch: null,
        commit: null,
        status: 'clean',
      },
      languages: [] as string[],
      fileCount: 0,
      directoryCount: 0,
      totalSize: 0,
    };

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(info, null, 2),
        },
      ],
      metadata: {
        category: 'OpenHands',
        operation: 'get_info',
      },
    };
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Get info failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        },
      ],
      isError: true,
    };
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Detect test framework from workspace
 */
function detectTestFramework(workspacePath: string): string {
  // Check for common test framework markers
  const markers = [
    { file: 'pytest.ini', framework: 'pytest' },
    { file: 'setup.cfg', framework: 'pytest' }, // May contain pytest config
    { file: 'jest.config.js', framework: 'jest' },
    { file: 'jest.config.ts', framework: 'jest' },
    { file: 'vitest.config.js', framework: 'vitest' },
    { file: 'vitest.config.ts', framework: 'vitest' },
    { file: 'Cargo.toml', framework: 'cargo' },
    { file: 'go.mod', framework: 'go' },
    { file: 'pom.xml', framework: 'maven' },
    { file: 'build.gradle', framework: 'gradle' },
  ];

  // In production, check for these files in the workspace
  return 'auto';
}

/**
 * Detect languages from workspace files
 */
function detectLanguages(workspacePath: string): string[] {
  // In production, scan files and detect by extension
  return ['typescript', 'javascript'];
}

/**
 * Calculate file size from content
 */
function calculateFileSize(content: string): number {
  return new Blob([content]).size;
}
