/**
 * SuperInstance.AI - Setup Wizard Extension
 *
 * Theia IDE extension that provides a setup wizard for configuring
 * free AI/ML services and achieving cost savings through intelligent routing.
 *
 * This extension helps users:
 * - Discover and configure free-tier AI services
 * - Auto-detect Cloudflare configuration
 * - Test service connections
 * - Estimate cost savings
 * - Export configuration for deployment
 */

import { ContainerModule } from '@theia/core/shared/inversify';
import {
  AbstractViewContribution,
  FrontendApplication,
  FrontendApplicationContribution,
  WidgetFactory,
} from '@theia/core/lib/browser';
import { Command, CommandRegistry } from '@theia/core/lib/common';
import { MenuModelRegistry } from '@theia/core/lib/common/menu';
import {
  CommonMenus,
  KeybindingRegistry,
} from '@theia/core/lib/browser';
import { SetupWizardWidget, SetupWizardState, WizardStep } from './SetupWizardPanel';

// ============================================================================
// Commands
// ============================================================================

export const SetupWizardCommand: Command = {
  id: 'superinstance.setup-wizard.open',
  label: 'Open Setup Wizard',
  iconClass: 'fa fa-magic',
  category: 'SuperInstance',
};

export const SetupWizardQuickCommand: Command = {
  id: 'superinstance.setup-wizard.quick',
  label: 'Configure AI Services...',
  iconClass: 'fa fa-cog',
  category: 'SuperInstance',
};

export const AutoDetectCommand: Command = {
  id: 'superinstance.setup-wizard.auto-detect',
  label: 'Auto-Detect Configuration',
  iconClass: 'fa fa-search',
  category: 'SuperInstance',
};

export const ResetWizardCommand: Command = {
  id: 'superinstance.setup-wizard.reset',
  label: 'Reset Setup Wizard',
  iconClass: 'fa fa-redo',
  category: 'SuperInstance',
};

// ============================================================================
// Widget Contribution
// ============================================================================

class SetupWizardContribution
  extends AbstractViewContribution<SetupWizardWidget>
  implements FrontendApplicationContribution
{
  constructor() {
    super({
      widgetId: SetupWizardWidget.ID,
      widgetName: SetupWizardWidget.LABEL,
      defaultWidgetOptions: {
        area: 'main',
        mode: 'tab',
      },
      toggleCommandId: SetupWizardCommand.id,
    });
  }

  async initializeLayout(app: FrontendApplication): Promise<void> {
    // Check if this is first run
    const isFirstRun = await this.isFirstRun();

    if (isFirstRun) {
      // Auto-open setup wizard on first run
      setTimeout(() => {
        this.openView({ activate: true });
      }, 1000);
    }
  }

  async isFirstRun(): Promise<boolean> {
    try {
      const preferences = this.shell.preferences;
      const hasRun = await preferences.get('superinstance.setupWizard.completed');
      return !hasRun;
    } catch {
      return true;
    }
  }

  registerCommands(commands: CommandRegistry): void {
    super.registerCommands(commands);

    // Register quick setup command
    commands.registerCommand(SetupWizardQuickCommand, {
      execute: () => {
        this.openView({ activate: true });
      },
    });

    // Register auto-detect command
    commands.registerCommand(AutoDetectCommand, {
      execute: async () => {
        const widget = await this.openView({ activate: true });
        // Trigger auto-detection
        await widget.autoDetect();
      },
      isEnabled: () => true,
    });

    // Register reset command
    commands.registerCommand(ResetWizardCommand, {
      execute: async () => {
        const widget = await this.openView({ activate: true });
        await widget.reset();
      },
    });
  }

  registerMenus(menus: MenuModelRegistry): void {
    super.registerMenus(menus);

    // Add to File menu
    menus.registerMenuAction(CommonMenus.FILE_SETTINGS, {
      commandId: SetupWizardQuickCommand.id,
      label: SetupWizardQuickCommand.label,
      order: 'z00',
    });

    // Add to View menu
    menus.registerMenuAction(CommonMenus.VIEW_VIEWS, {
      commandId: SetupWizardCommand.id,
      label: SetupWizardCommand.label,
    });
  }

  registerKeybindings(keybindings: KeybindingRegistry): void {
    keybindings.registerKeybinding({
      command: SetupWizardQuickCommand.id,
      keybinding: 'ctrlcmd+shift+s',
    });
  }
}

// ============================================================================
// Frontend Module
// ============================================================================

export default new ContainerModule((bind) => {
  // Bind the setup wizard widget
  bind(SetupWizardWidget).toSelf();

  // Bind widget factory
  bind(WidgetFactory).toDynamicValue((ctx) => ({
    id: SetupWizardWidget.ID,
    createWidget: () => ctx.container.get<SetupWizardWidget>(SetupWizardWidget),
  }));

  // Bind the contribution
  bind(SetupWizardContribution).toSelf().inSingletonScope();
  bind(FrontendApplicationContribution).toService(SetupWizardContribution);
});
