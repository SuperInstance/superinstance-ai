/**
 * Vibe Coder Menu Contribution
 *
 * Registers menu items for the Vibe Coder extension.
 */

import { injectable } from 'inversify';
import { MenuContribution, MenuModelRegistry } from '@theia/core/lib/common';

@injectable()
export class VibeCoderMenuContribution implements MenuContribution {
  registerMenus(menus: MenuModelRegistry): void {
    // Register Vibe Coder submenu in View menu
    menus.registerSubmenu([
      {
        id: 'vibeCoder:submenu',
        label: 'Vibe Coder',
        iconClass: 'fa fa-code',
      },
    ]);

    // Add menu items
    menus.registerMenuAction([
      'vibeCoder:submenu',
      {
        commandId: 'vibeCoder:open',
        label: 'Open Vibe Coder',
        iconClass: 'fa fa-comment',
      },
    ]);

    menus.registerMenuAction([
      'vibeCoder:submenu',
      {
        commandId: 'vibeCoder:newSession',
        label: 'New Session',
        iconClass: 'fa fa-plus',
      },
    ]);

    menus.registerMenuAction([
      'vibeCoder:submenu',
      {
        commandId: 'vibeCoder:clearHistory',
        label: 'Clear History',
        iconClass: 'fa fa-trash',
      },
    ]);

    menus.registerMenuAction([
      'vibeCoder:submenu',
      {
        commandId: 'vibeCoder:toggleStreaming',
        label: 'Toggle Streaming',
        iconClass: 'fa fa-bolt',
      },
    ]);

    // Add to main menu
    menus.registerMenuAction([
      'view',
      {
        commandId: 'vibeCoder:open',
        label: 'Vibe Coder',
        iconClass: 'fa fa-code',
      },
    ]);
  }
}
