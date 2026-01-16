/**
 * si-agent-director - Agent Canvas Component
 *
 * Main visual workflow canvas with drag-and-drop support.
 * Provides a Node-RED/React Flow style interface for building
 * multi-agent workflows.
 */

import * as React from 'react';
import { injectable, postConstruct, inject } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { MessageService } from '@theia/core';
import {
  Workflow,
  AgentNode,
  Connection,
  Position,
  AgentType,
  AgentStatus,
  ViewportState,
  NodeEvent,
  NodeEventType,
  ConnectionEvent,
  ConnectionEventType,
  AgentDirectorUIState,
  DebugState,
} from '../common';
import {
  createAgentNode,
  getAllAgentConfigs,
  getTemplatesByCategory,
  TemplateCategory,
  validateWorkflow,
} from '../common';
import { AgentNodeComponent } from './AgentNode';
import { AgentLibrary } from './AgentLibrary';
import { ConnectionBuilder } from './ConnectionBuilder';
import { WorkflowTemplates } from './WorkflowTemplates';
import { AgentMonitor } from './AgentMonitor';
import { DebugPanel } from './DebugPanel';
import { WorkflowSaver } from './WorkflowSaver';
import './style/director.css';

// ============================================================================
// Constants
// ============================================================================

const CANVAS_UPDATE_INTERVAL_MS = 16; // ~60fps
const DEFAULT_VIEWPORT: ViewportState = { x: 0, y: 0, zoom: 1 };
const GRID_SIZE = 20;
const SNAP_THRESHOLD = 10;

const KEYBOARD_SHORTCUTS = {
  DELETE: 'Delete',
  BACKSPACE: 'Backspace',
  SAVE: 'Ctrl+S',
  SAVE_ALT: 'Cmd+S',
  NEW: 'Ctrl+N',
  NEW_ALT: 'Cmd+N',
  EXECUTE: 'Ctrl+Enter',
  EXECUTE_ALT: 'Cmd+Enter',
  UNDO: 'Ctrl+Z',
  UNDO_ALT: 'Cmd+Z',
  REDO: 'Ctrl+Y',
  REDO_ALT: 'Shift+Cmd+Z',
  COPY: 'Ctrl+C',
  COPY_ALT: 'Cmd+C',
  PASTE: 'Ctrl+V',
  PASTE_ALT: 'Cmd+V',
};

// ============================================================================
// Main Canvas Widget
// ============================================================================

@injectable()
export class AgentCanvasWidget extends ReactWidget {
  static readonly ID = 'si-agent-director:canvas';
  static readonly LABEL = 'Agent Director';

  @inject(MessageService)
  protected readonly messageService!: MessageService;

  // UI State
  private state: AgentDirectorUIState = {
    selectedNodes: [],
    selectedConnections: [],
    debug: {
      active: false,
      currentStep: 0,
      totalSteps: 0,
      breakpoints: [],
      history: [],
    },
    libraryOpen: true,
    monitorOpen: false,
    debugPanelOpen: false,
    activeTab: 'canvas',
    viewport: { ...DEFAULT_VIEWPORT },
    history: {
      current: -1,
      maxSize: 50,
      past: [],
      future: [],
    },
  };

  // Current workflow
  private workflow: Workflow = this.createEmptyWorkflow();

  // Canvas interaction state
  private canvasRef = React.createRef<HTMLDivElement>();
  private isDragging = false;
  private isPanning = false;
  private isConnecting = false;
  private dragStart: Position = { x: 0, y: 0 };
  private panStart: Position = { x: 0, y: 0 };
  private dragNodeId: string | null = null;
  private connectionStart: { nodeId: string; portId: string } | null = null;
  private mousePosition: Position = { x: 0, y: 0 };
  private clipboard: AgentNode[] = [];

  // Interval references for cleanup
  private updateLoopInterval: ReturnType<typeof setInterval> | null = null;
  private simulationInterval: ReturnType<typeof setInterval> | null = null;
  private pendingTimeouts: Set<ReturnType<typeof setTimeout>> = new Set();

  @postConstruct()
  protected async init(): Promise<void> {
    this.id = AgentCanvasWidget.ID;
    this.title.label = AgentCanvasWidget.LABEL;
    this.title.caption = 'Visual Multi-Agent Orchestration';
    this.title.closable = true;
    this.title.iconClass = 'fa fa-project-diagram';
    this.addClass('si-agent-director');
    this.update();

    // Load saved workflow if exists
    await this.loadLastWorkflow();

    // Start update loop
    this.startUpdateLoop();
  }

  protected render(): React.ReactNode {
    return (
      <div className="si-agent-director-container">
        {this.renderToolbar()}
        <div className="si-agent-director-main">
          {this.state.libraryOpen && this.renderSidePanel()}
          <div className="si-agent-canvas-wrapper">
            {this.renderCanvas()}
            {this.state.debugPanelOpen && this.renderDebugPanel()}
          </div>
          {this.state.monitorOpen && this.renderMonitorPanel()}
        </div>
        {this.isConnecting && this.renderConnectionPreview()}
        {this.renderModals()}
      </div>
    );
  }

  // ============================================================================
  // Toolbar
  // ============================================================================

  private renderToolbar(): React.ReactNode {
    const { debug, libraryOpen, monitorOpen, debugPanelOpen } = this.state;
    const { active } = debug;
    const canExecute = this.workflow.nodes.length > 0;

    return (
      <div className="si-toolbar">
        <div className="si-toolbar-section">
          <h2 className="si-toolbar-title">
            <i className="fa fa-project-diagram" />
            Agent Director
          </h2>
          <span className="si-toolbar-workflow-name">{this.workflow.name}</span>
        </div>

        <div className="si-toolbar-section si-toolbar-actions">
          <button
            className="si-toolbar-btn"
            onClick={() => this.createNewWorkflow()}
            title="New Workflow (Ctrl+N)"
          >
            <i className="fa fa-file" />
            <span>New</span>
          </button>
          <button
            className="si-toolbar-btn"
            onClick={() => this.saveWorkflow()}
            title="Save Workflow (Ctrl+S)"
          >
            <i className="fa fa-save" />
            <span>Save</span>
          </button>
          <button
            className="si-toolbar-btn"
            onClick={() => this.loadWorkflow()}
            title="Load Workflow"
          >
            <i className="fa fa-folder-open" />
            <span>Load</span>
          </button>
        </div>

        <div className="si-toolbar-section si-toolbar-execution">
          <button
            className={`si-toolbar-btn ${active ? 'si-btn-danger' : ''}`}
            onClick={() => (active ? this.stopExecution() : this.executeWorkflow())}
            disabled={!canExecute}
            title={active ? 'Stop' : 'Execute (Ctrl+Enter)'}
          >
            <i className={`fa ${active ? 'fa-stop' : 'fa-play'}`} />
            <span>{active ? 'Stop' : 'Execute'}</span>
          </button>
          <button
            className="si-toolbar-btn"
            onClick={() => this.startDebugging()}
            disabled={!canExecute || active}
            title="Debug"
          >
            <i className="fa fa-bug" />
            <span>Debug</span>
          </button>
        </div>

        <div className="si-toolbar-section si-toolbar-panels">
          <button
            className={`si-toolbar-btn ${libraryOpen ? 'si-btn-active' : ''}`}
            onClick={() => this.toggleLibraryPanel()}
            title="Toggle Agent Library"
          >
            <i className="fa fa-boxes" />
          </button>
          <button
            className={`si-toolbar-btn ${monitorOpen ? 'si-btn-active' : ''}`}
            onClick={() => this.toggleMonitorPanel()}
            title="Toggle Agent Monitor"
          >
            <i className="fa fa-chart-line" />
          </button>
          <button
            className={`si-toolbar-btn ${debugPanelOpen ? 'si-btn-active' : ''}`}
            onClick={() => this.toggleDebugPanel()}
            title="Toggle Debug Panel"
          >
            <i className="fa fa-terminal" />
          </button>
        </div>

        <div className="si-toolbar-section si-toolbar-view">
          <button
            className="si-toolbar-btn"
            onClick={() => this.zoomIn()}
            title="Zoom In"
          >
            <i className="fa fa-search-plus" />
          </button>
          <button
            className="si-toolbar-btn"
            onClick={() => this.zoomOut()}
            title="Zoom Out"
          >
            <i className="fa fa-search-minus" />
          </button>
          <button
            className="si-toolbar-btn"
            onClick={() => this.fitToScreen()}
            title="Fit to Screen"
          >
            <i className="fa fa-expand" />
          </button>
          <button
            className="si-toolbar-btn"
            onClick={() => this.resetView()}
            title="Reset View"
          >
            <i className="fa fa-compress" />
          </button>
        </div>

        <div className="si-toolbar-section si-toolbar-undo">
          <button
            className="si-toolbar-btn"
            onClick={() => this.undo()}
            disabled={!this.canUndo()}
            title="Undo (Ctrl+Z)"
          >
            <i className="fa fa-undo" />
          </button>
          <button
            className="si-toolbar-btn"
            onClick={() => this.redo()}
            disabled={!this.canRedo()}
            title="Redo (Ctrl+Y)"
          >
            <i className="fa fa-redo" />
          </button>
        </div>
      </div>
    );
  }

  // ============================================================================
  // Side Panel (Library & Templates)
  // ============================================================================

  private renderSidePanel(): React.ReactNode {
    const { activeTab } = this.state;

    return (
      <div className="si-side-panel">
        <div className="si-side-panel-tabs">
          <button
            className={`si-tab-btn ${activeTab === 'canvas' ? 'active' : ''}`}
            onClick={() => this.setActiveTab('canvas')}
          >
            <i className="fa fa-boxes" />
            <span>Library</span>
          </button>
          <button
            className={`si-tab-btn ${activeTab === 'templates' ? 'active' : ''}`}
            onClick={() => this.setActiveTab('templates')}
          >
            <i className="fa fa-clone" />
            <span>Templates</span>
          </button>
        </div>

        <div className="si-side-panel-content">
          {activeTab === 'canvas' && (
            <AgentLibrary
              agents={getAllAgentConfigs()}
              onAgentDragStart={(type) => this.handleAgentDragStart(type)}
              onAgentSelect={(type) => this.addAgentToCanvas(type)}
            />
          )}
          {activeTab === 'templates' && (
            <WorkflowTemplates
              templates={getTemplatesByCategory(TemplateCategory.TUTOR)}
              onTemplateSelect={(t) => this.loadTemplate(t)}
              categories={[
                { id: TemplateCategory.TUTOR, label: 'Tutor' },
                { id: TemplateCategory.DM_PREP, label: 'DM Prep' },
                { id: TemplateCategory.PRACTICE, label: 'Practice' },
                { id: TemplateCategory.VISUALIZATION, label: 'Visualization' },
                { id: TemplateCategory.CUSTOM, label: 'Custom' },
              ]}
              onCategoryChange={(cat) => this.handleTemplateCategoryChange(cat)}
            />
          )}
        </div>
      </div>
    );
  }

  // ============================================================================
  // Canvas
  // ============================================================================

  private renderCanvas(): React.ReactNode {
    const { viewport, selectedNodes, selectedConnections } = this.state;
    const { nodes, connections } = this.workflow;

    // Calculate visible area
    const transform = `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`;

    return (
      <div
        ref={this.canvasRef}
        className="si-agent-canvas"
        onMouseDown={(e) => this.handleCanvasMouseDown(e)}
        onMouseMove={(e) => this.handleCanvasMouseMove(e)}
        onMouseUp={(e) => this.handleCanvasMouseUp(e)}
        onWheel={(e) => this.handleCanvasWheel(e)}
        onDragOver={(e) => this.handleCanvasDragOver(e)}
        onDrop={(e) => this.handleCanvasDrop(e)}
        onKeyDown={(e) => this.handleKeyDown(e)}
        tabIndex={0}
      >
        {/* Grid background */}
        <div className="si-canvas-grid" style={{
          backgroundSize: `${GRID_SIZE * viewport.zoom}px ${GRID_SIZE * viewport.zoom}px`,
          backgroundPosition: `${viewport.x}px ${viewport.y}px`,
        }} />

        {/* SVG Connections Layer */}
        <svg
          className="si-connections-layer"
          style={{ transform }}
          width="100%"
          height="100%"
        >
          <defs>
            {/* Arrow marker */}
            <marker
              id="arrowhead"
              markerWidth="10"
              markerHeight="7"
              refX="9"
              refY="3.5"
              orient="auto"
            >
              <polygon points="0 0, 10 3.5, 0 7" fill="#64748b" />
            </marker>
            {/* Active arrow marker */}
            <marker
              id="arrowhead-active"
              markerWidth="10"
              markerHeight="7"
              refX="9"
              refY="3.5"
              orient="auto"
            >
              <polygon points="0 0, 10 3.5, 0 7" fill="#3b82f6" />
            </marker>
          </defs>

          {/* Render connections */}
          {connections.map((conn) => this.renderConnection(conn))}

          {/* Connection preview */}
          {this.isConnecting && this.connectionStart && this.renderConnectionPreviewPath()}
        </svg>

        {/* Nodes Layer */}
        <div className="si-nodes-layer" style={{ transform }}>
          {nodes.map((node) => this.renderNode(node))}
        </div>

        {/* Selection box */}
        {this.isDragging && !this.dragNodeId && !this.isPanning && this.renderSelectionBox()}

        {/* Empty state */}
        {nodes.length === 0 && this.renderEmptyState()}
      </div>
    );
  }

  private renderConnection(conn: Connection): React.ReactNode {
    const { selectedConnections } = this.state;
    const isSelected = selectedConnections.includes(conn.id);
    const sourceNode = this.workflow.nodes.find((n) => n.id === conn.sourceId);
    const targetNode = this.workflow.nodes.find((n) => n.id === conn.targetId);

    if (!sourceNode || !targetNode) return null;

    // Calculate port positions
    const sourcePos = this.getPortPosition(sourceNode, conn.sourcePort, 'output');
    const targetPos = this.getPortPosition(targetNode, conn.targetPort, 'input');

    // Create bezier curve path
    const path = this.createConnectionPath(sourcePos, targetPos);

    return (
      <g
        key={conn.id}
        className={`si-connection ${isSelected ? 'selected' : ''} ${conn.state}`}
        onClick={(e) => {
          e.stopPropagation();
          this.selectConnection(conn.id, e.shiftKey);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          this.deleteConnection(conn.id);
        }}
      >
        <path
          d={path}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          markerEnd={`url(#arrowhead${conn.state === 'active' ? '-active' : ''})`}
        />
        {/* Clickable wider path for easier selection */}
        <path
          d={path}
          fill="none"
          stroke="transparent"
          strokeWidth="15"
          style={{ cursor: 'pointer' }}
        />
      </g>
    );
  }

  private renderConnectionPreviewPath(): React.ReactNode {
    if (!this.connectionStart) return null;

    const sourceNode = this.workflow.nodes.find((n) => n.id === this.connectionStart!.nodeId);
    if (!sourceNode) return null;

    const sourcePos = this.getPortPosition(sourceNode, this.connectionStart.portId, 'output');

    // Convert mouse position to canvas space
    const { viewport } = this.state;
    const targetPos = {
      x: (this.mousePosition.x - viewport.x) / viewport.zoom,
      y: (this.mousePosition.y - viewport.y) / viewport.zoom,
    };

    const path = this.createConnectionPath(sourcePos, targetPos);

    return (
      <g className="si-connection-preview">
        <path
          d={path}
          fill="none"
          stroke="#3b82f6"
          strokeWidth="2"
          strokeDasharray="5,5"
          markerEnd="url(#arrowhead)"
        />
      </g>
    );
  }

  private renderConnectionPreview(): React.ReactNode {
    // This is rendered outside the SVG, at viewport level
    return null;
  }

  private renderNode(node: AgentNode): React.ReactNode {
    const { selectedNodes, debug } = this.state;
    const isSelected = selectedNodes.includes(node.id);
    const isPaused = debug.active && debug.pausedAt === node.id;
    const breakpoint = debug.breakpoints.includes(node.id);

    return (
      <AgentNodeComponent
        key={node.id}
        node={node}
        isSelected={isSelected}
        isPaused={isPaused}
        hasBreakpoint={breakpoint}
        zoom={this.state.viewport.zoom}
        onSelect={(e) => this.selectNode(node.id, e.shiftKey)}
        onDragStart={(e) => this.handleNodeDragStart(e, node.id)}
        onPortClick={(portId, type) => this.handlePortClick(node.id, portId, type)}
        onDoubleClick={() => this.openNodeConfig(node)}
        onDelete={() => this.deleteNode(node.id)}
        onToggleBreakpoint={() => this.toggleBreakpoint(node.id)}
      />
    );
  }

  private renderEmptyState(): React.ReactNode {
    return (
      <div className="si-empty-state">
        <div className="si-empty-state-icon">
          <i className="fa fa-project-diagram" />
        </div>
        <h3>No Agents Yet</h3>
        <p>Drag agents from the library or start with a template</p>
        <button
          className="si-btn si-btn-primary"
          onClick={() => this.setActiveTab('templates')}
        >
          <i className="fa fa-clone" />
          Browse Templates
        </button>
      </div>
    );
  }

  private renderSelectionBox(): React.ReactNode {
    const { dragStart, mousePosition } = this;
    const { viewport } = this.state;

    const x = Math.min(dragStart.x, mousePosition.x);
    const y = Math.min(dragStart.y, mousePosition.y);
    const width = Math.abs(mousePosition.x - dragStart.x);
    const height = Math.abs(mousePosition.y - dragStart.y);

    return (
      <div
        className="si-selection-box"
        style={{
          left: x,
          top: y,
          width,
          height,
        }}
      />
    );
  }

  // ============================================================================
  // Monitor Panel
  // ============================================================================

  private renderMonitorPanel(): React.ReactNode {
    return (
      <div className="si-monitor-panel">
        <div className="si-monitor-panel-header">
          <h3>
            <i className="fa fa-chart-line" />
            Agent Monitor
          </h3>
          <button
            className="si-panel-close"
            onClick={() => this.toggleMonitorPanel()}
          >
            <i className="fa fa-times" />
          </button>
        </div>
        <AgentMonitor
          nodes={this.workflow.nodes}
          connections={this.workflow.connections}
        />
      </div>
    );
  }

  // ============================================================================
  // Debug Panel
  // ============================================================================

  private renderDebugPanel(): React.ReactNode {
    const { debug } = this.state;

    return (
      <div className="si-debug-panel">
        <div className="si-debug-panel-header">
          <h3>
            <i className="fa fa-terminal" />
            Debug Console
          </h3>
          <button
            className="si-panel-close"
            onClick={() => this.toggleDebugPanel()}
          >
            <i className="fa fa-times" />
          </button>
        </div>
        <DebugPanel
          debugState={debug}
          workflow={this.workflow}
          onStep={() => this.debugStep()}
          onStepOver={() => this.debugStepOver()}
          onContinue={() => this.debugContinue()}
          onStop={() => this.stopExecution()}
          onClearBreakpoints={() => this.clearBreakpoints()}
        />
      </div>
    );
  }

  // ============================================================================
  // Modals
  // ============================================================================

  private renderModals(): React.ReactNode {
    // Render workflow saver modal if open
    return <WorkflowSaver ref={{ current: null }} workflow={this.workflow} />;
  }

  // ============================================================================
  // Event Handlers
  // ============================================================================

  private handleCanvasMouseDown(e: React.MouseEvent): void {
    if (e.button !== 0) return; // Only left click

    const rect = this.canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Check if clicking on empty canvas
    if ((e.target as HTMLElement).classList.contains('si-agent-canvas')) {
      if (e.altKey) {
        // Start panning
        this.isPanning = true;
        this.panStart = { x, y };
      } else {
        // Start selection or deselect
        this.isDragging = true;
        this.dragStart = { x, y };
        this.dragNodeId = null;

        // Clear selection if not holding shift
        if (!e.shiftKey) {
          this.state.selectedNodes = [];
          this.state.selectedConnections = [];
        }
      }
      this.update();
    }
  }

  private handleCanvasMouseMove(e: React.MouseEvent): void {
    const rect = this.canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    this.mousePosition = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };

    if (this.isPanning) {
      const dx = this.mousePosition.x - this.panStart.x;
      const dy = this.mousePosition.y - this.panStart.y;
      this.state.viewport.x += dx;
      this.state.viewport.y += dy;
      this.panStart = this.mousePosition;
      this.update();
    } else if (this.isDragging && this.dragNodeId) {
      // Dragging a node
      const node = this.workflow.nodes.find((n) => n.id === this.dragNodeId);
      if (node) {
        const { viewport } = this.state;
        const dx = (e.movementX / viewport.zoom);
        const dy = (e.movementY / viewport.zoom);

        // Snap to grid
        node.position.x = this.snapToGrid(node.position.x + dx);
        node.position.y = this.snapToGrid(node.position.y + dy);

        // Move all selected nodes if dragging one of them
        if (this.state.selectedNodes.includes(this.dragNodeId)) {
          for (const nodeId of this.state.selectedNodes) {
            if (nodeId !== this.dragNodeId) {
              const n = this.workflow.nodes.find((n) => n.id === nodeId);
              if (n) {
                n.position.x = this.snapToGrid(n.position.x + dx);
                n.position.y = this.snapToGrid(n.position.y + dy);
              }
            }
          }
        }

        this.update();
      }
    } else if (this.isConnecting) {
      this.update();
    }
  }

  private handleCanvasMouseUp(e: React.MouseEvent): void {
    if (this.isDragging && !this.dragNodeId) {
      // End selection
      this.selectNodesInBox();
    }

    this.isDragging = false;
    this.isPanning = false;
    this.dragNodeId = null;
    this.isConnecting = false;
    this.connectionStart = null;
    this.update();
  }

  private handleCanvasWheel(e: React.WheelEvent): void {
    e.preventDefault();

    const { viewport } = this.state;
    const rect = this.canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    // Zoom towards mouse position
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const oldZoom = viewport.zoom;
    const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
    const newZoom = Math.min(Math.max(oldZoom * zoomFactor, 0.1), 3);

    // Adjust viewport to keep mouse position stable
    viewport.x = mouseX - (mouseX - viewport.x) * (newZoom / oldZoom);
    viewport.y = mouseY - (mouseY - viewport.y) * (newZoom / oldZoom);
    viewport.zoom = newZoom;

    this.update();
  }

  private handleCanvasDragOver(e: React.DragEvent): void {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  }

  private handleCanvasDrop(e: React.DragEvent): void {
    e.preventDefault();

    const agentType = e.dataTransfer.getData('application/json');
    if (agentType) {
      const rect = this.canvasRef.current?.getBoundingClientRect();
      if (!rect) return;

      const { viewport } = this.state;
      const x = (e.clientX - rect.left - viewport.x) / viewport.zoom;
      const y = (e.clientY - rect.top - viewport.y) / viewport.zoom;

      this.addAgentToCanvas(agentType as AgentType, { x, y });
    }
  }

  private handleKeyDown(e: React.KeyboardEvent): void {
    switch (e.key) {
      case KEYBOARD_SHORTCUTS.DELETE:
      case KEYBOARD_SHORTCUTS.BACKSPACE:
        if (!e.ctrlKey && !e.metaKey) {
          this.deleteSelected();
        }
        break;

      case 's':
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          this.saveWorkflow();
        }
        break;

      case 'z':
        if (e.ctrlKey || e.metaKey && !e.shiftKey) {
          e.preventDefault();
          this.undo();
        } else if (e.ctrlKey && e.shiftKey || (e.metaKey && e.shiftKey)) {
          e.preventDefault();
          this.redo();
        }
        break;

      case 'y':
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          this.redo();
        }
        break;

      case 'Enter':
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          if (this.state.debug.active) {
            this.debugContinue();
          } else {
            this.executeWorkflow();
          }
        }
        break;
    }
  }

  private handleNodeDragStart(e: React.DragEvent, nodeId: string): void {
    this.isDragging = true;
    this.dragNodeId = nodeId;

    if (!this.state.selectedNodes.includes(nodeId)) {
      if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
        this.state.selectedNodes = [nodeId];
      } else {
        this.state.selectedNodes.push(nodeId);
      }
    }

    this.update();
  }

  private handlePortClick(nodeId: string, portId: string, type: 'input' | 'output'): void {
    if (type !== 'output') return;

    if (!this.isConnecting) {
      // Start connection
      this.isConnecting = true;
      this.connectionStart = { nodeId, portId };
    } else if (this.connectionStart) {
      // Complete connection
      if (this.connectionStart.nodeId !== nodeId) {
        this.createConnection(
          this.connectionStart.nodeId,
          this.connectionStart.portId,
          nodeId,
          portId
        );
      }
      this.isConnecting = false;
      this.connectionStart = null;
    }

    this.update();
  }

  private handleAgentDragStart(type: AgentType): void {
    // Store agent type for drop
  }

  private handleTemplateCategoryChange(category: TemplateCategory): void {
    // Could update template view
  }

  // ============================================================================
  // Actions
  // ============================================================================

  createNewWorkflow(): void {
    this.saveToHistory();
    this.workflow = this.createEmptyWorkflow();
    this.state.selectedNodes = [];
    this.state.selectedConnections = [];
    this.state.debug = {
      active: false,
      currentStep: 0,
      totalSteps: 0,
      breakpoints: [],
      history: [],
    };
    this.update();
    this.messageService.info('Created new workflow');
  }

  saveWorkflow(): void {
    // Implement save to local storage or file
    const json = JSON.stringify(this.workflow);
    localStorage.setItem('si-agent-director:last-workflow', json);
    this.messageService.info('Workflow saved');
  }

  async loadWorkflow(): Promise<void> {
    // Implement file picker and load
    const saved = localStorage.getItem('si-agent-director:last-workflow');
    if (saved) {
      try {
        this.workflow = JSON.parse(saved);
        this.saveToHistory();
        this.update();
        this.messageService.info('Workflow loaded');
      } catch (e) {
        this.messageService.error('Failed to load workflow');
      }
    }
  }

  loadTemplate(template: Workflow): void {
    this.saveToHistory();
    // Use structuredClone for better performance and special type support
    this.workflow = typeof structuredClone !== 'undefined'
      ? structuredClone(template)
      : JSON.parse(JSON.stringify(template));
    this.workflow.id = `workflow_${Date.now()}`;
    this.workflow.metadata.template = false;
    this.update();
    this.messageService.info(`Loaded template: ${template.name}`);
  }

  executeWorkflow(): void {
    const validation = validateWorkflow(this.workflow);
    if (!validation.valid) {
      this.messageService.error(`Invalid workflow: ${validation.errors.join(', ')}`);
      return;
    }

    this.state.debug.active = true;
    this.state.debug.currentStep = 0;
    this.state.debug.totalSteps = this.workflow.nodes.length;
    this.update();
    this.messageService.info('Executing workflow...');

    // Simulate execution
    this.simulateExecution();
  }

  startDebugging(): void {
    this.state.debug.active = true;
    this.state.debugPanelOpen = true;
    this.state.debug.currentStep = 0;
    this.update();
    this.messageService.info('Debug mode enabled');
  }

  stopExecution(): void {
    this.state.debug.active = false;
    this.state.debug.pausedAt = undefined;
    for (const node of this.workflow.nodes) {
      if (node.status !== AgentStatus.error) {
        node.status = AgentStatus.idle;
      }
    }
    this.update();
    this.messageService.info('Execution stopped');
  }

  // Debug controls
  debugStep(): void {
    // Execute single step
    this.executeNextNode();
  }

  debugStepOver(): void {
    // Execute current node and skip children
    this.executeNextNode();
  }

  debugContinue(): void {
    // Continue until breakpoint or end
    const { breakpoints, currentStep } = this.state.debug;
    const nextBreakpoint = breakpoints.find((id) => {
      const idx = this.workflow.nodes.findIndex((n) => n.id === id);
      return idx > currentStep;
    });

    if (nextBreakpoint) {
      const idx = this.workflow.nodes.findIndex((n) => n.id === nextBreakpoint);
      for (let i = currentStep; i < idx; i++) {
        this.executeNodeAt(i);
      }
      this.state.debug.pausedAt = nextBreakpoint;
    } else {
      // Execute to end
      while (this.state.debug.currentStep < this.workflow.nodes.length) {
        this.executeNextNode();
      }
    }
    this.update();
  }

  // ============================================================================
  // Node & Connection Management
  // ============================================================================

  addAgentToCanvas(type: AgentType, position?: Position): void {
    this.saveToHistory();
    const pos = position || { x: 100 + Math.random() * 200, y: 100 + Math.random() * 200 };
    const node = createAgentNode(type, pos);
    this.workflow.nodes.push(node);
    this.state.selectedNodes = [node.id];
    this.update();
    this.messageService.info(`Added ${type} agent`);
  }

  deleteNode(nodeId: string): void {
    this.saveToHistory();
    this.workflow.nodes = this.workflow.nodes.filter((n) => n.id !== nodeId);
    this.workflow.connections = this.workflow.connections.filter(
      (c) => c.sourceId !== nodeId && c.targetId !== nodeId
    );
    this.state.selectedNodes = this.state.selectedNodes.filter((id) => id !== nodeId);
    this.update();
  }

  deleteConnection(connectionId: string): void {
    this.saveToHistory();
    this.workflow.connections = this.workflow.connections.filter((c) => c.id !== connectionId);
    this.state.selectedConnections = this.state.selectedConnections.filter((id) => id !== connectionId);
    this.update();
  }

  createConnection(sourceId: string, sourcePort: string, targetId: string, targetPort: string): void {
    // Check for duplicates
    const exists = this.workflow.connections.some(
      (c) => c.sourceId === sourceId && c.targetId === targetId
    );

    if (exists) {
      this.messageService.warn('Connection already exists');
      return;
    }

    this.saveToHistory();
    const connection: Connection = {
      id: `conn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      sourceId,
      sourcePort,
      targetId,
      targetPort,
      dataType: 'any' as any,
      state: 'idle',
    };
    this.workflow.connections.push(connection);
    this.update();
  }

  selectNode(nodeId: string, addToSelection = false): void {
    if (addToSelection) {
      const idx = this.state.selectedNodes.indexOf(nodeId);
      if (idx >= 0) {
        this.state.selectedNodes.splice(idx, 1);
      } else {
        this.state.selectedNodes.push(nodeId);
      }
    } else {
      this.state.selectedNodes = [nodeId];
    }
    this.state.selectedConnections = [];
    this.update();
  }

  selectConnection(connectionId: string, addToSelection = false): void {
    if (addToSelection) {
      const idx = this.state.selectedConnections.indexOf(connectionId);
      if (idx >= 0) {
        this.state.selectedConnections.splice(idx, 1);
      } else {
        this.state.selectedConnections.push(connectionId);
      }
    } else {
      this.state.selectedConnections = [connectionId];
    }
    this.state.selectedNodes = [];
    this.update();
  }

  deleteSelected(): void {
    this.saveToHistory();
    for (const nodeId of this.state.selectedNodes) {
      this.workflow.nodes = this.workflow.nodes.filter((n) => n.id !== nodeId);
      this.workflow.connections = this.workflow.connections.filter(
        (c) => c.sourceId !== nodeId && c.targetId !== nodeId
      );
    }
    for (const connId of this.state.selectedConnections) {
      this.workflow.connections = this.workflow.connections.filter((c) => c.id !== connId);
    }
    this.state.selectedNodes = [];
    this.state.selectedConnections = [];
    this.update();
  }

  openNodeConfig(node: AgentNode): void {
    // Open configuration dialog
    this.messageService.info(`Configuring ${node.type} agent`);
  }

  toggleBreakpoint(nodeId: string): void {
    const idx = this.state.debug.breakpoints.indexOf(nodeId);
    if (idx >= 0) {
      this.state.debug.breakpoints.splice(idx, 1);
    } else {
      this.state.debug.breakpoints.push(nodeId);
    }
    this.update();
  }

  clearBreakpoints(): void {
    this.state.debug.breakpoints = [];
    this.update();
  }

  // ============================================================================
  // Viewport Controls
  // ============================================================================

  zoomIn(): void {
    this.state.viewport.zoom = Math.min(this.state.viewport.zoom * 1.2, 3);
    this.update();
  }

  zoomOut(): void {
    this.state.viewport.zoom = Math.max(this.state.viewport.zoom / 1.2, 0.1);
    this.update();
  }

  resetView(): void {
    this.state.viewport = { ...DEFAULT_VIEWPORT };
    this.update();
  }

  fitToScreen(): void {
    if (this.workflow.nodes.length === 0) return;

    const bounds = this.calculateBounds();
    const container = this.canvasRef.current;
    if (!container) return;

    const padding = 50;
    const availableWidth = container.clientWidth - padding * 2;
    const availableHeight = container.clientHeight - padding * 2;

    const scaleX = availableWidth / bounds.width;
    const scaleY = availableHeight / bounds.height;
    const zoom = Math.min(scaleX, scaleY, 1);

    this.state.viewport.zoom = zoom;
    this.state.viewport.x = -bounds.x * zoom + padding + (availableWidth - bounds.width * zoom) / 2;
    this.state.viewport.y = -bounds.y * zoom + padding + (availableHeight - bounds.height * zoom) / 2;

    this.update();
  }

  // ============================================================================
  // Panel Toggles
  // ============================================================================

  toggleLibraryPanel(): void {
    this.state.libraryOpen = !this.state.libraryOpen;
    this.update();
  }

  toggleMonitorPanel(): void {
    this.state.monitorOpen = !this.state.monitorOpen;
    this.update();
  }

  toggleDebugPanel(): void {
    this.state.debugPanelOpen = !this.state.debugPanelOpen;
    this.update();
  }

  setActiveTab(tab: 'canvas' | 'templates' | 'monitor' | 'debug'): void {
    this.state.activeTab = tab;
    this.update();
  }

  // ============================================================================
  // History (Undo/Redo)
  // ============================================================================

  saveToHistory(): void {
    const { history } = this.state;
    // Use structuredClone for better performance and special type support
    const snapshot = typeof structuredClone !== 'undefined'
      ? structuredClone(this.workflow)
      : JSON.parse(JSON.stringify(this.workflow));

    // Remove futures
    history.future = [];

    // Add to past
    history.past.push(snapshot);
    if (history.past.length > history.maxSize) {
      history.past.shift();
    }

    history.current = history.past.length - 1;
  }

  undo(): void {
    const { history } = this.state;
    if (history.current < 0) return;

    // Save current to future
    // Use structuredClone for better performance and special type support
    const clonedWorkflow = typeof structuredClone !== 'undefined'
      ? structuredClone(this.workflow)
      : JSON.parse(JSON.stringify(this.workflow));
    history.future.push(clonedWorkflow);

    // Restore from past
    // Use structuredClone for better performance and special type support
    this.workflow = typeof structuredClone !== 'undefined'
      ? structuredClone(history.past[history.current])
      : JSON.parse(JSON.stringify(history.past[history.current]));
    history.current--;
    this.update();
  }

  redo(): void {
    const { history } = this.state;
    if (history.future.length === 0) return;

    // Save current to past
    // Use structuredClone for better performance and special type support
    const clonedWorkflow = typeof structuredClone !== 'undefined'
      ? structuredClone(this.workflow)
      : JSON.parse(JSON.stringify(this.workflow));
    history.past.push(clonedWorkflow);

    // Restore from future
    this.workflow = history.future.pop()!;
    this.update();
  }

  canUndo(): boolean {
    return this.state.history.current >= 0;
  }

  canRedo(): boolean {
    return this.state.history.future.length > 0;
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  private createEmptyWorkflow(): Workflow {
    return {
      id: `workflow_${Date.now()}`,
      name: 'Untitled Workflow',
      description: 'A new agent workflow',
      nodes: [],
      connections: [],
      metadata: {
        createdAt: Date.now(),
        modifiedAt: Date.now(),
        tags: [],
        template: false,
        version: '1.0.0',
      },
      viewport: { ...DEFAULT_VIEWPORT },
    };
  }

  private async loadLastWorkflow(): Promise<void> {
    const saved = localStorage.getItem('si-agent-director:last-workflow');
    if (saved) {
      try {
        this.workflow = JSON.parse(saved);
      } catch (e) {
        console.error('Failed to load saved workflow', e);
      }
    }
  }

  private getPortPosition(node: AgentNode, portId: string, type: 'input' | 'output'): Position {
    const portIndex = type === 'input'
      ? node.config.inputs.findIndex((p) => p.id === portId)
      : node.config.outputs.findIndex((p) => p.id === portId);

    const portSpacing = 20;
    const portOffset = 30 + portIndex * portSpacing;

    if (type === 'input') {
      return {
        x: node.position.x,
        y: node.position.y + portOffset,
      };
    } else {
      return {
        x: node.position.x + 200, // Node width
        y: node.position.y + portOffset,
      };
    }
  }

  private createConnectionPath(source: Position, target: Position): string {
    const dx = Math.abs(target.x - source.x) * 0.5;
    return `M ${source.x} ${source.y} C ${source.x + dx} ${source.y}, ${target.x - dx} ${target.y}, ${target.x} ${target.y}`;
  }

  private snapToGrid(value: number): number {
    return Math.round(value / GRID_SIZE) * GRID_SIZE;
  }

  private selectNodesInBox(): void {
    const { dragStart, mousePosition, viewport } = this.state;
    const x1 = Math.min(dragStart.x, mousePosition.x);
    const y1 = Math.min(dragStart.y, mousePosition.y);
    const x2 = Math.max(dragStart.x, mousePosition.x);
    const y2 = Math.max(dragStart.y, mousePosition.y);

    for (const node of this.workflow.nodes) {
      const screenX = node.position.x * viewport.zoom + viewport.x;
      const screenY = node.position.y * viewport.zoom + viewport.y;

      if (screenX >= x1 && screenX <= x2 && screenY >= y1 && screenY <= y2) {
        if (!this.state.selectedNodes.includes(node.id)) {
          this.state.selectedNodes.push(node.id);
        }
      }
    }
  }

  private calculateBounds(): { x: number; y: number; width: number; height: number } {
    if (this.workflow.nodes.length === 0) {
      return { x: 0, y: 0, width: 800, height: 600 };
    }

    let minX = Infinity, minY = Infinity;
    let maxX = -Infinity, maxY = -Infinity;

    for (const node of this.workflow.nodes) {
      minX = Math.min(minX, node.position.x);
      minY = Math.min(minY, node.position.y);
      maxX = Math.max(maxX, node.position.x + 200); // Node width
      maxY = Math.max(maxY, node.position.y + 100); // Node height
    }

    return {
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
    };
  }

  private simulateExecution(): void {
    // Clear any existing simulation interval
    if (this.simulationInterval) {
      clearInterval(this.simulationInterval);
    }

    // Simulate workflow execution with delays
    let step = 0;
    this.simulationInterval = setInterval(() => {
      if (step >= this.workflow.nodes.length || !this.state.debug.active) {
        if (this.simulationInterval) {
          clearInterval(this.simulationInterval);
          this.simulationInterval = null;
        }
        this.stopExecution();
        return;
      }

      this.executeNodeAt(step);
      step++;
      this.state.debug.currentStep = step;
      this.update();
    }, 1000);
  }

  private executeNodeAt(index: number): void {
    const node = this.workflow.nodes[index];
    if (node) {
      node.status = AgentStatus.running;
      this.update();

      const timeoutId = setTimeout(() => {
        this.pendingTimeouts.delete(timeoutId);
        node.status = AgentStatus.completed;
        node.result = {
          success: true,
          duration: Math.random() * 1000,
          timestamp: Date.now(),
        };
        this.update();
      }, 500);
      this.pendingTimeouts.add(timeoutId);
    }
  }

  private executeNextNode(): void {
    const { currentStep } = this.state.debug;
    if (currentStep < this.workflow.nodes.length) {
      this.executeNodeAt(currentStep);
      this.state.debug.currentStep++;
      this.update();
    } else {
      this.stopExecution();
    }
  }

  private startUpdateLoop(): void {
    this.updateLoopInterval = setInterval(() => {
      if (this.state.debug.active) {
        this.update();
      }
    }, CANVAS_UPDATE_INTERVAL_MS);
  }

  dispose(): void {
    // Clear update loop interval
    if (this.updateLoopInterval) {
      clearInterval(this.updateLoopInterval);
      this.updateLoopInterval = null;
    }
    // Clear simulation interval
    if (this.simulationInterval) {
      clearInterval(this.simulationInterval);
      this.simulationInterval = null;
    }
    // Clear all pending timeouts
    this.pendingTimeouts.forEach(timeoutId => clearTimeout(timeoutId));
    this.pendingTimeouts.clear();
    super.dispose();
  }
}
