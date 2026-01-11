/**
 * StudyLoG.AI - Bazaar Frontend Module
 *
 * Registers the Bazaar marketplace extension with Theia.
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
import { MarketplaceBrowserPanel } from './MarketplaceBrowserPanel';
import { BazaarFrontendService } from './bazaar-frontend-service';
import '../../browser/style/bazaar.css';

// ============================================================================
// Commands
// ============================================================================

const BazaarOpenCommand: Command = {
  id: 'studylog.bazaar.open',
  label: 'Open Bazaar Marketplace',
  iconClass: 'fa fa-store',
};

const BazaarPublishCommand: Command = {
  id: 'studylog.bazaar.publish',
  label: 'Publish to Bazaar',
  iconClass: 'fa fa-upload',
};

const BazaarInstalledCommand: Command = {
  id: 'studylog.bazaar.installed',
  label: 'View Installed Items',
  iconClass: 'fa fa-download',
};

const BazaarDownloadsCommand: Command = {
  id: 'studylog.bazaar.downloads',
  label: 'Download History',
  iconClass: 'fa fa-history',
};

// ============================================================================
// View Contribution
// ============================================================================

class BazaarContribution
  extends AbstractViewContribution<MarketplaceBrowserPanel>
  implements FrontendApplicationContribution
{
  constructor() {
    super({
      widgetId: MarketplaceBrowserPanel.ID,
      widgetName: MarketplaceBrowserPanel.LABEL,
      defaultWidgetOptions: {
        area: 'main',
        rank: 500,
      },
      toggleCommandId: BazaarOpenCommand.id,
    });
  }

  async initializeLayout(app: FrontendApplication): Promise<void> {
    // Don't auto-open, let user open via command or menu
  }

  registerCommands(commands: CommandRegistry): void {
    super.registerCommands(commands);

    // Register publish command
    commands.registerCommand(BazaarPublishCommand, {
      execute: async () => {
        const widget = await this.openView({ activate: true });
        if (widget) {
          widget.openPublishWizard();
        }
      },
    });

    // Register installed items command
    commands.registerCommand(BazaarInstalledCommand, {
      execute: async () => {
        const widget = await this.openView({ activate: true });
        if (widget) {
          widget.showInstalledItems();
        }
      },
    });

    // Register downloads command
    commands.registerCommand(BazaarDownloadsCommand, {
      execute: async () => {
        const widget = await this.openView({ activate: true });
        if (widget) {
          widget.showDownloads();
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
  bind(BazaarFrontendService).toSelf().inSingletonScope();

  // Bind widget
  bind(MarketplaceBrowserPanel).toSelf();
  bind(WidgetFactory).toDynamicValue((ctx) => ({
    id: MarketplaceBrowserPanel.ID,
    createWidget: () => ctx.container.get(MarketplaceBrowserPanel),
  })).inSingletonScope();

  // Bind contribution
  bind(BazaarContribution).toSelf().inSingletonScope();
  bind(FrontendApplicationContribution).toService(BazaarContribution);
});
