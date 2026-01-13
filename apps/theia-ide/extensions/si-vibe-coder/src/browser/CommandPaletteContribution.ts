/**
 * Command Palette Contribution
 *
 * Registers the command palette with Theia's command registry and handles
 * keyboard shortcuts (Ctrl+Shift+P / Cmd+Shift+P).
 *
 * @module CommandPaletteContribution
 */

import { injectable, inject, postConstruct } from '@theia/core/shared/inversify';
import { CommandContribution, CommandRegistry as TheiaCommandRegistry } from '@theia/core/lib/common';
import { KeybindingRegistry } from '@theia/core/lib/browser/keybinding';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application';

import { CommandPaletteWidget } from './command-palette';

/**
 * Command Palette Contribution for Theia.
 *
 * @class CommandPaletteContribution
 * @implements {CommandContribution, FrontendApplicationContribution}
 *
 * @description This contribution:
 * 1. Registers the command palette commands
 * 2. Sets up keyboard shortcuts (Ctrl+Shift+P / Cmd+Shift+P)
 * 3. Manages the command palette widget lifecycle
 * 4. Provides integration with other extensions
 *
 * @example
 * // User presses Ctrl+Shift+P
 * // Command palette opens
 * // User types "create a new character"
 * // Palette shows matching commands
 * // User selects and executes
 */
@injectable()
export class CommandPaletteContribution implements CommandContribution, FrontendApplicationContribution {
  @inject(CommandPaletteWidget)
  protected readonly commandPaletteWidget!: CommandPaletteWidget;

  protected isPaletteVisible = false;

  /**
   * Initialize after injection.
   */
  @postConstruct()
  protected init(): void {
    // Set up widget visibility tracking
    this.commandPaletteWidget.onDispose(() => {
      this.isPaletteVisible = false;
    });
  }

  /**
   * Register commands with Theia's command registry.
   */
  registerCommands(registry: TheiaCommandRegistry): void {
    // Main command palette toggle
    registry.registerCommand({
      id: 'si.commandPalette:toggle',
      label: 'Command Palette: Toggle',
      iconClass: 'fa fa-search',
    });

    // Quick AI command (like Cline's CMD+K)
    registry.registerCommand({
      id: 'si.commandPalette:quickAI',
      label: 'Command Palette: Quick AI Command',
      iconClass: 'fa fa-robot',
    });

    // Quick file command
    registry.registerCommand({
      id: 'si.commandPalette:quickFile',
      label: 'Command Palette: Quick File',
      iconClass: 'fa fa-file',
    });

    // Register command handlers
    registry.registerHandler(CommandPaletteContribution.Commands.OPEN, {
      execute: () => this.openPalette(),
    });

    registry.registerHandler(CommandPaletteContribution.Commands.CLOSE, {
      execute: () => this.closePalette(),
    });

    registry.registerHandler(CommandPaletteContribution.Commands.TOGGLE, {
      execute: () => this.togglePalette(),
      isEnabled: () => true,
      isVisible: () => true,
    });

    registry.registerHandler(CommandPaletteContribution.Commands.QUICK_AI, {
      execute: () => this.openQuickAI(),
    });

    registry.registerHandler(CommandPaletteContribution.Commands.QUICK_FILE, {
      execute: () => this.openQuickFile(),
    });
  }

  /**
   * Register keybindings.
   */
  registerKeybindings(keybindings: KeybindingRegistry): void {
    // Ctrl+Shift+P / Cmd+Shift+P to toggle palette
    keybindings.registerKeybinding({
      command: CommandPaletteContribution.Commands.TOGGLE.id,
      keybinding: 'ctrlcmd+shift+p',
    });

    // Ctrl+K / Cmd+K for quick AI command (like Cline)
    keybindings.registerKeybinding({
      command: CommandPaletteContribution.Commands.QUICK_AI.id,
      keybinding: 'ctrlcmd+k',
    });

    // Ctrl+P / Cmd+P for quick file access
    keybindings.registerKeybinding({
      command: CommandPaletteContribution.Commands.QUICK_FILE.id,
      keybinding: 'ctrlcmd+p',
    });

    // Escape to close
    keybindings.registerKeybinding({
      command: CommandPaletteContribution.Commands.CLOSE.id,
      keybinding: 'escape',
    });
  }

  /**
   * Open the command palette.
   */
  openPalette(): void {
    this.isPaletteVisible = true;
    this.commandPaletteWidget.open();
  }

  /**
   * Close the command palette.
   */
  closePalette(): void {
    if (this.isPaletteVisible) {
      this.isPaletteVisible = false;
      this.commandPaletteWidget.close();
    }
  }

  /**
   * Toggle the command palette visibility.
   */
  togglePalette(): void {
    if (this.isPaletteVisible) {
      this.closePalette();
    } else {
      this.openPalette();
    }
  }

  /**
   * Open quick AI command input (like Cline's CMD+K).
   * Pre-fills the palette with AI-focused input.
   */
  openQuickAI(): void {
    this.isPaletteVisible = true;
    this.commandPaletteWidget.open();
    // TODO: Pre-fill with "AI:" prefix to indicate AI mode
  }

  /**
   * Open quick file command input.
   */
  openQuickFile(): void {
    this.isPaletteVisible = true;
    this.commandPaletteWidget.open();
    // TODO: Pre-fill with file search mode
  }

  /**
   * Layout contribution - can be used to position the palette.
   */
  protected onLayoutReady(): void {
    // Palette uses fixed positioning, so no special layout needed
  }

  /**
   * Command IDs constant.
   */
  static readonly Commands = {
    OPEN: {
      id: 'si.commandPalette:open',
    },
    CLOSE: {
      id: 'si.commandPalette:close',
    },
    TOGGLE: {
      id: 'si.commandPalette:toggle',
    },
    QUICK_AI: {
      id: 'si.commandPalette:quickAI',
    },
    QUICK_FILE: {
      id: 'si.commandPalette:quickFile',
    },
  };
}
