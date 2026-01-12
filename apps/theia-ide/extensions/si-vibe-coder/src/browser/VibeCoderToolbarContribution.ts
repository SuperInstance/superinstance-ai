/**
 * Vibe Coder Toolbar Contribution
 *
 * Registers toolbar items for the Vibe Coder widget.
 *
 * @description Provides quick access to common Vibe Coder actions from the main toolbar.
 * The toolbar appears at the top of editor tabs when Vibe Coder is active.
 *
 * @integration Integrates with Theia's TabBarToolbarContribution system
 * @usage The toolbar items will appear as icon buttons in the tab bar
 *
 * @see VibeCoderCommandContribution - Command definitions used by toolbar items
 * @see VibeCoderWidget - Main widget that these toolbar actions affect
 *
 * @example
 * // Toolbar items are registered automatically when the extension loads
 * // Clicking the "plus" icon will execute the 'vibeCoder:newSession' command
 */

import { injectable } from 'inversify';
import { TabBarToolbarContribution, TabBarToolbarRegistry } from '@theia/core/lib/browser/shell/tab-bar-toolbar';

/**
 * Vibe Coder toolbar contribution class.
 *
 * @class VibeCoderToolbarContribution
 * @implements {TabBarToolbarContribution}
 *
 * @description Registers toolbar items that provide quick access to:
 * - Starting a new coding session
 * - Clearing conversation history
 * - Toggling streaming mode
 * - Applying all pending diffs
 *
 * @priority 1-4 (lower number = leftmost position in toolbar)
 */
@injectable()
export class VibeCoderToolbarContribution implements TabBarToolbarContribution {
  /**
   * Registers toolbar items for the Vibe Coder widget.
   *
   * @param registry - The TabBarToolbarRegistry to register items with
   *
   * @description Each toolbar item is associated with a command defined in
   * VibeCoderCommandContribution. When clicked, the command is executed.
   *
   * @see VibeCoderCommandContribution.registerCommands() - Command definitions
   */
  registerToolbarItems(registry: TabBarToolbarRegistry): void {
    /**
     * New Session button
     * @command vibeCoder:newSession
     * @icon fa-plus
     * @priority 1 (leftmost)
     */
    registry.registerItem({
      id: 'vibeCoder.newSession',
      commandId: 'vibeCoder:newSession',
      tooltip: 'Start a new coding session',
      iconClass: 'fa fa-plus',
      priority: 1,
    });

    /**
     * Clear History button
     * @command vibeCoder:clearHistory
     * @icon fa-trash
     * @priority 2
     */
    registry.registerItem({
      id: 'vibeCoder.clearHistory',
      commandId: 'vibeCoder:clearHistory',
      tooltip: 'Clear chat history',
      iconClass: 'fa fa-trash',
      priority: 2,
    });

    /**
     * Toggle Streaming button
     * @command vibeCoder:toggleStreaming
     * @icon fa-bolt
     * @priority 3
     */
    registry.registerItem({
      id: 'vibeCoder.toggleStreaming',
      commandId: 'vibeCoder:toggleStreaming',
      tooltip: 'Toggle response streaming',
      iconClass: 'fa fa-bolt',
      priority: 3,
    });

    /**
     * Apply All Diffs button
     * @command vibeCoder:applyAllDiffs
     * @icon fa-check
     * @priority 4
     */
    registry.registerItem({
      id: 'vibeCoder.applyAllDiffs',
      commandId: 'vibeCoder:applyAllDiffs',
      tooltip: 'Apply all pending diffs',
      iconClass: 'fa fa-check',
      priority: 4,
    });
  }
}
