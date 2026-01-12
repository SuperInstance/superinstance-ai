/**
 * Frontend module for Hypergraph Visualization extension.
 *
 * Registers the widget and contributes to the Theia shell.
 */

import { ContainerModule } from 'inversify';
import { WidgetFactory } from '@theia/core/lib/browser/widget-manager';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application';
import { CommonFrontendContribution } from '@theia/core/lib/browser/common-frontend-contribution';

import { HypergraphVizWidget } from './HypergraphVizComponent';
import { styles } from './HypergraphVizComponent';

export default new ContainerModule((bind, _unbind, isBound, rebind) => {
    // Inject styles
    const styleElement = document.createElement('style');
    styleElement.textContent = styles;
    document.head.appendChild(styleElement);

    // Bind the widget
    bind(HypergraphVizWidget).toSelf();

    // Bind as a frontend contribution to register the widget
    bind(SiHypergraphVizFrontendContribution).toSelf().inSingletonScope();
    bind(FrontendApplicationContribution).toService(SiHypergraphVizFrontendContribution);
});

/**
 * Frontend contribution for the Hypergraph Visualization extension
 */
class SiHypergraphVizFrontendContribution extends CommonFrontendContribution {
    constructor() {
        super({
            widgetId: HypergraphVizWidget.ID,
            widgetName: HypergraphVizWidget.LABEL,
            defaultWidgetOptions: {
                area: 'right',
                rank: 500
            },
            toggleCommandId: 'siHypergraphViz:toggle',
            toggleKeybinding: 'ctrl+shift+h'
        });
    }

    protected readonly widgetFactory: WidgetFactory = {
        id: HypergraphVizWidget.ID,
        createWidget: () => this.container.get<HypergraphVizWidget>(HypergraphVizWidget)
    };
}
