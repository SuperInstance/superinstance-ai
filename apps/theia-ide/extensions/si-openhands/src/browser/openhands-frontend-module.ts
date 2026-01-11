/**
 * OpenHands Frontend Module
 *
 * Frontend contributions for the OpenHands extension including
 * widgets, commands, menus, and services.
 */

import { ContainerModule, Container } from 'inversify';
import { WidgetFactory } from '@theia/core/lib/browser/widget-manager';
import { FrontendApplicationContribution, FrontendApplication } from '@theia/core/lib/browser/frontend-application';
import { CommandContribution, CommandRegistry, MenuContribution, MenuModelRegistry } from '@theia/core/lib/common';
import { TabBarToolbarContribution, TabBarToolbarRegistry } from '@theia/core/lib/browser/shell/tab-bar-toolbar';
import { bindContributionProvider } from '@theia/core/lib/common/contribution-provider';

import { OpenHandsWidget } from './OpenHandsWidget';
import { OpenHandsFrontendContribution } from './OpenHandsFrontendContribution';
import { OpenHandsCommandContribution } from './OpenHandsCommandContribution';
import { OpenHandsMenuContribution } from './OpenHandsMenuContribution';
import { OpenHandsToolbarContribution } from './OpenHandsToolbarContribution';
import { OpenHandsClientService } from './OpenHandsClientService';

// ============================================================================
// Frontend Module
// ============================================================================

export default new ContainerModule((bind, _unbind, isBound, rebind) => {
  // Bind Widget
  bind(OpenHandsWidget).toSelf();
  bind(FrontendApplicationContribution).toService(OpenHandsWidget);

  // Bind Frontend Contribution
  bind(OpenHandsFrontendContribution).toSelf().inSingletonScope();
  bind(FrontendApplicationContribution).toService(OpenHandsFrontendContribution);

  // Bind Client Service
  bind(OpenHandsClientService).toSelf().inSingletonScope();

  // Bind Command Contribution
  bind(OpenHandsCommandContribution).toSelf().inSingletonScope();
  bind(CommandContribution).toService(OpenHandsCommandContribution);

  // Bind Menu Contribution
  bind(OpenHandsMenuContribution).toSelf().inSingletonScope();
  bind(MenuContribution).toService(OpenHandsMenuContribution);

  // Bind Toolbar Contribution
  bind(OpenHandsToolbarContribution).toSelf().inSingletonScope();
  bind(TabBarToolbarContribution).toService(OpenHandsToolbarContribution);

  // Bind Widget Factory
  bind(WidgetFactory).toDynamicValue(ctx => ({
    id: OpenHandsWidget.ID,
    createWidget: () => ctx.container.get<OpenHandsWidget>(OpenHandsWidget),
  }));

  // Bind contribution providers
  bindContributionProvider(bind, CommandContribution);
  bindContributionProvider(bind, MenuContribution);
  bindContributionProvider(bind, FrontendApplicationContribution);
  bindContributionProvider(bind, TabBarToolbarContribution);
});
