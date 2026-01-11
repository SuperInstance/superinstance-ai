/**
 * si-asset-generator - Frontend Module
 *
 * Theia frontend module for the Asset Generator extension.
 * Registers the widget, commands, and integrates with the view system.
 */

import { ContainerModule } from '@theia/core/shared/inversify';
import {
  WidgetFactory,
  FrontendApplicationContribution,
} from '@theia/core/lib/browser';
import { AssetGeneratorWidget } from './AssetGeneratorWidget';
import { AssetGeneratorContribution } from './AssetGeneratorContribution';

export default new ContainerModule((bind) => {
  // Bind the main widget
  bind(AssetGeneratorWidget).toSelf();

  // Bind widget factory
  bind(WidgetFactory).toDynamicValue((ctx) => ({
    id: AssetGeneratorWidget.ID,
    createWidget: () => ctx.container.get(AssetGeneratorWidget),
  })).inSingletonScope();

  // Bind the view contribution
  bind(AssetGeneratorContribution).toSelf().inSingletonScope();
  bind(FrontendApplicationContribution).toService(AssetGeneratorContribution);
});
