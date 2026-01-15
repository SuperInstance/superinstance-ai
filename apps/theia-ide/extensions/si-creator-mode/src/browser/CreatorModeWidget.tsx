/**
 * si-creator-mode - Creator Mode Widget
 *
 * Main widget implementing the 3-column Creator Mode layout.
 * Provides progressive disclosure from beginner to advanced user.
 *
 * Layout:
 * - Left: OpenHands (Chat, Terminal, Files) - 25%
 * - Center: Editor (Markdown, Asset Generator, Node Graph) - 35%
 * - Right: Godot (Viewport, Scene Tree, Inspector) - 40%
 */

import * as React from 'react';
import { injectable, postConstruct, inject } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { MessageService } from '@theia/core';
import { CommandRegistry } from '@theia/core/lib/common/command';
import { CreatorLayoutService } from './creator-layout-service';
import {
  CreatorLayoutMode,
  EditorMode,
  PanelArea,
  LayoutChangeEvent,
  PanelResizeEvent,
  EditorModeChangeEvent,
} from '../common';
import { OpenHandsPanel } from './components/OpenHandsPanel';
import { EditorPanel } from './components/EditorPanel';
import { GodotPanel } from './components/GodotPanel';
import { XRPanel } from './components/XRPanel';
import { LayoutToolbar } from './components/LayoutToolbar';
import './style/creator-mode.css';

// ============================================================================
// Constants
// ============================================================================

const MIN_PANEL_WIDTH = 200;
const RESIZE_HANDLE_SIZE = 4;

// ============================================================================
// Main Creator Mode Widget
// ============================================================================

@injectable()
export class CreatorModeWidget extends ReactWidget {
  static readonly ID = 'si-creator-mode:main';
  static readonly LABEL = 'Creator Mode';

  @inject(MessageService)
  protected readonly messageService!: MessageService;

  @inject(CreatorLayoutService)
  protected readonly layoutService!: CreatorLayoutService;

  @inject(CommandRegistry)
  protected readonly commandRegistry!: CommandRegistry;

  // Local UI state
  private isResizing = false;
  private resizePanel: PanelArea | null = null;
  private resizeStartX = 0;
  private resizeStartSizes: { left: string; center: string; right: string } = {
    left: '25%',
    center: '35%',
    right: '40%',
  };

  // Subscription disposables
  private layoutModeChangeDisposable: { dispose: () => void } | null = null;
  private panelResizeDisposable: { dispose: () => void } | null = null;
  private editorModeChangeDisposable: { dispose: () => void } | null = null;

  @postConstruct()
  protected async init(): Promise<void> {
    this.id = CreatorModeWidget.ID;
    this.title.label = CreatorModeWidget.LABEL;
    this.title.caption = '3-Column Creator Mode for Agentic Coding';
    this.title.closable = true;
    this.title.iconClass = 'fa fa-th-large';
    this.addClass('si-creator-mode');
    this.update();

    // Subscribe to layout service events
    this.subscribeToEvents();

    // Show welcome message on first open
    this.messageService.info('Creator Mode activated. Use Ctrl+Shift+C to toggle.');
  }

  protected render(): React.ReactNode {
    const state = this.layoutService.getState();

    // Calculate panel styles
    const containerStyle: React.CSSProperties = {
      display: 'flex',
      flexDirection: 'row',
      height: '100%',
      width: '100%',
      overflow: 'hidden',
    };

    const leftPanelStyle: React.CSSProperties = this.getPanelStyle(state.panelSizes.left.width, state.panelVisibility.left);
    const centerPanelStyle: React.CSSProperties = this.getPanelStyle(state.panelSizes.center.width, state.panelVisibility.center);
    const rightPanelStyle: React.CSSProperties = this.getPanelStyle(state.panelSizes.right.width, state.panelVisibility.right);
    const xrPanelStyle: React.CSSProperties = this.getPanelStyle(state.panelSizes.right.width, state.panelVisibility.xr);

    return (
      <div className="si-creator-mode-container">
        <LayoutToolbar
          layoutMode={state.mode}
          editorMode={state.editorMode}
          onLayoutModeChange={(m) => this.handleLayoutModeChange(m)}
          onEditorModeChange={(m) => this.handleEditorModeChange(m)}
          onTogglePanel={(p) => this.handleTogglePanel(p)}
        />
        <div
          className="si-creator-mode-panels"
          style={containerStyle}
          onMouseMove={(e) => this.handleMouseMove(e)}
          onMouseUp={() => this.handleMouseUp()}
        >
          {/* Left Panel - OpenHands */}
          {this.renderResizeHandle('left', state.panelVisibility.left)}
          <div
            className="si-panel si-panel-left"
            style={leftPanelStyle}
            data-panel="left"
          >
            <OpenHandsPanel
              visible={state.panelVisibility.left}
              activeTab={state.openHandsPanel.activeTab}
              terminalVisible={state.openHandsPanel.terminalVisible}
              onTabChange={(tab) => this.layoutService.setOpenHandsActiveTab(tab)}
              onToggleTerminal={() => this.layoutService.toggleTerminal()}
            />
          </div>

          {/* Center Panel - Editor */}
          {this.renderResizeHandle('center', state.panelVisibility.center)}
          <div
            className="si-panel si-panel-center"
            style={centerPanelStyle}
            data-panel="center"
          >
            <EditorPanel
              visible={state.panelVisibility.center}
              mode={state.editorMode}
              onModeChange={(m) => this.layoutService.setEditorMode(m)}
            />
          </div>

          {/* Right Panel - Godot */}
          {this.renderResizeHandle('right', state.panelVisibility.right)}
          <div
            className="si-panel si-panel-right"
            style={rightPanelStyle}
            data-panel="right"
          >
            <GodotPanel
              visible={state.panelVisibility.right}
              sceneTreeVisible={state.godotPanel.sceneTreeVisible}
              inspectorVisible={state.godotPanel.inspectorVisible}
              viewportExpanded={state.godotPanel.viewportExpanded}
              onToggleSceneTree={() => this.layoutService.toggleSceneTree()}
              onToggleInspector={() => this.layoutService.toggleInspector()}
              onExpandViewport={() => this.layoutService.toggleGodotViewport()}
            />
          </div>

          {/* XR Panel - Spatial Computing */}
          {this.renderResizeHandle('xr', state.panelVisibility.xr)}
          <div
            className="si-panel si-panel-xr"
            style={xrPanelStyle}
            data-panel="xr"
          >
            <XRPanel
              visible={state.panelVisibility.xr}
              userId="current_user" // This would be passed from authentication
              onComponentSelected={(componentId) => this.handleXRComponentSelected(componentId)}
              onComponentModified={(componentId, changes) => this.handleXRComponentModified(componentId, changes)}
              onSceneManipulated={(manipulation) => this.handleXRSceneManipulated(manipulation)}
              onCollaborationAction={(action) => this.handleXRCollaborationAction(action)}
            />
          </div>
        </div>

        {/* Layout Mode Indicator */}
        {this.renderModeIndicator(state.mode)}
      </div>
    );
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  private getPanelStyle(width: string, visible: boolean): React.CSSProperties {
    return {
      flex: visible ? `${width} 1 0` : '0 0 0',
      minWidth: visible ? MIN_PANEL_WIDTH : 0,
      display: visible ? 'flex' : 'none',
      flexDirection: 'column',
      overflow: 'hidden',
      transition: 'flex 0.2s ease',
    };
  }

  private renderResizeHandle(panel: PanelArea, visible: boolean): React.ReactNode {
    if (!visible) return null;

    return (
      <div
        className={`si-resize-handle si-resize-handle-${panel}`}
        onMouseDown={(e) => this.handleMouseDown(e, panel)}
        style={{
          width: RESIZE_HANDLE_SIZE,
          cursor: 'col-resize',
          flex: '0 0 auto',
        }}
      />
    );
  }

  private renderModeIndicator(mode: CreatorLayoutMode): React.ReactNode {
    const modeInfo = {
      [CreatorLayoutMode.BEGINNER]: { label: 'Beginner', icon: 'fa-seedling', color: '#10b981' },
      [CreatorLayoutMode.INTERMEDIATE]: { label: 'Intermediate', icon: 'fa-layer-group', color: '#3b82f6' },
      [CreatorLayoutMode.ADVANCED]: { label: 'Creator Mode', icon: 'fa-rocket', color: '#f59e0b' },
    };

    const info = modeInfo[mode];

    return (
      <div className="si-mode-indicator" style={{ backgroundColor: info.color }}>
        <i className={`fa ${info.icon}`} />
        <span>{info.label}</span>
      </div>
    );
  }

  // ============================================================================
  // Event Handlers
  // ============================================================================

  private handleMouseDown(e: React.MouseEvent, panel: PanelArea): void {
    e.preventDefault();
    this.isResizing = true;
    this.resizePanel = panel;
    this.resizeStartX = e.clientX;
    this.resizeStartSizes = {
      left: this.layoutService.getPanelSize(PanelArea.LEFT),
      center: this.layoutService.getPanelSize(PanelArea.CENTER),
      right: this.layoutService.getPanelSize(PanelArea.RIGHT),
    };
  }

  private handleMouseMove(e: React.MouseEvent): void {
    if (!this.isResizing || !this.resizePanel) return;

    const container = this.node.querySelector('.si-creator-mode-panels') as HTMLElement;
    if (!container) return;

    const containerWidth = container.clientWidth;
    const deltaX = e.clientX - this.resizeStartX;
    const deltaPercent = (deltaX / containerWidth) * 100;

    // Calculate new sizes based on which panel is being resized
    if (this.resizePanel === PanelArea.LEFT) {
      const leftPercent = parseFloat(this.resizeStartSizes.left) + deltaPercent;
      const centerPercent = parseFloat(this.resizeStartSizes.center) - deltaPercent;

      if (leftPercent >= 15 && leftPercent <= 40 && centerPercent >= 15) {
        this.layoutService.setPanelSize(PanelArea.LEFT, `${leftPercent.toFixed(1)}%`);
        this.layoutService.setPanelSize(PanelArea.CENTER, `${centerPercent.toFixed(1)}%`);
      }
    } else if (this.resizePanel === PanelArea.CENTER) {
      const centerPercent = parseFloat(this.resizeStartSizes.center) + deltaPercent;
      const rightPercent = parseFloat(this.resizeStartSizes.right) - deltaPercent;

      if (centerPercent >= 15 && centerPercent <= 50 && rightPercent >= 20) {
        this.layoutService.setPanelSize(PanelArea.CENTER, `${centerPercent.toFixed(1)}%`);
        this.layoutService.setPanelSize(PanelArea.RIGHT, `${rightPercent.toFixed(1)}%`);
      }
    } else if (this.resizePanel === PanelArea.RIGHT) {
      const rightPercent = parseFloat(this.resizeStartSizes.right) - deltaPercent;
      const centerPercent = parseFloat(this.resizeStartSizes.center) + deltaPercent;

      if (rightPercent >= 20 && rightPercent <= 60 && centerPercent >= 15) {
        this.layoutService.setPanelSize(PanelArea.RIGHT, `${rightPercent.toFixed(1)}%`);
        this.layoutService.setPanelSize(PanelArea.CENTER, `${centerPercent.toFixed(1)}%`);
      }
    }
  }

  private handleMouseUp(): void {
    this.isResizing = false;
    this.resizePanel = null;
  }

  private handleLayoutModeChange(mode: CreatorLayoutMode): void {
    this.layoutService.setLayoutMode(mode);
    this.update();
  }

  private handleEditorModeChange(mode: EditorMode): void {
    this.layoutService.setEditorMode(mode);
    this.update();
  }

  private handleTogglePanel(panel: PanelArea): void {
    this.layoutService.togglePanel(panel);
    this.update();
  }

  // XR Event Handlers
  private handleXRComponentSelected(componentId: string): void {
    console.log('XR component selected:', componentId);
    this.messageService.info(`Selected spatial component: ${componentId}`);
  }

  private handleXRComponentModified(componentId: string, changes: any): void {
    console.log('XR component modified:', componentId, changes);
    this.messageService.info(`Modified spatial component: ${componentId}`);
  }

  private handleXRSceneManipulated(manipulation: any): void {
    console.log('XR scene manipulated:', manipulation);
    this.messageService.info('Spatial scene manipulated');
  }

  private handleXRCollaborationAction(action: any): void {
    console.log('XR collaboration action:', action);
    this.messageService.info(`Collaboration action: ${action.type}`);
  }

  // ============================================================================
  // Event Subscriptions
  // ============================================================================

  private subscribeToEvents(): void {
    // Layout mode changes
    this.layoutModeChangeDisposable = this.layoutService.onLayoutModeChange((e: LayoutChangeEvent) => {
      this.update();
      this.messageService.info(`Switched to ${e.newMode} mode`);
    });

    // Panel resize events
    this.panelResizeDisposable = this.layoutService.onPanelResize((e: PanelResizeEvent) => {
      this.update();
    });

    // Editor mode changes
    this.editorModeChangeDisposable = this.layoutService.onEditorModeChange((e: EditorModeChangeEvent) => {
      this.update();
    });
  }

  // ============================================================================
  // Cleanup
  // ============================================================================

  dispose(): void {
    if (this.layoutModeChangeDisposable) {
      this.layoutModeChangeDisposable.dispose();
    }
    if (this.panelResizeDisposable) {
      this.panelResizeDisposable.dispose();
    }
    if (this.editorModeChangeDisposable) {
      this.editorModeChangeDisposable.dispose();
    }
    super.dispose();
  }
}
