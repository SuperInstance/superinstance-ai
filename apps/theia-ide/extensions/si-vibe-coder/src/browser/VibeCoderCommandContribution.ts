/**
 * Vibe Coder Command Contribution
 *
 * Registers commands for the Vibe Coder extension.
 */

import { injectable, inject } from 'inversify';
import { CommandContribution, CommandRegistry } from '@theia/core/lib/common';
import { MessageService } from '@theia/core';

import { VibeCoderWidget } from './VibeCoderWidget';

@injectable()
export class VibeCoderCommandContribution implements CommandContribution {
  @inject(MessageService)
  protected readonly messageService!: MessageService;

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
