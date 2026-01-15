/**
 * SuperInstance.AI - Workflow Automation Templates
 *
 * Pre-built workflow templates for common game development tasks.
 * Integrates with LangGraph for multi-agent orchestration.
 *
 * Workflows:
 * - Code generation pipelines
 * - Batch refactoring tools
 * - Automated testing generators
 * - Documentation automation
 */

import type { WorkflowDefinition, WorkflowNode, NodeType } from '../../langgraph/src/types.js';

// ============================================================================
// Type Definitions
// ============================================================================

export interface WorkflowTemplate {
  id: string;
  name: string;
  description: string;
  category: WorkflowCategory;
  complexity: 'simple' | 'medium' | 'complex';
  estimatedDuration: number;
  nodes: WorkflowNode[];
  tags: string[];
}

export type WorkflowCategory =
  | 'code_generation'
  | 'refactoring'
  | 'testing'
  | 'documentation'
  | 'asset_pipeline'
  | 'deployment'
  | 'optimization';

// ============================================================================
// Workflow Automation Engine
// ============================================================================

export class WorkflowAutomationEngine {
  private templates: Map<string, WorkflowTemplate> = new Map();
  private workflows: Map<string, WorkflowDefinition> = new Map();

  constructor() {
    this.initializeTemplates();
  }

  // ========================================================================
  // Public API
  // ========================================================================

  /**
   * Get workflow by template ID
   */
  getWorkflow(templateId: string): WorkflowDefinition | undefined {
    const template = this.templates.get(templateId);
    if (!template) return undefined;

    return this.convertTemplateToWorkflow(template);
  }

  /**
   * Get all templates in category
   */
  getTemplatesByCategory(category: WorkflowCategory): WorkflowTemplate[] {
    return Array.from(this.templates.values()).filter(t => t.category === category);
  }

  /**
   * Search templates by tags
   */
  searchTemplates(tags: string[]): WorkflowTemplate[] {
    return Array.from(this.templates.values()).filter(t =>
      tags.some(tag => t.tags.includes(tag))
    );
  }

  /**
   * Create custom workflow from template
   */
  createCustomWorkflow(templateId: string, customizations: Record<string, unknown>): WorkflowDefinition | undefined {
    const template = this.templates.get(templateId);
    if (!template) return undefined;

    const workflow = this.convertTemplateToWorkflow(template);

    // Apply customizations
    if (customizations.nodes) {
      workflow.nodes = customizations.nodes as WorkflowNode[];
    }

    return workflow;
  }

  // ========================================================================
  // Template Initialization
  // ========================================================================

  private initializeTemplates(): void {
    // Code Generation Templates
    this.registerTemplate(this.createCodeGenerationTemplate());
    this.registerTemplate(this.createClassGenerationTemplate());
    this.registerTemplate(this.createSystemGenerationTemplate());

    // Refactoring Templates
    this.registerTemplate(this.createBatchRefactorTemplate());
    this.registerTemplate(this.createRenameRefactorTemplate());
    this.registerTemplate(this.createExtractMethodTemplate());

    // Testing Templates
    this.registerTemplate(this.createTestGenerationTemplate());
    this.registerTemplate(this.createTestCoverageTemplate());
    this.registerTemplate(this.createIntegrationTestTemplate());

    // Documentation Templates
    this.registerTemplate(this.createAPIDocTemplate());
    this.registerTemplate(this.createReadmeTemplate());
    this.registerTemplate(this.createCodeCommentTemplate());
  }

  // ========================================================================
  // Code Generation Templates
  // ========================================================================

  private createCodeGenerationTemplate(): WorkflowTemplate {
    return {
      id: 'code_generation_pipeline',
      name: 'Code Generation Pipeline',
      description: 'Generate complete code files from specifications',
      category: 'code_generation',
      complexity: 'medium',
      estimatedDuration: 60000,
      tags: ['code', 'generation', 'ai', 'automation'],
      nodes: this.createCodeGenerationNodes(),
    };
  }

  private createCodeGenerationNodes(): WorkflowNode[] {
    return [
      {
        id: 'receive_spec',
        type: 'agent',
        name: 'Receive Specification',
        agentType: 'captain',
        decisionSource: 'brain',
        config: {
          task: 'Parse and validate code specification',
          input_format: 'natural_language',
        },
        next: 'analyze_requirements',
      },
      {
        id: 'analyze_requirements',
        type: 'agent',
        name: 'Analyze Requirements',
        agentType: 'captain',
        decisionSource: 'brain',
        config: {
          task: 'Extract requirements and dependencies',
          output_format: 'structured',
        },
        next: 'generate_code',
      },
      {
        id: 'generate_code',
        type: 'parallel',
        name: 'Generate Code',
        config: {
          nodes: ['generate_classes', 'generate_functions', 'generate_tests'],
          description: 'Generate code components in parallel',
        },
        next: 'integrate_code',
      },
      {
        id: 'generate_classes',
        type: 'agent',
        name: 'Generate Classes',
        agentType: 'deckhand',
        decisionSource: 'bot',
        config: {
          task: 'Generate class structures',
          language: 'auto-detect',
        },
        next: 'integrate_code',
      },
      {
        id: 'generate_functions',
        type: 'agent',
        name: 'Generate Functions',
        agentType: 'deckhand',
        decisionSource: 'bot',
        config: {
          task: 'Generate function implementations',
          language: 'auto-detect',
        },
        next: 'integrate_code',
      },
      {
        id: 'generate_tests',
        type: 'agent',
        name: 'Generate Tests',
        agentType: 'deckhand',
        decisionSource: 'bot',
        config: {
          task: 'Generate unit tests',
          framework: 'auto-detect',
        },
        next: 'integrate_code',
      },
      {
        id: 'integrate_code',
        type: 'transform',
        name: 'Integrate Code',
        config: {
          transform: 'merge_generated_code',
          validate_syntax: true,
        },
        next: 'quality_check',
      },
      {
        id: 'quality_check',
        type: 'agent',
        name: 'Quality Check',
        agentType: 'captain',
        decisionSource: 'brain',
        config: {
          task: 'Review generated code quality',
          checks: ['syntax', 'style', 'best_practices'],
        },
        next: 'complete',
      },
      {
        id: 'complete',
        type: 'outcome',
        name: 'Code Generation Complete',
        config: {
          success: true,
          description: 'Code generated successfully',
        },
      },
    ];
  }

  private createClassGenerationTemplate(): WorkflowTemplate {
    return {
      id: 'class_generator',
      name: 'Class Generator',
      description: 'Generate class structures from specifications',
      category: 'code_generation',
      complexity: 'simple',
      estimatedDuration: 30000,
      tags: ['class', 'oop', 'generation'],
      nodes: this.createClassGenerationNodes(),
    };
  }

  private createClassGenerationNodes(): WorkflowNode[] {
    return [
      {
        id: 'parse_class_spec',
        type: 'agent',
        name: 'Parse Class Specification',
        agentType: 'captain',
        decisionSource: 'brain',
        config: {
          task: 'Extract class name, properties, methods',
        },
        next: 'generate_class',
      },
      {
        id: 'generate_class',
        type: 'agent',
        name: 'Generate Class Code',
        agentType: 'deckhand',
        decisionSource: 'bot',
        config: {
          task: 'Generate class implementation',
          include_constructors: true,
          include_getters_setters: true,
        },
        next: 'complete',
      },
      {
        id: 'complete',
        type: 'outcome',
        name: 'Class Generated',
        config: {
          success: true,
        },
      },
    ];
  }

  private createSystemGenerationTemplate(): WorkflowTemplate {
    return {
      id: 'system_generator',
      name: 'System Generator',
      description: 'Generate complete game systems',
      category: 'code_generation',
      complexity: 'complex',
      estimatedDuration: 120000,
      tags: ['system', 'game', 'architecture'],
      nodes: this.createSystemGenerationNodes(),
    };
  }

  private createSystemGenerationNodes(): WorkflowNode[] {
    return [
      {
        id: 'analyze_system',
        type: 'agent',
        name: 'Analyze System Requirements',
        agentType: 'whale',
        decisionSource: 'brain',
        config: {
          task: 'Analyze system architecture',
          identify_components: true,
        },
        next: 'design_architecture',
      },
      {
        id: 'design_architecture',
        type: 'agent',
        name: 'Design Architecture',
        agentType: 'whale',
        decisionSource: 'brain',
        config: {
          task: 'Design system architecture',
          create_diagrams: true,
        },
        next: 'generate_components',
      },
      {
        id: 'generate_components',
        type: 'parallel',
        name: 'Generate Components',
        config: {
          nodes: ['generate_core', 'generate_ui', 'generate_data'],
        },
        next: 'integrate_system',
      },
      {
        id: 'generate_core',
        type: 'agent',
        name: 'Generate Core Logic',
        agentType: 'captain',
        decisionSource: 'brain',
        config: {
          task: 'Generate core system logic',
        },
        next: 'integrate_system',
      },
      {
        id: 'generate_ui',
        type: 'agent',
        name: 'Generate UI',
        agentType: 'deckhand',
        decisionSource: 'bot',
        config: {
          task: 'Generate user interface',
        },
        next: 'integrate_system',
      },
      {
        id: 'generate_data',
        type: 'agent',
        name: 'Generate Data Layer',
        agentType: 'deckhand',
        decisionSource: 'bot',
        config: {
          task: 'Generate data structures',
        },
        next: 'integrate_system',
      },
      {
        id: 'integrate_system',
        type: 'transform',
        name: 'Integrate System',
        config: {
          transform: 'merge_components',
          validate_integration: true,
        },
        next: 'complete',
      },
      {
        id: 'complete',
        type: 'outcome',
        name: 'System Generated',
        config: {
          success: true,
        },
      },
    ];
  }

  // ========================================================================
  // Refactoring Templates
  // ========================================================================

  private createBatchRefactorTemplate(): WorkflowTemplate {
    return {
      id: 'batch_refactor',
      name: 'Batch Refactoring',
      description: 'Apply refactoring across multiple files',
      category: 'refactoring',
      complexity: 'medium',
      estimatedDuration: 90000,
      tags: ['refactor', 'batch', 'optimization'],
      nodes: this.createBatchRefactorNodes(),
    };
  }

  private createBatchRefactorNodes(): WorkflowNode[] {
    return [
      {
        id: 'scan_files',
        type: 'agent',
        name: 'Scan Files',
        agentType: 'deckhand',
        decisionSource: 'bot',
        config: {
          task: 'Scan project for files to refactor',
          patterns: ['*.ts', '*.gd', '*.cs'],
        },
        next: 'analyze_refactor',
      },
      {
        id: 'analyze_refactor',
        type: 'agent',
        name: 'Analyze Refactoring',
        agentType: 'captain',
        decisionSource: 'brain',
        config: {
          task: 'Analyze what needs refactoring',
          identify_issues: true,
        },
        next: 'apply_refactor',
      },
      {
        id: 'apply_refactor',
        type: 'parallel',
        name: 'Apply Refactoring',
        config: {
          nodes: ['rename_vars', 'extract_methods', 'optimize_imports'],
        },
        next: 'validate_changes',
      },
      {
        id: 'rename_vars',
        type: 'agent',
        name: 'Rename Variables',
        agentType: 'deckhand',
        decisionSource: 'bot',
        config: {
          task: 'Rename variables to follow conventions',
        },
        next: 'validate_changes',
      },
      {
        id: 'extract_methods',
        type: 'agent',
        name: 'Extract Methods',
        agentType: 'deckhand',
        decisionSource: 'bot',
        config: {
          task: 'Extract repeated code into methods',
        },
        next: 'validate_changes',
      },
      {
        id: 'optimize_imports',
        type: 'agent',
        name: 'Optimize Imports',
        agentType: 'deckhand',
        decisionSource: 'bot',
        config: {
          task: 'Remove unused imports',
        },
        next: 'validate_changes',
      },
      {
        id: 'validate_changes',
        type: 'agent',
        name: 'Validate Changes',
        agentType: 'captain',
        decisionSource: 'brain',
        config: {
          task: 'Validate refactored code',
          run_tests: true,
        },
        next: 'complete',
      },
      {
        id: 'complete',
        type: 'outcome',
        name: 'Refactoring Complete',
        config: {
          success: true,
        },
      },
    ];
  }

  private createRenameRefactorTemplate(): WorkflowTemplate {
    return {
      id: 'rename_refactor',
      name: 'Rename Refactoring',
      description: 'Rename symbols across entire codebase',
      category: 'refactoring',
      complexity: 'simple',
      estimatedDuration: 45000,
      tags: ['rename', 'refactor', 'symbols'],
      nodes: this.createRenameRefactorNodes(),
    };
  }

  private createRenameRefactorNodes(): WorkflowNode[] {
    return [
      {
        id: 'find_references',
        type: 'agent',
        name: 'Find All References',
        agentType: 'deckhand',
        decisionSource: 'bot',
        config: {
          task: 'Find all references to symbol',
        },
        next: 'apply_rename',
      },
      {
        id: 'apply_rename',
        type: 'agent',
        name: 'Apply Rename',
        agentType: 'deckhand',
        decisionSource: 'bot',
        config: {
          task: 'Rename all occurrences',
          update_references: true,
        },
        next: 'validate_rename',
      },
      {
        id: 'validate_rename',
        type: 'agent',
        name: 'Validate Rename',
        agentType: 'captain',
        decisionSource: 'brain',
        config: {
          task: 'Validate renamed code compiles',
        },
        next: 'complete',
      },
      {
        id: 'complete',
        type: 'outcome',
        name: 'Rename Complete',
        config: {
          success: true,
        },
      },
    ];
  }

  private createExtractMethodTemplate(): WorkflowTemplate {
    return {
      id: 'extract_method',
      name: 'Extract Method',
      description: 'Extract code blocks into reusable methods',
      category: 'refactoring',
      complexity: 'medium',
      estimatedDuration: 60000,
      tags: ['extract', 'method', 'refactor'],
      nodes: this.createExtractMethodNodes(),
    };
  }

  private createExtractMethodNodes(): WorkflowNode[] {
    return [
      {
        id: 'analyze_code',
        type: 'agent',
        name: 'Analyze Code',
        agentType: 'captain',
        decisionSource: 'brain',
        config: {
          task: 'Identify extractable code blocks',
        },
        next: 'extract_methods',
      },
      {
        id: 'extract_methods',
        type: 'agent',
        name: 'Extract Methods',
        agentType: 'deckhand',
        decisionSource: 'bot',
        config: {
          task: 'Extract code into methods',
          update_callers: true,
        },
        next: 'complete',
      },
      {
        id: 'complete',
        type: 'outcome',
        name: 'Extraction Complete',
        config: {
          success: true,
        },
      },
    ];
  }

  // ========================================================================
  // Testing Templates
  // ========================================================================

  private createTestGenerationTemplate(): WorkflowTemplate {
    return {
      id: 'test_generator',
      name: 'Test Generator',
      description: 'Generate unit tests from code',
      category: 'testing',
      complexity: 'medium',
      estimatedDuration: 75000,
      tags: ['test', 'generation', 'coverage'],
      nodes: this.createTestGenerationNodes(),
    };
  }

  private createTestGenerationNodes(): WorkflowNode[] {
    return [
      {
        id: 'analyze_code',
        type: 'agent',
        name: 'Analyze Code',
        agentType: 'captain',
        decisionSource: 'brain',
        config: {
          task: 'Analyze code structure',
          identify_testable_components: true,
        },
        next: 'generate_tests',
      },
      {
        id: 'generate_tests',
        type: 'parallel',
        name: 'Generate Tests',
        config: {
          nodes: ['generate_unit_tests', 'generate_integration_tests'],
        },
        next: 'validate_tests',
      },
      {
        id: 'generate_unit_tests',
        type: 'agent',
        name: 'Generate Unit Tests',
        agentType: 'deckhand',
        decisionSource: 'bot',
        config: {
          task: 'Generate unit test cases',
        },
        next: 'validate_tests',
      },
      {
        id: 'generate_integration_tests',
        type: 'agent',
        name: 'Generate Integration Tests',
        agentType: 'deckhand',
        decisionSource: 'bot',
        config: {
          task: 'Generate integration test cases',
        },
        next: 'validate_tests',
      },
      {
        id: 'validate_tests',
        type: 'agent',
        name: 'Validate Tests',
        agentType: 'captain',
        decisionSource: 'brain',
        config: {
          task: 'Validate generated tests',
          run_tests: true,
        },
        next: 'complete',
      },
      {
        id: 'complete',
        type: 'outcome',
        name: 'Tests Generated',
        config: {
          success: true,
        },
      },
    ];
  }

  private createTestCoverageTemplate(): WorkflowTemplate {
    return {
      id: 'test_coverage',
      name: 'Test Coverage Analyzer',
      description: 'Analyze and improve test coverage',
      category: 'testing',
      complexity: 'simple',
      estimatedDuration: 60000,
      tags: ['coverage', 'testing', 'analysis'],
      nodes: this.createTestCoverageNodes(),
    };
  }

  private createTestCoverageNodes(): WorkflowNode[] {
    return [
      {
        id: 'measure_coverage',
        type: 'agent',
        name: 'Measure Coverage',
        agentType: 'deckhand',
        decisionSource: 'bot',
        config: {
          task: 'Measure code coverage',
        },
        next: 'identify_gaps',
      },
      {
        id: 'identify_gaps',
        type: 'agent',
        name: 'Identify Coverage Gaps',
        agentType: 'captain',
        decisionSource: 'brain',
        config: {
          task: 'Identify untested code paths',
        },
        next: 'generate_missing_tests',
      },
      {
        id: 'generate_missing_tests',
        type: 'agent',
        name: 'Generate Missing Tests',
        agentType: 'deckhand',
        decisionSource: 'bot',
        config: {
          task: 'Generate tests for uncovered code',
        },
        next: 'complete',
      },
      {
        id: 'complete',
        type: 'outcome',
        name: 'Coverage Improved',
        config: {
          success: true,
        },
      },
    ];
  }

  private createIntegrationTestTemplate(): WorkflowTemplate {
    return {
      id: 'integration_test_generator',
      name: 'Integration Test Generator',
      description: 'Generate integration tests for systems',
      category: 'testing',
      complexity: 'complex',
      estimatedDuration: 90000,
      tags: ['integration', 'test', 'system'],
      nodes: this.createIntegrationTestNodes(),
    };
  }

  private createIntegrationTestNodes(): WorkflowNode[] {
    return [
      {
        id: 'analyze_systems',
        type: 'agent',
        name: 'Analyze Systems',
        agentType: 'whale',
        decisionSource: 'brain',
        config: {
          task: 'Analyze system interactions',
        },
        next: 'design_tests',
      },
      {
        id: 'design_tests',
        type: 'agent',
        name: 'Design Integration Tests',
        agentType: 'captain',
        decisionSource: 'brain',
        config: {
          task: 'Design integration test scenarios',
        },
        next: 'generate_tests',
      },
      {
        id: 'generate_tests',
        type: 'agent',
        name: 'Generate Tests',
        agentType: 'deckhand',
        decisionSource: 'bot',
        config: {
          task: 'Generate integration test code',
        },
        next: 'complete',
      },
      {
        id: 'complete',
        type: 'outcome',
        name: 'Integration Tests Generated',
        config: {
          success: true,
        },
      },
    ];
  }

  // ========================================================================
  // Documentation Templates
  // ========================================================================

  private createAPIDocTemplate(): WorkflowTemplate {
    return {
      id: 'api_doc_generator',
      name: 'API Documentation Generator',
      description: 'Generate API documentation from code',
      category: 'documentation',
      complexity: 'medium',
      estimatedDuration: 60000,
      tags: ['api', 'documentation', 'reference'],
      nodes: this.createAPIDocNodes(),
    };
  }

  private createAPIDocNodes(): WorkflowNode[] {
    return [
      {
        id: 'extract_api',
        type: 'agent',
        name: 'Extract API',
        agentType: 'deckhand',
        decisionSource: 'bot',
        config: {
          task: 'Extract API endpoints and signatures',
        },
        next: 'generate_docs',
      },
      {
        id: 'generate_docs',
        type: 'agent',
        name: 'Generate Documentation',
        agentType: 'captain',
        decisionSource: 'brain',
        config: {
          task: 'Generate API documentation',
          format: 'markdown',
        },
        next: 'complete',
      },
      {
        id: 'complete',
        type: 'outcome',
        name: 'Documentation Generated',
        config: {
          success: true,
        },
      },
    ];
  }

  private createReadmeTemplate(): WorkflowTemplate {
    return {
      id: 'readme_generator',
      name: 'README Generator',
      description: 'Generate README documentation',
      category: 'documentation',
      complexity: 'simple',
      estimatedDuration: 45000,
      tags: ['readme', 'documentation', 'project'],
      nodes: this.createReadmeNodes(),
    };
  }

  private createReadmeNodes(): WorkflowNode[] {
    return [
      {
        id: 'analyze_project',
        type: 'agent',
        name: 'Analyze Project',
        agentType: 'captain',
        decisionSource: 'brain',
        config: {
          task: 'Analyze project structure',
        },
        next: 'generate_readme',
      },
      {
        id: 'generate_readme',
        type: 'agent',
        name: 'Generate README',
        agentType: 'deckhand',
        decisionSource: 'bot',
        config: {
          task: 'Generate README.md',
          include_sections: ['installation', 'usage', 'examples'],
        },
        next: 'complete',
      },
      {
        id: 'complete',
        type: 'outcome',
        name: 'README Generated',
        config: {
          success: true,
        },
      },
    ];
  }

  private createCodeCommentTemplate(): WorkflowTemplate {
    return {
      id: 'code_comment_generator',
      name: 'Code Comment Generator',
      description: 'Add comments to code',
      category: 'documentation',
      complexity: 'simple',
      estimatedDuration: 30000,
      tags: ['comments', 'documentation', 'code'],
      nodes: this.createCodeCommentNodes(),
    };
  }

  private createCodeCommentNodes(): WorkflowNode[] {
    return [
      {
        id: 'analyze_code',
        type: 'agent',
        name: 'Analyze Code',
        agentType: 'deckhand',
        decisionSource: 'bot',
        config: {
          task: 'Analyze code for commenting opportunities',
        },
        next: 'add_comments',
      },
      {
        id: 'add_comments',
        type: 'agent',
        name: 'Add Comments',
        agentType: 'deckhand',
        decisionSource: 'bot',
        config: {
          task: 'Add explanatory comments',
          style: 'javadoc',
        },
        next: 'complete',
      },
      {
        id: 'complete',
        type: 'outcome',
        name: 'Comments Added',
        config: {
          success: true,
        },
      },
    ];
  }

  // ========================================================================
  // Template Registration
  // ========================================================================

  private registerTemplate(template: WorkflowTemplate): void {
    this.templates.set(template.id, template);
  }

  // ========================================================================
  // Workflow Conversion
  // ========================================================================

  private convertTemplateToWorkflow(template: WorkflowTemplate): WorkflowDefinition {
    return {
      id: template.id,
      name: template.name,
      description: template.description,
      version: '1.0.0',
      phase: 'cognitive-mill',
      nodes: template.nodes,
      startNodeId: template.nodes[0]?.id || '',
      endNodeId: template.nodes[template.nodes.length - 1]?.id,
      metadata: {
        author: 'SuperInstance.AI',
        tags: template.tags,
        estimatedCost: 0.01,
        estimatedDurationMs: template.estimatedDuration,
        isBuiltin: true,
      },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createWorkflowAutomationEngine(): WorkflowAutomationEngine {
  return new WorkflowAutomationEngine();
}
