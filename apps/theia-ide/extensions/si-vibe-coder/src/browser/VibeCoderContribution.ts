/**
 * Vibe Coder Frontend Contribution
 *
 * Handles frontend application lifecycle events for Vibe Coder. This class
 * integrates with Theia's startup sequence to initialize the extension at
 * the appropriate time.
 *
 * @see FrontendApplicationContribution - Theia lifecycle interface
 * @see VibeCoderWidget - Main widget initialized during startup
 *
 * @module VibeCoderContribution
 */

import { injectable, inject } from 'inversify';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application';
import { MessageService } from '@theia/core';

/**
 * Frontend contribution class for Vibe Coder lifecycle management.
 *
 * @class VibeCoderContribution
 * @implements {FrontendApplicationContribution}
 *
 * @description This class hooks into Theia's application lifecycle:
 * - `initializeLayout()` - Called before the main layout is rendered
 * - `onStart()` - Called after the application has fully started
 *
 * @why These lifecycle hooks are important for:
 * 1. Restoring previous Vibe Coder sessions
 * 2. Preloading configuration
 * 3. Setting up initial UI state
 */
@injectable()
export class VibeCoderContribution implements FrontendApplicationContribution {
  @inject(MessageService)
  protected readonly messageService!: MessageService;

  /**
   * Called during layout initialization, before the main UI is rendered.
   *
   * @returns Promise that resolves when initialization is complete
   *
   * @description This is the ideal place to:
   * - Restore widget positions from previous sessions
   * - Preload configuration
   * - Set up initial state
   *
   * @why Layout phase: This runs before the user sees anything, allowing
   * for seamless initialization without flicker or delay.
   *
   * @see FrontendApplicationContribution.initializeLayout
   */
  async initializeLayout(): Promise<void> {
    // Called during layout initialization
    // Future: Restore previous Vibe Coder sessions
    // Future: Preload configuration
  }

  /**
   * Called when the application has fully started.
   *
   * @description This is called after all extensions have been loaded
   * and the main layout is visible. Good for:
   * - Connecting to backend services
   * - Starting background processes
   * - Registering event handlers
   *
   * @why Startup phase: All services are available at this point.
   *
   * @see FrontendApplicationContribution.onStart
   */
  onStart(): void {
    // Called when application starts
    // Future: Connect to backend VibeCoderService
    // Future: Start session background sync
  }
}
