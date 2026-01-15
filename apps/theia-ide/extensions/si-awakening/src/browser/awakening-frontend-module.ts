/**
 * Awakening Extension - Frontend Module
 *
 * Integrates the Creative Awakening System into Theia IDE
 */

import { ContainerModule, interfaces } from 'inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application';
import { WidgetFactory } from '@theia/core/lib/browser/widget-manager';
import { CommandContribution, CommandRegistry, MenuContribution, MenuModelRegistry } from '@theia/core/lib/common';
import { KeybindingContribution, KeybindingRegistry } from '@theia/core/lib/browser/keybinding';
import {
  AwakeningWidget,
  AwakeningContribution,
  AwakeningCommands,
  AwakeningMenus
} from './awakening-widget';

export default new ContainerModule((bind: interfaces.Bind, unbind: interfaces.Unbind) => {
  // Bind Awakening Widget
  bind(AwakeningWidget).toSelf();
  bind(WidgetFactory).toDynamicValue(ctx => ({
    id: AwakeningWidget.ID,
    createWidget: () => ctx.container.get<AwakeningWidget>(AwakeningWidget),
  }));

  // Bind Frontend Contributions
  bind(AwakeningContribution).toSelf().inSingletonScope();
  bind(FrontendApplicationContribution).toService(AwakeningContribution);

  // Command Contributions
  bind(CommandContribution).toService(AwakeningContribution);
  bind(MenuContribution).toService(AwakeningContribution);
  bind(KeybindingContribution).toService(AwakeningContribution);
});
