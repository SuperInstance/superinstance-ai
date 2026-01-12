/**
 * Vibe Coder Frontend Contribution
 *
 * Handles frontend application lifecycle events for Vibe Coder.
 */

import { injectable, inject } from 'inversify';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application';
import { MessageService } from '@theia/core';

@injectable()
export class VibeCoderContribution implements FrontendApplicationContribution {
  @inject(MessageService)
  protected readonly messageService!: MessageService;

  async initializeLayout(): Promise<void> {
    // Called during layout initialization
  }

  onStart(): void {
    // Called when application starts
  }
}
