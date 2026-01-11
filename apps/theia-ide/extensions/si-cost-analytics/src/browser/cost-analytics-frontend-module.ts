/**
 * StudyLoG.AI - Cost Analytics Frontend Module
 *
 * Registers the cost analytics dashboard with Theia.
 */

import { ContainerModule } from '@theia/core/shared/inversify';
import {
  AbstractViewContribution,
  FrontendApplication,
  FrontendApplicationContribution,
  WidgetFactory,
} from '@theia/core/lib/browser';
import { Command, CommandRegistry } from '@theia/core/lib/common';
import { MessageService } from '@theia/core';
import { CostDashboardPanel } from './CostDashboardPanel';
import { CostAnalyticsFrontendService } from './cost-analytics-frontend-service';
import '../../browser/style/cost-analytics.css';

// ============================================================================
// Commands
// ============================================================================

const CostAnalyticsCommand: Command = {
  id: 'studylog.cost-analytics.dashboard',
  label: 'Open Cost Analytics',
  iconClass: 'fa fa-chart-pie',
};

const CostAnalyticsExportCommand: Command = {
  id: 'studylog.cost-analytics.export',
  label: 'Export Cost Report',
  iconClass: 'fa fa-download',
};

const CostAnalyticsRefreshCommand: Command = {
  id: 'studylog.cost-analytics.refresh',
  label: 'Refresh Cost Data',
  iconClass: 'fa fa-sync',
};

// ============================================================================
// View Contribution
// ============================================================================

class CostAnalyticsContribution
  extends AbstractViewContribution<CostDashboardPanel>
  implements FrontendApplicationContribution
{
  constructor() {
    super({
      widgetId: CostDashboardPanel.ID,
      widgetName: CostDashboardPanel.LABEL,
      defaultWidgetOptions: {
        area: 'bottom',
        rank: 200,
      },
      toggleCommandId: CostAnalyticsCommand.id,
    });
  }

  async initializeLayout(app: FrontendApplication): Promise<void> {
    // Optionally auto-open on startup
    // await this.openView({ activate: true, reveal: true });
  }

  registerCommands(commands: CommandRegistry): void {
    super.registerCommands(commands);

    // Register export command
    commands.registerCommand(CostAnalyticsExportCommand, {
      execute: async () => {
        const widget = this.tryGetWidget();
        if (widget) {
          // Trigger export dialog
          console.log('[Cost Analytics] Export dialog triggered');
        }
      },
    });

    // Register refresh command
    commands.registerCommand(CostAnalyticsRefreshCommand, {
      execute: async () => {
        const widget = this.tryGetWidget();
        if (widget) {
          // Trigger refresh
          console.log('[Cost Analytics] Refresh triggered');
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
  bind(CostAnalyticsFrontendService).toSelf().inSingletonScope();

  // Bind widget
  bind(CostDashboardPanel).toSelf();
  bind(WidgetFactory).toDynamicValue((ctx) => ({
    id: CostDashboardPanel.ID,
    createWidget: () => ctx.container.get(CostDashboardPanel),
  })).inSingletonScope();

  // Bind contribution
  bind(CostAnalyticsContribution).toSelf().inSingletonScope();
  bind(FrontendApplicationContribution).toService(CostAnalyticsContribution);
});
