/**
 * GDScript Generator - AI-Powered Code Generation
 *
 * Generates GDScript code from specifications and natural language prompts.
 * Supports Godot 4.x syntax with proper type hints, annotations, and best practices.
 *
 * Features:
 * - Specification-to-GDScript conversion
 * - Natural language to GDScript (via AI router)
 * - Template-based generation
 * - Code validation and formatting
 * - Signal/property/function generation
 * - Class name registration
 * - Tool mode support for editor scripts
 */

import type {
  GDScriptSpec,
  GDScriptFunction,
  GDScriptSignal,
  GDScriptProperty,
  GDScriptConstant,
  GDScriptGenerationOptions,
  AIGenerationRequest,
  AIGenerationResult,
  ValidationResult,
} from './types.js';

// ============================================================================
// Configuration
// ============================================================================

const DEFAULT_OPTIONS: GDScriptGenerationOptions = {
  include_comments: true,
  include_type_hints: true,
  format_style: 'godot',
  tool_mode: false,
  class_name: undefined,
  icon_path: undefined,
};

// ============================================================================
// Type Mapping
// ============================================================================

const TYPE_MAP: Record<string, string> = {
  // Basic types
  'string': 'String',
  'str': 'String',
  'int': 'int',
  'integer': 'int',
  'float': 'float',
  'double': 'float',
  'number': 'float',
  'bool': 'bool',
  'boolean': 'bool',
  'void': 'void',

  // Godot types
  'vector2': 'Vector2',
  'vector3': 'Vector3',
  'vector4': 'Vector4',
  'vector2i': 'Vector2i',
  'vector3i': 'Vector3i',
  'color': 'Color',
  'rect2': 'Rect2',
  'rect2i': 'Rect2i',
  'transform2d': 'Transform2D',
  'transform3d': 'Transform3D',
  'plane': 'Plane',
  'quat': 'Quaternion',
  'aabb': 'AABB',
  'basis': 'Basis',
  'projection': 'Projection',

  // Node types
  'node': 'Node',
  'node2d': 'Node2D',
  'node3d': 'Node3D',
  'control': 'Control',
  'sprite2d': 'Sprite2D',
  'sprite3d': 'Sprite3D',
  'area2d': 'Area2D',
  'area3d': 'Area3D',
  'rigidbody2d': 'RigidBody2D',
  'rigidbody3d': 'RigidBody3D',
  'characterbody2d': 'CharacterBody2D',
  'characterbody3d': 'CharacterBody3D',
  'staticbody2d': 'StaticBody2D',
  'staticbody3d': 'StaticBody3D',
  'collisionobject2d': 'CollisionObject2D',
  'collisionobject3d': 'CollisionObject3D',

  // Resource types
  'resource': 'Resource',
  'texture': 'Texture2D',
  'texture2d': 'Texture2D',
  'image': 'Image',
  'mesh': 'Mesh',
  'material': 'Material',
  'shader': 'Shader',
  'shadermaterial': 'ShaderMaterial',
  'animation': 'Animation',
  'animationplayer': 'AnimationPlayer',
  'audiostream': 'AudioStream',
  'audiostreamplayer': 'AudioStreamPlayer',
  'font': 'Font',

  // Containers
  'array': 'Array',
  'dictionary': 'Dictionary',
  'packedarray': 'PackedArray',
  'packedbytearray': 'PackedByteArray',
  'packedint32array': 'PackedInt32Array',
  'packedint64array': 'PackedInt64Array',
  'packedfloat32array': 'PackedFloat32Array',
  'packedfloat64array': 'PackedFloat64Array',
  'packedstringarray': 'PackedStringArray',
  'packedvector2array': 'PackedVector2Array',
  'packedvector3array': 'PackedVector3Array',
  'packedcolorarray': 'PackedColorArray',

  // Callable
  'callable': 'Callable',
  'signal': 'Signal',

  // Special
  'variant': 'Variant',
  'object': 'Object',
  'refcounted': 'RefCounted',
};

function mapType(type: string): string {
  const normalized = type.toLowerCase().trim();
  return TYPE_MAP[normalized] || type;
}

// ============================================================================
// GDScript Generator
// ============================================================================

export class GDScriptGenerator {
  private aiRouterUrl?: string;
  private templates: Map<string, GDScriptSpec> = new Map();

  constructor(aiRouterUrl?: string) {
    this.aiRouterUrl = aiRouterUrl;
    this.registerBuiltinTemplates();
  }

  // ========================================================================
  // Main Generation
  // ========================================================================

  generate(spec: GDScriptSpec, options: Partial<GDScriptGenerationOptions> = {}): string {
    const opts = { ...DEFAULT_OPTIONS, ...options };

    const lines: string[] = [];

    // Header comments
    if (opts.include_comments) {
      lines.push(this.generateHeader(spec));
    }

    // Tool mode
    if (opts.tool_mode) {
      lines.push('@tool');
    }

    // Class name
    if (opts.class_name) {
      lines.push(`class_name ${opts.class_name}`);
    }

    // Icon
    if (opts.icon_path) {
      lines.push(`@icon("res://${opts.icon_path}")`);
    }

    // Extends
    const extendsType = mapType(spec.extends_type);
    lines.push(`extends ${extendsType}`);

    lines.push('');

    // Class description
    if (opts.include_comments && spec.description) {
      lines.push(`# ${spec.description}`);
      lines.push('');
    }

    // Constants
    if (spec.constants && spec.constants.length > 0) {
      lines.push(this.generateConstants(spec.constants, opts));
      lines.push('');
    }

    // Signals
    if (spec.signals && spec.signals.length > 0) {
      lines.push(this.generateSignals(spec.signals, opts));
      lines.push('');
    }

    // Exports (editable properties)
    if (spec.exports && spec.exports.length > 0) {
      lines.push(this.generateExports(spec.exports, opts));
      lines.push('');
    }

    // Properties
    if (spec.properties && spec.properties.length > 0) {
      lines.push(this.generateProperties(spec.properties, opts));
      lines.push('');
    }

    // Virtual methods (_ready, _process, etc.)
    lines.push(this.generateVirtualMethods(opts));

    // Functions
    if (spec.functions && spec.functions.length > 0) {
      for (const func of spec.functions) {
        if (!this.isVirtualMethod(func.name)) {
          lines.push(this.generateFunction(func, opts));
          lines.push('');
        }
      }
    }

    return lines.join('\n');
  }

  // ========================================================================
  // Component Generators
  // ========================================================================

  private generateHeader(spec: GDScriptSpec): string {
    const lines = [
      '# AUTO-GENERATED GDScript',
      '# Generated by SuperInstance.AI Godot Integration',
      '',
      `# ${spec.name}`,
    ];

    if (spec.description) {
      lines.push(`# ${spec.description}`);
    }

    lines.push(`# @generated_at ${new Date().toISOString()}`);

    return lines.join('\n');
  }

  private generateConstants(constants: GDScriptConstant[], opts: GDScriptGenerationOptions): string {
    const lines: string[] = ['## Constants', ''];

    for (const constant of constants) {
      const typeStr = opts.include_type_hints ? `: ${mapType(constant.type)}` : '';
      const comment = opts.include_comments && constant.name !== constant.name.toUpperCase()
        ? ` # ${constant.name}`
        : '';

      lines.push(`const ${constant.name.toUpperCase()}${typeStr} = ${this.formatValue(constant.value)}${comment}`);
    }

    return lines.join('\n');
  }

  private generateSignals(signals: GDScriptSignal[], opts: GDScriptGenerationOptions): string {
    const lines: string[] = ['## Signals', ''];

    for (const signal of signals) {
      const params = this.formatParameters(signal.parameters, opts);
      const comment = opts.include_comments ? ` # Emitted when ${signal.name.replace('_', ' ')}` : '';

      lines.push(`signal ${signal.name}(${params})${comment}`);
    }

    return lines.join('\n');
  }

  private generateExports(exports: GDScriptProperty[], opts: GDScriptGenerationOptions): string {
    const lines: string[] = ['## Exported Properties', ''];

    for (const prop of exports) {
      const typeStr = opts.include_type_hints ? `: ${mapType(prop.type)}` : '';
      const defaultStr = prop.default_value !== undefined ? ` = ${prop.default_value}` : '';
      const setterStr = prop.setter ? ` setter(${prop.setter})` : '';
      const getterStr = prop.getter ? ` getter(${prop.getter})` : '';

      lines.push(`@export var ${prop.name}${typeStr}${defaultStr}${setterStr}${getterStr}`);
    }

    return lines.join('\n');
  }

  private generateProperties(properties: GDScriptProperty[], opts: GDScriptGenerationOptions): string {
    const lines: string[] = ['## Properties', ''];

    for (const prop of properties) {
      const typeStr = opts.include_type_hints ? `: ${mapType(prop.type)}` : '';
      const defaultStr = prop.default_value !== undefined ? ` = ${prop.default_value}` : '';
      const setterStr = prop.setter ? ` setter(${prop.setter})` : '';
      const getterStr = prop.getter ? ` getter(${prop.getter})` : '';

      let prefix = 'var';
      if (prop.name.startsWith('_')) {
        prefix = 'var';  // Private var - no special keyword needed in GDScript
      }

      lines.push(`${prefix} ${prop.name}${typeStr}${defaultStr}${setterStr}${getterStr}`);
    }

    return lines.join('\n');
  }

  private generateFunction(func: GDScriptFunction, opts: GDScriptGenerationOptions): string {
    const lines: string[] = [];

    // Function comment
    if (opts.include_comments && func.description) {
      lines.push(`# ${func.description}`);
    }

    // Virtual annotation
    if (func.is_virtual) {
      lines.push('virtual');
    }

    // Static annotation
    if (func.is_static) {
      lines.push('static');
    }

    // Signature
    const params = this.formatParameters(func.parameters, opts);
    const returnStr = opts.include_type_hints && func.return_type
      ? ` -> ${mapType(func.return_type)}`
      : '';

    lines.push(`func ${func.name}(${params})${returnStr}:`);

    // Body
    if (func.body) {
      const bodyLines = func.body.split('\n');
      for (const line of bodyLines) {
        lines.push(`\t${line}`);
      }
    } else {
      lines.push('\tpass');
    }

    return lines.join('\n');
  }

  private generateVirtualMethods(opts: GDScriptGenerationOptions): string {
    const lines: string[] = [];

    if (opts.format_style === 'godot') {
      lines.push('## Virtual Methods', '');
      lines.push('func _ready() -> void:');
      lines.push('\tpass');
      lines.push('');
      lines.push('func _process(delta: float) -> void:');
      lines.push('\tpass');
    }

    return lines.join('\n');
  }

  // ========================================================================
  // Helper Methods
  // ========================================================================

  private formatParameters(parameters: GDScriptParameter[], opts: GDScriptGenerationOptions): string {
    return parameters
      .map((param) => {
        const typeStr = opts.include_type_hints && param.type ? `: ${mapType(param.type)}` : '';
        const defaultStr = param.default_value !== undefined ? ` = ${param.default_value}` : '';
        return `${param.name}${typeStr}${defaultStr}`;
      })
      .join(', ');
  }

  private formatValue(value: string | number | boolean): string {
    if (typeof value === 'string') {
      return `"${value}"`;
    }
    if (typeof value === 'boolean') {
      return value ? 'true' : 'false';
    }
    return String(value);
  }

  private isVirtualMethod(name: string): boolean {
    return ['_ready', '_process', '_physics_process', '_input', '_unhandled_input',
            '_draw', '_enter_tree', '_exit_tree', '_notification'].includes(name);
  }

  // ========================================================================
  // Template Management
  // ========================================================================

  registerTemplate(name: string, spec: GDScriptSpec): void {
    this.templates.set(name, spec);
  }

  getTemplate(name: string): GDScriptSpec | undefined {
    return this.templates.get(name);
  }

  listTemplates(): string[] {
    return Array.from(this.templates.keys());
  }

  private registerBuiltinTemplates(): void {
    // Node template
    this.registerTemplate('node', {
      name: 'Node',
      extends_type: 'Node',
      description: 'Basic node template',
      constants: [],
      signals: [],
      properties: [],
      functions: [
        {
          name: '_ready',
          parameters: [],
          return_type: 'void',
          is_virtual: true,
          description: 'Called when node is ready',
        },
      ],
    });

    // Node2D template
    this.registerTemplate('node2d', {
      name: 'Node2D',
      extends_type: 'Node2D',
      description: '2D node template with position handling',
      constants: [],
      signals: [],
      properties: [],
      functions: [
        {
          name: '_ready',
          parameters: [],
          return_type: 'void',
          is_virtual: true,
        },
        {
          name: '_process',
          parameters: [
            { name: 'delta', type: 'float', default_value: '' },
          ],
          return_type: 'void',
          is_virtual: true,
        },
      ],
    });

    // Node3D template
    this.registerTemplate('node3d', {
      name: 'Node3D',
      extends_type: 'Node3D',
      description: '3D node template with transform handling',
      constants: [],
      signals: [],
      properties: [],
      functions: [
        {
          name: '_ready',
          parameters: [],
          return_type: 'void',
          is_virtual: true,
        },
        {
          name: '_process',
          parameters: [
            { name: 'delta', type: 'float', default_value: '' },
          ],
          return_type: 'void',
          is_virtual: true,
        },
      ],
    });

    // CharacterBody2D template
    this.registerTemplate('character_body_2d', {
      name: 'CharacterBody2D',
      extends_type: 'CharacterBody2D',
      description: 'Character controller for 2D',
      constants: [
        { name: 'SPEED', type: 'float', value: 200.0 },
      ],
      signals: [
        { name: 'health_changed', parameters: [{ name: 'new_health', type: 'float' }] },
        { name: 'died', parameters: [] },
      ],
      properties: [
        { name: 'health', type: 'float', default_value: '100.0' },
      ],
      functions: [
        {
          name: '_ready',
          parameters: [],
          return_type: 'void',
          is_virtual: true,
        },
        {
          name: '_physics_process',
          parameters: [{ name: 'delta', type: 'float' }],
          return_type: 'void',
          is_virtual: true,
        },
        {
          name: 'take_damage',
          parameters: [{ name: 'amount', type: 'float' }],
          return_type: 'void',
          description: 'Apply damage to character',
        },
        {
          name: 'die',
          parameters: [],
          return_type: 'void',
          description: 'Handle character death',
        },
      ],
    });

    // State machine template
    this.registerTemplate('state_machine', {
      name: 'StateMachine',
      extends_type: 'Node',
      description: 'Generic state machine implementation',
      constants: [],
      signals: [
        { name: 'state_changed', parameters: [{ name: 'from', type: 'String' }, { name: 'to', type: 'String' }] },
      ],
      properties: [
        { name: 'current_state', type: 'String', default_value: '""' },
      ],
      functions: [
        {
          name: 'change_state',
          parameters: [{ name: 'new_state', type: 'String' }],
          return_type: 'void',
          description: 'Transition to a new state',
        },
        {
          name: 'get_state',
          parameters: [],
          return_type: 'String',
          description: 'Get current state',
        },
      ],
    });

    // Timer template
    this.registerTemplate('timer', {
      name: 'TimerController',
      extends_type: 'Node',
      description: 'Timer with event-based callbacks',
      constants: [],
      signals: [
        { name: 'timeout', parameters: [] },
        { name: 'tick', parameters: [{ name: 'remaining', type: 'float' }] },
      ],
      properties: [
        { name: 'duration', type: 'float', default_value: '1.0' },
        { name: 'is_running', type: 'bool', default_value: 'false' },
      ],
      functions: [
        { name: 'start', parameters: [], return_type: 'void' },
        { name: 'stop', parameters: [], return_type: 'void' },
        { name: 'pause', parameters: [], return_type: 'void' },
      ],
    });
  }

  // ========================================================================
  // AI-Powered Generation
  // ========================================================================

  async generateFromAI(request: AIGenerationRequest): Promise<AIGenerationResult> {
    if (!this.aiRouterUrl) {
      return {
        success: false,
        content: '',
        type: request.options.generate_type,
        errors: ['AI router URL not configured'],
      };
    }

    try {
      const prompt = this.buildAIPrompt(request);

      const response = await fetch(`${this.aiRouterUrl}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'claude-3-5-sonnet',
          messages: [
            {
              role: 'system',
              content: this.getSystemPrompt(),
            },
            {
              role: 'user',
              content: prompt,
            },
          ],
          temperature: request.options.temperature ?? 0.7,
          max_tokens: request.options.max_tokens ?? 4096,
        }),
      });

      if (!response.ok) {
        throw new Error(`AI router error: ${response.status}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content || '';

      // Extract GDScript from response (handles markdown code blocks)
      const gdscript = this.extractGDScript(content);

      return {
        success: true,
        content: gdscript,
        type: request.options.generate_type,
        tokens_used: data.usage?.total_tokens,
      };
    } catch (error) {
      return {
        success: false,
        content: '',
        type: request.options.generate_type,
        errors: [error instanceof Error ? error.message : 'Unknown AI error'],
      };
    }
  }

  private getSystemPrompt(): string {
    return `You are a GDScript code generator for Godot 4.x. Generate clean, idiomatic GDScript code following these rules:

1. Use proper type hints for all function parameters and return values
2. Use snake_case for variables and functions, PascalCase for classes
3. Include descriptive comments for complex logic
4. Follow Godot 4.x syntax (no godot_ prefixed types)
5. Use @export for editor-exposed variables
6. Include virtual methods (_ready, _process, etc.) when appropriate
7. Use signals for event-driven communication
8. Prefer strong typing over Variant where possible
9. Include class_name for reusable scripts
10. Use modern GDScript features (match, await, etc.)

Return only the GDScript code, no explanations unless in comments.`;
  }

  private buildAIPrompt(request: AIGenerationRequest): string {
    const { prompt, context, options } = request;

    let fullPrompt = `Generate a ${options.generate_type} in GDScript for Godot 4.x.\n\n`;
    fullPrompt += `Request: ${prompt}\n\n`;

    if (context.current_scene) {
      fullPrompt += `Current scene: ${context.current_scene}\n`;
    }

    if (context.selected_nodes && context.selected_nodes.length > 0) {
      fullPrompt += `Selected nodes: ${context.selected_nodes.join(', ')}\n`;
    }

    fullPrompt += `\nGodot version: ${context.godot_version}\n`;

    if (options.include_examples) {
      fullPrompt += '\nInclude usage examples in comments.';
    }

    return fullPrompt;
  }

  private extractGDScript(content: string): string {
    // Remove markdown code blocks if present
    const codeBlockMatch = content.match(/```(?:gdscript| GDScript)?\n([\s\S]*?)```/);
    if (codeBlockMatch) {
      return codeBlockMatch[1].trim();
    }
    return content.trim();
  }

  // ========================================================================
  // Validation
  // ========================================================================

  validate(code: string): ValidationResult {
    const errors = [];
    const warnings = [];

    // Basic syntax checks
    if (!code.includes('extends ')) {
      errors.push({
        path: 'root',
        message: 'Script must extend a class',
        code: 'MISSING_EXTENDS',
      });
    }

    // Check for common issues
    if (code.includes('func _ready(') && !code.includes('func _ready() -> void:')) {
      warnings.push({
        path: '_ready',
        message: '_ready should have return type annotation',
        code: 'MISSING_TYPE_HINT',
      });
    }

    // Check indentation
    const lines = code.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.trim().length > 0 && !line.startsWith('#')) {
        // Check for tabs vs spaces inconsistency
        const hasTabs = line.includes('\t');
        const hasSpaces = line.match(/^\s+/)?.[0]?.includes(' ');
        if (hasTabs && hasSpaces) {
          warnings.push({
            path: `line:${i + 1}`,
            message: 'Mixed tabs and spaces in indentation',
            code: 'MIXED_INDENTATION',
          });
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  // ========================================================================
  // Format Code
  // ========================================================================

  format(code: string): string {
    const lines = code.split('\n');
    const formatted: string[] = [];
    let inComment = false;

    for (let line of lines) {
      const trimmed = line.trim();

      // Skip empty lines between sections
      if (trimmed === '' && formatted.length > 0 && formatted[formatted.length - 1] === '') {
        continue;
      }

      // Normalize indentation (use tabs)
      const indentLevel = (line.search(/\S/) ?? 0) / 4; // Assume 4 spaces per level
      const newIndent = '\t'.repeat(Math.round(indentLevel));
      formatted.push(newIndent + trimmed);
    }

    return formatted.join('\n');
  }
}

// ============================================================================
// Factory
// ============================================================================

export function createGDScriptGenerator(aiRouterUrl?: string): GDScriptGenerator {
  return new GDScriptGenerator(aiRouterUrl);
}
