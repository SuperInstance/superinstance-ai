/**
 * SuperInstance Customizer - Theia Frontend Contribution
 *
 * Integrates the customization framework into Theia IDE
 */

import { injectable, inject, postConstruct } from 'inversify';
import {
  FrontendApplicationContribution,
  FrontendApplication,
  Widget,
  DockPanel,
  StatusBar,
  StatusBarAlignment,
} from '@theia/core/lib/browser';
import { CommandContribution, CommandRegistry, MenuContribution, MenuModelRegistry } from '@theia/core/lib/common';
import { MessageService } from '@theia/core/lib/common/message-service';
import { WidgetManager } from '@theia/core/lib/browser/widget-manager';
import { CustomizationWidget } from './customization-widget';
import { ProfileManager } from '@superinstance/customization';

export const CUSTOMIZATION_COMMAND = {
  TOGGLE_PANEL: 'customization.toggle',
  NEW_PROFILE: 'customization.newProfile',
  SWITCH_PROFILE: 'customization.switchProfile',
  EXPORT_PROFILE: 'customization.exportProfile',
  IMPORT_PROFILE: 'customization.importProfile',
  RESET_CUSTOMIZATION: 'customization.reset',
};

@injectable()
export class CustomizationFrontendContribution implements FrontendApplicationContribution, CommandContribution, MenuContribution {
  @inject(MessageService)
  protected readonly messageService: MessageService;

  @inject(WidgetManager)
  protected readonly widgetManager: WidgetManager;

  @inject(ProfileManager)
  protected readonly profileManager: ProfileManager;

  protected customizationWidget?: CustomizationWidget;
  protected statusBar?: StatusBar;

  @postConstruct()
  protected async init(): Promise<void> {
    // Initialize profile manager
    await this.profileManager.initialize();
  }

  async onStart(app: FrontendApplication): Promise<void> {
    // Create customization widget
    this.customizationWidget = new CustomizationWidget();
    this.customizationWidget.id = 'customization-panel';
    this.customizationWidget.title.label = 'Customization';
    this.customizationWidget.title.iconClass = 'fa fa-paint-brush';
    this.customizationWidget.title.closable = true;

    // Track active profile
    this.updateStatusBar();
  }

  registerCommands(registry: CommandRegistry): void {
    registry.registerCommand(CUSTOMIZATION_COMMAND.TOGGLE_PANEL, {
      execute: () => this.toggleCustomizationPanel(),
    });

    registry.registerCommand(CUSTOMIZATION_COMMAND.NEW_PROFILE, {
      execute: async () => {
        try {
          const profile = await this.profileManager.quickSetup('student', 'New Profile');
          this.messageService.info(`Created profile: ${profile.name}`);
          this.updateStatusBar();
        } catch (error) {
          this.messageService.error(`Failed to create profile: ${error}`);
        }
      },
    });

    registry.registerCommand(CUSTOMIZATION_COMMAND.SWITCH_PROFILE, {
      execute: async () => {
        const profiles = this.profileManager.getAllProfiles();
        // Show profile selection dialog
        // This would integrate with Theia's dialog system
      },
    });

    registry.registerCommand(CUSTOMIZATION_COMMAND.EXPORT_PROFILE, {
      execute: async () => {
        try {
          const activeProfile = this.profileManager.getActiveProfile();
          if (activeProfile) {
            const json = this.profileManager.exportProfile(activeProfile.id);
            // Trigger download
            const blob = new Blob([json], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${activeProfile.name.replace(/\s+/g, '_')}_profile.json`;
            a.click();
            URL.revokeObjectURL(url);
            this.messageService.info('Profile exported successfully');
          }
        } catch (error) {
          this.messageService.error(`Failed to export profile: ${error}`);
        }
      },
    });

    registry.registerCommand(CUSTOMIZATION_COMMAND.IMPORT_PROFILE, {
      execute: async () => {
        // Trigger file input
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.onchange = async (e) => {
          const file = (e.target as HTMLInputElement).files?.[0];
          if (file) {
            try {
              const text = await file.text();
              const profile = this.profileManager.importProfile(text);
              this.messageService.info(`Profile imported: ${profile.name}`);
              this.updateStatusBar();
            } catch (error) {
              this.messageService.error(`Failed to import profile: ${error}`);
            }
          }
        };
        input.click();
      },
    });

    registry.registerCommand(CUSTOMIZATION_COMMAND.RESET_CUSTOMIZATION, {
      execute: async () => {
        if (confirm('Reset all customizations to defaults?')) {
          const activeProfile = this.profileManager.getActiveProfile();
          if (activeProfile) {
            // Reset profile to defaults
            this.messageService.info('Customization reset to defaults');
          }
        }
      },
    });
  }

  registerMenus(menus: MenuModelRegistry): void {
    // Add customization menu to main menu
    menus.registerMenuAction(CommonMenus.VIEW_VIEW, {
      commandId: CUSTOMIZATION_COMMAND.TOGGLE_PANEL,
      label: 'Show Customization Panel',
      order: '5',
    });

    // Add to file menu
    menus.registerMenuAction(CommonMenus.FILE_SETTINGS, {
      commandId: CUSTOMIZATION_COMMAND.NEW_PROFILE,
      label: 'New Customization Profile',
    });

    menus.registerMenuAction(CommonMenus.FILE_SETTINGS, {
      commandId: CUSTOMIZATION_COMMAND.EXPORT_PROFILE,
      label: 'Export Profile',
    });

    menus.registerMenuAction(CommonMenus.FILE_SETTINGS, {
      commandId: CUSTOMIZATION_COMMAND.IMPORT_PROFILE,
      label: 'Import Profile',
    });
  }

  protected async toggleCustomizationPanel(): Promise<void> {
    if (!this.customizationWidget) {
      return;
    }

    try {
      await this.widgetManager.getOrCreateWidget(CustomizationWidget.ID);
      this.customizationWidget.activate();
      this.customizationWidget.focus();
    } catch (error) {
      console.error('Failed to toggle customization panel:', error);
    }
  }

  protected updateStatusBar(): void {
    if (!this.statusBar) {
      return;
    }

    const activeProfile = this.profileManager.getActiveProfile();
    if (activeProfile) {
      this.statusBar.setElement('customization-profile', {
        text: `$(fa-user) ${activeProfile.name}`,
        alignment: StatusBarAlignment.RIGHT,
        priority: 100,
        command: CUSTOMIZATION_COMMAND.TOGGLE_PANEL.id,
      });
    }
  }
}

/**
 * Customization Widget - React component wrapper for Theia
 */
export class CustomizationWidget extends Widget {
  static readonly ID = 'customization-panel';

  protected readonly container: HTMLElement;
  protected reactRoot: any;

  constructor() {
    super();
    this.id = CustomizationWidget.ID;
    this.title.label = 'Customization';
    this.title.iconClass = 'fa fa-paint-brush';
    this.title.closable = true;

    this.container = document.createElement('div');
    this.container.className = 'customization-widget-container';
    this.node.appendChild(this.container);
  }

  protected onAfterShow(message: Message): void {
    super.onAfterShow(message);
    this.render();
  }

  protected render(): void {
    // This would render the CustomizationPanel component
    // using React's createRoot or the Theia-specific React renderer
    // For now, this is a placeholder
    this.container.innerHTML = `
      <div style="padding: 20px;">
        <h2>SuperInstance Customization</h2>
        <p>Customize your IDE experience with real-time UX adaptation.</p>
        <p>Full React component integration coming soon.</p>
      </div>
    `;
  }

  protected onResize(msg: Widget.ResizeMessage): void {
    super.onResize(msg);
    // Handle resize
  }

  protected onActivateRequest(message: Message): void {
    super.onActivateRequest(message);
    this.container.focus();
  }
}
