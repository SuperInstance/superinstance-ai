/**
 * StudyLoG.AI - Outcome Tracker Extension
 *
 * Main extension entry point for the Theia IDE outcome tracker dashboard.
 * Provides tracking of student progress, outcomes, and reward signals.
 */

import { ContainerModule } from '@theia/core/shared/inversify';
import { CommandRegistry } from '@theia/core';
import {
  AbstractViewContribution,
  FrontendApplicationContribution,
  FrontendApplication,
  WidgetFactory,
} from '@theia/core/lib/browser';
import { MessageService } from '@theia/core';
import { ProgressDashboardWidget } from './ProgressDashboard';
import { OutcomeTrackerFrontendService } from './OutcomeTrackerFrontendService';
import '../../browser/style/tracker.css';

// ============================================================================
// Commands
// ============================================================================

const OUTCOME_TRACKER_COMMAND = {
  id: 'studylog.outcome-tracker.dashboard',
  label: 'Open Progress Tracker',
  iconClass: 'fa fa-chart-line',
};

const OUTCOME_TRACKER_EXPORT_COMMAND = {
  id: 'studylog.outcome-tracker.export',
  label: 'Export Progress Report',
  iconClass: 'fa fa-download',
};

// ============================================================================
// View Contribution
// ============================================================================

class OutcomeTrackerContribution
  extends AbstractViewContribution<ProgressDashboardWidget>
  implements FrontendApplicationContribution
{
  constructor() {
    super({
      widgetId: ProgressDashboardWidget.ID,
      widgetName: ProgressDashboardWidget.LABEL,
      defaultWidgetOptions: {
        area: 'bottom',
        rank: 300,
      },
      toggleCommandId: OUTCOME_TRACKER_COMMAND.id,
    });
  }

  async initializeLayout(app: FrontendApplication): Promise<void> {
    // Optionally auto-open on startup
    // await this.openView({ activate: true, reveal: true });
  }

  registerCommands(commands: CommandRegistry): void {
    super.registerCommands(commands);

    // Register export command
    commands.registerCommand(OUTCOME_TRACKER_EXPORT_COMMAND, {
      execute: async () => {
        const widget = this.tryGetWidget();
        if (widget) {
          // Trigger export dialog
          console.log('[Outcome Tracker] Export dialog triggered');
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
  bind(OutcomeTrackerFrontendService).toSelf().inSingletonScope();

  // Bind widget
  bind(ProgressDashboardWidget).toSelf();
  bind(WidgetFactory).toDynamicValue((ctx) => ({
    id: ProgressDashboardWidget.ID,
    createWidget: () => ctx.container.get(ProgressDashboardWidget),
  })).inSingletonScope();

  // Bind contribution
  bind(OutcomeTrackerContribution).toSelf().inSingletonScope();
  bind(FrontendApplicationContribution).toService(OutcomeTrackerContribution);
});
