/**
 * Vibe Coder Command Contribution
 *
 * Registers all commands for the Vibe Coder extension. Commands are the
 * primary way users interact with the coding agent through keyboard shortcuts,
 * the command palette, or toolbar buttons.
 *
 * @see VibeCoderWidget - Main widget that handles command execution
 * @see VibeCoderToolbarContribution - Toolbar items that use these commands
 *
 * @module VibeCoderCommandContribution
 */

import { injectable, inject } from 'inversify';
import { CommandContribution, CommandRegistry } from '@theia/core/lib/common';
import { MessageService } from '@theia/core';

import { VibeCoderWidget } from './VibeCoderWidget';

/**
 * Command contribution class for Vibe Coder.
 *
 * @class VibeCoderCommandContribution
 * @implements {CommandContribution}
 *
 * @description Registers the following commands:
 * - `vibeCoder:open` - Open the Vibe Coder widget
 * - `vibeCoder:sendMessage` - Send a message to the coding agent
 * - `vibeCoder:clearHistory` - Clear conversation history
 * - `vibeCoder:newSession` - Start a new coding session
 * - `vibeCoder:toggleStreaming` - Toggle response streaming mode
 * - `vibeCoder:applyAllDiffs` - Apply all pending file diffs
 * - `vibeCoder:rejectAllDiffs` - Reject all pending file diffs
 *
 * @example
 * // Execute via command palette
 * // User presses Ctrl+Shift+P, types "Vibe Coder: New Session"
 * // The command is executed and a new session is created
 */
@injectable()
export class VibeCoderCommandContribution implements CommandContribution {
  @inject(MessageService)
  protected readonly messageService!: MessageService;

  /**
   * Registers all Vibe Coder commands with the command registry.
   *
   * @param registry - The Theia command registry to register commands with
   *
   * @description This method is called during Theia's initialization phase.
   * Each registered command can be executed via keyboard shortcuts, command
   * palette, or programmatically via the CommandService.
   *
   * @see {@link https://eclipse-theia.readthedocs.io/docs/stable/commands/}
   */
  registerCommands(registry: CommandRegistry): void {
    registry.registerCommand({
      id: 'vibeCoder:open',
      label: 'Vibe Coder: Open',
    });

    registry.registerCommand({
      id: 'vibeCoder:sendMessage',
      label: 'Vibe Coder: Send Message',
    });

    registry.registerCommand({
      id: 'vibeCoder:clearHistory',
      label: 'Vibe Coder: Clear History',
    });

    registry.registerCommand({
      id: 'vibeCoder:newSession',
      label: 'Vibe Coder: New Session',
    });

    registry.registerCommand({
      id: 'vibeCoder:toggleStreaming',
      label: 'Vibe Coder: Toggle Streaming',
    });

    registry.registerCommand({
      id: 'vibeCoder:applyAllDiffs',
      label: 'Vibe Coder: Apply All Diffs',
    });

    registry.registerCommand({
      id: 'vibeCoder:rejectAllDiffs',
      label: 'Vibe Coder: Reject All Diffs',
    });
  }
}
