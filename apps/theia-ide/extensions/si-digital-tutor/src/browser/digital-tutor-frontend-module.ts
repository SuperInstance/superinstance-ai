/**
 * StudyLoG.AI - Digital Tutor Frontend Module
 *
 * Registers the digital tutor widget with Theia.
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
import { TutorWidget } from './TutorWidget';
import { DigitalTutorFrontendService } from './digital-tutor-frontend-service';
import '../../browser/style/tutor.css';

// ============================================================================
// Commands
// ============================================================================

const DigitalTutorCommand: Command = {
  id: 'studylog.digital-tutor.open',
  label: 'Open Digital Tutor',
  iconClass: 'fa fa-graduation-cap',
};

const DigitalTutorExplainCommand: Command = {
  id: 'studylog.digital-tutor.explain-code',
  label: 'Explain Code',
  iconClass: 'fa fa-lightbulb',
};

const DigitalTutorQuizCommand: Command = {
  id: 'studylog.digital-tutor.quiz',
  label: 'Start Quiz',
  iconClass: 'fa fa-question-circle',
};

// ============================================================================
// View Contribution
// ============================================================================

class DigitalTutorContribution
  extends AbstractViewContribution<TutorWidget>
  implements FrontendApplicationContribution
{
  constructor() {
    super({
      widgetId: TutorWidget.ID,
      widgetName: TutorWidget.LABEL,
      defaultWidgetOptions: {
        area: 'right',
        rank: 200,
      },
      toggleCommandId: DigitalTutorCommand.id,
    });
  }

  async initializeLayout(app: FrontendApplication): Promise<void> {
    // Optionally auto-open on startup
    // await this.openView({ activate: true, reveal: true });
  }

  registerCommands(commands: CommandRegistry): void {
    super.registerCommands(commands);

    // Register explain code command
    commands.registerCommand(DigitalTutorExplainCommand, {
      execute: async () => {
        const widget = await this.openView({ activate: true });
        if (widget) {
          widget.navigate('explainer');
        }
      },
    });

    // Register quiz command
    commands.registerCommand(DigitalTutorQuizCommand, {
      execute: async () => {
        const widget = await this.openView({ activate: true });
        if (widget) {
          widget.navigate('quiz');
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
  bind(DigitalTutorFrontendService).toSelf().inSingletonScope();

  // Bind widget
  bind(TutorWidget).toSelf();
  bind(WidgetFactory).toDynamicValue((ctx) => ({
    id: TutorWidget.ID,
    createWidget: () => ctx.container.get(TutorWidget),
  })).inSingletonScope();

  // Bind contribution
  bind(DigitalTutorContribution).toSelf().inSingletonScope();
  bind(FrontendApplicationContribution).toService(DigitalTutorContribution);
});
