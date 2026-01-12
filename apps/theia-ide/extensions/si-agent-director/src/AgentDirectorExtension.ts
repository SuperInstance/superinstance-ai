/**
 * si-agent-director - Main Extension Entry Point
 *
 * Theia IDE extension for visual multi-agent orchestration.
 * Provides a drag-and-drop canvas for building agent workflows.
 *
 * @module AgentDirectorExtension
 *
 * @description This extension provides a visual interface for orchestrating
 * multiple AI agents in workflow patterns. It's inspired by biological
 * organization (ocean ecosystem) where different agent types have different
 * capabilities and roles.
 *
 * @features
 * - **Visual Agent Canvas**: Drag-and-drop interface for building workflows
 * - **Agent Library**: Categorized agents with different capabilities
 * - **Workflow Connection Builder**: Visual wiring of agent inputs/outputs
 * - **Real-time Agent Monitoring**: Status, progress, and performance tracking
 * - **Workflow Templates**: Pre-built patterns for common use cases
 * - **Debug Mode**: Step-through execution with breakpoints
 * - **Save/Load Workflows**: Persist and share your agent orchestrations
 *
 * @architecture
 * - Theia Widget (AgentCanvasWidget): Main UI component
 * - Agent Registry: Definitions of all agent types
 * - Context Manager: Confucius-pattern context management
 * - Backend Service: Agent execution and coordination
 *
 * @why Visual Orchestration: Complex multi-agent workflows are easier to
 * understand, debug, and maintain when represented visually.
 *
 * @example
 * ```typescript
 * // Open the Agent Director view
 * commandRegistry.executeCommand('si-agent-director:open');
 *
 * // Create a new workflow
 * commandRegistry.executeCommand('si-agent-director:new-workflow');
 *
 * // Execute the current workflow
 * commandRegistry.executeCommand('si-agent-director:execute-workflow');
 * ```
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

/**
 * Command to open the Agent Director view.
 *
 * @description This command opens the main Agent Director widget where
 * users can create and manage agent workflows.
 */
export const AgentDirectorCommand: Command = {
  id: 'si-agent-director:open',
  label: 'Open Agent Director',
  iconClass: 'fa fa-project-diagram',
};

/**
 * Command to create a new workflow.
 *
 * @description Clears the current canvas and creates a fresh workflow
 * with no nodes or connections.
 */
export const AgentDirectorNewWorkflowCommand: Command = {
  id: 'si-agent-director:new-workflow',
  label: 'New Workflow',
  iconClass: 'fa fa-plus',
};

/**
 * Command to save the current workflow.
 *
 * @description Saves the current workflow to local storage or
 * to a file depending on user preferences.
 */
export const AgentDirectorSaveWorkflowCommand: Command = {
  id: 'si-agent-director:save-workflow',
  label: 'Save Workflow',
  iconClass: 'fa fa-save',
};

/**
 * Command to load a workflow.
 *
 * @description Opens a file picker to load a previously saved workflow.
 */
export const AgentDirectorLoadWorkflowCommand: Command = {
  id: 'si-agent-director:load-workflow',
  label: 'Load Workflow',
  iconClass: 'fa fa-folder-open',
};

/**
 * Command to execute the current workflow.
 *
 * @description Starts executing the current workflow from the beginning.
 * All agents are activated in dependency order.
 */
export const AgentDirectorExecuteWorkflowCommand: Command = {
  id: 'si-agent-director:execute-workflow',
  label: 'Execute Workflow',
  iconClass: 'fa fa-play',
};

/**
 * Command to debug the current workflow.
 *
 * @description Enters debug mode where execution can be stepped through
 * and agent states inspected at each step.
 */
export const AgentDirectorDebugWorkflowCommand: Command = {
  id: 'si-agent-director:debug-workflow',
  label: 'Debug Workflow',
  iconClass: 'fa fa-bug',
};

/**
 * Command to toggle the agent library panel.
 *
 * @description Shows or hides the side panel containing available
 * agent types that can be dragged onto the canvas.
 */
export const AgentDirectorToggleLibraryCommand: Command = {
  id: 'si-agent-director:toggle-library',
  label: 'Toggle Agent Library',
  iconClass: 'fa fa-boxes',
};

/**
 * Command to toggle the agent monitor panel.
 *
 * @description Shows or hides the panel displaying real-time
 * agent status and performance metrics.
 */
export const AgentDirectorToggleMonitorCommand: Command = {
  id: 'si-agent-director:toggle-monitor',
  label: 'Toggle Agent Monitor',
  iconClass: 'fa fa-chart-line',
};

// ============================================================================
// Export Default Module
// ============================================================================

/**
 * Theia Container Module for Agent Director extension.
 *
 * @description Binds all frontend components for the Agent Director
 * extension to the Theia dependency injection container.
 *
 * @bindings
 * - AgentCanvasWidget: Main visual workflow editor widget
 * - WidgetFactory: Factory for creating widget instances
 * - AgentDirectorContribution: Frontend application integration
 *
 * @see {@link https://eclipse-theia.readthedocs.io/docs/stable/} - Theia documentation
 */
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
