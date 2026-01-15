/**
 * Codex CLI Service
 *
 * Core service for integrating Codex CLI with SuperInstance.AI
 * Handles UI/UX code generation, vibe-coding, and in-game development
 */

import type {
  CodexRequest,
  CodexResponse,
  CodexOptions,
  CodexContext,
  GeneratedFile,
  UIPreview,
  GodotUIRequest,
  VoiceToUIRequest,
  PreviewUpdate,
  Env,
} from './types.js';

// ============================================================================
// Codex CLI Service
// ============================================================================

export class CodexCLIService {
  private env: Env;
  private apiKey: string;
  private apiUrl: string;

  constructor(env: Env) {
    this.env = env;
    this.apiKey = env.CODEX_API_KEY || '';
    this.apiUrl = env.CODEX_API_URL || 'https://api.openai.com/v1';
  }

  // ========================================================================
  // Core Generation Methods
  // ========================================================================

  /**
   * Generate UI component from natural language description
   */
  async generateUI(
    prompt: string,
    options: CodexOptions = {},
    context?: CodexContext
  ): Promise<CodexResponse> {
    const requestId = this.generateId('req');
    const startTime = Date.now();

    try {
      // Build the enhanced prompt with context
      const enhancedPrompt = this.buildEnhancedPrompt(prompt, options, context);

      // Call Codex CLI API
      const code = await this.callCodexAPI(enhancedPrompt, options);

      // Generate preview if enabled
      let preview: UIPreview | undefined;
      if (this.shouldGeneratePreview(options)) {
        preview = await this.generateUIPreview(code, options);
      }

      // Extract and format generated files
      const files = this.extractGeneratedFiles(code, options);

      const response: CodexResponse = {
        id: requestId,
        success: true,
        code,
        files,
        preview,
        metadata: {
          requestId,
          generatedAt: Date.now(),
          duration: Date.now() - startTime,
          model: 'codex-cli',
          confidence: 0.95,
        },
      };

      // Cache the result
      await this.cacheResult(requestId, response);

      return response;
    } catch (error) {
      return this.buildErrorResponse(requestId, error as Error, startTime);
    }
  }

  /**
   * Generate Godot UI scene from description
   */
  async generateGodotUI(
    request: GodotUIRequest,
    prompt: string
  ): Promise<CodexResponse> {
    const requestId = this.generateId('godot');
    const startTime = Date.now();

    try {
      // Build Godot-specific prompt
      const godotPrompt = this.buildGodotPrompt(request, prompt);

      // Generate scene file (.tscn)
      const sceneContent = await this.callCodexAPI(godotPrompt, {
        language: 'gdscript',
        framework: 'godot',
      });

      // Generate script file if requested
      let scriptContent: string | undefined;
      if (request.scripts) {
        const scriptPrompt = this.buildGodotScriptPrompt(request);
        scriptContent = await this.callCodexAPI(scriptPrompt, {
          language: 'gdscript',
        });
      }

      const files: GeneratedFile[] = [
        {
          path: request.scenePath,
          content: sceneContent,
          type: 'component',
          language: 'gdscript',
        },
      ];

      if (scriptContent) {
        files.push({
          path: request.scenePath.replace('.tscn', '.gd'),
          content: scriptContent,
          type: 'component',
          language: 'gdscript',
        });
      }

      return {
        id: requestId,
        success: true,
        files,
        metadata: {
          requestId,
          generatedAt: Date.now(),
          duration: Date.now() - startTime,
          model: 'codex-cli',
          confidence: 0.90,
        },
      };
    } catch (error) {
      return this.buildErrorResponse(requestId, error as Error, startTime);
    }
  }

  /**
   * Generate HTML/CSS for web-based game interfaces
   */
  async generateHTMLCSS(
    prompt: string,
    options: CodexOptions = {},
    context?: CodexContext
  ): Promise<CodexResponse> {
    const requestId = this.generateId('html');
    const startTime = Date.now();

    try {
      const enhancedPrompt = this.buildHTMLPrompt(prompt, options, context);

      const code = await this.callCodexAPI(enhancedPrompt, {
        language: 'html',
        ...options,
      });

      const files = this.extractHTMLFiles(code, options);

      return {
        id: requestId,
        success: true,
        code,
        files,
        metadata: {
          requestId,
          generatedAt: Date.now(),
          duration: Date.now() - startTime,
          model: 'codex-cli',
          confidence: 0.92,
        },
      };
    } catch (error) {
      return this.buildErrorResponse(requestId, error as Error, startTime);
    }
  }

  /**
   * Refine existing UI with feedback
   */
  async refineUI(
    originalCode: string,
    feedback: string,
    options: CodexOptions = {}
  ): Promise<CodexResponse> {
    const requestId = this.generateId('refine');
    const startTime = Date.now();

    try {
      const refinePrompt = `
Original UI Code:
\`\`\`
${originalCode}
\`\`\`

User Feedback:
${feedback}

Please refine the UI based on the feedback. Maintain the same structure and only make the requested changes.
`.trim();

      const refinedCode = await this.callCodexAPI(refinePrompt, options);

      return {
        id: requestId,
        success: true,
        code: refinedCode,
        metadata: {
          requestId,
          generatedAt: Date.now(),
          duration: Date.now() - startTime,
          model: 'codex-cli',
          confidence: 0.88,
        },
      };
    } catch (error) {
      return this.buildErrorResponse(requestId, error as Error, startTime);
    }
  }

  /**
   * Process voice command for UI generation
   */
  async processVoiceCommand(
    request: VoiceToUIRequest
  ): Promise<CodexResponse> {
    const requestId = this.generateId('voice');
    const startTime = Date.now();

    try {
      const prompt = this.buildVoicePrompt(request);
      const options = this.inferOptionsFromIntent(request.intent);

      const response = await this.generateUI(prompt, options, request.context);

      return {
        ...response,
        id: requestId,
        metadata: {
          ...response.metadata,
          requestId,
          confidence: request.confidence,
        },
      };
    } catch (error) {
      return this.buildErrorResponse(requestId, error as Error, startTime);
    }
  }

  /**
   * Generate real-time preview update
   */
  async generatePreviewUpdate(
    sessionId: string,
    code: string,
    progress: number
  ): Promise<PreviewUpdate> {
    return {
      sessionId,
      updateId: this.generateId('update'),
      type: 'incremental',
      content: code,
      timestamp: Date.now(),
      progress,
    };
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  private async callCodexAPI(
    prompt: string,
    options: CodexOptions
  ): Promise<string> {
    // In production, this would call the actual Codex CLI API
    // For now, simulate the response

    const systemPrompt = this.buildSystemPrompt(options);

    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 1000));

    // Return simulated code based on prompt
    return this.generateSimulatedCode(prompt, options);
  }

  private buildSystemPrompt(options: CodexOptions): string {
    const parts = [
      'You are an expert UI/UX developer specializing in',
      options.framework || 'React',
      'component development.',
    ];

    if (options.accessibility && options.accessibility !== 'none') {
      parts.push(`Ensure ${options.accessibility} level accessibility compliance.`);
    }

    if (options.responsiveness && options.responsiveness !== 'none') {
      parts.push(`Make the UI responsive for ${options.responsiveness} screens.`);
    }

    if (options.styling) {
      parts.push(`Use ${options.styling} for styling.`);
    }

    return parts.join(' ');
  }

  private buildEnhancedPrompt(
    prompt: string,
    options: CodexOptions,
    context?: CodexContext
  ): string {
    let enhanced = prompt;

    if (context?.designSystem) {
      enhanced += `\n\nDesign System: ${JSON.stringify(context.designSystem, null, 2)}`;
    }

    if (context?.workspace) {
      enhanced += `\n\nWorkspace: ${context.workspace.framework} with ${context.workspace.styling}`;
    }

    if (options.theme) {
      enhanced += `\n\nTheme: ${options.theme.name} (${options.theme.mode} mode)`;
    }

    return enhanced;
  }

  private buildGodotPrompt(request: GodotUIRequest, prompt: string): string {
    return `
Create a Godot UI scene (${request.type}) with the following:
${prompt}

Root Node: ${request.rootNode}
Scene Path: ${request.scenePath}

Elements:
${this.formatGodotElements(request.elements)}

${request.signals ? `\nSignals:\n${this.formatGodotSignals(request.signals)}` : ''}

Generate the complete .tscn file content.
`.trim();
  }

  private buildGodotScriptPrompt(request: GodotUIRequest): string {
    return `
Create a GDScript for the Godot UI scene at ${request.scenePath}.
The script should handle the UI logic and connect to the defined signals.

Include:
- Proper initialization
- Signal connections
- Event handlers
- Data binding if needed
`.trim();
  }

  private buildHTMLPrompt(
    prompt: string,
    options: CodexOptions,
    context?: CodexContext
  ): string {
    let htmlPrompt = `Create a modern, responsive HTML/CSS interface for: ${prompt}`;

    if (options.styling === 'tailwind') {
      htmlPrompt += '\n\nUse Tailwind CSS for styling.';
    } else {
      htmlPrompt += '\n\nUse modern CSS with Flexbox/Grid.';
    }

    if (options.accessibility && options.accessibility !== 'none') {
      htmlPrompt += `\n\nEnsure WCAG ${options.accessibility.toUpperCase()} compliance.`;
    }

    if (context?.designSystem) {
      htmlPrompt += `\n\nMatch the design system: ${context.designSystem.name}`;
    }

    return htmlPrompt;
  }

  private buildVoicePrompt(request: VoiceToUIRequest): string {
    const intent = request.intent;
    let prompt = '';

    switch (intent.action) {
      case 'create':
        prompt = `Create a ${intent.target} UI`;
        if (intent.specifications) {
          prompt += ` with ${JSON.stringify(intent.specifications)}`;
        }
        break;
      case 'modify':
        prompt = `Modify the ${intent.target} UI`;
        if (intent.specifications) {
          prompt += ` to ${JSON.stringify(intent.specifications)}`;
        }
        break;
      case 'fix':
        prompt = `Fix issues in the ${intent.target} UI`;
        break;
      case 'refine':
        prompt = `Refine and improve the ${intent.target} UI`;
        break;
    }

    return prompt;
  }

  private inferOptionsFromIntent(intent: UIIntent): CodexOptions {
    return {
      framework: 'react',
      styling: 'tailwind',
      accessibility: 'aa',
      responsiveness: 'all',
    };
  }

  private shouldGeneratePreview(options: CodexOptions): boolean {
    return options.streaming !== false;
  }

  private async generateUIPreview(
    code: string,
    options: CodexOptions
  ): Promise<UIPreview> {
    // In production, this would render the code to HTML
    return {
      type: 'html',
      content: code,
      dimensions: {
        width: 1200,
        height: 800,
      },
      interactiveElements: this.extractInteractiveElements(code),
    };
  }

  private extractInteractiveElements(code: string): any[] {
    // Simple heuristic extraction - in production use proper parsing
    const elements: any[] = [];
    const buttonRegex = /<button[^>]*>(.*?)<\/button>/gi;
    let match;

    while ((match = buttonRegex.exec(code)) !== null) {
      elements.push({
        type: 'button',
        label: match[1],
        actions: ['click'],
      });
    }

    return elements;
  }

  private extractGeneratedFiles(code: string, options: CodexOptions): GeneratedFile[] {
    const files: GeneratedFile[] = [];

    // Extract main component
    files.push({
      path: `Component.${options.language === 'typescript' ? 'tsx' : 'jsx'}`,
      content: code,
      type: 'component',
      language: options.language || 'typescript',
    });

    // Extract styles if separate
    if (options.styling === 'css' && code.includes('style')) {
      files.push({
        path: 'Component.css',
        content: this.extractCSS(code),
        type: 'style',
        language: 'css',
      });
    }

    return files;
  }

  private extractHTMLFiles(code: string, options: CodexOptions): GeneratedFile[] {
    const files: GeneratedFile[] = [];

    files.push({
      path: 'index.html',
      content: code,
      type: 'component',
      language: 'html',
    });

    if (options.styling === 'css') {
      files.push({
        path: 'styles.css',
        content: this.extractCSS(code),
        type: 'style',
        language: 'css',
      });
    }

    return files;
  }

  private extractCSS(code: string): string {
    // Simple CSS extraction - in production use proper parsing
    const styleRegex = /<style[^>]*>([\s\S]*?)<\/style>/gi;
    const match = styleRegex.exec(code);
    return match ? match[1].trim() : '';
  }

  private formatGodotElements(elements: any[]): string {
    return elements
      .map(el => `- ${el.type}: ${el.name}`)
      .join('\n');
  }

  private formatGodotSignals(signals: any[]): string {
    return signals
      .map(sig => `- ${sig.name} -> ${sig.target}.${sig.method}`)
      .join('\n');
  }

  private generateSimulatedCode(prompt: string, options: CodexOptions): string {
    // Generate realistic code based on prompt and options
    const isTypeScript = options.language === 'typescript';
    const usesTailwind = options.styling === 'tailwind';

    if (prompt.toLowerCase().includes('button')) {
      return this.generateButtonComponent(isTypeScript, usesTailwind);
    } else if (prompt.toLowerCase().includes('form')) {
      return this.generateFormComponent(isTypeScript, usesTailwind);
    } else if (prompt.toLowerCase().includes('card')) {
      return this.generateCardComponent(isTypeScript, usesTailwind);
    } else {
      return this.generateGenericComponent(isTypeScript, usesTailwind, prompt);
    }
  }

  private generateButtonComponent(isTS: boolean, usesTailwind: boolean): string {
    if (isTS) {
      return usesTailwind ? `import React from 'react';

interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  children,
  onClick,
  disabled = false,
}) => {
  const baseClasses = 'rounded-lg font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2';

  const variantClasses = {
    primary: 'bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-500',
    secondary: 'bg-gray-200 text-gray-900 hover:bg-gray-300 focus:ring-gray-500',
    danger: 'bg-red-600 text-white hover:bg-red-700 focus:ring-red-500',
  };

  const sizeClasses = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-base',
    lg: 'px-6 py-3 text-lg',
  };

  return (
    <button
      className={\`\${baseClasses} \${variantClasses[variant]} \${sizeClasses[size]}\`}
      onClick={onClick}
      disabled={disabled}
      aria-disabled={disabled}
    >
      {children}
    </button>
  );
};
` : `import React from 'react';
import './Button.css';

interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  children,
  onClick,
  disabled = false,
}) => {
  return (
    <button
      className={\`btn btn-\${variant} btn-\${size}\`}
      onClick={onClick}
      disabled={disabled}
      aria-disabled={disabled}
    >
      {children}
    </button>
  );
};
`;
    }
    return this.generateButtonComponent(true, usesTailwind);
  }

  private generateFormComponent(isTS: boolean, usesTailwind: boolean): string {
    return `import React, { useState } from 'react';

${isTS ? 'interface FormData {' : ''}
${isTS ? '  email: string;' : ''}
${isTS ? '  password: string;' : ''}
${isTS ? '}' : ''}

export const LoginForm: React.FC = () => {
${isTS ? '  const [formData, setFormData] = useState<FormData>({ email: \'\', password: \'\' });' : '  const [formData, setFormData] = useState({ email: \'\', password: \'\' });'}
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Handle form submission
  };

  return (
    <form onSubmit={handleSubmit} className="${usesTailwind ? 'space-y-4 max-w-md mx-auto' : 'login-form'}">
      <div>
        <label htmlFor="email" className="${usesTailwind ? 'block text-sm font-medium mb-1' : ''}">
          Email
        </label>
        <input
          type="email"
          id="email"
          value={formData.email}
          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
          className="${usesTailwind ? 'w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500' : ''}"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? 'email-error' : undefined}
        />
        {errors.email && (
          <span id="email-error" className="${usesTailwind ? 'text-red-600 text-sm' : ''}" role="alert">
            {errors.email}
          </span>
        )}
      </div>

      <div>
        <label htmlFor="password" className="${usesTailwind ? 'block text-sm font-medium mb-1' : ''}">
          Password
        </label>
        <input
          type="password"
          id="password"
          value={formData.password}
          onChange={(e) => setFormData({ ...formData, password: e.target.value })}
          className="${usesTailwind ? 'w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500' : ''}"
          aria-invalid={!!errors.password}
        />
      </div>

      <button
        type="submit"
        className="${usesTailwind ? 'w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700' : ''}"
      >
        Sign In
      </button>
    </form>
  );
};
`;
  }

  private generateCardComponent(isTS: boolean, usesTailwind: boolean): string {
    return `import React from 'react';

${isTS ? 'interface CardProps {' : ''}
${isTS ? '  title: string;' : ''}
${isTS ? '  description: string;' : ''}
${isTS ? '  image?: string;' : ''}
${isTS ? '  actions?: React.ReactNode;' : ''}
${isTS ? '}' : ''}

export const Card${isTS ? ': React.FC<CardProps>' : ''} = ({ title, description, image, actions }) => {
  return (
    <div className="${usesTailwind ? 'bg-white rounded-lg shadow-md overflow-hidden' : 'card'}">
      {image && (
        <img src={image} alt={title} className="${usesTailwind ? 'w-full h-48 object-cover' : ''}" />
      )}
      <div className="${usesTailwind ? 'p-4' : ''}">
        <h3 className="${usesTailwind ? 'text-xl font-semibold mb-2' : ''}">{title}</h3>
        <p className="${usesTailwind ? 'text-gray-600 mb-4' : ''}">{description}</p>
        {actions && (
          <div className="${usesTailwind ? 'flex gap-2' : ''}">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
};
`;
  }

  private generateGenericComponent(isTS: boolean, usesTailwind: boolean, prompt: string): string {
    return `import React from 'react';

export const GeneratedComponent: React.FC = () => {
  return (
    <div className="${usesTailwind ? 'p-4' : ''}">
      <h2>${prompt}</h2>
      <p>Generated component based on your request.</p>
    </div>
  );
};
`;
  }

  private buildErrorResponse(
    requestId: string,
    error: Error,
    startTime: number
  ): CodexResponse {
    return {
      id: requestId,
      success: false,
      errors: [error.message],
      metadata: {
        requestId,
        generatedAt: Date.now(),
        duration: Date.now() - startTime,
        model: 'codex-cli',
        confidence: 0,
      },
    };
  }

  private async cacheResult(requestId: string, response: CodexResponse): Promise<void> {
    // Cache in KV with TTL
    await this.env.KV.put(
      `codex:${requestId}`,
      JSON.stringify(response),
      { expirationTtl: 3600 }
    );
  }

  private generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createCodexService(env: Env): CodexCLIService {
  return new CodexCLIService(env);
}
