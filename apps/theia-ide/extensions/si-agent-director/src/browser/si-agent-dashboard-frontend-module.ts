/**
 * StudyLoG.AI - Agent Director Dashboard Frontend Module
 *
 * Registers the comprehensive agent dashboard with:
 * - Multi-agent visualization
 * - Task assignment interface
 * - Communication log
 * - Performance metrics
 */

import { ContainerModule } from '@theia/core/shared/inversify';
import {
  AbstractViewContribution,
  FrontendApplication,
  FrontendApplicationContribution,
  WidgetFactory,
} from '@theia/core/lib/browser';
import { Command, CommandRegistry } from '@theia/core/lib/common';
import { AgentDashboardFrontendService } from './agent-dashboard-frontend-service';
import { AgentDashboardWidget } from './agent-dashboard-widget';

// ============================================================================
// Commands
// ============================================================================

const AgentDashboardCommand: Command = {
  id: 'studylog.agent-director.dashboard',
  label: 'Open Agent Dashboard',
  iconClass: 'fa fa-project-diagram',
};

const AgentNewTaskCommand: Command = {
  id: 'studylog.agent-director.new-task',
  label: 'Assign New Task',
  iconClass: 'fa fa-plus',
};

const AgentBroadcastCommand: Command = {
  id: 'studylog.agent-director.broadcast',
  label: 'Broadcast to All Agents',
  iconClass: 'fa fa-bullhorn',
};

const AgentHintCommand: Command = {
  id: 'studylog.agent-director.hint',
  label: 'Request Hint',
  iconClass: 'fa fa-lightbulb',
};

// ============================================================================
// Widget Contribution
// ============================================================================

class AgentDashboardContribution
  extends AbstractViewContribution<AgentDashboardWidget>
  implements FrontendApplicationContribution
{
  constructor() {
    super({
      widgetId: AgentDashboardWidget.ID,
      widgetName: AgentDashboardWidget.LABEL,
      defaultWidgetOptions: {
        area: 'bottom',
        rank: 100,
      },
      toggleCommandId: AgentDashboardCommand.id,
    });
  }

  async initializeLayout(app: FrontendApplication): Promise<void> {
    // Auto-open dashboard on startup
    await this.openView({ activate: true, reveal: true });
  }

  registerCommands(commands: CommandRegistry): void {
    super.registerCommands(commands);

    // Register additional commands
    commands.registerCommand(AgentNewTaskCommand, {
      execute: () => {
        const widget = this.tryGetWidget();
        if (widget) {
          // Trigger new task dialog
          console.log('[Agent Director] New task dialog triggered');
        }
      },
    });

    commands.registerCommand(AgentBroadcastCommand, {
      execute: async () => {
        const widget = this.tryGetWidget();
        if (widget) {
          // Would trigger broadcast dialog
          console.log('[Agent Director] Broadcast triggered');
        }
      },
    });

    commands.registerCommand(AgentHintCommand, {
      execute: async () => {
        const widget = this.tryGetWidget();
        if (widget) {
          // Request hint from teacher agent
          console.log('[Agent Director] Hint requested');
        }
      },
    });
  }
}

// ============================================================================
// Export Module
// ============================================================================

export default new ContainerModule((bind) => {
  // Bind services
  bind(AgentDashboardFrontendService).toSelf().inSingletonScope();

  // Bind widget
  bind(AgentDashboardWidget).toSelf();
  bind(WidgetFactory).toDynamicValue((ctx) => ({
    id: AgentDashboardWidget.ID,
    createWidget: () => ctx.container.get(AgentDashboardWidget),
  })).inSingletonScope();

  // Bind contribution
  bind(AgentDashboardContribution).toSelf().inSingletonScope();
  bind(FrontendApplicationContribution).toService(AgentDashboardContribution);
});
