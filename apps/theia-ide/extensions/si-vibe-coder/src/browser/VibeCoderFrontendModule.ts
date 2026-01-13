/**
 * Vibe Coder Frontend Module
 *
 * Frontend dependency injection container configuration for the Vibe Coder extension.
 * Binds all frontend contributions, widgets, and services using InversifyJS.
 *
 * @see VibeCoderWidget - Main UI widget
 * @see VibeCoderContribution - Lifecycle management
 * @see VibeCoderCommandContribution - Command registration
 * @see VibeCoderMenuContribution - Menu items
 * @see VibeCoderToolbarContribution - Toolbar buttons
 * @see CommandPaletteWidget - AI-powered command palette
 * @see CommandPaletteContribution - Command palette integration
 *
 * @module VibeCoderFrontendModule
 */

import { ContainerModule, Container } from 'inversify';
import { WidgetFactory } from '@theia/core/lib/browser/widget-manager';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application';
import { CommandContribution, MenuContribution } from '@theia/core/lib/common';
import { TabBarToolbarContribution } from '@theia/core/lib/browser/shell/tab-bar-toolbar';
import { KeybindingRegistry } from '@theia/core/lib/browser/keybinding';
import { bindContributionProvider } from '@theia/core/lib/common/contribution-provider';

import { VibeCoderWidget } from './VibeCoderWidget';
import { VibeCoderContribution } from './VibeCoderContribution';
import { VibeCoderCommandContribution } from './VibeCoderCommandContribution';
import { VibeCoderMenuContribution } from './VibeCoderMenuContribution';
import { VibeCoderToolbarContribution } from './VibeCoderToolbarContribution';
import { CommandPaletteWidget } from './command-palette';
import { CommandPaletteContribution } from './CommandPaletteContribution';

// ============================================================================
// Frontend Module
// ============================================================================

/**
 * Frontend Container Module for Vibe Coder.
 *
 * @description Configures the dependency injection container for all frontend
 * components of the Vibe Coder extension. Theia uses InversifyJS for IoC.
 *
 * @why Module pattern: Each Theia extension exports a ContainerModule that
 * defines all bindings. Theia loads these modules during startup.
 *
 * @binding VibeCoderWidget - Bound as self and as FrontendApplicationContribution
 * @binding VibeCoderContribution - Lifecycle hooks in singleton scope
 * @binding VibeCoderCommandContribution - Command registration in singleton scope
 * @binding VibeCoderMenuContribution - Menu items in singleton scope
 * @binding VibeCoderToolbarContribution - Toolbar items in singleton scope
 * @binding CommandPaletteWidget - Command palette widget
 * @binding CommandPaletteContribution - Command palette commands and keybindings
 * @binding WidgetFactory - Factory for creating widget instances
 *
 * @see {@link https://inversify.io/} - InversifyJS documentation
 */
export default new ContainerModule((bind, _unbind, isBound, rebind) => {
  // ============================================================================
  // Vibe Coder Widget
  // ============================================================================

  bind(VibeCoderWidget).toSelf();
  bind(FrontendApplicationContribution).toService(VibeCoderWidget);

  // Bind Widget Factory
  bind(WidgetFactory).toDynamicValue(ctx => ({
    id: VibeCoderWidget.ID,
    createWidget: () => ctx.container.get<VibeCoderWidget>(VibeCoderWidget),
  }));

  // ============================================================================
  // Vibe Coder Contributions
  // ============================================================================

  bind(VibeCoderContribution).toSelf().inSingletonScope();
  bind(FrontendApplicationContribution).toService(VibeCoderContribution);

  bind(VibeCoderCommandContribution).toSelf().inSingletonScope();
  bind(CommandContribution).toService(VibeCoderCommandContribution);

  bind(VibeCoderMenuContribution).toSelf().inSingletonScope();
  bind(MenuContribution).toService(VibeCoderMenuContribution);

  bind(VibeCoderToolbarContribution).toSelf().inSingletonScope();
  bind(TabBarToolbarContribution).toService(VibeCoderToolbarContribution);

  // ============================================================================
  // Command Palette
  // ============================================================================

  bind(CommandPaletteWidget).toSelf().inSingletonScope();
  bind(FrontendApplicationContribution).toService(CommandPaletteWidget);

  bind(CommandPaletteContribution).toSelf().inSingletonScope();
  bind(FrontendApplicationContribution).toService(CommandPaletteContribution);
  bind(CommandContribution).toService(CommandPaletteContribution);

  // ============================================================================
  // Contribution Providers
  // ============================================================================

  bindContributionProvider(bind, CommandContribution);
  bindContributionProvider(bind, MenuContribution);
  bindContributionProvider(bind, FrontendApplicationContribution);
  bindContributionProvider(bind, TabBarToolbarContribution);
});
