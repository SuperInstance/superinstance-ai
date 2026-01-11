/**
 * si-agent-director - View Contribution
 *
 * Handles integration of the Agent Director with Theia's view system.
 * Registers commands and manages the widget lifecycle.
 */

import { injectable, inject } from '@theia/core/shared/inversify';
import {
  AbstractViewContribution,
  FrontendApplicationContribution,
  FrontendApplication,
} from '@theia/core/lib/browser';
import { CommandRegistry } from '@theia/core/lib/common/command';
import { MessageService } from '@theia/core/lib/common/message-service';
import { AgentCanvasWidget } from './AgentCanvas';
import {
  AgentDirectorCommand,
  AgentDirectorNewWorkflowCommand,
  AgentDirectorSaveWorkflowCommand,
  AgentDirectorLoadWorkflowCommand,
  AgentDirectorExecuteWorkflowCommand,
  AgentDirectorDebugWorkflowCommand,
  AgentDirectorToggleLibraryCommand,
  AgentDirectorToggleMonitorCommand,
} from '../AgentDirectorExtension';

/**
 * View contribution for Agent Director
 */
@injectable()
export class AgentDirectorContribution
  extends AbstractViewContribution<AgentCanvasWidget>
  implements FrontendApplicationContribution
{
  constructor() {
    super({
      widgetId: AgentCanvasWidget.ID,
      widgetName: AgentCanvasWidget.LABEL,
      defaultWidgetOptions: {
        area: 'main',
        rank: 100,
      },
      toggleCommandId: AgentDirectorCommand.id,
    });
  }

  /**
   * Initialize layout when app starts
   */
  async initializeLayout(app: FrontendApplication): Promise<void> {
    // Don't auto-open - let user open via command
    // Could be changed based on preference
  }

  /**
   * Register all Agent Director commands
   */
  registerCommands(commands: CommandRegistry): void {
    super.registerCommands(commands);

    // New Workflow
    commands.registerCommand(AgentDirectorNewWorkflowCommand, {
      execute: () => {
        const widget = this.tryGetWidget();
        if (widget) {
          widget.createNewWorkflow();
        } else {
          this.openView({ activate: true }).then((w) => {
            w.createNewWorkflow();
          });
        }
      },
    });

    // Save Workflow
    commands.registerCommand(AgentDirectorSaveWorkflowCommand, {
      execute: () => {
        const widget = this.tryGetWidget();
        if (widget) {
          widget.saveWorkflow();
        }
      },
    });

    // Load Workflow
    commands.registerCommand(AgentDirectorLoadWorkflowCommand, {
      execute: () => {
        const widget = this.tryGetWidget();
        if (widget) {
          widget.loadWorkflow();
        } else {
          this.openView({ activate: true }).then((w) => {
            w.loadWorkflow();
          });
        }
      },
    });

    // Execute Workflow
    commands.registerCommand(AgentDirectorExecuteWorkflowCommand, {
      execute: () => {
        const widget = this.tryGetWidget();
        if (widget) {
          widget.executeWorkflow();
        }
      },
    });

    // Debug Workflow
    commands.registerCommand(AgentDirectorDebugWorkflowCommand, {
      execute: () => {
        const widget = this.tryGetWidget();
        if (widget) {
          widget.startDebugging();
        }
      },
    });

    // Toggle Library Panel
    commands.registerCommand(AgentDirectorToggleLibraryCommand, {
      execute: () => {
        const widget = this.tryGetWidget();
        if (widget) {
          widget.toggleLibraryPanel();
        }
      },
    });

    // Toggle Monitor Panel
    commands.registerCommand(AgentDirectorToggleMonitorCommand, {
      execute: () => {
        const widget = this.tryGetWidget();
        if (widget) {
          widget.toggleMonitorPanel();
        }
      },
    });
  }
}
