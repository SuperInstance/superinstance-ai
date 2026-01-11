/**
 * si-creator-mode - Frontend Module
 *
 * Theia frontend module for the Creator Mode extension.
 * Registers the widget, services, and integrates with the view system.
 */

import { ContainerModule } from '@theia/core/shared/inversify';
import {
  AbstractViewContribution,
  FrontendApplicationContribution,
  WidgetFactory,
} from '@theia/core/lib/browser';
import { CommandRegistry } from '@theia/core/lib/common/command';
import { CreatorModeWidget } from './CreatorModeWidget';
import { CreatorModeContribution } from './CreatorModeContribution';
import { CreatorLayoutService } from './creator-layout-service';

// ============================================================================
// Export Default Module
// ============================================================================

export default new ContainerModule((bind) => {
  // Bind the layout service
  bind(CreatorLayoutService).toSelf().inSingletonScope();

  // Bind the main widget
  bind(CreatorModeWidget).toSelf();

  // Bind widget factory
  bind(WidgetFactory).toDynamicValue((ctx) => ({
    id: CreatorModeWidget.ID,
    createWidget: () => ctx.container.get(CreatorModeWidget),
  })).inSingletonScope();

  // Bind the view contribution
  bind(CreatorModeContribution).toSelf().inSingletonScope();
  bind(FrontendApplicationContribution).toService(CreatorModeContribution);
});
