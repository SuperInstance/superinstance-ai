/**
 * OpenHands Command Contribution
 *
 * Registers commands for the OpenHands extension.
 */

import { injectable } from 'inversify';
import { CommandContribution, CommandRegistry } from '@theia/core/lib/common';

import { OpenHandsWidget } from './OpenHandsWidget';
import { OpenHandsFrontendContribution } from './OpenHandsFrontendContribution';

/**
 * Command registration for OpenHands extension
 */
@injectable()
export class OpenHandsCommandContribution implements CommandContribution {

  @inject(OpenHandsFrontendContribution)
  protected readonly frontendContribution: OpenHandsFrontendContribution;

  registerCommands(registry: CommandRegistry): void {
    registry.registerCommand({
      id: 'si-openhands.open',
      label: 'Open OpenHands AI',
      iconClass: 'fa fa-robot',
    }, {
      execute: async () => {
        await this.frontendContribution.openView();
      }
    });

    registry.registerCommand({
      id: 'si-openhands.newChat',
      label: 'New Chat Session',
      iconClass: 'fa fa-plus',
    }, {
      execute: () => {
        // Would trigger new chat session
        console.log('[OpenHands] Creating new chat session');
      }
    });

    registry.registerCommand({
      id: 'si-openhands.runTests',
      label: 'Run Tests with OpenHands',
      iconClass: 'fa fa-flask',
    }, {
      execute: () => {
        // Would run tests
        console.log('[OpenHands] Running tests');
      }
    });

    registry.registerCommand({
      id: 'si-openhands.explainCode',
      label: 'Explain Selected Code',
      iconClass: 'fa fa-question-circle',
    }, {
      execute: () => {
        // Would explain selected code
        console.log('[OpenHands] Explaining code');
      }
    });

    registry.registerCommand({
      id: 'si-openhands.fixCode',
      label: 'Fix Selected Code',
      iconClass: 'fa fa-wrench',
    }, {
      execute: () => {
        // Would fix code
        console.log('[OpenHands] Fixing code');
      }
    });

    registry.registerCommand({
      id: 'si-openhands.generateTests',
      label: 'Generate Tests',
      iconClass: 'fa fa-vial',
    }, {
      execute: () => {
        // Would generate tests
        console.log('[OpenHands] Generating tests');
      }
    });

    registry.registerCommand({
      id: 'si-openhands.backend.cloudflare',
      label: 'Use Cloudflare Workers AI',
    }, {
      execute: () => {
        console.log('[OpenHands] Switching to Cloudflare Workers AI');
      }
    });

    registry.registerCommand({
      id: 'si-openhands.backend.ollama',
      label: 'Use Ollama (Local)',
    }, {
      execute: () => {
        console.log('[OpenHands] Switching to Ollama');
      }
    });

    registry.registerCommand({
      id: 'si-openhands.backend.openhands',
      label: 'Use OpenHands Cloud',
    }, {
      execute: () => {
        console.log('[OpenHands] Switching to OpenHands Cloud');
      }
    });
  }
}
