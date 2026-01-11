/**
 * si-creator-mode - View Contribution
 *
 * Handles integration of Creator Mode with Theia's view system.
 * Registers commands and manages the widget lifecycle.
 */

import { injectable } from '@theia/core/shared/inversify';
import {
  AbstractViewContribution,
  FrontendApplicationContribution,
  FrontendApplication,
} from '@theia/core/lib/browser';
import { CommandRegistry } from '@theia/core/lib/common/command';
import { CreatorModeWidget } from './CreatorModeWidget';
import { CreatorLayoutService } from './creator-layout-service';
import { CreatorLayoutMode, EditorMode, PanelArea } from '../common';

// ============================================================================
// Commands
// ============================================================================

export const CreatorModeCommand = {
  id: 'si-creator-mode:toggle',
  label: 'Toggle Creator Mode',
  iconClass: 'fa fa-th-large',
};

export const CreatorModeBeginnerCommand = {
  id: 'si-creator-mode:beginner',
  label: 'Beginner Mode',
  iconClass: 'fa fa-seedling',
};

export const CreatorModeIntermediateCommand = {
  id: 'si-creator-mode:intermediate',
  label: 'Intermediate Mode',
  iconClass: 'fa fa-layer-group',
};

export const CreatorModeAdvancedCommand = {
  id: 'si-creator-mode:advanced',
  label: 'Creator Mode (Advanced)',
  iconClass: 'fa fa-rocket',
};

export const CycleEditorModeCommand = {
  id: 'si-creator-mode:cycle-editor',
  label: 'Cycle Editor Mode',
  iconClass: 'fa fa-exchange-alt',
};

export const ToggleLeftPanelCommand = {
  id: 'si-creator-mode:toggle-left',
  label: 'Toggle OpenHands Panel',
  iconClass: 'fa fa-comments',
};

export const ToggleRightPanelCommand = {
  id: 'si-creator-mode:toggle-right',
  label: 'Toggle Godot Panel',
  iconClass: 'fa fa-cube',
};

export const ExpandGodotViewportCommand = {
  id: 'si-creator-mode:expand-godot',
  label: 'Expand Godot Viewport',
  iconClass: 'fa fa-expand',
};

// ============================================================================
// View Contribution
// ============================================================================

@injectable()
export class CreatorModeContribution
  extends AbstractViewContribution<CreatorModeWidget>
  implements FrontendApplicationContribution
{
  constructor() {
    super({
      widgetId: CreatorModeWidget.ID,
      widgetName: CreatorModeWidget.LABEL,
      defaultWidgetOptions: {
        area: 'main',
        rank: 50,
      },
      toggleCommandId: CreatorModeCommand.id,
    });
  }

  /**
   * Initialize layout when app starts
   */
  async initializeLayout(app: FrontendApplication): Promise<void> {
    // Don't auto-open - let user activate via command
  }

  /**
   * Register all Creator Mode commands
   */
  registerCommands(commands: CommandRegistry): void {
    super.registerCommands(commands);

    // Beginner Mode
    commands.registerCommand(CreatorModeBeginnerCommand, {
      execute: async () => {
        const widget = await this.getOrCreateWidget();
        widget.layoutService.setLayoutMode(CreatorLayoutMode.BEGINNER);
      },
    });

    // Intermediate Mode
    commands.registerCommand(CreatorModeIntermediateCommand, {
      execute: async () => {
        const widget = await this.getOrCreateWidget();
        widget.layoutService.setLayoutMode(CreatorLayoutMode.INTERMEDIATE);
      },
    });

    // Advanced/Creator Mode
    commands.registerCommand(CreatorModeAdvancedCommand, {
      execute: async () => {
        const widget = await this.getOrCreateWidget();
        widget.layoutService.setLayoutMode(CreatorLayoutMode.ADVANCED);
      },
    });

    // Cycle Editor Mode
    commands.registerCommand(CycleEditorModeCommand, {
      execute: async () => {
        const widget = this.tryGetWidget();
        if (widget) {
          widget.layoutService.cycleEditorMode();
        }
      },
    });

    // Toggle Left Panel (OpenHands)
    commands.registerCommand(ToggleLeftPanelCommand, {
      execute: async () => {
        const widget = this.tryGetWidget();
        if (widget) {
          widget.layoutService.togglePanel(PanelArea.LEFT);
        }
      },
    });

    // Toggle Right Panel (Godot)
    commands.registerCommand(ToggleRightPanelCommand, {
      execute: async () => {
        const widget = this.tryGetWidget();
        if (widget) {
          widget.layoutService.togglePanel(PanelArea.RIGHT);
        }
      },
    });

    // Expand Godot Viewport
    commands.registerCommand(ExpandGodotViewportCommand, {
      execute: async () => {
        const widget = this.tryGetWidget();
        if (widget) {
          widget.layoutService.toggleGodotViewport();
        }
      },
    });
  }

  /**
   * Get or create the widget
   */
  private async getOrCreateWidget(): Promise<CreatorModeWidget> {
    let widget = this.tryGetWidget();
    if (!widget) {
      await this.openView({ activate: true });
      widget = this.tryGetWidget()!;
    }
    return widget;
  }
}
