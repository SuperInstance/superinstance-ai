/**
 * Unit tests for GDScript Generator (gdscript-generator.ts)
 *
 * Tests cover:
 * - GDScript code generation from specifications
 * - Type mapping
 * - Template management
 * - Code validation
 * - Code formatting
 * - AI-powered generation (mocked)
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  GDScriptGenerator,
  createGDScriptGenerator,
  type GDScriptSpec,
  type GDScriptFunction,
  type GDScriptProperty,
  type GDScriptSignal,
  type GDScriptConstant,
  type GDScriptParameter,
  type GDScriptGenerationOptions,
  type ValidationResult,
} from './gdscript-generator';

describe('GDScriptGenerator', () => {
  let generator: GDScriptGenerator;

  beforeEach(() => {
    generator = new GDScriptGenerator();
  });

  describe('constructor', () => {
    it('should create generator without AI router', () => {
      expect(generator).toBeDefined();
    });

    it('should create generator with AI router URL', () => {
      const genWithRouter = new GDScriptGenerator('http://localhost:8000');
      expect(genWithRouter).toBeDefined();
    });

    it('should register builtin templates on construction', () => {
      const templates = generator.listTemplates();
      expect(templates).toContain('node');
      expect(templates).toContain('node2d');
      expect(templates).toContain('node3d');
      expect(templates).toContain('character_body_2d');
      expect(templates).toContain('state_machine');
      expect(templates).toContain('timer');
    });
  });

  describe('generate', () => {
    const basicSpec: GDScriptSpec = {
      name: 'TestClass',
      extends_type: 'Node',
      description: 'A test class',
      constants: [],
      signals: [],
      properties: [],
      functions: [],
    };

    it('should generate basic GDScript code', () => {
      const code = generator.generate(basicSpec);

      expect(code).toContain('extends Node');
      expect(code).toContain('class_name TestClass' || 'A test class');
    });

    it('should include header comments when enabled', () => {
      const code = generator.generate(basicSpec, { include_comments: true });

      expect(code).toContain('AUTO-GENERATED');
      expect(code).toContain('SuperInstance.AI');
    });

    it('should exclude header comments when disabled', () => {
      const code = generator.generate(basicSpec, { include_comments: false });

      expect(code).not.toContain('AUTO-GENERATED');
    });

    it('should include tool mode annotation when enabled', () => {
      const code = generator.generate(basicSpec, { tool_mode: true });

      expect(code).toContain('@tool');
    });

    it('should include class_name when specified', () => {
      const code = generator.generate(basicSpec, { class_name: 'MyClass' });

      expect(code).toContain('class_name MyClass');
    });

    it('should include icon when specified', () => {
      const code = generator.generate(basicSpec, { icon_path: 'res://icon.svg' });

      expect(code).toContain('@icon("res://icon.svg")');
    });
  });

  describe('Constants Generation', () => {
    it('should generate constants', () => {
      const spec: GDScriptSpec = {
        name: 'TestClass',
        extends_type: 'Node',
        constants: [
          { name: 'MAX_HEALTH', type: 'int', value: 100 },
          { name: 'SPEED', type: 'float', value: 5.5 },
          { name: 'NAME', type: 'string', value: 'Player' },
        ],
        signals: [],
        properties: [],
        functions: [],
      };

      const code = generator.generate(spec);

      expect(code).toContain('const MAX_HEALTH: int = 100');
      expect(code).toContain('const SPEED: float = 5.5');
      expect(code).toContain('const NAME: String = "Player"');
    });

    it('should uppercase constant names', () => {
      const spec: GDScriptSpec = {
        name: 'TestClass',
        extends_type: 'Node',
        constants: [
          { name: 'max_health', type: 'int', value: 100 },
        ],
        signals: [],
        properties: [],
        functions: [],
      };

      const code = generator.generate(spec);

      expect(code).toContain('MAX_HEALTH');
    });
  });

  describe('Signals Generation', () => {
    it('should generate signals', () => {
      const spec: GDScriptSpec = {
        name: 'TestClass',
        extends_type: 'Node',
        constants: [],
        signals: [
          { name: 'health_changed', parameters: [] },
          { name: 'died', parameters: [] },
          { name: 'item_collected', parameters: [{ name: 'item_id', type: 'String' }] },
        ],
        properties: [],
        functions: [],
      };

      const code = generator.generate(spec);

      expect(code).toContain('signal health_changed()');
      expect(code).toContain('signal died()');
      expect(code).toContain('signal item_collected(item_id: String)');
    });
  });

  describe('Properties Generation', () => {
    it('should generate exported properties', () => {
      const spec: GDScriptSpec = {
        name: 'TestClass',
        extends_type: 'Node',
        constants: [],
        signals: [],
        exports: [
          { name: 'health', type: 'int', default_value: '100' },
          { name: 'speed', type: 'float', default_value: '5.0' },
        ],
        properties: [],
        functions: [],
      };

      const code = generator.generate(spec);

      expect(code).toContain('@export var health: int = 100');
      expect(code).toContain('@export var speed: float = 5.0');
    });

    it('should generate regular properties', () => {
      const spec: GDScriptSpec = {
        name: 'TestClass',
        extends_type: 'Node',
        constants: [],
        signals: [],
        exports: [],
        properties: [
          { name: '_internal_value', type: 'int', default_value: '0' },
          { name: 'public_value', type: 'String', default_value: '""' },
        ],
        functions: [],
      };

      const code = generator.generate(spec);

      expect(code).toContain('var _internal_value: int = 0');
      expect(code).toContain('var public_value: String = ""');
    });

    it('should handle setter and getter', () => {
      const spec: GDScriptSpec = {
        name: 'TestClass',
        extends_type: 'Node',
        constants: [],
        signals: [],
        exports: [],
        properties: [
          { name: 'value', type: 'int', default_value: '0', setter: 'set_value', getter: 'get_value' },
        ],
        functions: [],
      };

      const code = generator.generate(spec);

      expect(code).toContain('setter(set_value)');
      expect(code).toContain('getter(get_value)');
    });
  });

  describe('Functions Generation', () => {
    it('should generate functions', () => {
      const spec: GDScriptSpec = {
        name: 'TestClass',
        extends_type: 'Node',
        constants: [],
        signals: [],
        exports: [],
        properties: [],
        functions: [
          {
            name: 'take_damage',
            parameters: [{ name: 'amount', type: 'int', default_value: '' }],
            return_type: 'void',
            is_static: false,
            is_virtual: false,
            description: 'Apply damage to the character',
            body: 'health -= amount\nif health <= 0:\n\tdie()',
          },
        ],
      };

      const code = generator.generate(spec);

      expect(code).toContain('func take_damage(amount: int) -> void:');
      expect(code).toContain('health -= amount');
    });

    it('should generate static functions', () => {
      const spec: GDScriptSpec = {
        name: 'TestClass',
        extends_type: 'Node',
        constants: [],
        signals: [],
        exports: [],
        properties: [],
        functions: [
          {
            name: 'static_method',
            parameters: [],
            return_type: 'void',
            is_static: true,
            is_virtual: false,
          },
        ],
      };

      const code = generator.generate(spec);

      expect(code).toContain('static');
      expect(code).toContain('func static_method()');
    });

    it('should generate virtual functions', () => {
      const spec: GDScriptSpec = {
        name: 'TestClass',
        extends_type: 'Node',
        constants: [],
        signals: [],
        exports: [],
        properties: [],
        functions: [
          {
            name: 'virtual_method',
            parameters: [],
            return_type: 'void',
            is_static: false,
            is_virtual: true,
          },
        ],
      };

      const code = generator.generate(spec);

      expect(code).toContain('virtual');
      expect(code).toContain('func virtual_method()');
    });

    it('should use pass for empty function body', () => {
      const spec: GDScriptSpec = {
        name: 'TestClass',
        extends_type: 'Node',
        constants: [],
        signals: [],
        exports: [],
        properties: [],
        functions: [
          {
            name: 'empty_method',
            parameters: [],
            return_type: 'void',
          },
        ],
      };

      const code = generator.generate(spec);

      expect(code).toContain('pass');
    });
  });

  describe('Virtual Methods', () => {
    it('should generate virtual methods section', () => {
      const code = generator.generate({
        name: 'TestClass',
        extends_type: 'Node',
        constants: [],
        signals: [],
        properties: [],
        functions: [],
      });

      expect(code).toContain('## Virtual Methods');
      expect(code).toContain('func _ready() -> void:');
      expect(code).toContain('func _process(delta: float) -> void:');
    });

    it('should not duplicate virtual methods in functions', () => {
      const spec: GDScriptSpec = {
        name: 'TestClass',
        extends_type: 'Node',
        constants: [],
        signals: [],
        exports: [],
        properties: [],
        functions: [
          {
            name: '_ready',
            parameters: [],
            return_type: 'void',
            is_virtual: true,
          },
        ],
      };

      const code = generator.generate(spec);

      // Should only appear once in virtual methods section
      const matches = code.match(/func _ready\(\)/g);
      expect(matches?.length).toBe(1);
    });
  });

  describe('Type Mapping', () => {
    it('should map basic types', () => {
      const spec: GDScriptSpec = {
        name: 'TestClass',
        extends_type: 'Node',
        constants: [],
        signals: [],
        exports: [],
        properties: [
          { name: 'str_val', type: 'string', default_value: '""' },
          { name: 'int_val', type: 'int', default_value: '0' },
          { name: 'float_val', type: 'float', default_value: '0.0' },
          { name: 'bool_val', type: 'bool', default_value: 'false' },
        ],
        functions: [],
      };

      const code = generator.generate(spec);

      expect(code).toContain(': String');
      expect(code).toContain(': int');
      expect(code).toContain(': float');
      expect(code).toContain(': bool');
    });

    it('should map Godot types', () => {
      const spec: GDScriptSpec = {
        name: 'TestClass',
        extends_type: 'Node',
        constants: [],
        signals: [],
        exports: [],
        properties: [
          { name: 'pos', type: 'Vector2', default_value: 'Vector2()' },
          { name: 'color', type: 'Color', default_value: 'Color()' },
          { name: 'node', type: 'Node', default_value: 'null' },
        ],
        functions: [],
      };

      const code = generator.generate(spec);

      expect(code).toContain(': Vector2');
      expect(code).toContain(': Color');
      expect(code).toContain(': Node');
    });
  });

  describe('Template Management', () => {
    it('should register a custom template', () => {
      const customSpec: GDScriptSpec = {
        name: 'CustomTemplate',
        extends_type: 'Control',
        description: 'Custom template',
        constants: [],
        signals: [],
        properties: [],
        functions: [],
      };

      generator.registerTemplate('custom', customSpec);

      expect(generator.listTemplates()).toContain('custom');
    });

    it('should retrieve a template', () => {
      const template = generator.getTemplate('node');

      expect(template).toBeDefined();
      expect(template?.name).toBe('Node');
      expect(template?.extends_type).toBe('Node');
    });

    it('should return undefined for non-existent template', () => {
      const template = generator.getTemplate('nonexistent');
      expect(template).toBeUndefined();
    });

    it('should list all templates', () => {
      const templates = generator.listTemplates();

      expect(templates.length).toBeGreaterThanOrEqual(6);
      expect(templates).toContain('node');
      expect(templates).toContain('node2d');
      expect(templates).toContain('node3d');
    });
  });

  describe('Validation', () => {
    it('should pass validation for valid code', () => {
      const code = `extends Node

func _ready() -> void:
	pass
`;
      const result = generator.validate(code);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should fail validation for missing extends', () => {
      const code = `
func _ready():
	pass
`;
      const result = generator.validate(code);

      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0].code).toBe('MISSING_EXTENDS');
    });

    it('should warn about missing type hints', () => {
      const code = `extends Node

func _ready():
	pass
`;
      const result = generator.validate(code);

      expect(result.valid).toBe(true);
      expect(result.warnings.some(w => w.code === 'MISSING_TYPE_HINT')).toBe(true);
    });

    it('should detect mixed indentation', () => {
      const code = `extends Node

func _ready() -> void:
	pass
 	var x = 1  # Mixed tabs and spaces
`;
      const result = generator.validate(code);

      expect(result.warnings.some(w => w.code === 'MIXED_INDENTATION')).toBe(true);
    });
  });

  describe('Format', () => {
    it('should normalize indentation to tabs', () => {
      const code = `extends Node

    func _ready():
        pass`;
      const formatted = generator.format(code);

      expect(formatted).toContain('\tpass');
      expect(formatted).not.toContain('    pass');
    });

    it('should remove extra blank lines', () => {
      const code = `extends Node


func _ready():
    pass


func _process(delta):
    pass`;
      const formatted = generator.format(code);

      const lines = formatted.split('\n');
      const consecutiveEmptyLines = lines.filter((line, i, arr) =>
        line.trim() === '' && i > 0 && arr[i - 1].trim() === ''
      );

      expect(consecutiveEmptyLines.length).toBe(0);
    });
  });

  describe('AI Generation (mocked)', () => {
    beforeEach(() => {
      vi.stubGlobal('fetch', vi.fn());
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('should return error when AI router not configured', async () => {
      const genWithoutRouter = new GDScriptGenerator();
      const result = await genWithoutRouter.generateFromAI({
        prompt: 'Create a player controller',
        context: {
          current_scene: '',
          selected_nodes: [],
          godot_version: '4.2',
        },
        options: {
          generate_type: 'script',
          temperature: 0.7,
          max_tokens: 1000,
          include_examples: false,
        },
      });

      expect(result.success).toBe(false);
      expect(result.errors).toContain('AI router URL not configured');
    });
  });
});

describe('Factory Function', () => {
  it('should create GDScriptGenerator', () => {
    const generator = createGDScriptGenerator();
    expect(generator).toBeInstanceOf(GDScriptGenerator);
  });

  it('should create generator with AI router', () => {
    const generator = createGDScriptGenerator('http://localhost:8000');
    expect(generator).toBeInstanceOf(GDScriptGenerator);
  });
});

describe('Type Definitions', () => {
  it('should accept valid GDScriptSpec', () => {
    const spec: GDScriptSpec = {
      name: 'Test',
      extends_type: 'Node',
      description: 'Test',
      constants: [],
      signals: [],
      properties: [],
      exports: [],
      functions: [],
    };

    expect(spec.name).toBe('Test');
  });

  it('should accept valid GDScriptFunction', () => {
    const func: GDScriptFunction = {
      name: 'test_func',
      parameters: [],
      return_type: 'void',
      is_static: false,
      is_virtual: false,
    };

    expect(func.name).toBe('test_func');
  });

  it('should accept valid GDScriptProperty', () => {
    const prop: GDScriptProperty = {
      name: 'test_prop',
      type: 'int',
      default_value: '0',
    };

    expect(prop.name).toBe('test_prop');
  });

  it('should accept valid GDScriptSignal', () => {
    const signal: GDScriptSignal = {
      name: 'test_signal',
      parameters: [],
    };

    expect(signal.name).toBe('test_signal');
  });

  it('should accept valid GDScriptConstant', () => {
    const constant: GDScriptConstant = {
      name: 'TEST_CONST',
      type: 'int',
      value: 42,
    };

    expect(constant.name).toBe('TEST_CONST');
  });
});
