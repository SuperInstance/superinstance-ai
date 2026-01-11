/**
 * si-agent-director - Frontend Module
 *
 * Theia frontend module for the Agent Director extension.
 * Registers the widget, commands, and integrates with the view system.
 */

import { ContainerModule } from '@theia/core/shared/inversify';
import {
  AbstractViewContribution,
  FrontendApplicationContribution,
  FrontendApplication,
  WidgetFactory,
} from '@theia/core/lib/browser';
import { CommandRegistry } from '@theia/core/lib/common/command';
import { AgentCanvasWidget } from './AgentCanvas';
import { AgentDirectorContribution } from './AgentDirectorContribution';

// ============================================================================
// Export Default Module
// ============================================================================

export default new ContainerModule((bind) => {
  // Bind the main widget
  bind(AgentCanvasWidget).toSelf();

  // Bind widget factory
  bind(WidgetFactory).toDynamicValue((ctx) => ({
    id: AgentCanvasWidget.ID,
    createWidget: () => ctx.container.get(AgentCanvasWidget),
  })).inSingletonScope();

  // Bind the view contribution
  bind(AgentDirectorContribution).toSelf().inSingletonScope();
  bind(FrontendApplicationContribution).toService(AgentDirectorContribution);
});
