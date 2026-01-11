/**
 * OpenHands Menu Contribution
 *
 * Registers menu items for the OpenHands extension.
 */

import { injectable } from 'inversify';
import { MenuContribution, MenuModelRegistry } from '@theia/core/lib/common';
import { commonMenus } from '@theia/core/lib/browser/common-frontend-contribution';

// ============================================================================
// Menu Constants
// ============================================================================

export const SI_MENU_PATH = ['si-tools'];
export const SI_OPENHANDS_MENU = {
  id: 'si-openhands-menu',
  label: 'OpenHands AI',
};

/**
 * Menu registration for OpenHands extension
 */
@injectable()
export class OpenHandsMenuContribution implements MenuContribution {

  registerMenus(menus: MenuModelRegistry): void {
    // View menu
    menus.registerMenuAction(commonMenus.VIEW_MAIN, {
      commandId: 'si-openhands.open',
      label: 'OpenHands AI',
      order: '10',
    });

    // OpenHands submenu in Tools
    menus.registerMenuAction(SI_OPENHANDS_MENU, {
      commandId: 'si-openhands.newChat',
      label: 'New Chat Session',
      order: '1',
    });

    menus.registerMenuAction(SI_OPENHANDS_MENU, {
      commandId: 'si-openhands.runTests',
      label: 'Run Tests with OpenHands',
      order: '2',
    });

    menus.registerMenuAction(SI_OPENHANDS_MENU, {
      commandId: 'si-openhands.explainCode',
      label: 'Explain Selected Code',
      order: '3',
    });

    menus.registerMenuAction(SI_OPENHANDS_MENU, {
      commandId: 'si-openhands.fixCode',
      label: 'Fix Selected Code',
      order: '4',
    });

    menus.registerMenuAction(SI_OPENHANDS_MENU, {
      commandId: 'si-openhands.generateTests',
      label: 'Generate Tests',
      order: '5',
    });

    // Backend selection submenu
    menus.registerSubmenu(SI_OPENHANDS_MENU, {
      id: 'si-openhands-backend',
      label: 'Select Backend',
      order: '10',
    });

    menus.registerMenuAction(['si-openhands-backend'], {
      commandId: 'si-openhands.backend.cloudflare',
      label: 'Cloudflare Workers AI (Free)',
      order: '1',
    });

    menus.registerMenuAction(['si-openhands-backend'], {
      commandId: 'si-openhands.backend.ollama',
      label: 'Ollama (Local, Private)',
      order: '2',
    });

    menus.registerMenuAction(['si-openhands-backend'], {
      commandId: 'si-openhands.backend.openhands',
      label: 'OpenHands Cloud (Pro)',
      order: '3',
    });
  }
}
