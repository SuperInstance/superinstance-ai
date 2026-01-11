/**
 * Godot Integration MCP Tools
 *
 * Tools for interacting with Godot Engine through TheiaBridge.
 * Includes scene creation, script generation, and hot reload.
 */

import type {
  MCPTool,
  MCPToolResult,
  GodotCreateSceneInput,
  GodotGenerateScriptInput,
  GodotHotReloadInput,
  Env,
} from '../types.js';

// ============================================================================
// Tool Definitions
// ============================================================================

export const godotTools: MCPTool[] = [
  {
    name: 'godot_create_scene',
    description: 'Create a new Godot scene with specified nodes and hierarchy',
    inputSchema: {
      type: 'object',
      properties: {
        sceneType: {
          type: 'string',
          enum: ['2d', '3d', 'ui'],
          description: 'Type of scene to create',
        },
        name: {
          type: 'string',
          description: 'Name of the scene',
        },
        nodes: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              type: { type: 'string', description: 'Node type (e.g., "Node2D", "MeshInstance3D")' },
              name: { type: 'string', description: 'Node name' },
              parent: { type: 'string', description: 'Parent node name (optional)' },
              properties: {
                type: 'object',
                description: 'Node properties (e.g., position, scale)',
              },
              script: { type: 'string', description: 'GDScript attachment path (optional)' },
            },
          },
          description: 'Nodes to add to the scene',
        },
      },
      required: ['sceneType', 'name'],
    },
    category: 'Godot',
    rateLimit: 30,
  },
  {
    name: 'godot_generate_script',
    description: 'Generate GDScript code for a node based on behavior description',
    inputSchema: {
      type: 'object',
      properties: {
        targetNode: {
          type: 'string',
          description: 'Target node type (e.g., "CharacterBody2D", "Area3D")',
        },
        behavior: {
          type: 'string',
          description: 'Description of the desired behavior',
        },
        language: {
          type: 'string',
          enum: ['gdscript'],
          description: 'Script language (default: gdscript)',
        },
        options: {
          type: 'object',
          properties: {
            includeComments: { type: 'boolean', description: 'Include explanatory comments' },
            includeTypeHints: { type: 'boolean', description: 'Include type hints' },
            godotVersion: { type: 'string', description: 'Target Godot version' },
          },
        },
      },
      required: ['targetNode', 'behavior'],
    },
    category: 'Godot',
    rateLimit: 40,
  },
  {
    name: 'godot_hot_reload',
    description: 'Trigger hot reload for modified scripts and scenes',
    inputSchema: {
      type: 'object',
      properties: {
        paths: {
          type: 'array',
          items: { type: 'string' },
          description: 'Specific paths to reload (optional, reloads all if not specified)',
        },
        preserveState: {
          type: 'boolean',
          description: 'Preserve current state during reload (default: true)',
        },
      },
    },
    category: 'Godot',
    rateLimit: 60,
  },
];

// ============================================================================
// Tool Implementations
// ============================================================================

/**
 * Create a new Godot scene
 */
export async function godotCreateScene(
  input: GodotCreateSceneInput,
  env: Env
): Promise<MCPToolResult> {
  try {
    const sceneFile = generateSceneFile(input);
    const sceneData = parseSceneStructure(input);

    // In production, this would call the Godot Integration Worker
    // For now, we return the generated scene structure

    const response = {
      scenePath: `res://scenes/${input.name.toLowerCase().replace(/\s+/g, '_')}.tscn`,
      sceneType: input.sceneType,
      sceneFile,
      nodes: sceneData.nodes,
      rootNode: input.name,
      metadata: {
        createdAt: Date.now(),
        godotVersion: '4.2',
        nodeCount: sceneData.nodeCount,
      },
      nextSteps: [
        'Save the scene file to your project',
        'Review and adjust node properties',
        'Attach scripts using godot_generate_script',
        'Test the scene in the editor',
      ],
    };

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(response, null, 2),
        },
        {
          type: 'text',
          text: `\n[gd_scene load_steps=2 format=3 uid="uid/${crypto.randomUUID()}"]

[ext_resource type="Script" path="res://scripts/${input.name.toLowerCase()}.gd" id="1_${crypto.randomUUID()}"]

${sceneFile}`,
        },
      ],
      metadata: {
        category: 'Godot',
        sceneType: input.sceneType,
      },
    };
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Failed to create scene: ${error instanceof Error ? error.message : 'Unknown error'}`,
        },
      ],
      isError: true,
    };
  }
}

/**
 * Generate GDScript for a node
 */
export async function godotGenerateScript(
  input: GodotGenerateScriptInput,
  env: Env
): Promise<MCPToolResult> {
  try {
    const options = input.options || {
      includeComments: true,
      includeTypeHints: true,
      godotVersion: '4.2',
    };

    const script = generateGDScript(input.targetNode, input.behavior, options);

    return {
      content: [
        {
          type: 'text',
          text: script.code,
        },
        {
          type: 'text',
          text: JSON.stringify({
            metadata: {
              targetNode: input.targetNode,
              behavior: input.behavior,
              godotVersion: options.godotVersion,
              estimatedLines: script.code.split('\n').length,
            },
            suggestions: script.suggestions,
          }, null, 2),
        },
      ],
      metadata: {
        category: 'Godot',
        language: input.language || 'gdscript',
      },
    };
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Failed to generate script: ${error instanceof Error ? error.message : 'Unknown error'}`,
        },
      ],
      isError: true,
    };
  }
}

/**
 * Trigger hot reload
 */
export async function godotHotReload(
  input: GodotHotReloadInput,
  env: Env
): Promise<MCPToolResult> {
  try {
    // In production, this would call the Godot Integration Worker's hot reload endpoint
    const reloadSpec = {
      paths: input.paths || ['res://'], // Default to all resources
      preserveState: input.preserveState ?? true,
      timestamp: Date.now(),
    };

    const response = {
      success: true,
      message: input.paths
        ? `Reloading ${input.paths.length} path(s)`
        : 'Reloading all modified resources',
      reloadSpec,
      effects: [
        'Scripts will be recompiled',
        'Scene changes will be applied',
        input.preserveState ?? true ? 'Runtime state will be preserved' : 'State will be reset',
      ],
      warnings: input.paths?.length === 0 ? [
        'No specific paths provided, reloading all resources',
      ] : [],
    };

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(response, null, 2),
        },
      ],
      metadata: {
        category: 'Godot',
        preserveState: reloadSpec.preserveState,
      },
    };
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Hot reload failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        },
      ],
      isError: true,
    };
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

function generateSceneFile(input: GodotCreateSceneInput): string {
  const nodes = input.nodes || [];
  let sceneText = '';

  // Root node
  const rootType = getRootNodeType(input.sceneType);
  sceneText += `[node name="${input.name}" type="${rootType}"]\n\n`;

  // Child nodes
  nodes.forEach((node, index) => {
    sceneText += `[node name="${node.name}" type="${node.type}" parent="."]\n`;
    sceneText += generateNodeProperties(node);
    if (node.script) {
      sceneText += `script = ExtResource("1_${index}")\n`;
    }
    sceneText += '\n';
  });

  return sceneText;
}

function getRootNodeType(sceneType: string): string {
  const types: Record<string, string> = {
    '2d': 'Node2D',
    '3d': 'Node3D',
    'ui': 'Control',
  };
  return types[sceneType] || 'Node';
}

function generateNodeProperties(node: {
  properties?: Record<string, unknown>;
}): string {
  if (!node.properties || Object.keys(node.properties).length === 0) {
    return '';
  }

  let props = '';
  for (const [key, value] of Object.entries(node.properties)) {
    props += formatProperty(key, value);
  }
  return props;
}

function formatProperty(key: string, value: unknown): string {
  if (typeof value === 'string') {
    return `${key} = "${value}"\n`;
  } else if (typeof value === 'number') {
    return `${key} = ${value}\n`;
  } else if (typeof value === 'boolean') {
    return `${key} = ${value}\n`;
  } else if (Array.isArray(value)) {
    return `${key} = ${JSON.stringify(value)}\n`;
  } else if (typeof value === 'object' && value !== null) {
    // Handle Vector2, Vector3, Color, etc.
    if (value.x !== undefined && value.y !== undefined) {
      if (value.z !== undefined) {
        return `${key} = Vector3(${value.x}, ${value.y}, ${value.z})\n`;
      }
      return `${key} = Vector2(${value.x}, ${value.y})\n`;
    }
    return `${key} = ${JSON.stringify(value)}\n`;
  }
  return '';
}

function parseSceneStructure(input: GodotCreateSceneInput): {
  nodes: unknown[];
  nodeCount: number;
} {
  const nodes = input.nodes || [];

  return {
    nodes: nodes.map((node) => ({
      name: node.name,
      type: node.type,
      hasScript: !!node.script,
      propertyCount: Object.keys(node.properties || {}).length,
    })),
    nodeCount: nodes.length + 1, // +1 for root
  };
}

function generateGDScript(
  targetNode: string,
  behavior: string,
  options: {
    includeComments: boolean;
    includeTypeHints: boolean;
    godotVersion: string;
  }
): { code: string; suggestions: string[] } {
  const { includeComments, includeTypeHints, godotVersion } = options;

  // Analyze behavior to determine script structure
  const behaviorKeywords = behavior.toLowerCase();
  const scriptType = detectScriptType(behaviorKeywords, targetNode);

  let code = '';

  // Header
  if (includeComments) {
    code += `extends ${targetNode}\n\n`;
    code += `## ${targetNode} Script\n`;
    code += `## Generated for Godot ${godotVersion}\n`;
    code += `## Behavior: ${behavior}\n\n`;
  } else {
    code += `extends ${targetNode}\n\n`;
  }

  // Class variables
  if (includeComments) {
    code += `# Class variables\n`;
  }

  const variables = generateVariables(scriptType, includeTypeHints);
  code += variables;
  code += '\n';

  // Ready function
  if (includeComments) {
    code += '# Called when the node enters the scene tree\n';
  }
  if (includeTypeHints) {
    code += 'func _ready() -> void:\n';
  } else {
    code += 'func _ready():\n';
  }

  const readyBody = generateReadyBody(scriptType, behaviorKeywords);
  code += readyBody;
  code += '\tpass\n\n';

  // Process function
  if (includeComments) {
    code += '# Called every frame\n';
  }
  if (includeTypeHints) {
    code += 'func _process(delta: float) -> void:\n';
  } else {
    code += 'func _process(delta):\n';
  }

  const processBody = generateProcessBody(scriptType, behaviorKeywords);
  code += processBody;
  code += '\tpass\n\n';

  // Custom functions based on behavior
  const customFunctions = generateCustomFunctions(scriptType, behaviorKeywords, includeComments, includeTypeHints);
  if (customFunctions) {
    code += customFunctions;
  }

  const suggestions = generateScriptSuggestions(scriptType, behavior);

  return { code, suggestions };
}

function detectScriptType(behavior: string, targetNode: string): string {
  if (behavior.includes('movement') || behavior.includes('move') || behavior.includes('walk')) {
    return 'movement';
  }
  if (behavior.includes('collision') || behavior.includes('trigger') || behavior.includes('detect')) {
    return 'collision';
  }
  if (behavior.includes('animation') || behavior.includes('anim') || behavior.includes('play')) {
    return 'animation';
  }
  if (behavior.includes('health') || behavior.includes('damage') || behavior.includes('hit')) {
    return 'health';
  }
  if (behavior.includes('input') || behavior.includes('control') || behavior.includes('player')) {
    return 'input';
  }
  if (behavior.includes('ai') || behavior.includes('follow') || behavior.includes('path')) {
    return 'ai';
  }
  return 'general';
}

function generateVariables(scriptType: string, includeTypeHints: boolean): string {
  const vars: Record<string, { value: string; type?: string }> = {
    movement: {
      speed: '150.0',
      direction: 'Vector2.ZERO',
      type: 'float',
    },
    collision: {
      collision_layer: '1',
      collision_mask: '1',
    },
    animation: {
      animation_player: 'null',
      current_state: '"idle"',
    },
    health: {
      max_health: '100',
      current_health: '100',
      type: 'int',
    },
    input: {
      input_enabled: 'true',
    },
    ai: {
      target: 'null',
      detection_range: '200.0',
      type: 'float',
    },
    general: {
      debug_mode: 'false',
    },
  };

  const variables = vars[scriptType] || vars.general;
  let code = '';

  for (const [name, info] of Object.entries(variables)) {
    if (includeTypeHints && info.type) {
      code += `var ${name}: ${info.type} = ${info.value}\n`;
    } else if (name === 'type') {
      continue; // Skip the type property
    } else {
      code += `var ${name} = ${info.value}\n`;
    }
  }

  return code || 'var initialized := false\n';
}

function generateReadyBody(scriptType: string, behavior: string): string {
  const bodies: Record<string, string> = {
    movement: '\t# Initialize movement\n\tset_physics_process(true)\n',
    collision: '\t# Connect collision signals\n',
    animation: '\t# Get animation player reference\n\tanimation_player = $AnimationPlayer\n',
    health: '\t# Initialize health\n\tcurrent_health = max_health\n',
    input: '\t# Enable input processing\n\tset_process_input(true)\n',
    ai: '\t# Initialize AI\n',
    general: '\t# Initialization code\n',
  };

  return bodies[scriptType] || bodies.general;
}

function generateProcessBody(scriptType: string, behavior: string): string {
  const bodies: Record<string, string> = {
    movement: '\t# Handle movement logic\n\tmove_and_slide()\n',
    collision: '\t# Check for collisions\n',
    animation: '\t# Update animations\n',
    health: '\t# Update health if needed\n',
    input: '\t# Process input\n',
    ai: '\t# Run AI logic\n',
    general: '\t# Per-frame logic\n',
  };

  return bodies[scriptType] || bodies.general;
}

function generateCustomFunctions(
  scriptType: string,
  behavior: string,
  includeComments: boolean,
  includeTypeHints: boolean
): string {
  let code = '';

  if (scriptType === 'movement') {
    if (includeComments) code += '# Movement functions\n\n';
    code += 'func move_to_direction(direction: Vector2) -> void:\n';
    code += '\tposition += direction * speed * get_physics_process_delta_time()\n\n';

    code += 'func stop_movement() -> void:\n';
    code += '\tvelocity = Vector2.ZERO\n\n';
  }

  if (scriptType === 'collision') {
    if (includeComments) code += '# Collision functions\n\n';
    code += 'func _on_body_entered(body: Node) -> void:\n';
    code += '\t# Handle collision\n';
    code += '\tpass\n\n';
  }

  if (scriptType === 'health') {
    if (includeComments) code += '# Health functions\n\n';
    code += 'func take_damage(amount: int) -> void:\n';
    code += '\tcurrent_health -= amount\n';
    code += '\tif current_health <= 0:\n';
    code += '\t\tdie()\n\n';

    code += 'func heal(amount: int) -> void:\n';
    code += '\tcurrent_health = min(current_health + amount, max_health)\n\n';

    code += 'func die() -> void:\n';
    code += '\tqueue_free()\n\n';
  }

  if (scriptType === 'animation') {
    if (includeComments) code += '# Animation functions\n\n';
    code += 'func play_animation(anim_name: String) -> void:\n';
    code += '\tif animation_player:\n';
    code += '\t\tanimation_player.play(anim_name)\n\n';
  }

  return code;
}

function generateScriptSuggestions(scriptType: string, behavior: string): string[] {
  const suggestions: string[] = [];

  suggestions.push('Review and test the script in Godot editor');
  suggestions.push('Add signal connections in the editor or via code');

  if (scriptType === 'movement') {
    suggestions.push('Consider adding acceleration and friction for smoother movement');
    suggestions.push('Use _physics_process() for movement instead of _process()');
  }

  if (scriptType === 'collision') {
    suggestions.push('Set appropriate collision layers and masks');
    suggestions.push('Connect signals in _ready() function');
  }

  if (scriptType === 'health') {
    suggestions.push('Consider adding health regeneration');
    suggestions.push('Add visual feedback for damage (screenshake, flash, etc.)');
  }

  return suggestions;
}
