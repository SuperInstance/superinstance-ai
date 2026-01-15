/**
 * SuperInstance.AI - Mu Spell-Coding System Widget
 *
 * Main widget for the spell-coding system that provides an intuitive interface
 * for casting spells, managing magical components, and visualizing the development process.
 */

import * as React from 'react';
import { injectable, inject } from '@theia/core';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { Widget } from '@theia/core/lib/browser/widgets/widget';
import { nls } from '@theia/core/lib/common/nls';

import { MuSpellsServices } from './mu-spells-services';
import { SpellCasterService } from './spell-caster-service';
import { ComponentWeavingService } from './component-weaving-service';
import { ArchitectureVisualizationService } from './architecture-visualization-service';
import { EnchantedDebuggingService } from './enchanted-debugging-service';
import { SpellTestingService } from './spell-testing-service';
import { ConcentrationService } from './concentration-service';
import { CollaborationService } from './collaboration-service';
import { MagicalMarketplaceService } from './magical-marketplace-service';

import { Spell, SpellCast, SpellResult, ComponentWeave, ArchitectureHologram } from '../common';

interface MuSpellsWidgetState {
  activeTab: 'overview' | 'spell-casting' | 'component-weaving' | 'architecture' | 'debugging' | 'testing' | 'concentration' | 'collaboration' | 'marketplace';
  manaLevel: number;
  activeSpells: SpellCast[];
  recentWeaves: ComponentWeave[];
  selectedComponent: string | null;
  systemStatus: 'active' | 'inactive' | 'error';
  notifications: WidgetNotification[];
}

interface WidgetNotification {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  timestamp: number;
  duration: number;
}

@injectable()
export class MuSpellsWidget extends ReactWidget {

  @inject(MuSpellsServices)
  protected readonly muServices: MuSpellsServices;

  @inject(SpellCasterService)
  protected readonly spellCaster: SpellCasterService;

  @inject(ComponentWeavingService)
  protected readonly componentWeaving: ComponentWeavingService;

  @inject(ArchitectureVisualizationService)
  protected readonly archViz: ArchitectureVisualizationService;

  @inject(EnchantedDebuggingService)
  protected readonly debugService: EnchantedDebuggingService;

  @inject(SpellTestingService)
  protected readonly testingService: SpellTestingService;

  @inject(ConcentrationService)
  protected readonly concentrationService: ConcentrationService;

  @inject(CollaborationService)
  protected readonly collaborationService: CollaborationService;

  @inject(MagicalMarketplaceService)
  protected readonly marketplaceService: MagicalMarketplaceService;

  protected state: MuSpellsWidgetState = {
    activeTab: 'overview',
    manaLevel: 100,
    activeSpells: [],
    recentWeaves: [],
    selectedComponent: null,
    systemStatus: 'active',
    notifications: []
  };

  private notificationTimeouts: Map<string, NodeJS.Timeout> = new Map();

  constructor() {
    super();
    this.id = 'mu-spells-widget';
    this.title = nls.localize('si-mu-spells/mu-spells', 'Mu Spell Coding');
    this.addClass('mu-spells-widget');
    this.init();
  }

  private async init(): Promise<void> {
    // Subscribe to spell casting events
    this.spellCaster.onSpellCast(cast => {
      this.handleSpellCast(cast);
    });

    // Subscribe to component weaving events
    this.componentWeaving.onComponentWeave(weave => {
      this.handleComponentWeave(weave);
    });

    // Subscribe to architecture visualization events
    this.archViz.onArchitectureUpdate(hologram => {
      this.handleArchitectureUpdate(hologram);
    });

    // Subscribe to notifications
    this.spellCaster.onNotification(notification => {
      this.addNotification(notification);
    });

    // Start mana regeneration
    this.startManaRegeneration();

    // Load initial data
    await this.loadInitialData();
  }

  private async loadInitialData(): Promise<void> {
    try {
      // Load available spells
      const spells = await this.spellCaster.getAvailableSpells();

      // Load recent weaves
      const weaves = await this.componentWeaving.getRecentWeaves();

      // Load system status
      const status = await this.muServices.getSystemStatus();

      this.setState({
        ...this.state,
        systemStatus: status
      });
    } catch (error) {
      console.error('Failed to load initial data:', error);
      this.addNotification({
        id: `init-error-${Date.now()}`,
        type: 'error',
        message: 'Failed to initialize spell system',
        timestamp: Date.now(),
        duration: 5000
      });
    }
  }

  private startManaRegeneration(): void {
    setInterval(() => {
      this.setState(prev => ({
        ...prev,
        manaLevel: Math.min(100, prev.manaLevel + 1)
      }));
    }, 2000); // Regenerate 1 mana every 2 seconds
  }

  private handleSpellCast(cast: SpellCast): void {
    this.setState(prev => ({
      ...prev,
      activeSpells: [...prev.activeSpells, cast].slice(-10) // Keep last 10 casts
    }));

    // Show notification for successful spell cast
    if (cast.success) {
      this.addNotification({
        id: `spell-cast-${cast.timestamp}`,
        type: 'success',
        message: `Successfully cast ${cast.spell.name}!`,
        timestamp: cast.timestamp,
        duration: 3000
      });
    }
  }

  private handleComponentWeave(weave: ComponentWeave): void {
    this.setState(prev => ({
      ...prev,
      recentWeaves: [...prev.recentWeaves, weave].slice(-5) // Keep last 5 weaves
    }));

    this.addNotification({
      id: `weave-${weave.id}`,
      type: 'info',
      message: `Component weave completed: ${weave.sourceComponent} → ${weave.targetComponent}`,
      timestamp: Date.now(),
      duration: 3000
    });
  }

  private handleArchitectureUpdate(hologram: ArchitectureHologram): void {
    // Handle architecture visualization updates
    this.forceUpdate();
  }

  private addNotification(notification: WidgetNotification): void {
    this.setState(prev => ({
      ...prev,
      notifications: [...prev.notifications, notification]
    }));

    // Set up auto-dismiss
    const timeout = setTimeout(() => {
      this.removeNotification(notification.id);
    }, notification.duration);

    this.notificationTimeouts.set(notification.id, timeout);
  }

  private removeNotification(id: string): void {
    this.setState(prev => ({
      ...prev,
      notifications: prev.notifications.filter(n => n.id !== id)
    }));

    const timeout = this.notificationTimeouts.get(id);
    if (timeout) {
      clearTimeout(timeout);
      this.notificationTimeouts.delete(id);
    }
  }

  private handleTabChange(tab: MuSpellsWidgetState['activeTab']): void {
    this.setState({ ...this.state, activeTab: tab });
  }

  private handleCastSpell(spellId: string): void {
    this.spellCaster.castSpell(spellId);
  }

  private handleStartConcentration(): void {
    this.concentrationService.startConcentration();
  }

  private handleStopConcentration(): void {
    this.concentrationService.stopConcentration();
  }

  private handleJoinCollaboration(sessionId: string): void {
    this.collaborationService.joinSession(sessionId);
  }

  protected render(): React.ReactNode {
    return (
      <div className="mu-spells-widget-container">
        <div className="mu-spells-header">
          <div className="mu-spells-logo">
            <span className="mu-logo-text">✨</span>
            <h1>Mu Spell Coding</h1>
          </div>

          <div className="mu-spells-stats">
            <div className="mana-bar">
              <div className="mana-fill" style={{ width: `${this.state.manaLevel}%` }} />
              <span className="mana-text">{this.state.manaLevel}% Mana</span>
            </div>

            <div className={`system-status ${this.state.systemStatus}`}>
              {this.state.systemStatus === 'active' ? '🟢 Active' :
               this.state.systemStatus === 'inactive' ? '🟡 Inactive' : '🔴 Error'}
            </div>
          </div>
        </div>

        <div className="mu-spells-tabs">
          {this.renderTab('overview', 'Overview', '🏠')}
          {this.renderTab('spell-casting', 'Spell Casting', '🎯')}
          {this.renderTab('component-weaving', 'Component Weaving', '🧵')}
          {this.renderTab('architecture', 'Architecture', '🏗️')}
          {this.renderTab('debugging', 'Debugging', '🔮')}
          {this.renderTab('testing', 'Testing', '🧪')}
          {this.renderTab('concentration', 'Concentration', '🧘')}
          {this.renderTab('collaboration', 'Collaboration', '🤝')}
          {this.renderTab('marketplace', 'Marketplace', '🏪')}
        </div>

        <div className="mu-spells-content">
          {this.renderActiveTab()}
        </div>

        <div className="mu-spells-notifications">
          {this.state.notifications.map(notification => (
            <div
              key={notification.id}
              className={`mu-notification mu-notification-${notification.type}`}
            >
              <span className="notification-message">{notification.message}</span>
              <button
                className="notification-close"
                onClick={() => this.removeNotification(notification.id)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  private renderTab(id: string, label: string, icon: string): React.ReactNode {
    const isActive = this.state.activeTab === id;
    return (
      <button
        className={`mu-tab ${isActive ? 'active' : ''}`}
        onClick={() => this.handleTabChange(id as MuSpellsWidgetState['activeTab'])}
      >
        <span className="tab-icon">{icon}</span>
        <span className="tab-label">{label}</span>
      </button>
    );
  }

  private renderActiveTab(): React.ReactNode {
    switch (this.state.activeTab) {
      case 'overview':
        return this.renderOverviewTab();
      case 'spell-casting':
        return this.renderSpellCastingTab();
      case 'component-weaving':
        return this.renderComponentWeavingTab();
      case 'architecture':
        return this.renderArchitectureTab();
      case 'debugging':
        return this.renderDebuggingTab();
      case 'testing':
        return this.renderTestingTab();
      case 'concentration':
        return this.renderConcentrationTab();
      case 'collaboration':
        return this.renderCollaborationTab();
      case 'marketplace':
        return this.renderMarketplaceTab();
      default:
        return this.renderOverviewTab();
    }
  }

  private renderOverviewTab(): React.ReactNode {
    return (
      <div className="mu-overview-tab">
        <div className="overview-welcome">
          <h2>Welcome to Mu Spell Coding</h2>
          <p>✨ Magic is not just illusion - it's making the impossible feel obvious and natural.</p>
        </div>

        <div className="overview-stats">
          <div className="stat-card">
            <h3>Active Spells</h3>
            <div className="stat-value">{this.state.activeSpells.length}</div>
          </div>

          <div className="stat-card">
            <h3>Recent Weaves</h3>
            <div className="stat-value">{this.state.recentWeaves.length}</div>
          </div>

          <div className="stat-card">
            <h3>Mana Level</h3>
            <div className="stat-value">{this.state.manaLevel}%</div>
          </div>
        </div>

        <div className="overview-actions">
          <button
            className="action-button primary"
            onClick={() => this.handleTabChange('spell-casting')}
          >
            Cast Your First Spell
          </button>

          <button
            className="action-button secondary"
            onClick={() => this.handleTabChange('concentration')}
          >
            Enter Concentration Mode
          </button>
        </div>
      </div>
    );
  }

  private renderSpellCastingTab(): React.ReactNode {
    return (
      <div className="mu-spell-casting-tab">
        <h2>Spell Casting</h2>

        <div className="spell-categories">
          <div className="spell-category">
            <h3>Component Manipulation</h3>
            <div className="spells-grid">
              <button
                className="spell-card"
                onClick={() => this.handleCastSpell('component-weave')}
              >
                <span className="spell-icon">🧵</span>
                <h4>Component Weave</h4>
                <p>Hot-swap components visually</p>
              </button>

              <button
                className="spell-card"
                onClick={() => this.handleCastSpell('component-summon')}
              >
                <span className="spell-icon">✨</span>
                <h4>Component Summon</h4>
                <p>Bring components into existence</p>
              </button>
            </div>
          </div>

          <div className="spell-category">
            <h3>Code Enhancement</h3>
            <div className="spells-grid">
              <button
                className="spell-card"
                onClick={() => this.handleCastSpell('enchant-code')}
              >
                <span className="spell-icon">🎭</span>
                <h4>Enchant Code</h4>
                <p>Add magical properties to code</p>
              </button>

              <button
                className="spell-card"
                onClick={() => this.handleCastSpell('fortify-code')}
              >
                <span className="spell-icon">🛡️</span>
                <h4>Fortify Code</h4>
                <p>Strengthen code against errors</p>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  private renderComponentWeavingTab(): React.ReactNode {
    return (
      <div className="mu-component-weaving-tab">
        <h2>Component Weaving</h2>
        <p>Visually weave components together with magical hot-swapping</p>

        <div className="weaving-workspace">
          <div className="weaving-controls">
            <button className="weave-button">Create New Weave</button>
            <button className="weave-button">Load Template</button>
            <button className="weave-button">Save Weave</button>
          </div>

          <div className="weaving-canvas">
            <div className="component-drag-drop">
              <p>Drag components here to start weaving</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  private renderArchitectureTab(): React.ReactNode {
    return (
      <div className="mu-architecture-tab">
        <h2>Architecture Visualization</h2>
        <p>View your system as magical holograms</p>

        <div className="architecture-viewer">
          <div className="viewer-controls">
            <button>Reset View</button>
            <button>Toggle Labels</button>
            <button>3D Mode</button>
          </div>

          <div className="hologram-display">
            <div className="hologram-placeholder">
              <span>🏗️ Architecture Hologram</span>
              <p>Components and connections will appear here</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  private renderDebuggingTab(): React.ReactNode {
    return (
      <div className="mu-debugging-tab">
        <h2>Enchanted Debugging</h2>
        <p>Debug with magical error messages and solutions</p>

        <div className="debugging-interface">
          <div className="debug-console">
            <div className="console-header">
              <h3>Magical Console</h3>
              <button>Clear</button>
            </div>

            <div className="console-output">
              <div className="console-message">
                <span className="message-type">INFO</span>
                <span className="message-text">Enchanted debugger ready</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  private renderTestingTab(): React.ReactNode {
    return (
      <div className="mu-testing-tab">
        <h2>Spell-Based Testing</h2>
        <p>Validate your code with magical spells</p>

        <div className="testing-workspace">
          <div className="test-controls">
            <button>Run All Tests</button>
            <button>Run Selected</button>
            <button>Create Test Spell</button>
          </div>

          <div className="test-results">
            <div className="test-result">
              <span className="result-status">✅ PASS</span>
              <span className="result-name">Component Weave Test</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  private renderConcentrationTab(): React.ReactNode {
    return (
      <div className="mu-concentration-tab">
        <h2>Concentration Mode</h2>
        <p>Enter a deep focus state for magical development</p>

        <div className="concentration-interface">
          <div className="concentration-controls">
            {this.concentrationService.isConcentrating ? (
              <button
                className="concentration-button active"
                onClick={this.handleStopConcentration}
              >
                Exit Concentration
              </button>
            ) : (
              <button
                className="concentration-button"
                onClick={this.handleStartConcentration}
              >
                Enter Concentration
              </button>
            )}
          </div>

          <div className="concentration-effects">
            <div className="concentration-aura">
              <div className="aura-pulse"></div>
              <div className="aura-text">
                {this.concentrationService.isConcentrating ? 'Concentrating...' : 'Ready to focus'}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  private renderCollaborationTab(): React.ReactNode {
    return (
      <div className="mu-collaboration-tab">
        <h2>Collaboration Charms</h2>
        <p>Team spell-coding with magical synchronization</p>

        <div className="collaboration-interface">
          <div className="collaboration-sessions">
            <div className="session-card">
              <h3>Global Spell Coven</h3>
              <p>5 developers active</p>
              <button onClick={() => this.handleJoinCollaboration('global-coven')}>
                Join Session
              </button>
            </div>

            <div className="session-card">
              <h3>Team Weaving Circle</h3>
              <p>3 developers active</p>
              <button onClick={() => this.handleJoinCollaboration('team-circle')}>
                Join Session
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  private renderMarketplaceTab(): React.ReactNode {
    return (
      <div className="mu-marketplace-tab">
        <h2>Magical Marketplace</h2>
        <p>Discover and share enchanted spells</p>

        <div className="marketplace-interface">
          <div className="marketplace-search">
            <input
              type="text"
              placeholder="Search for spells..."
            />
            <button>Search</button>
          </div>

          <div className="marketplace-grid">
            <div className="marketplace-item">
              <div className="item-icon">🔮</div>
              <h3>Magic Missile Pattern</h3>
              <p>High-precision debugging spell</p>
              <div className="item-footer">
                <span className="item-price">50 mana</span>
                <button>Learn</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  dispose(): void {
    // Clear all timeouts
    this.notificationTimeouts.forEach(timeout => clearTimeout(timeout));
    this.notificationTimeouts.clear();

    super.dispose();
  }
}