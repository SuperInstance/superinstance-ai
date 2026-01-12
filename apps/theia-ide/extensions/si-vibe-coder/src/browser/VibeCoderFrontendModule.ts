/**
 * Vibe Coder Frontend Module
 *
 * Frontend contributions for the Vibe Coder extension including
 * widgets, commands, menus, and services.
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
