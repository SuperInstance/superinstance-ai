/**
 * si-asset-generator - View Contribution
 *
 * Handles integration of the Asset Generator with Theia's view system.
 * Registers commands and manages the widget lifecycle.
 */

import { injectable } from '@theia/core/shared/inversify';
import {
  AbstractViewContribution,
  FrontendApplicationContribution,
  FrontendApplication,
} from '@theia/core/lib/browser';
import { CommandRegistry } from '@theia/core/lib/common/command';
import { AssetGeneratorWidget } from './AssetGeneratorWidget';
import {
  AssetGeneratorCommand,
  AssetGeneratorNewCommand,
  AssetGeneratorSaveCommand,
  AssetGeneratorGenerateCommand,
  AssetGeneratorVibeModeCommand,
} from '../AssetGeneratorExtension';

/**
 * View contribution for Asset Generator
 */
@injectable()
export class AssetGeneratorContribution
  extends AbstractViewContribution<AssetGeneratorWidget>
  implements FrontendApplicationContribution
{
  constructor() {
    super({
      widgetId: AssetGeneratorWidget.ID,
      widgetName: AssetGeneratorWidget.LABEL,
      defaultWidgetOptions: {
        area: 'main',
        rank: 100,
      },
      toggleCommandId: AssetGeneratorCommand.id,
    });
  }

  /**
   * Initialize layout when app starts
   */
  async initializeLayout(app: FrontendApplication): Promise<void> {
    // Don't auto-open - let user open via command
  }

  /**
   * Register all Asset Generator commands
   */
  registerCommands(commands: CommandRegistry): void {
    super.registerCommands(commands);

    // New Workflow
    commands.registerCommand(AssetGeneratorNewCommand, {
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
    commands.registerCommand(AssetGeneratorSaveCommand, {
      execute: () => {
        const widget = this.tryGetWidget();
        if (widget) {
          widget.saveWorkflow();
        }
      },
    });

    // Generate
    commands.registerCommand(AssetGeneratorGenerateCommand, {
      execute: () => {
        const widget = this.tryGetWidget();
        if (widget) {
          widget.generate();
        } else {
          this.openView({ activate: true }).then((w) => {
            w.generate();
          });
        }
      },
    });

    // Toggle Vibe Mode
    commands.registerCommand(AssetGeneratorVibeModeCommand, {
      execute: () => {
        const widget = this.tryGetWidget();
        if (widget) {
          widget.toggleVibeCodingMode();
        } else {
          this.openView({ activate: true }).then((w) => {
            w.toggleVibeCodingMode();
          });
        }
      },
    });
  }
}
