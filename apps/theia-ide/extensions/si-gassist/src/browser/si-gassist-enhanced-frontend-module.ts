/**
 * StudyLoG.AI - G-Assist Enhanced Frontend Module
 *
 * Registers all G-Assist components including:
 * - Main widget with voice chat
 * - Code suggestion panel
 * - Gesture controller
 * - Backend service integration
 */

import { ContainerModule } from '@theia/core/shared/inversify';
import {
  WidgetFactory,
  FrontendApplicationContribution,
} from '@theia/core/lib/browser';
import { Command, CommandRegistry } from '@theia/core/lib/common';
import { MessageService } from '@theia/core';
import {
  AbstractViewContribution,
  FrontendApplication,
} from '@theia/core/lib/browser';
import { GAssistWidget } from './gassist-widget';
import { GAssistFrontendService } from './gassist-frontend-service';
import { CodeSuggestionPanel } from './code-suggestion-panel';
import { DiffViewer } from './code-suggestion-panel';
import { GestureController, GestureVisualizer } from './gesture-controller';

// ============================================================================
// Commands
// ============================================================================

const GAssistWidgetCommand: Command = {
  id: 'studylog.gassist.toggle',
  label: 'Toggle G-Assist',
  iconClass: 'fa fa-microphone',
};

const GAssistVoiceCommand: Command = {
  id: 'studylog.gassist.voice',
  label: 'Start Voice Input',
  iconClass: 'fa fa-microphone',
};

const GAssistGestureCommand: Command = {
  id: 'studylog.gassist.gesture',
  label: 'Toggle Gesture Control',
  iconClass: 'fa fa-hand-paper',
};

const GAssistCodeSuggestionCommand: Command = {
  id: 'studylog.gassist.suggestions',
  label: 'Show Code Suggestions',
  iconClass: 'fa fa-lightbulb',
};

// ============================================================================
// Widget Contribution
// ============================================================================

class GAssistWidgetContribution
  extends AbstractViewContribution<GAssistWidget>
  implements FrontendApplicationContribution
{
  constructor() {
    super({
      widgetId: GAssistWidget.ID,
      widgetName: GAssistWidget.LABEL,
      defaultWidgetOptions: {
        area: 'right',
        rank: 100,
      },
      toggleCommandId: GAssistWidgetCommand.id,
    });
  }

  async initializeLayout(app: FrontendApplication): Promise<void> {
    // Auto-open on first use - can be removed if not desired
    // await this.openView({ activate: true, reveal: true });
  }

  registerCommands(commands: CommandRegistry): void {
    super.registerCommands(commands);

    // Register additional commands
    commands.registerCommand(GAssistVoiceCommand, {
      execute: () => {
        // Trigger voice input on active widget
        const widget = this.tryGetWidget();
        if (widget) {
          // Widget would need to expose a method for this
          console.log('[G-Assist] Voice input triggered');
        }
      },
    });

    commands.registerCommand(GAssistGestureCommand, {
      execute: () => {
        console.log('[G-Assist] Gesture control toggled');
      },
    });

    commands.registerCommand(GAssistCodeSuggestionCommand, {
      execute: () => {
        console.log('[G-Assist] Code suggestions panel toggled');
      },
    });
  }
}

// ============================================================================
// Export Module
// ============================================================================

export default new ContainerModule((bind) => {
  // Bind services
  bind(GAssistFrontendService).toSelf().inSingletonScope();
  bind(MessageService).toSelf().inSingletonScope();

  // Bind components
  bind(CodeSuggestionPanel).toSelf().inSingletonScope();
  bind(DiffViewer).toSelf().inSingletonScope();
  bind(GestureController).toSelf().inSingletonScope();
  bind(GestureVisualizer).toSelf().inSingletonScope();

  // Bind widget
  bind(GAssistWidget).toSelf();
  bind(WidgetFactory).toDynamicValue((ctx) => ({
    id: GAssistWidget.ID,
    createWidget: () => ctx.container.get(GAssistWidget),
  })).inSingletonScope();

  // Bind contribution
  bind(GAssistWidgetContribution).toSelf().inSingletonScope();
  bind(FrontendApplicationContribution).toService(GAssistWidgetContribution);
});
