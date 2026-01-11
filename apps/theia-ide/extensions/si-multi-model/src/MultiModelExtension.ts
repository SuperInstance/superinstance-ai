/**
 * MultiModelExtension - Main extension entry point
 *
 * This file serves as the primary entry point for the si-multi-model extension,
 * registering commands, widgets, and services for Theia IDE.
 */

import { CommandContribution, CommandRegistry, MenuContribution, MenuModelRegistry } from '@theia/core/lib/common';
import { WidgetFactory } from '@theia/core/lib/browser/widget-manager';
import { FrontendApplicationContribution, FrontendApplication } from '@theia/core/lib/browser/frontend-application';
import { TabBarToolbarContribution, TabBarToolbarRegistry } from '@theia/core/lib/browser/shell/tab-bar-toolbar';
import { inject, injectable } from 'inversify';
import { Widget } from '@theia/core/lib/browser';
import { Message } from '@theia/core/lib/common/message';

import { ProviderId, ProviderConfig, RouterConfig } from '../common/ProviderTypes';
import { getProviderConfig } from '../common/ProviderRegistry';

/**
 * Multi-Model Router Widget
 */
@injectable()
export class MultiModelWidget extends Widget {
  static readonly ID = 'si-multi-model:widget';
  static readonly LABEL = 'Multi-Model Router';

  protected currentView: 'providers' | 'fallback' | 'cost' | 'latency' | 'usage' | 'playground' | 'health' = 'providers';

  constructor() {
    super();
    this.id = MultiModelWidget.ID;
    this.title.label = MultiModelWidget.LABEL;
    this.title.iconClass = 'fa fa-network-wired';
    this.update();
  }

  protected override onActivateRequest(msg: Message): void {
    super.onActivateRequest(msg);
    this.render();
  }

  protected override onUpdateRequest(msg: Message): void {
    super.onUpdateRequest(msg);
    this.render();
  }

  setView(view: typeof this.currentView): void {
    this.currentView = view;
    this.update();
  }

  protected render(): void {
    const container = this.node;
    container.innerHTML = '';

    const wrapper = document.createElement('div');
    wrapper.className = 'si-multi-model-container';

    // View tabs
    const tabs = document.createElement('div');
    tabs.className = 'view-tabs';

    const views = [
      { id: 'providers', label: 'Providers', icon: 'fa-server' },
      { id: 'fallback', label: 'Fallback', icon: 'fa-random' },
      { id: 'cost', label: 'Cost', icon: 'fa-dollar-sign' },
      { id: 'latency', label: 'Latency', icon: 'fa-tachometer-alt' },
      { id: 'usage', label: 'Usage', icon: 'fa-chart-bar' },
      { id: 'playground', label: 'Playground', icon: 'fa-flask' },
      { id: 'health', label: 'Health', icon: 'fa-heartbeat' },
    ] as const;

    views.forEach(view => {
      const tab = document.createElement('button');
      tab.className = `view-tab ${this.currentView === view.id ? 'active' : ''}`;
      tab.innerHTML = `<i class="fa ${view.icon}"></i> ${view.label}`;
      tab.onclick = () => this.setView(view.id as any);
      tabs.appendChild(tab);
    });

    wrapper.appendChild(tabs);

    // Content area
    const content = document.createElement('div');
    content.className = 'view-content';

    const loadingHtml = `
      <div class="loading-container">
        <div class="spinner"></div>
        <p>Loading ${views.find(v => v.id === this.currentView)?.label || 'view'}...</p>
        <p class="hint">The ${views.find(v => v.id === this.currentView)?.label || ''} component is loading dynamically.</p>
      </div>
    `;

    content.innerHTML = loadingHtml;
    wrapper.appendChild(content);
    container.appendChild(wrapper);

    // Dynamically load the view component
    this.loadViewComponent();
  }

  protected async loadViewComponent(): Promise<void> {
    try {
      // In a real implementation, we would dynamically import and render the React component
      // For now, we'll update the UI with a message
      const content = this.node.querySelector('.view-content');
      if (content) {
        content.innerHTML = `
          <div class="component-placeholder">
            <h3>${this.currentView.charAt(0).toUpperCase() + this.currentView.slice(1)} View</h3>
            <p>This view would render the ${this.currentView} React component here.</p>
            <p class="hint">The component is available in the source but requires React integration setup.</p>
          </div>
        `;
      }
    } catch (error) {
      console.error('Failed to load view component:', error);
    }
  }

  /**
   * Get current router configuration
   */
  async getConfig(): Promise<RouterConfig | null> {
    try {
      const stored = localStorage.getItem('si-router-config');
      if (stored) {
        return JSON.parse(stored) as RouterConfig;
      }
    } catch (error) {
      console.error('Failed to load config:', error);
    }
    return null;
  }

  /**
   * Save router configuration
   */
  async saveConfig(config: RouterConfig): Promise<void> {
    try {
      localStorage.setItem('si-router-config', JSON.stringify(config));
    } catch (error) {
      console.error('Failed to save config:', error);
      throw error;
    }
  }

  /**
   * Get provider configurations
   */
  getProviders(): Record<ProviderId, Omit<ProviderConfig, 'apiKey'>> {
    return getProviderConfig as any;
  }
}

/**
 * Frontend Application Contribution
 */
@injectable()
export class MultiModelFrontendContribution implements FrontendApplicationContribution {

  @inject(WidgetFactory)
  protected readonly widgetFactory: WidgetFactory;

  async initializeLayout(app: FrontendApplication): Promise<void> {
    // Auto-open the widget on first load if configured
    const openOnStart = localStorage.getItem('si-multi-model-auto-open') === 'true';
    if (openOnStart) {
      await this.openView();
    }
  }

  async openView(): Promise<void> {
    await this.widgetFactory.tryGetWidget(MultiModelWidget.ID);
  }
}

/**
 * Command Contribution
 */
@injectable()
export class MultiModelCommandContribution implements CommandContribution {

  registerCommands(registry: CommandRegistry): void {
    registry.registerCommand({
      id: 'si-multi-model.open',
      label: 'Open Multi-Model Router',
      iconClass: 'fa fa-network-wired',
    }, {
      execute: async () => {
        // Command execution handled by the frontend contribution
        console.log('Opening Multi-Model Router...');
      }
    });

    registry.registerCommand({
      id: 'si-multi-model.providers',
      label: 'Configure AI Providers',
      iconClass: 'fa fa-server',
    }, {
      execute: () => {
        localStorage.setItem('si-multi-model-default-view', 'providers');
        registry.executeCommand('si-multi-model.open');
      }
    });

    registry.registerCommand({
      id: 'si-multi-model.fallback',
      label: 'Configure Fallback Chains',
      iconClass: 'fa fa-random',
    }, {
      execute: () => {
        localStorage.setItem('si-multi-model-default-view', 'fallback');
        registry.executeCommand('si-multi-model.open');
      }
    });

    registry.registerCommand({
      id: 'si-multi-model.cost',
      label: 'View Cost Comparison',
      iconClass: 'fa fa-dollar-sign',
    }, {
      execute: () => {
        localStorage.setItem('si-multi-model-default-view', 'cost');
        registry.executeCommand('si-multi-model.open');
      }
    });

    registry.registerCommand({
      id: 'si-multi-model.health',
      label: 'Check Provider Health',
      iconClass: 'fa fa-heartbeat',
    }, {
      execute: () => {
        localStorage.setItem('si-multi-model-default-view', 'health');
        registry.executeCommand('si-multi-model.open');
      }
    });

    registry.registerCommand({
      id: 'si-multi-model.playground',
      label: 'Open Model Playground',
      iconClass: 'fa fa-flask',
    }, {
      execute: () => {
        localStorage.setItem('si-multi-model-default-view', 'playground');
        registry.executeCommand('si-multi-model.open');
      }
    });
  }
}

/**
 * Menu Contribution
 */
@injectable()
export class MultiModelMenuContribution implements MenuContribution {

  registerMenus(menus: MenuModelRegistry): void {
    menus.registerMenuAction(commonMenus.VIEW_MAIN, {
      commandId: 'si-multi-model.open',
      label: 'Multi-Model Router',
      order: '5',
    });

    menus.registerMenuAction(SI_TOOLS_MENU, {
      commandId: 'si-multi-model.providers',
      label: 'Configure AI Providers',
      order: '1',
    });

    menus.registerMenuAction(SI_TOOLS_MENU, {
      commandId: 'si-multi-model.fallback',
      label: 'Configure Fallback Chains',
      order: '2',
    });

    menus.registerMenuAction(SI_TOOLS_MENU, {
      commandId: 'si-multi-model.cost',
      label: 'View Cost Comparison',
      order: '3',
    });

    menus.registerMenuAction(SI_TOOLS_MENU, {
      commandId: 'si-multi-model.health',
      label: 'Check Provider Health',
      order: '4',
    });

    menus.registerMenuAction(SI_TOOLS_MENU, {
      commandId: 'si-multi-model.playground',
      label: 'Open Model Playground',
      order: '5',
    });
  }
}

/**
 * Tab Bar Toolbar Contribution
 */
@injectable()
export class MultiModelToolbarContribution implements TabBarToolbarContribution {

  registerToolbarItems(registry: TabBarToolbarRegistry): void {
    registry.registerItem({
      id: 'si-multi-model.providers',
      command: 'si-multi-model.providers',
      tooltip: 'Configure AI Providers',
      iconClass: 'fa fa-server',
      priority: 1,
    });

    registry.registerItem({
      id: 'si-multi-model.fallback',
      command: 'si-multi-model.fallback',
      tooltip: 'Configure Fallback Chains',
      iconClass: 'fa fa-random',
      priority: 2,
    });

    registry.registerItem({
      id: 'si-multi-model.cost',
      command: 'si-multi-model.cost',
      tooltip: 'View Cost Comparison',
      iconClass: 'fa fa-dollar-sign',
      priority: 3,
    });

    registry.registerItem({
      id: 'si-multi-model.health',
      command: 'si-multi-model.health',
      tooltip: 'Check Provider Health',
      iconClass: 'fa fa-heartbeat',
      priority: 4,
    });

    registry.registerItem({
      id: 'si-multi-model.refresh',
      command: 'si-multi-model.refresh',
      tooltip: 'Refresh',
      iconClass: 'fa fa-refresh',
      priority: 5,
    });
  }
}

// Menu path constants
export const SI_MENU_PATH = ['si-tools'];
export const SI_TOOLS_MENU = {
  id: 'si-tools-menu',
  label: 'SuperInstance Tools',
};

// Re-export common menus for convenience
import { commonMenus } from '@theia/core/lib/browser/common-frontend-contribution';
