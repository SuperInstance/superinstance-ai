/**
 * Vibe Coder Toolbar Contribution
 *
 * Registers toolbar items for the Vibe Coder widget.
 */

import { injectable } from 'inversify';
import { TabBarToolbarContribution, TabBarToolbarRegistry } from '@theia/core/lib/browser/shell/tab-bar-toolbar';

@injectable()
export class VibeCoderToolbarContribution implements TabBarToolbarContribution {
  registerToolbarItems(registry: TabBarToolbarRegistry): void {
    registry.registerItem({
      id: 'vibeCoder.newSession',
      commandId: 'vibeCoder:newSession',
      tooltip: 'Start a new coding session',
      iconClass: 'fa fa-plus',
      priority: 1,
    });

    registry.registerItem({
      id: 'vibeCoder.clearHistory',
      commandId: 'vibeCoder:clearHistory',
      tooltip: 'Clear chat history',
      iconClass: 'fa fa-trash',
      priority: 2,
    });

    registry.registerItem({
      id: 'vibeCoder.toggleStreaming',
      commandId: 'vibeCoder:toggleStreaming',
      tooltip: 'Toggle response streaming',
      iconClass: 'fa fa-bolt',
      priority: 3,
    });

    registry.registerItem({
      id: 'vibeCoder.applyAllDiffs',
      commandId: 'vibeCoder:applyAllDiffs',
      tooltip: 'Apply all pending diffs',
      iconClass: 'fa fa-check',
      priority: 4,
    });
  }
}
