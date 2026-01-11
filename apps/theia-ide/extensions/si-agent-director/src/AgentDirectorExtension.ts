/**
 * si-agent-director - Main Extension Entry Point
 *
 * Theia IDE extension for visual multi-agent orchestration.
 * Provides a drag-and-drop canvas for building agent workflows.
 *
 * Features:
 * - Visual agent canvas with drag-and-drop
 * - Agent library with categorized agents
 * - Workflow connection builder
 * - Real-time agent status monitoring
 * - Workflow templates
 * - Debug mode with step-through execution
 * - Save/load workflows
 */

import { ContainerModule } from '@theia/core/shared/inversify';
import {
  AbstractViewContribution,
  FrontendApplicationContribution,
  FrontendApplication,
  WidgetFactory,
} from '@theia/core/lib/browser';
import { Command, CommandRegistry } from '@theia/core/lib/common';
import { MessageService } from '@theia/core/lib/common/message-service';
import { AgentCanvasWidget } from './browser/AgentCanvas';
import { AgentDirectorContribution } from './browser/AgentDirectorContribution';

// ============================================================================
// Commands
// ============================================================================

export const AgentDirectorCommand: Command = {
  id: 'si-agent-director:open',
  label: 'Open Agent Director',
  iconClass: 'fa fa-project-diagram',
};

export const AgentDirectorNewWorkflowCommand: Command = {
  id: 'si-agent-director:new-workflow',
  label: 'New Workflow',
  iconClass: 'fa fa-plus',
};

export const AgentDirectorSaveWorkflowCommand: Command = {
  id: 'si-agent-director:save-workflow',
  label: 'Save Workflow',
  iconClass: 'fa fa-save',
};

export const AgentDirectorLoadWorkflowCommand: Command = {
  id: 'si-agent-director:load-workflow',
  label: 'Load Workflow',
  iconClass: 'fa fa-folder-open',
};

export const AgentDirectorExecuteWorkflowCommand: Command = {
  id: 'si-agent-director:execute-workflow',
  label: 'Execute Workflow',
  iconClass: 'fa fa-play',
};

export const AgentDirectorDebugWorkflowCommand: Command = {
  id: 'si-agent-director:debug-workflow',
  label: 'Debug Workflow',
  iconClass: 'fa fa-bug',
};

export const AgentDirectorToggleLibraryCommand: Command = {
  id: 'si-agent-director:toggle-library',
  label: 'Toggle Agent Library',
  iconClass: 'fa fa-boxes',
};

export const AgentDirectorToggleMonitorCommand: Command = {
  id: 'si-agent-director:toggle-monitor',
  label: 'Toggle Agent Monitor',
  iconClass: 'fa fa-chart-line',
};

// ============================================================================
// Export Default Module
// ============================================================================

export default new ContainerModule((bind) => {
  // Bind the main widget
  bind(AgentCanvasWidget).toSelf();

  // Bind widget factory
  bind(WidgetFactory).toDynamicValue((ctx) => ({
    id: AgentCanvasWidget.ID,
    createWidget: () => ctx.container.get(AgentCanvasWidget),
  })).inSingletonScope();

  // Bind the view contribution
  bind(AgentDirectorContribution).toSelf().inSingletonScope();
  bind(FrontendApplicationContribution).toService(AgentDirectorContribution);
});
