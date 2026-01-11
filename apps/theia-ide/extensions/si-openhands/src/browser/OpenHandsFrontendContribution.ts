/**
 * OpenHands Frontend Application Contribution
 *
 * Handles automatic opening of the OpenHands widget and
 * integrates with Theia's layout system.
 */

import { inject, injectable } from 'inversify';
import { FrontendApplicationContribution, FrontendApplication } from '@theia/core/lib/browser/frontend-application';
import { WidgetFactory } from '@theia/core/lib/browser/widget-manager';
import { PreferenceService } from '@theia/core/lib/browser/preferences';

import { OpenHandsWidget } from './OpenHandsWidget';

/**
 * Frontend contribution for OpenHands extension
 */
@injectable()
export class OpenHandsFrontendContribution implements FrontendApplicationContribution {

  @inject(WidgetFactory)
  protected readonly widgetFactory: WidgetFactory;

  @inject(PreferenceService)
  protected readonly preferenceService: PreferenceService;

  async initializeLayout(app: FrontendApplication): Promise<void> {
    // Auto-open the widget on first load if configured
    const openOnStart = await this.preferenceService.get('si-openhands.autoOpen', false);
    if (openOnStart) {
      await this.openView();
    }
  }

  async openView(): Promise<OpenHandsWidget | undefined> {
    try {
      const widget = await this.widgetFactory.tryGetWidget<OpenHandsWidget>(OpenHandsWidget.ID);
      if (widget) {
        widget.activate();
      }
      return widget;
    } catch (error) {
      console.error('[OpenHands] Failed to open widget:', error);
      return undefined;
    }
  }
}
