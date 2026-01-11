/**
 * StudyLoG.AI - G-Assist Frontend Module
 *
 * Registers the G-Assist Voice Assistant extension with Theia.
 * Binds services, widgets, and commands for voice-controlled AI assistance.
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
import { VoiceAssistantPanel } from './VoiceAssistantPanel';
import { GassistFrontendServiceImpl, GassistFrontendService } from './GassistFrontendService';
import '../../../browser/style/gassist.css';

// ============================================================================
// Commands
// ============================================================================

const GassistToggleCommand: Command = {
  id: 'si-gassist.toggle',
  label: 'Toggle Voice Assistant',
  iconClass: 'fa fa-microphone-alt',
};

const GassistStartCommand: Command = {
  id: 'si-gassist.start',
  label: 'Start Voice Assistant',
  iconClass: 'fa fa-play',
};

const GassistStopCommand: Command = {
  id: 'si-gassist.stop',
  label: 'Stop Voice Assistant',
  iconClass: 'fa fa-stop',
};

const GassistOpenCommand: Command = {
  id: 'si-gassist.open',
  label: 'Open Voice Assistant',
  iconClass: 'fa fa-microphone-alt',
};

const GassistHistoryCommand: Command = {
  id: 'si-gassist.history',
  label: 'Show Command History',
  iconClass: 'fa fa-history',
};

const GassistSettingsCommand: Command = {
  id: 'si-gassist.settings',
  label: 'Voice Assistant Settings',
  iconClass: 'fa fa-cog',
};

// ============================================================================
// Keyboard Shortcuts
// ============================================================================

const GassistKeybindingContext = 'si-gassist.keybinding';

// ============================================================================
// View Contribution
// ============================================================================

class GassistViewContribution
  extends AbstractViewContribution<VoiceAssistantPanel>
  implements FrontendApplicationContribution
{
  constructor() {
    super({
      widgetId: VoiceAssistantPanel.ID,
      widgetName: VoiceAssistantPanel.LABEL,
      defaultWidgetOptions: {
        area: 'right',
        rank: 200,
      },
      toggleCommandId: GassistOpenCommand.id,
    });
  }

  async initializeLayout(app: FrontendApplication): Promise<void> {
    // Don't auto-open, let users open via command or shortcut
  }

  registerCommands(commands: CommandRegistry): void {
    super.registerCommands(commands);

    // Register additional commands
    commands.registerCommand(GassistToggleCommand, {
      execute: async () => {
        const widget = this.tryGetWidget();
        if (widget) {
          // Toggle listening via keyboard shortcut
          console.log('[G-Assist] Toggle voice assistant');
        }
      },
    });

    commands.registerCommand(GassistStartCommand, {
      execute: async () => {
        console.log('[G-Assist] Start listening');
      },
    });

    commands.registerCommand(GassistStopCommand, {
      execute: async () => {
        console.log('[G-Assist] Stop listening');
      },
    });

    commands.registerCommand(GassistHistoryCommand, {
      execute: async () => {
        const widget = this.tryGetWidget();
        if (widget) {
          console.log('[G-Assist] Show history');
        }
      },
    });

    commands.registerCommand(GassistSettingsCommand, {
      execute: async () => {
        const widget = this.tryGetWidget();
        if (widget) {
          console.log('[G-Assist] Open settings');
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
  bind(GassistFrontendService).to(GassistFrontendServiceImpl).inSingletonScope();

  // Bind widget
  bind(VoiceAssistantPanel).toSelf();
  bind(WidgetFactory).toDynamicValue((ctx) => ({
    id: VoiceAssistantPanel.ID,
    createWidget: () => ctx.container.get<VoiceAssistantPanel>(VoiceAssistantPanel),
  })).inSingletonScope();

  // Bind contribution
  bind(GassistViewContribution).toSelf().inSingletonScope();
  bind(FrontendApplicationContribution).toService(GassistViewContribution);
});
