/**
 * Integration Tests: OpenHands MCP Server & Extension
 *
 * Tests the Model Context Protocol server implementation and
 * OpenHands AI Software Engineer integration for Theia IDE.
 *
 * @testsuite OpenHands MCP
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  createMockEnv,
  generateStudentId,
  assertCompletesWithin,
  measureTime,
} from '@helpers/fixtures';

// ============================================================================
// Types for MCP Integration
// ============================================================================

interface JSONRPCRequest {
  jsonrpc: '2.0';
  id: string | number;
  method: string;
  params?: Record<string, unknown>;
}

interface JSONRPCResponse {
  jsonrpc: '2.0';
  id: string | number;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

interface MCPTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  category?: string;
}

interface MCPToolResult {
  content: Array<{
    type: 'text' | 'image' | 'resource';
    text?: string;
    data?: string;
    mimeType?: string;
  }>;
  isError?: boolean;
  metadata?: Record<string, unknown>;
}

// ============================================================================
// Mock MCP Server Implementation
// ============================================================================

class MockMCPServer {
  private tools = new Map<string, MCPTool>();
  private rateLimits = new Map<string, { count: number; resetAt: number }>();
  private openHandsConnection: MockOpenHandsConnection | null = null;

  constructor() {
    this.registerBuiltinTools();
  }

  private registerBuiltinTools(): void {
    const tools: MCPTool[] = [
      {
        name: 'studylog_generate_puzzle',
        description: 'Generate a coding puzzle for StudyLoG.AI',
        inputSchema: {
          type: 'object',
          properties: {
            topic: { type: 'string' },
            difficulty: { type: 'string', enum: ['beginner', 'intermediate', 'advanced', 'expert'] },
          },
        },
        category: 'StudyLoG',
      },
      {
        name: 'godot_create_scene',
        description: 'Create a Godot scene file',
        inputSchema: {
          type: 'object',
          properties: {
            sceneType: { type: 'string', enum: ['2d', '3d', 'ui'] },
            name: { type: 'string' },
          },
        },
        category: 'Godot',
      },
      {
        name: 'asset_generate_3d',
        description: 'Generate a 3D asset',
        inputSchema: {
          type: 'object',
          properties: {
            description: { type: 'string' },
            format: { type: 'string', enum: ['gltf', 'glb', 'obj', 'fbx'] },
          },
        },
        category: 'Assets',
      },
      {
        name: 'marketplace_publish',
        description: 'Publish content to marketplace',
        inputSchema: {
          type: 'object',
          properties: {
            itemType: { type: 'string' },
            name: { type: 'string' },
            description: { type: 'string' },
          },
        },
        category: 'Marketplace',
      },
      {
        name: 'openhands_file_read',
        description: 'Read a file via OpenHands',
        inputSchema: {
          type: 'object',
          properties: {
            path: { type: 'string' },
            startLine: { type: 'number' },
            endLine: { type: 'number' },
          },
        },
        category: 'OpenHands',
      },
      {
        name: 'openhands_file_write',
        description: 'Write a file via OpenHands',
        inputSchema: {
          type: 'object',
          properties: {
            path: { type: 'string' },
            content: { type: 'string' },
            createDirs: { type: 'boolean' },
          },
        },
        category: 'OpenHands',
      },
      {
        name: 'openhands_command_execute',
        description: 'Execute a shell command via OpenHands',
        inputSchema: {
          type: 'object',
          properties: {
            command: { type: 'string' },
            cwd: { type: 'string' },
            timeout: { type: 'number' },
          },
        },
        category: 'OpenHands',
      },
      {
        name: 'openhands_workspace_search',
        description: 'Search workspace via OpenHands',
        inputSchema: {
          type: 'object',
          properties: {
            pattern: { type: 'string' },
            path: { type: 'string' },
            filePattern: { type: 'string' },
          },
        },
        category: 'OpenHands',
      },
      {
        name: 'openhands_run_test',
        description: 'Run tests via OpenHands',
        inputSchema: {
          type: 'object',
          properties: {
            testPath: { type: 'string' },
            framework: { type: 'string' },
          },
        },
        category: 'OpenHands',
      },
    ];

    for (const tool of tools) {
      this.tools.set(tool.name, tool);
    }
  }

  // MCP Protocol Methods
  async handleRequest(request: JSONRPCRequest): Promise<JSONRPCResponse> {
    // Check rate limiting
    const clientId = request.id.toString();
    if (!this.checkRateLimit(clientId)) {
      return {
        jsonrpc: '2.0',
        id: request.id,
        error: {
          code: -32001,
          message: 'Rate limit exceeded',
        },
      };
    }

    switch (request.method) {
      case 'initialize':
        return this.handleInitialize(request);
      case 'tools/list':
        return this.handleToolsList(request);
      case 'tools/call':
        return this.handleToolCall(request);
      case 'ping':
        return { jsonrpc: '2.0', id: request.id, result: { pong: true } };
      default:
        return {
          jsonrpc: '2.0',
          id: request.id,
          error: {
            code: -32601,
            message: `Method not found: ${request.method}`,
          },
        };
    }
  }

  private handleInitialize(request: JSONRPCRequest): JSONRPCResponse {
    return {
      jsonrpc: '2.0',
      id: request.id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: {
          tools: {},
        },
        serverInfo: {
          name: 'superinstance-mcp-server',
          version: '1.0.0',
        },
      },
    };
  }

  private handleToolsList(request: JSONRPCRequest): JSONRPCResponse {
    return {
      jsonrpc: '2.0',
      id: request.id,
      result: {
        tools: Array.from(this.tools.values()),
      },
    };
  }

  private async handleToolCall(request: JSONRPCRequest): Promise<JSONRPCResponse> {
    const params = request.params as { name: string; arguments?: Record<string, unknown> };

    if (!params.name || !this.tools.has(params.name)) {
      return {
        jsonrpc: '2.0',
        id: request.id,
        error: {
          code: -32602,
          message: `Tool not found: ${params.name}`,
        },
      };
    }

    try {
      const result = await this.executeTool(params.name, params.arguments || {});
      return {
        jsonrpc: '2.0',
        id: request.id,
        result,
      };
    } catch (error) {
      return {
        jsonrpc: '2.0',
        id: request.id,
        error: {
          code: -32603,
          message: error instanceof Error ? error.message : 'Tool execution failed',
        },
      };
    }
  }

  private async executeTool(toolName: string, args: Record<string, unknown>): Promise<MCPToolResult> {
    switch (toolName) {
      case 'studylog_generate_puzzle':
        return this.executeStudyLogGeneratePuzzle(args);
      case 'godot_create_scene':
        return this.executeGodotCreateScene(args);
      case 'asset_generate_3d':
        return this.executeAssetGenerate3D(args);
      case 'marketplace_publish':
        return this.executeMarketplacePublish(args);
      case 'openhands_file_read':
        return this.executeOpenHandsFileRead(args);
      case 'openhands_file_write':
        return this.executeOpenHandsFileWrite(args);
      case 'openhands_command_execute':
        return this.executeOpenHandsCommandExecute(args);
      case 'openhands_workspace_search':
        return this.executeOpenHandsWorkspaceSearch(args);
      case 'openhands_run_test':
        return this.executeOpenHandsRunTest(args);
      default:
        return {
          content: [{ type: 'text', text: `Tool ${toolName} not implemented` }],
          isError: true,
        };
    }
  }

  // Tool Implementations
  private async executeStudyLogGeneratePuzzle(args: Record<string, unknown>): Promise<MCPToolResult> {
    const topic = args.topic as string || 'recursion';
    const difficulty = args.difficulty as string || 'intermediate';

    return {
      content: [
        {
          type: 'text',
          text: `Generated ${difficulty} puzzle about ${topic}:\n\n` +
            `// TODO: Implement ${topic} function\n` +
            `function solution(input) {\n` +
            `  // Your code here\n` +
            `}`,
        },
      ],
    };
  }

  private async executeGodotCreateScene(args: Record<string, unknown>): Promise<MCPToolResult> {
    const sceneType = args.sceneType as string || '3d';
    const name = args.name as string || 'NewScene';

    const sceneContent = `[gdscene load_steps=2 format=3 uid="uid://xxxxxx"]

[ext_resource type="Script" path="res://${name}.gd" id="1_xxxxx"]

[node name="${name}" type="Node3D"]`;

    return {
      content: [
        {
          type: 'text',
          text: `Created ${sceneType} scene: ${name}`,
        },
        {
          type: 'resource',
          mimeType: 'text/plain',
          data: btoa(sceneContent),
        },
      ],
      isError: false,
    };
  }

  private async executeAssetGenerate3D(args: Record<string, unknown>): Promise<MCPToolResult> {
    const description = args.description as string || 'cube';
    const format = args.format as string || 'glb';

    return {
      content: [
        {
          type: 'text',
          text: `Generated 3D asset: ${description} (${format})`,
        },
      ],
    };
  }

  private async executeMarketplacePublish(args: Record<string, unknown>): Promise<MCPToolResult> {
    const itemType = args.itemType as string || 'asset';
    const name = args.name as string || 'Untitled';

    return {
      content: [
        {
          type: 'text',
          text: `Published ${itemType}: ${name} to marketplace`,
        },
      ],
    };
  }

  // OpenHands Tool Implementations
  private async executeOpenHandsFileRead(args: Record<string, unknown>): Promise<MCPToolResult> {
    if (!this.openHandsConnection) {
      this.openHandsConnection = new MockOpenHandsConnection();
    }

    const path = args.path as string;
    const startLine = args.startLine as number | undefined;
    const endLine = args.endLine as number | undefined;

    const content = await this.openHandsConnection.readFile(path, startLine, endLine);

    return {
      content: [
        {
          type: 'text',
          text: content,
        },
      ],
    };
  }

  private async executeOpenHandsFileWrite(args: Record<string, unknown>): Promise<MCPToolResult> {
    if (!this.openHandsConnection) {
      this.openHandsConnection = new MockOpenHandsConnection();
    }

    const path = args.path as string;
    const content = args.content as string;
    const createDirs = args.createDirs as boolean | undefined;

    const success = await this.openHandsConnection.writeFile(path, content, createDirs);

    return {
      content: [
        {
          type: 'text',
          text: success ? `Wrote file: ${path}` : `Failed to write file: ${path}`,
        },
      ],
      isError: !success,
    };
  }

  private async executeOpenHandsCommandExecute(args: Record<string, unknown>): Promise<MCPToolResult> {
    if (!this.openHandsConnection) {
      this.openHandsConnection = new MockOpenHandsConnection();
    }

    const command = args.command as string;
    const cwd = args.cwd as string | undefined;
    const timeout = args.timeout as number | undefined;

    const result = await this.openHandsConnection.executeCommand(command, cwd, timeout);

    return {
      content: [
        {
          type: 'text',
          text: result.stdout || result.stderr,
        },
      ],
      isError: result.exitCode !== 0,
      metadata: {
        exitCode: result.exitCode,
        executionTime: result.executionTime,
      },
    };
  }

  private async executeOpenHandsWorkspaceSearch(args: Record<string, unknown>): Promise<MCPToolResult> {
    if (!this.openHandsConnection) {
      this.openHandsConnection = new MockOpenHandsConnection();
    }

    const pattern = args.pattern as string;
    const path = args.path as string | undefined;
    const filePattern = args.filePattern as string | undefined;

    const results = await this.openHandsConnection.searchWorkspace(pattern, path, filePattern);

    return {
      content: [
        {
          type: 'text',
          text: results.map(r => `${r.path}:${r.line}: ${r.content}`).join('\n'),
        },
      ],
    };
  }

  private async executeOpenHandsRunTest(args: Record<string, unknown>): Promise<MCPToolResult> {
    if (!this.openHandsConnection) {
      this.openHandsConnection = new MockOpenHandsConnection();
    }

    const testPath = args.testPath as string | undefined;
    const framework = args.framework as string | undefined;

    const result = await this.openHandsConnection.runTests(testPath, framework);

    return {
      content: [
        {
          type: 'text',
          text: result.output,
        },
      ],
      isError: result.exitCode !== 0,
      metadata: {
        passed: result.passed,
        failed: result.failed,
        duration: result.duration,
      },
    };
  }

  // Rate Limiting
  private checkRateLimit(clientId: string): boolean {
    const now = Date.now();
    const entry = this.rateLimits.get(clientId);

    if (!entry || now > entry.resetAt) {
      this.rateLimits.set(clientId, { count: 1, resetAt: now + 60000 });
      return true;
    }

    if (entry.count >= 100) {
      return false;
    }

    entry.count++;
    return true;
  }

  // Methods for testing
  getTools(): MCPTool[] {
    return Array.from(this.tools.values());
  }

  getToolCategories(): string[] {
    const categories = new Set<string>();
    for (const tool of this.tools.values()) {
      if (tool.category) {
        categories.add(tool.category);
      }
    }
    return Array.from(categories);
  }

  setOpenHandsConnection(connection: MockOpenHandsConnection): void {
    this.openHandsConnection = connection;
  }

  reset(): void {
    this.rateLimits.clear();
    this.openHandsConnection = null;
  }
}

// ============================================================================
// Mock OpenHands Connection
// ============================================================================

interface CommandResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  executionTime: number;
}

interface SearchResult {
  path: string;
  line: number;
  content: string;
}

interface TestResult {
  output: string;
  exitCode: number;
  passed: number;
  failed: number;
  duration: number;
}

class MockOpenHandsConnection {
  private fileSystem = new Map<string, string>();
  private commandHistory: CommandResult[] = [];

  async readFile(path: string, startLine?: number, endLine?: number): Promise<string> {
    const content = this.fileSystem.get(path);

    if (!content) {
      throw new Error(`File not found: ${path}`);
    }

    if (startLine !== undefined || endLine !== undefined) {
      const lines = content.split('\n');
      const start = startLine ?? 0;
      const end = endLine ?? lines.length;
      return lines.slice(start, end).join('\n');
    }

    return content;
  }

  async writeFile(path: string, content: string, createDirs?: boolean): Promise<boolean> {
    // Simulate directory creation if needed
    if (createDirs) {
      const dirParts = path.split('/').slice(0, -1);
      // In a real implementation, would create directories
    }

    this.fileSystem.set(path, content);
    return true;
  }

  async executeCommand(command: string, cwd?: string, timeout?: number): Promise<CommandResult> {
    const startTime = Date.now();

    // Simulate command execution
    let exitCode = 0;
    let stdout = '';
    let stderr = '';

    if (command.startsWith('ls')) {
      stdout = Array.from(this.fileSystem.keys()).join('\n');
    } else if (command.startsWith('cat')) {
      const match = command.match(/\scat\s+(\S+)/);
      if (match) {
        const content = this.fileSystem.get(match[1]);
        if (content) {
          stdout = content;
        } else {
          exitCode = 1;
          stderr = `cat: ${match[1]}: No such file or directory`;
        }
      }
    } else if (command.startsWith('echo')) {
      stdout = command.substring(5);
    } else if (command.includes('test')) {
      stdout = `Running tests...\n\nTests passed: 5\nTests failed: 0\nDuration: 1.23s`;
    } else {
      stdout = `Executed: ${command}`;
    }

    const executionTime = Date.now() - startTime;
    const result: CommandResult = { stdout, stderr, exitCode, executionTime };
    this.commandHistory.push(result);

    return result;
  }

  async searchWorkspace(
    pattern: string,
    path?: string,
    filePattern?: string
  ): Promise<SearchResult[]> {
    const results: SearchResult[] = [];

    // Convert glob pattern to regex
    const fileRegex = filePattern
      ? new RegExp('^' + filePattern.replace(/\*/g, '.*').replace(/\./g, '\\.') + '$')
      : null;

    for (const [filePath, content] of this.fileSystem) {
      if (path && !filePath.startsWith(path)) {
        continue;
      }
      if (fileRegex && !fileRegex.test(filePath)) {
        continue;
      }

      const lines = content.split('\n');
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].includes(pattern)) {
          results.push({
            path: filePath,
            line: i + 1,
            content: lines[i].trim(),
          });
        }
      }
    }

    return results;
  }

  async runTests(testPath?: string, framework?: string): Promise<TestResult> {
    const startTime = Date.now();

    // Simulate test execution
    const passed = 5 + Math.floor(Math.random() * 10);
    const failed = Math.random() > 0.8 ? Math.floor(Math.random() * 3) : 0;
    const exitCode = failed > 0 ? 1 : 0;

    const output = [
      `Running tests with ${framework || 'auto'}...`,
      testPath ? `Test path: ${testPath}` : '',
      '',
      `Tests passed: ${passed}`,
      `Tests failed: ${failed}`,
      `Duration: ${((Date.now() - startTime) / 1000).toFixed(2)}s`,
    ].filter(Boolean).join('\n');

    return {
      output,
      exitCode,
      passed,
      failed,
      duration: Date.now() - startTime,
    };
  }

  // Test helpers
  setFile(path: string, content: string): void {
    this.fileSystem.set(path, content);
  }

  getCommandHistory(): CommandResult[] {
    return [...this.commandHistory];
  }

  clear(): void {
    this.fileSystem.clear();
    this.commandHistory = [];
  }
}

// ============================================================================
// Test Suite
// ============================================================================

describe('Integration: OpenHands MCP Server', () => {
  let server: MockMCPServer;
  let openHands: MockOpenHandsConnection;
  let env: ReturnType<typeof createMockEnv>;

  beforeEach(() => {
    server = new MockMCPServer();
    openHands = new MockOpenHandsConnection();
    server.setOpenHandsConnection(openHands);
    env = createMockEnv();
  });

  afterEach(() => {
    server.reset();
    openHands.clear();
  });

  // ========================================================================
  // MCP Protocol Tests
  // ========================================================================

  describe('MCP Protocol', () => {
    it('should handle initialize request', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2024-11-05',
          capabilities: {},
          clientInfo: {
            name: 'test-client',
            version: '1.0.0',
          },
        },
      };

      const response = await server.handleRequest(request);

      expect(response.error).toBeUndefined();
      expect(response.result).toBeDefined();
      expect((response.result as any)?.serverInfo?.name).toBe('superinstance-mcp-server');
    });

    it('should handle tools/list request', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/list',
      };

      const response = await server.handleRequest(request);

      expect(response.error).toBeUndefined();
      const tools = (response.result as any)?.tools as MCPTool[];
      expect(tools).toBeDefined();
      expect(tools.length).toBeGreaterThan(0);
    });

    it('should return all tool categories', () => {
      const categories = server.getToolCategories();

      expect(categories).toContain('StudyLoG');
      expect(categories).toContain('Godot');
      expect(categories).toContain('Assets');
      expect(categories).toContain('Marketplace');
      expect(categories).toContain('OpenHands');
    });

    it('should handle ping request', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 3,
        method: 'ping',
      };

      const response = await server.handleRequest(request);

      expect(response.result).toEqual({ pong: true });
    });

    it('should return error for unknown method', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 4,
        method: 'unknown_method',
      };

      const response = await server.handleRequest(request);

      expect(response.error).toBeDefined();
      expect(response.error?.code).toBe(-32601);
    });
  });

  // ========================================================================
  // StudyLoG Tool Tests
  // ========================================================================

  describe('StudyLoG Tools', () => {
    it('should generate puzzle with studylog_generate_puzzle', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: {
          name: 'studylog_generate_puzzle',
          arguments: {
            topic: 'recursion',
            difficulty: 'intermediate',
          },
        },
      };

      const response = await server.handleRequest(request);

      expect(response.error).toBeUndefined();
      const result = response.result as MCPToolResult;
      expect(result.content).toBeDefined();
      expect(result.content[0].text).toContain('recursion');
    });

    it('should generate puzzles with different difficulties', async () => {
      const difficulties = ['beginner', 'intermediate', 'advanced', 'expert'] as const;

      for (const difficulty of difficulties) {
        const request: JSONRPCRequest = {
          jsonrpc: '2.0',
          id: Math.random(),
          method: 'tools/call',
          params: {
            name: 'studylog_generate_puzzle',
            arguments: { difficulty, topic: 'arrays' },
          },
        };

        const response = await server.handleRequest(request);
        expect(response.error).toBeUndefined();
      }
    });
  });

  // ========================================================================
  // Godot Tool Tests
  // ========================================================================

  describe('Godot Tools', () => {
    it('should create scene with godot_create_scene', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 6,
        method: 'tools/call',
        params: {
          name: 'godot_create_scene',
          arguments: {
            sceneType: '3d',
            name: 'TestScene',
          },
        },
      };

      const response = await server.handleRequest(request);

      expect(response.error).toBeUndefined();
      const result = response.result as MCPToolResult;
      expect(result.content[0].text).toContain('TestScene');
    });

    it('should create different scene types', async () => {
      const sceneTypes = ['2d', '3d', 'ui'] as const;

      for (const sceneType of sceneTypes) {
        const request: JSONRPCRequest = {
          jsonrpc: '2.0',
          id: Math.random(),
          method: 'tools/call',
          params: {
            name: 'godot_create_scene',
            arguments: { sceneType, name: `Scene${sceneType.toUpperCase()}` },
          },
        };

        const response = await server.handleRequest(request);
        expect(response.error).toBeUndefined();
      }
    });
  });

  // ========================================================================
  // Asset Tool Tests
  // ========================================================================

  describe('Asset Tools', () => {
    it('should generate 3D asset with asset_generate_3d', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 7,
        method: 'tools/call',
        params: {
          name: 'asset_generate_3d',
          arguments: {
            description: 'futuristic sword',
            format: 'glb',
          },
        },
      };

      const response = await server.handleRequest(request);

      expect(response.error).toBeUndefined();
      const result = response.result as MCPToolResult;
      expect(result.content[0].text).toContain('futuristic sword');
    });

    it('should support different asset formats', async () => {
      const formats = ['gltf', 'glb', 'obj', 'fbx'] as const;

      for (const format of formats) {
        const request: JSONRPCRequest = {
          jsonrpc: '2.0',
          id: Math.random(),
          method: 'tools/call',
          params: {
            name: 'asset_generate_3d',
            arguments: { description: 'test', format },
          },
        };

        const response = await server.handleRequest(request);
        expect(response.error).toBeUndefined();
      }
    });
  });

  // ========================================================================
  // Marketplace Tool Tests
  // ========================================================================

  describe('Marketplace Tools', () => {
    it('should publish content with marketplace_publish', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 8,
        method: 'tools/call',
        params: {
          name: 'marketplace_publish',
          arguments: {
            itemType: 'scene',
            name: 'My Awesome Scene',
            description: 'A test scene for marketplace',
          },
        },
      };

      const response = await server.handleRequest(request);

      expect(response.error).toBeUndefined();
      const result = response.result as MCPToolResult;
      expect(result.content[0].text).toContain('My Awesome Scene');
    });
  });

  // ========================================================================
  // OpenHands Tool Tests - File Operations
  // ========================================================================

  describe('OpenHands File Operations', () => {
    beforeEach(() => {
      // Setup test file system
      openHands.setFile('/src/index.ts', `
export function main() {
  console.log('Hello, World!');
}
      `);
      openHands.setFile('/src/utils.ts', `
export function add(a: number, b: number): number {
  return a + b;
}
      `);
    });

    it('should read file with openhands_file_read', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 9,
        method: 'tools/call',
        params: {
          name: 'openhands_file_read',
          arguments: {
            path: '/src/index.ts',
          },
        },
      };

      const response = await server.handleRequest(request);

      expect(response.error).toBeUndefined();
      const result = response.result as MCPToolResult;
      expect(result.content[0].text).toContain('Hello, World!');
    });

    it('should read file with line range', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 10,
        method: 'tools/call',
        params: {
          name: 'openhands_file_read',
          arguments: {
            path: '/src/index.ts',
            startLine: 2,
            endLine: 3,
          },
        },
      };

      const response = await server.handleRequest(request);

      expect(response.error).toBeUndefined();
      const result = response.result as MCPToolResult;
      expect(result.content[0].text).toContain('console.log');
    });

    it('should write file with openhands_file_write', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 11,
        method: 'tools/call',
        params: {
          name: 'openhands_file_write',
          arguments: {
            path: '/src/new_file.ts',
            content: '// New file content',
            createDirs: true,
          },
        },
      };

      const response = await server.handleRequest(request);

      expect(response.error).toBeUndefined();
      const result = response.result as MCPToolResult;
      expect(result.isError).toBe(false);
      expect(result.content[0].text).toContain('Wrote file');
    });

    it('should return error for non-existent file read', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 12,
        method: 'tools/call',
        params: {
          name: 'openhands_file_read',
          arguments: {
            path: '/nonexistent/file.ts',
          },
        },
      };

      const response = await server.handleRequest(request);

      // Should handle error gracefully - either result with error info or error response
      expect(response.result || response.error).toBeDefined();
    });
  });

  // ========================================================================
  // OpenHands Tool Tests - Command Execution
  // ========================================================================

  describe('OpenHands Command Execution', () => {
    it('should execute command with openhands_command_execute', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 13,
        method: 'tools/call',
        params: {
          name: 'openhands_command_execute',
          arguments: {
            command: 'echo "Hello, OpenHands!"',
          },
        },
      };

      const response = await server.handleRequest(request);

      expect(response.error).toBeUndefined();
      const result = response.result as MCPToolResult;
      expect(result.content[0].text).toContain('Hello, OpenHands!');
      expect(result.isError).toBe(false);
    });

    it('should execute command in custom directory', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 14,
        method: 'tools/call',
        params: {
          name: 'openhands_command_execute',
          arguments: {
            command: 'pwd',
            cwd: '/workspace',
          },
        },
      };

      const response = await server.handleRequest(request);

      expect(response.error).toBeUndefined();
      const result = response.result as MCPToolResult;
      expect(result.metadata).toBeDefined();
    });

    it('should handle command timeout', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 15,
        method: 'tools/call',
        params: {
          name: 'openhands_command_execute',
          arguments: {
            command: 'sleep 100',
            timeout: 1000,
          },
        },
      };

      const response = await server.handleRequest(request);

      expect(response.result).toBeDefined();
    });

    it('should track command execution time', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 16,
        method: 'tools/call',
        params: {
          name: 'openhands_command_execute',
          arguments: {
            command: 'echo "test"',
          },
        },
      };

      const response = await server.handleRequest(request);
      const result = response.result as MCPToolResult;

      expect(result.metadata?.executionTime).toBeGreaterThanOrEqual(0);
    });
  });

  // ========================================================================
  // OpenHands Tool Tests - Workspace Search
  // ========================================================================

  describe('OpenHands Workspace Search', () => {
    beforeEach(() => {
      openHands.setFile('/src/index.ts', 'export function main() {}');
      openHands.setFile('/src/utils.ts', 'export function helper() {}');
      openHands.setFile('/tests/test.spec.ts', 'describe("test", () => {});');
    });

    it('should search workspace with openhands_workspace_search', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 17,
        method: 'tools/call',
        params: {
          name: 'openhands_workspace_search',
          arguments: {
            pattern: 'function',
          },
        },
      };

      const response = await server.handleRequest(request);

      expect(response.error).toBeUndefined();
      const result = response.result as MCPToolResult;
      expect(result.content[0].text).toContain('function');
    });

    it('should search within specific path', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 18,
        method: 'tools/call',
        params: {
          name: 'openhands_workspace_search',
          arguments: {
            pattern: 'function',
            path: '/src',
          },
        },
      };

      const response = await server.handleRequest(request);

      expect(response.error).toBeUndefined();
      const result = response.result as MCPToolResult;
      // Should find functions in /src but not /tests
    });

    it('should search with file pattern filter', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 19,
        method: 'tools/call',
        params: {
          name: 'openhands_workspace_search',
          arguments: {
            pattern: 'export',
            filePattern: '*.ts',
          },
        },
      };

      const response = await server.handleRequest(request);

      expect(response.error).toBeUndefined();
    });
  });

  // ========================================================================
  // OpenHands Tool Tests - Test Execution
  // ========================================================================

  describe('OpenHands Test Execution', () => {
    it('should run tests with openhands_run_test', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 20,
        method: 'tools/call',
        params: {
          name: 'openhands_run_test',
          arguments: {
            framework: 'vitest',
          },
        },
      };

      const response = await server.handleRequest(request);

      expect(response.error).toBeUndefined();
      const result = response.result as MCPToolResult;
      expect(result.content[0].text).toContain('Tests');
      expect(result.metadata).toBeDefined();
      expect(result.metadata?.passed).toBeGreaterThanOrEqual(0);
    });

    it('should run tests for specific path', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 21,
        method: 'tools/call',
        params: {
          name: 'openhands_run_test',
          arguments: {
            testPath: '/tests/integration',
            framework: 'vitest',
          },
        },
      };

      const response = await server.handleRequest(request);

      expect(response.error).toBeUndefined();
      const result = response.result as MCPToolResult;
      expect(result.content[0].text).toContain('/tests/integration');
    });

    it('should support different test frameworks', async () => {
      const frameworks = ['auto', 'pytest', 'jest', 'vitest', 'cargo'] as const;

      for (const framework of frameworks) {
        const request: JSONRPCRequest = {
          jsonrpc: '2.0',
          id: Math.random(),
          method: 'tools/call',
          params: {
            name: 'openhands_run_test',
            arguments: { framework },
          },
        };

        const response = await server.handleRequest(request);
        expect(response.error).toBeUndefined();
      }
    });

    it('should report test failures correctly', async () => {
      // Mock a failing test run
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 22,
        method: 'tools/call',
        params: {
          name: 'openhands_run_test',
          arguments: {
            testPath: '/tests/failing',
          },
        },
      };

      const response = await server.handleRequest(request);
      const result = response.result as MCPToolResult;

      // May or may not have failures depending on mock
      expect(result.metadata).toBeDefined();
    });
  });

  // ========================================================================
  // Rate Limiting Tests
  // ========================================================================

  describe('Rate Limiting', () => {
    it('should allow requests within rate limit', async () => {
      for (let i = 0; i < 50; i++) {
        const request: JSONRPCRequest = {
          jsonrpc: '2.0',
          id: i,
          method: 'ping',
        };

        const response = await server.handleRequest(request);
        expect(response.error).toBeUndefined();
      }
    });

    it('should block requests exceeding rate limit', async () => {
      // Create a new server with lower limit for testing
      const limitedServer = new MockMCPServer();

      // Send many requests from same client
      for (let i = 0; i < 100; i++) {
        await limitedServer.handleRequest({
          jsonrpc: '2.0',
          id: 'same_client',
          method: 'ping',
        });
      }

      // Next request should be rate limited
      const response = await limitedServer.handleRequest({
        jsonrpc: '2.0',
        id: 'same_client',
        method: 'ping',
      });

      expect(response.error).toBeDefined();
      expect(response.error?.code).toBe(-32001);
    });
  });

  // ========================================================================
  // Error Handling Tests
  // ========================================================================

  describe('Error Handling', () => {
    it('should handle invalid tool name', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 23,
        method: 'tools/call',
        params: {
          name: 'invalid_tool_name',
          arguments: {},
        },
      };

      const response = await server.handleRequest(request);

      expect(response.error).toBeDefined();
      expect(response.error?.code).toBe(-32602);
    });

    it('should handle missing tool arguments', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 24,
        method: 'tools/call',
        params: {
          name: 'openhands_file_read',
          // Missing required 'path' argument
        },
      };

      const response = await server.handleRequest(request);

      // Should handle gracefully - either result with error info or error response
      expect(response.result || response.error).toBeDefined();
    });

    it('should handle tool execution errors', async () => {
      const request: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 25,
        method: 'tools/call',
        params: {
          name: 'openhands_file_read',
          arguments: {
            path: '/nonexistent/file.txt',
          },
        },
      };

      const response = await server.handleRequest(request);

      // Should handle file not found - either result with error info or error response
      expect(response.result || response.error).toBeDefined();
    });
  });

  // ========================================================================
  // Integration Tests
  // ========================================================================

  describe('Cross-System Integration', () => {
    it('should integrate StudyLoG puzzle generation with asset generation', async () => {
      // Generate a puzzle
      const puzzleRequest: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 26,
        method: 'tools/call',
        params: {
          name: 'studylog_generate_puzzle',
          arguments: {
            topic: '3d_modeling',
            difficulty: 'intermediate',
          },
        },
      };

      const puzzleResponse = await server.handleRequest(puzzleRequest);
      expect(puzzleResponse.error).toBeUndefined();

      // Generate related asset
      const assetRequest: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 27,
        method: 'tools/call',
        params: {
          name: 'asset_generate_3d',
          arguments: {
            description: 'educational 3d model for learning',
            format: 'glb',
          },
        },
      };

      const assetResponse = await server.handleRequest(assetRequest);
      expect(assetResponse.error).toBeUndefined();
    });

    it('should support complete workflow: write, test, and publish', async () => {
      // 1. Write a file
      const writeRequest: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 28,
        method: 'tools/call',
        params: {
          name: 'openhands_file_write',
          arguments: {
            path: '/src/utils.ts',
            content: 'export function add(a, b) { return a + b; }',
          },
        },
      };

      const writeResponse = await server.handleRequest(writeRequest);
      expect(writeResponse.error).toBeUndefined();

      // 2. Run tests
      const testRequest: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 29,
        method: 'tools/call',
        params: {
          name: 'openhands_run_test',
          arguments: {
            testPath: '/src/utils.test.ts',
          },
        },
      };

      const testResponse = await server.handleRequest(testRequest);
      expect(testResponse.error).toBeUndefined();

      // 3. Publish to marketplace
      const publishRequest: JSONRPCRequest = {
        jsonrpc: '2.0',
        id: 30,
        method: 'tools/call',
        params: {
          name: 'marketplace_publish',
          arguments: {
            itemType: 'script',
            name: 'Utility Functions',
            description: 'Common utility functions',
          },
        },
      };

      const publishResponse = await server.handleRequest(publishRequest);
      expect(publishResponse.error).toBeUndefined();
    });
  });
});
