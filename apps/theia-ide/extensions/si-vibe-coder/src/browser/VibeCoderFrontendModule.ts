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
 *
 * @module VibeCoderFrontendModule
 */

import { ContainerModule, Container } from 'inversify';
import { WidgetFactory } from '@theia/core/lib/browser/widget-manager';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application';
import { CommandContribution, MenuContribution } from '@theia/core/lib/common';
import { TabBarToolbarContribution } from '@theia/core/lib/browser/shell/tab-bar-toolbar';
import { bindContributionProvider } from '@theia/core/lib/common/contribution-provider';

import { VibeCoderWidget } from './VibeCoderWidget';
import { VibeCoderContribution } from './VibeCoderContribution';
import { VibeCoderCommandContribution } from './VibeCoderCommandContribution';
import { VibeCoderMenuContribution } from './VibeCoderMenuContribution';
import { VibeCoderToolbarContribution } from './VibeCoderToolbarContribution';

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
 * @binding WidgetFactory - Factory for creating widget instances
 *
 * @see {@link https://inversify.io/} - InversifyJS documentation
 */
export default new ContainerModule((bind, _unbind, isBound, rebind) => {
  // Bind Widget
  bind(VibeCoderWidget).toSelf();
  bind(FrontendApplicationContribution).toService(VibeCoderWidget);

  // Bind Frontend Contribution
  bind(VibeCoderContribution).toSelf().inSingletonScope();
  bind(FrontendApplicationContribution).toService(VibeCoderContribution);

  // Bind Command Contribution
  bind(VibeCoderCommandContribution).toSelf().inSingletonScope();
  bind(CommandContribution).toService(VibeCoderCommandContribution);

  // Bind Menu Contribution
  bind(VibeCoderMenuContribution).toSelf().inSingletonScope();
  bind(MenuContribution).toService(VibeCoderMenuContribution);

  // Bind Toolbar Contribution
  bind(VibeCoderToolbarContribution).toSelf().inSingletonScope();
  bind(TabBarToolbarContribution).toService(VibeCoderToolbarContribution);

  // Bind Widget Factory
  bind(WidgetFactory).toDynamicValue(ctx => ({
    id: VibeCoderWidget.ID,
    createWidget: () => ctx.container.get<VibeCoderWidget>(VibeCoderWidget),
  }));

  // Bind contribution providers
  bindContributionProvider(bind, CommandContribution);
  bindContributionProvider(bind, MenuContribution);
  bindContributionProvider(bind, FrontendApplicationContribution);
  bindContributionProvider(bind, TabBarToolbarContribution);
});
