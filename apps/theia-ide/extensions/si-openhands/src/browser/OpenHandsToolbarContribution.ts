/**
 * OpenHands Toolbar Contribution
 *
 * Registers toolbar items for the OpenHands widget.
 */

import { injectable } from 'inversify';
import { TabBarToolbarContribution, TabBarToolbarRegistry } from '@theia/core/lib/browser/shell/tab-bar-toolbar';

/**
 * Toolbar registration for OpenHands widget
 */
@injectable()
export class OpenHandsToolbarContribution implements TabBarToolbarContribution {

  registerToolbarItems(registry: TabBarToolbarRegistry): void {
    registry.registerItem({
      id: 'si-openhands.newChat',
      command: 'si-openhands.newChat',
      tooltip: 'Start a new chat session',
      iconClass: 'fa fa-plus',
      priority: 1,
    });

    registry.registerItem({
      id: 'si-openhands.runTests',
      command: 'si-openhands.runTests',
      tooltip: 'Run tests in workspace',
      iconClass: 'fa fa-flask',
      priority: 2,
    });

    registry.registerItem({
      id: 'si-openhands.explainCode',
      command: 'si-openhands.explainCode',
      tooltip: 'Explain selected code',
      iconClass: 'fa fa-question-circle',
      priority: 3,
    });

    registry.registerItem({
      id: 'si-openhands.fixCode',
      command: 'si-openhands.fixCode',
      tooltip: 'Fix selected code',
      iconClass: 'fa fa-wrench',
      priority: 4,
    });

    registry.registerItem({
      id: 'si-openhands.generateTests',
      command: 'si-openhands.generateTests',
      tooltip: 'Generate tests for current file',
      iconClass: 'fa fa-vial',
      priority: 5,
    });

    registry.registerItem({
      id: 'si-openhands.refresh',
      command: 'si-openhands.refresh',
      tooltip: 'Refresh',
      iconClass: 'fa fa-refresh',
      priority: 10,
    });
  }
}
