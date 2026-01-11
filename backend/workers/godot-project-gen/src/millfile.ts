/**
 * Millfile.toml generator and parser
 * Specification: https://superinstance.ai/docs/millfile
 */

import { Millfile, MillMetadata, EngineConfig, LearningConfig, AIConfig, PermissionsConfig } from './types';

export class MillfileGenerator {
  /**
   * Convert Millfile object to TOML format
   */
  static toTOML(millfile: Millfile): string {
    const lines: string[] = [];

    // Mill section
    lines.push('[mill]');
    lines.push(`format = ${millfile.mill.format}`);
    lines.push(`name = "${this.escapeString(millfile.mill.name)}"`);
    lines.push(`description = "${this.escapeString(millfile.mill.description)}"`);
    lines.push(`author = "${this.escapeString(millfile.mill.author)}"`);
    lines.push(`tier = ${millfile.mill.tier}`);

    if (millfile.mill.tags && millfile.mill.tags.length > 0) {
      lines.push(`tags = [${millfile.mill.tags.map(t => `"${t}"`).join(', ')}]`);
    }

    if (millfile.mill.created_at) {
      lines.push(`created_at = "${millfile.mill.created_at}"`);
    }

    if (millfile.mill.updated_at) {
      lines.push(`updated_at = "${millfile.mill.updated_at}"`);
    }

    lines.push('');

    // Engine section
    lines.push('[engine]');
    lines.push(`type = "${millfile.engine.type}"`);
    lines.push(`version = "${millfile.engine.version}"`);

    if (millfile.engine.render_mode) {
      lines.push(`render_mode = "${millfile.engine.render_mode}"`);
    }

    if (millfile.engine.physics) {
      lines.push(`physics = "${millfile.engine.physics}"`);
    }

    lines.push('');

    // Learning section (optional)
    if (millfile.learning) {
      lines.push('[learning]');
      lines.push(`phase = "${millfile.learning.phase}"`);
      lines.push(`concepts = [${millfile.learning.concepts.map(c => `"${c}"`).join(', ')}]`);
      lines.push(`difficulty = ${millfile.learning.difficulty}`);

      if (millfile.learning.estimated_time) {
        lines.push(`estimated_time = "${millfile.learning.estimated_time}"`);
      }

      if (millfile.learning.prerequisites && millfile.learning.prerequisites.length > 0) {
        lines.push(`prerequisites = [${millfile.learning.prerequisites.map(p => `"${p}"`).join(', ')}]`);
      }

      lines.push('');
    }

    // AI section (optional)
    if (millfile.ai) {
      lines.push('[ai]');
      lines.push(`model = "${millfile.ai.model}"`);
      lines.push(`work_ratio = ${millfile.ai.work_ratio}`);
      lines.push(`verified = ${millfile.ai.verified ? 'true' : 'false'}`);

      if (millfile.ai.agent_system !== undefined) {
        lines.push(`agent_system = ${millfile.ai.agent_system ? 'true' : 'false'}`);
      }

      if (millfile.ai.memory_enabled !== undefined) {
        lines.push(`memory_enabled = ${millfile.ai.memory_enabled ? 'true' : 'false'}`);
      }

      lines.push('');
    }

    // Permissions section (optional)
    if (millfile.permissions) {
      lines.push('[permissions]');
      lines.push(`fork_enabled = ${millfile.permissions.fork_enabled ? 'true' : 'false'}`);
      lines.push(`merge_enabled = ${millfile.permissions.merge_enabled ? 'true' : 'false'}`);
      lines.push(`commercial_use = ${millfile.permissions.commercial_use ? 'true' : 'false'}`);
      lines.push(`attribution_required = ${millfile.permissions.attribution_required ? 'true' : 'false'}`);
      lines.push('');
    }

    return lines.join('\n');
  }

  /**
   * Parse TOML string to Millfile object
   */
  static fromTOML(tomlString: string): Millfile {
    // Simple TOML parser (for production, use a proper library)
    const sections: Record<string, any> = {};
    let currentSection = '';
    let currentObj: any = sections;

    const lines = tomlString.split('\n');

    for (const line of lines) {
      const trimmed = line.trim();

      // Skip comments and empty lines
      if (!trimmed || trimmed.startsWith('#')) continue;

      // Section header
      const sectionMatch = trimmed.match(/^\[([^\]]+)\]$/);
      if (sectionMatch) {
        currentSection = sectionMatch[1];
        sections[currentSection] = {};
        currentObj = sections[currentSection];
        continue;
      }

      // Key-value pair
      const kvMatch = trimmed.match(/^(\w+)\s*=\s*(.*)$/);
      if (kvMatch) {
        const key = kvMatch[1];
        let value: any = kvMatch[2].trim();

        // Parse value
        if (value === 'true') value = true;
        else if (value === 'false') value = false;
        else if (value.startsWith('"') || value.startsWith("'")) {
          value = value.slice(1, -1);
        } else if (value.startsWith('[')) {
          value = JSON.parse(value);
        } else if (!isNaN(Number(value))) {
          value = Number(value);
        }

        currentObj[key] = value;
      }
    }

    return sections as Millfile;
  }

  /**
   * Validate Millfile structure
   */
  static validate(millfile: Millfile): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Required mill fields
    if (!millfile.mill) {
      errors.push('Missing [mill] section');
    } else {
      if (!millfile.mill.name || millfile.mill.name.trim() === '') {
        errors.push('mill.name is required');
      }
      if (!millfile.mill.description || millfile.mill.description.trim() === '') {
        errors.push('mill.description is required');
      }
      if (!millfile.mill.author || millfile.mill.author.trim() === '') {
        errors.push('mill.author is required');
      }
      if (millfile.mill.tier < 1 || millfile.mill.tier > 4) {
        errors.push('mill.tier must be between 1 and 4');
      }
    }

    // Required engine fields
    if (!millfile.engine) {
      errors.push('Missing [engine] section');
    } else {
      const validEngines = ['microverse', 'luanti', 'openrts'];
      if (!validEngines.includes(millfile.engine.type)) {
        errors.push(`engine.type must be one of: ${validEngines.join(', ')}`);
      }
    }

    // Learning validation
    if (millfile.learning) {
      const validPhases = ['cognitive-mill', 'intelligence-ranch', 'sitka-sound', 'digital-twins'];
      if (!validPhases.includes(millfile.learning.phase)) {
        errors.push(`learning.phase must be one of: ${validPhases.join(', ')}`);
      }
      if (millfile.learning.difficulty < 1 || millfile.learning.difficulty > 10) {
        errors.push('learning.difficulty must be between 1 and 10');
      }
    }

    // AI validation
    if (millfile.ai) {
      if (millfile.ai.work_ratio < 0 || millfile.ai.work_ratio > 1) {
        errors.push('ai.work_ratio must be between 0 and 1');
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Create default Millfile
   */
  static createDefault(overrides: Partial<Millfile> = {}): Millfile {
    return {
      mill: {
        format: 1,
        name: 'My Simulation',
        description: 'An educational simulation',
        author: 'learner',
        tier: 2,
        tags: ['education', 'simulation'],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      },
      engine: {
        type: 'microverse',
        version: '4.3',
        render_mode: '2d',
        physics: 'godot'
      },
      learning: {
        phase: 'cognitive-mill',
        concepts: [],
        difficulty: 2,
        estimated_time: '1h'
      },
      ai: {
        model: 'claude-opus-4-5',
        work_ratio: 0.5,
        verified: false,
        agent_system: false,
        memory_enabled: false
      },
      permissions: {
        fork_enabled: true,
        merge_enabled: false,
        commercial_use: false,
        attribution_required: true
      },
      ...overrides
    };
  }

  /**
   * Escape string for TOML
   */
  private static escapeString(str: string): string {
    return str.replace(/"/g, '\\"').replace(/\n/g, '\\n');
  }

  /**
   * Generate Millfile from natural language
   */
  static fromNaturalLanguage(description: string): Millfile {
    const millfile = this.createDefault();

    // Simple heuristic extraction (in production, use AI)
    const lowerDesc = description.toLowerCase();

    // Detect phase
    if (lowerDesc.includes('neural') || lowerDesc.includes('network') || lowerDesc.includes('ai')) {
      millfile.learning = {
        ...millfile.learning!,
        phase: 'cognitive-mill',
        concepts: ['neural_networks', 'machine_learning']
      };
    } else if (lowerDesc.includes('agent') || lowerDesc.includes('breeding') || lowerDesc.includes('evolution')) {
      millfile.learning = {
        ...millfile.learning!,
        phase: 'intelligence-ranch',
        concepts: ['agent_systems', 'evolutionary_algorithms']
      };
    } else if (lowerDesc.includes('flocking') || lowerDesc.includes('game theory') || lowerDesc.includes('ecosystem')) {
      millfile.learning = {
        ...millfile.learning!,
        phase: 'sitka-sound',
        concepts: ['multi_agent_systems', 'game_theory']
      };
    }

    // Detect engine type
    if (lowerDesc.includes('3d') || lowerDesc.includes('voxel')) {
      if (lowerDesc.includes('voxel') || lowerDesc.includes('block')) {
        millfile.engine.type = 'luanti';
        millfile.engine.render_mode = '3d';
      } else {
        millfile.engine.type = 'openrts';
        millfile.engine.render_mode = '3d';
      }
    }

    return millfile;
  }
}
