/**
 * si-asset-generator - Asset Generator Widget
 *
 * Main widget for the Asset Generator extension.
 * Provides a ComfyUI-style node canvas for building asset generation workflows.
 * Supports vibe-coding mode where AI agents build the workflow from natural language.
 */

import * as React from 'react';
import { injectable, postConstruct, inject } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { MessageService } from '@theia/core';
import {
  AssetWorkflow,
  GeneratorNode,
  NodeConnection,
  Position,
  ViewportState,
  AssetType,
  NodeType,
  NodeStatus,
  AssetGeneratorUIState,
  GenerationStatus,
  HistoryState,
  WorkflowTemplate,
} from '../common';
import { createNode } from '../common/NodeRegistry';
import { getFeaturedTemplates } from '../common/WorkflowTemplates';
import { GeneratorNodeComponent } from './GeneratorNode';
import { NodeLibrary } from './NodeLibrary';
import { TemplateLibrary } from './TemplateLibrary';
import { VibeCodingPanel } from './VibeCodingPanel';
import { PreviewPanel } from './PreviewPanel';
import './style/asset-generator.css';

// ============================================================================
// Constants
// ============================================================================

const GRID_SIZE = 20;
const SNAP_THRESHOLD = 10;
const DEFAULT_VIEWPORT: ViewportState = { x: 0, y: 0, zoom: 1 };

const KEYBOARD_SHORTCUTS = {
  DELETE: 'Delete',
  BACKSPACE: 'Backspace',
  SAVE: 'Ctrl+S',
  NEW: 'Ctrl+N',
  EXECUTE: 'Ctrl+Enter',
  UNDO: 'Ctrl+Z',
  REDO: 'Ctrl+Y',
  COPY: 'Ctrl+C',
  PASTE: 'Ctrl+V',
};

// ============================================================================
// Main Widget
// ============================================================================

@injectable()
export class AssetGeneratorWidget extends ReactWidget {
  static readonly ID = 'si-asset-generator:main';
  static readonly LABEL = 'Asset Generator';

  @inject(MessageService)
  protected readonly messageService!: MessageService;

  // UI State
  private state: AssetGeneratorUIState = {
    selectedNodes: [],
    selectedConnections: [],
    libraryOpen: true,
    previewOpen: false,
    vibeCodingMode: false,
    vibePrompt: '',
    activeTab: 'nodes',
    viewport: { ...DEFAULT_VIEWPORT },
    generation: {
      generating: false,
      progress: 0,
      message: '',
    },
    history: {
      current: -1,
      maxSize: 50,
      past: [],
      future: [],
    },
  };

  // Current workflow
  private workflow: AssetWorkflow = this.createEmptyWorkflow();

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
  private clipboard: GeneratorNode[] = [];

  @postConstruct()
  protected async init(): Promise<void> {
    this.id = AssetGeneratorWidget.ID;
    this.title.label = AssetGeneratorWidget.LABEL;
    this.title.caption = 'ComfyUI-style Asset Generator';
    this.title.closable = true;
    this.title.iconClass = 'fa fa-cube';
    this.addClass('si-asset-generator');
    this.update();

    // Load last workflow
    await this.loadLastWorkflow();
  }

  protected render(): React.ReactNode {
    return (
      <div className="si-asset-generator-container">
        {this.renderToolbar()}
        <div className="si-asset-generator-main">
          {this.renderSidePanel()}
          <div className="si-canvas-wrapper">
            {this.renderCanvas()}
            {this.state.vibeCodingMode && this.renderVibeCodingPanel()}
          </div>
          {this.state.previewOpen && this.renderPreviewPanel()}
        </div>
      </div>
    );
  }

  // ============================================================================
  // Toolbar
  // ============================================================================

  private renderToolbar(): React.ReactNode {
    const { libraryOpen, previewOpen, vibeCodingMode, generation, activeTab } = this.state;

    return (
      <div className="si-ag-toolbar">
        <div className="si-ag-toolbar-section">
          <h2 className="si-ag-toolbar-title">
            <i className="fa fa-cube" />
            Asset Generator
          </h2>
          <span className="si-ag-toolbar-workflow">{this.workflow.name}</span>
        </div>

        <div className="si-ag-toolbar-section si-ag-toolbar-actions">
          <button
            className="si-ag-toolbar-btn"
            onClick={() => this.createNewWorkflow()}
            title="New Workflow (Ctrl+N)"
          >
            <i className="fa fa-file" />
            <span>New</span>
          </button>
          <button
            className="si-ag-toolbar-btn"
            onClick={() => this.saveWorkflow()}
            title="Save Workflow (Ctrl+S)"
          >
            <i className="fa fa-save" />
            <span>Save</span>
          </button>
          <button
            className="si-ag-toolbar-btn"
            onClick={() => this.loadWorkflow()}
            title="Load Workflow"
          >
            <i className="fa fa-folder-open" />
            <span>Load</span>
          </button>
        </div>

        <div className="si-ag-toolbar-section si-ag-toolbar-execution">
          <button
            className={`si-ag-toolbar-btn ${generation.generating ? 'si-btn-generating' : ''}`}
            onClick={() => generation.generating ? this.cancelGeneration() : this.generate()}
            disabled={!this.canGenerate()}
            title={generation.generating ? 'Cancel' : 'Generate (Ctrl+Enter)'}
          >
            <i className={`fa ${generation.generating ? 'fa-stop' : 'fa-play'}`} />
            <span>{generation.generating ? 'Stop' : 'Generate'}</span>
          </button>
          {generation.generating && (
            <div className="si-ag-progress-bar">
              <div
                className="si-ag-progress-fill"
                style={{ width: `${generation.progress}%` }}
              />
            </div>
          )}
        </div>

        <div className="si-ag-toolbar-section si-ag-toolbar-panels">
          <button
            className={`si-ag-toolbar-btn ${libraryOpen ? 'si-btn-active' : ''}`}
            onClick={() => this.toggleLibraryPanel()}
            title="Toggle Node Library"
          >
            <i className="fa fa-boxes" />
          </button>
          <button
            className={`si-ag-toolbar-btn ${previewOpen ? 'si-btn-active' : ''}`}
            onClick={() => this.togglePreviewPanel()}
            title="Toggle Preview Panel"
          >
            <i className="fa fa-eye" />
          </button>
          <button
            className={`si-ag-toolbar-btn ${vibeCodingMode ? 'si-btn-active' : ''}`}
            onClick={() => this.toggleVibeCodingMode()}
            title="Toggle Vibe Coding Mode"
          >
            <i className="fa fa-magic" />
            <span>Vibe</span>
          </button>
        </div>

        <div className="si-ag-toolbar-section si-ag-toolbar-view">
          <button
            className="si-ag-toolbar-btn"
            onClick={() => this.zoomIn()}
            title="Zoom In"
          >
            <i className="fa fa-search-plus" />
          </button>
          <button
            className="si-ag-toolbar-btn"
            onClick={() => this.zoomOut()}
            title="Zoom Out"
          >
            <i className="fa fa-search-minus" />
          </button>
          <button
            className="si-ag-toolbar-btn"
            onClick={() => this.fitToScreen()}
            title="Fit to Screen"
          >
            <i className="fa fa-expand" />
          </button>
          <button
            className="si-ag-toolbar-btn"
            onClick={() => this.resetView()}
            title="Reset View"
          >
            <i className="fa fa-compress" />
          </button>
        </div>

        <div className="si-ag-toolbar-section si-ag-toolbar-undo">
          <button
            className="si-ag-toolbar-btn"
            onClick={() => this.undo()}
            disabled={!this.canUndo()}
            title="Undo (Ctrl+Z)"
          >
            <i className="fa fa-undo" />
          </button>
          <button
            className="si-ag-toolbar-btn"
            onClick={() => this.redo()}
            disabled={!this.canRedo()}
            title="Redo (Ctrl+Y)"
          >
            <i className="fa fa-redo" />
          </button>
        </div>

        <div className="si-ag-toolbar-section si-ag-toolbar-asset-type">
          <select
            className="si-ag-asset-type-select"
            value={this.workflow.assetType}
            onChange={(e) => this.setAssetType(e.target.value as AssetType)}
          >
            <option value={AssetType.SPRITE_PIXEL}>Pixel Art</option>
            <option value={AssetType.SPRITE_ISOMETRIC}>Isometric</option>
            <option value={AssetType.MODEL_3D}>3D Model</option>
            <option value={AssetType.MODEL_VOXEL}>Voxel</option>
            <option value={AssetType.MODEL_LOW_POLY}>Low Poly</option>
            <option value={AssetType.AUDIO_SFX}>Sound Effect</option>
            <option value={AssetType.SHADER_GODOT}>Godot Shader</option>
          </select>
        </div>
      </div>
    );
  }

  // ============================================================================
  // Side Panel (Library / Templates)
  // ============================================================================

  private renderSidePanel(): React.ReactNode {
    const { libraryOpen, activeTab } = this.state;
    if (!libraryOpen) return null;

    return (
      <div className="si-ag-side-panel">
        <div className="si-ag-side-panel-tabs">
          <button
            className={`si-ag-tab-btn ${activeTab === 'nodes' ? 'active' : ''}`}
            onClick={() => this.setActiveTab('nodes')}
          >
            <i className="fa fa-cubes" />
            <span>Nodes</span>
          </button>
          <button
            className={`si-ag-tab-btn ${activeTab === 'templates' ? 'active' : ''}`}
            onClick={() => this.setActiveTab('templates')}
          >
            <i className="fa fa-clone" />
            <span>Templates</span>
          </button>
          <button
            className={`si-ag-tab-btn ${activeTab === 'history' ? 'active' : ''}`}
            onClick={() => this.setActiveTab('history')}
          >
            <i className="fa fa-history" />
            <span>History</span>
          </button>
        </div>

        <div className="si-ag-side-panel-content">
          {activeTab === 'nodes' && (
            <NodeLibrary
              assetType={this.workflow.assetType}
              onNodeDragStart={(type) => this.handleNodeDragStart(type)}
              onNodeSelect={(type) => this.addNodeToCanvas(type)}
            />
          )}
          {activeTab === 'templates' && (
            <TemplateLibrary
              assetType={this.workflow.assetType}
              onTemplateSelect={(template) => this.loadTemplate(template)}
            />
          )}
          {activeTab === 'history' && this.renderHistoryPanel()}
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

    const transform = `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`;

    return (
      <div
        ref={this.canvasRef}
        className="si-ag-canvas"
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
        <div className="si-ag-canvas-grid" style={{
          backgroundSize: `${GRID_SIZE * viewport.zoom}px ${GRID_SIZE * viewport.zoom}px`,
          backgroundPosition: `${viewport.x}px ${viewport.y}px`,
        }} />

        {/* SVG Connections Layer */}
        <svg
          className="si-ag-connections-layer"
          style={{ transform }}
          width="100%"
          height="100%"
        >
          <defs>
            <marker
              id="ag-arrowhead"
              markerWidth="10"
              markerHeight="7"
              refX="9"
              refY="3.5"
              orient="auto"
            >
              <polygon points="0 0, 10 3.5, 0 7" fill="#64748b" />
            </marker>
            <marker
              id="ag-arrowhead-active"
              markerWidth="10"
              markerHeight="7"
              refX="9"
              refY="3.5"
              orient="auto"
            >
              <polygon points="0 0, 10 3.5, 0 7" fill="#3b82f6" />
            </marker>
          </defs>

          {connections.map((conn) => this.renderConnection(conn))}
          {this.isConnecting && this.connectionStart && this.renderConnectionPreviewPath()}
        </svg>

        {/* Nodes Layer */}
        <div className="si-ag-nodes-layer" style={{ transform }}>
          {nodes.map((node) => this.renderNode(node))}
        </div>

        {/* Selection box */}
        {this.isDragging && !this.dragNodeId && !this.isPanning && this.renderSelectionBox()}

        {/* Empty state */}
        {nodes.length === 0 && !this.state.vibeCodingMode && this.renderEmptyState()}
      </div>
    );
  }

  private renderConnection(conn: NodeConnection): React.ReactNode {
    const { selectedConnections } = this.state;
    const isSelected = selectedConnections.includes(conn.id);
    const sourceNode = this.workflow.nodes.find((n) => n.id === conn.sourceId);
    const targetNode = this.workflow.nodes.find((n) => n.id === conn.targetId);

    if (!sourceNode || !targetNode) return null;

    const sourcePos = this.getPortPosition(sourceNode, conn.sourcePort, 'output');
    const targetPos = this.getPortPosition(targetNode, conn.targetPort, 'input');

    const path = this.createConnectionPath(sourcePos, targetPos);

    return (
      <g
        key={conn.id}
        className={`si-ag-connection ${isSelected ? 'selected' : ''} ${conn.state}`}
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
          markerEnd={`url(#ag-arrowhead${conn.state === 'active' ? '-active' : ''})`}
        />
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

    const { viewport } = this.state;
    const targetPos = {
      x: (this.mousePosition.x - viewport.x) / viewport.zoom,
      y: (this.mousePosition.y - viewport.y) / viewport.zoom,
    };

    const path = this.createConnectionPath(sourcePos, targetPos);

    return (
      <g className="si-ag-connection-preview">
        <path
          d={path}
          fill="none"
          stroke="#3b82f6"
          strokeWidth="2"
          strokeDasharray="5,5"
          markerEnd="url(#ag-arrowhead)"
        />
      </g>
    );
  }

  private renderNode(node: GeneratorNode): React.ReactNode {
    const { selectedNodes } = this.state;
    const isSelected = selectedNodes.includes(node.id);

    return (
      <GeneratorNodeComponent
        key={node.id}
        node={node}
        isSelected={isSelected}
        zoom={this.state.viewport.zoom}
        onSelect={(e) => this.selectNode(node.id, e.shiftKey)}
        onDragStart={(e) => this.handleNodeDragStart(e, node.id)}
        onPortClick={(portId, type) => this.handlePortClick(node.id, portId, type)}
        onDoubleClick={() => this.openNodeConfig(node)}
        onValueChange={(paramId, value) => this.updateNodeValue(node.id, paramId, value)}
        onDelete={() => this.deleteNode(node.id)}
        onBypass={() => this.toggleNodeBypass(node.id)}
      />
    );
  }

  private renderEmptyState(): React.ReactNode {
    return (
      <div className="si-ag-empty-state">
        <div className="si-ag-empty-state-icon">
          <i className="fa fa-cube" />
        </div>
        <h3>Start Creating Assets</h3>
        <p>Drag nodes from the library or use Vibe Coding</p>
        <div className="si-ag-empty-state-actions">
          <button
            className="si-ag-btn si-ag-btn-primary"
            onClick={() => this.setActiveTab('templates')}
          >
            <i className="fa fa-clone" />
            Browse Templates
          </button>
          <button
            className="si-ag-btn si-ag-btn-secondary"
            onClick={() => this.toggleVibeCodingMode()}
          >
            <i className="fa fa-magic" />
            Try Vibe Coding
          </button>
        </div>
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
        className="si-ag-selection-box"
        style={{ left: x, top: y, width, height }}
      />
    );
  }

  // ============================================================================
  // Preview Panel
  // ============================================================================

  private renderPreviewPanel(): React.ReactNode {
    return (
      <div className="si-ag-preview-panel">
        <div className="si-ag-preview-panel-header">
          <h3>
            <i className="fa fa-eye" />
            Preview
          </h3>
          <button
            className="si-ag-panel-close"
            onClick={() => this.togglePreviewPanel()}
          >
            <i className="fa fa-times" />
          </button>
        </div>
        <PreviewPanel
          workflow={this.workflow}
          generation={this.state.generation}
        />
      </div>
    );
  }

  // ============================================================================
  // Vibe Coding Panel
  // ============================================================================

  private renderVibeCodingPanel(): React.ReactNode {
    return (
      <VibeCodingPanel
        prompt={this.state.vibePrompt || ''}
        assetType={this.workflow.assetType}
        isGenerating={this.state.generation.generating}
        onSubmit={(prompt) => this.handleVibeCodingSubmit(prompt)}
        onClose={() => this.toggleVibeCodingMode()}
      />
    );
  }

  private renderHistoryPanel(): React.ReactNode {
    return (
      <div className="si-ag-history-panel">
        <h3>Workflow History</h3>
        <p className="si-ag-history-empty">No recent workflows</p>
      </div>
    );
  }

  // ============================================================================
  // Event Handlers
  // ============================================================================

  private handleCanvasMouseDown(e: React.MouseEvent): void {
    if (e.button !== 0) return;

    const rect = this.canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if ((e.target as HTMLElement).classList.contains('si-ag-canvas')) {
      if (e.altKey || e.button === 1) {
        this.isPanning = true;
        this.panStart = { x, y };
      } else {
        this.isDragging = true;
        this.dragStart = { x, y };
        this.dragNodeId = null;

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
      const node = this.workflow.nodes.find((n) => n.id === this.dragNodeId);
      if (node) {
        const { viewport } = this.state;
        const dx = e.movementX / viewport.zoom;
        const dy = e.movementY / viewport.zoom;

        node.position.x = this.snapToGrid(node.position.x + dx);
        node.position.y = this.snapToGrid(node.position.y + dy);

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

    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const oldZoom = viewport.zoom;
    const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
    const newZoom = Math.min(Math.max(oldZoom * zoomFactor, 0.1), 3);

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

    const nodeType = e.dataTransfer.getData('application/json');
    if (nodeType) {
      const rect = this.canvasRef.current?.getBoundingClientRect();
      if (!rect) return;

      const { viewport } = this.state;
      const x = (e.clientX - rect.left - viewport.x) / viewport.zoom;
      const y = (e.clientY - rect.top - viewport.y) / viewport.zoom;

      this.addNodeToCanvas(nodeType as NodeType, { x, y });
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
        } else if ((e.ctrlKey && e.shiftKey) || (e.metaKey && e.shiftKey)) {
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
          this.generate();
        }
        break;
    }
  }

  private handleNodeDragStart(type: NodeType): void {
    // Store node type for drop
  }

  private handleNodeDragStart(e: React.MouseEvent, nodeId: string): void {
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
      this.isConnecting = true;
      this.connectionStart = { nodeId, portId };
    } else if (this.connectionStart) {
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

  // ============================================================================
  // Actions
  // ============================================================================

  createNewWorkflow(): void {
    this.saveToHistory();
    this.workflow = this.createEmptyWorkflow();
    this.state.selectedNodes = [];
    this.state.selectedConnections = [];
    this.update();
    this.messageService.info('Created new workflow');
  }

  saveWorkflow(): void {
    const json = JSON.stringify(this.workflow);
    localStorage.setItem('si-asset-generator:last-workflow', json);
    this.messageService.info('Workflow saved');
  }

  async loadWorkflow(): Promise<void> {
    const saved = localStorage.getItem('si-asset-generator:last-workflow');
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

  async loadLastWorkflow(): Promise<void> {
    const saved = localStorage.getItem('si-asset-generator:last-workflow');
    if (saved) {
      try {
        this.workflow = JSON.parse(saved);
      } catch (e) {
        console.error('Failed to load saved workflow', e);
      }
    }
  }

  loadTemplate(template: WorkflowTemplate): void {
    this.saveToHistory();
    // Use structuredClone for better performance and special type support
    this.workflow = typeof structuredClone !== 'undefined'
      ? structuredClone(template.preview)
      : JSON.parse(JSON.stringify(template.preview));
    this.workflow.id = `workflow_${Date.now()}`;
    this.workflow.metadata.template = false;
    this.update();
    this.messageService.info(`Loaded template: ${template.name}`);
  }

  async generate(): Promise<void> {
    if (!this.canGenerate()) {
      this.messageService.warn('Add nodes to generate assets');
      return;
    }

    this.state.generation.generating = true;
    this.state.generation.progress = 0;
    this.state.generation.message = 'Initializing...';
    this.update();

    // Simulate generation
    for (let i = 0; i <= 100; i += 10) {
      await new Promise(r => setTimeout(r, 200));
      this.state.generation.progress = i;
      this.state.generation.message = `Generating... ${i}%`;
      this.update();
    }

    this.state.generation.generating = false;
    this.state.generation.progress = 100;
    this.state.generation.message = 'Complete!';
    this.state.previewOpen = true;
    this.update();
    this.messageService.info('Asset generation complete');
  }

  cancelGeneration(): void {
    this.state.generation.generating = false;
    this.state.generation.progress = 0;
    this.state.generation.message = 'Cancelled';
    this.update();
    this.messageService.info('Generation cancelled');
  }

  canGenerate(): boolean {
    return this.workflow.nodes.length > 0;
  }

  setAssetType(type: AssetType): void {
    this.workflow.assetType = type;
    this.update();
  }

  // ============================================================================
  // Node Management
  // ============================================================================

  addNodeToCanvas(type: NodeType, position?: Position): void {
    this.saveToHistory();
    const pos = position || { x: 100 + Math.random() * 200, y: 100 + Math.random() * 200 };
    const node = createNode(type, pos);
    this.workflow.nodes.push(node);
    this.state.selectedNodes = [node.id];
    this.update();
    this.messageService.info(`Added ${type} node`);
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

  updateNodeValue(nodeId: string, paramId: string, value: unknown): void {
    const node = this.workflow.nodes.find((n) => n.id === nodeId);
    if (node) {
      node.values[paramId] = value;
      this.update();
    }
  }

  toggleNodeBypass(nodeId: string): void {
    const node = this.workflow.nodes.find((n) => n.id === nodeId);
    if (node) {
      node.status = node.status === 'bypassed' ? 'idle' : 'bypassed';
      this.update();
    }
  }

  openNodeConfig(node: GeneratorNode): void {
    this.messageService.info(`Configuring ${node.type} node`);
  }

  // ============================================================================
  // Connection Management
  // ============================================================================

  createConnection(
    sourceId: string,
    sourcePort: string,
    targetId: string,
    targetPort: string
  ): void {
    const exists = this.workflow.connections.some(
      (c) => c.sourceId === sourceId && c.targetId === targetId
    );

    if (exists) {
      this.messageService.warn('Connection already exists');
      return;
    }

    this.saveToHistory();
    const connection: NodeConnection = {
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

  deleteConnection(connectionId: string): void {
    this.saveToHistory();
    this.workflow.connections = this.workflow.connections.filter((c) => c.id !== connectionId);
    this.state.selectedConnections = this.state.selectedConnections.filter((id) => id !== connectionId);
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

  // ============================================================================
  // Vibe Coding
  // ============================================================================

  toggleVibeCodingMode(): void {
    this.state.vibeCodingMode = !this.state.vibeCodingMode;
    if (this.state.vibeCodingMode) {
      this.state.libraryOpen = false;
      this.state.previewOpen = false;
    }
    this.update();
  }

  async handleVibeCodingSubmit(prompt: string): Promise<void> {
    this.state.vibePrompt = prompt;
    this.state.generation.generating = true;
    this.state.generation.message = 'AI is building your workflow...';
    this.update();

    // Simulate AI processing
    await new Promise(r => setTimeout(r, 2000));

    // Create a simple workflow from the prompt
    this.workflow = this.createEmptyWorkflow();
    this.workflow.name = `Vibe: ${prompt.substring(0, 30)}...`;

    // Add basic nodes
    const promptNode = createNode(NodeType.PROMPT, { x: 50, y: 100 });
    promptNode.values.text = prompt;

    const modelNode = createNode(NodeType.MODEL_SELECT, { x: 50, y: 250 });
    const loraNode = createNode(NodeType.LORA, { x: 50, y: 400 });

    const stepsNode = createNode(NodeType.STEPS, { x: 400, y: 100 });
    const seedNode = createNode(NodeType.SEED, { x: 400, y: 250 });

    const outputNode = createNode(NodeType.OUTPUT_PREVIEW, { x: 750, y: 175 });

    this.workflow.nodes = [promptNode, modelNode, loraNode, stepsNode, seedNode, outputNode];

    this.state.generation.generating = false;
    this.state.vibeCodingMode = false;
    this.update();
    this.messageService.info('Workflow created from your description');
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

  togglePreviewPanel(): void {
    this.state.previewOpen = !this.state.previewOpen;
    this.update();
  }

  setActiveTab(tab: 'nodes' | 'templates' | 'history'): void {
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

    history.future = [];
    history.past.push(snapshot);
    if (history.past.length > history.maxSize) {
      history.past.shift();
    }

    history.current = history.past.length - 1;
  }

  undo(): void {
    const { history } = this.state;
    if (history.current < 0) return;

    // Use structuredClone for better performance and special type support
    const clonedWorkflow = typeof structuredClone !== 'undefined'
      ? structuredClone(this.workflow)
      : JSON.parse(JSON.stringify(this.workflow));
    history.future.push(clonedWorkflow);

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

    // Use structuredClone for better performance and special type support
    const clonedWorkflow = typeof structuredClone !== 'undefined'
      ? structuredClone(this.workflow)
      : JSON.parse(JSON.stringify(this.workflow));
    history.past.push(clonedWorkflow);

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

  private createEmptyWorkflow(): AssetWorkflow {
    return {
      id: `workflow_${Date.now()}`,
      name: 'Untitled Workflow',
      description: 'A new asset generation workflow',
      assetType: AssetType.SPRITE_PIXEL,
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

  private getPortPosition(
    node: GeneratorNode,
    portId: string,
    type: 'input' | 'output'
  ): Position {
    const portOffset = 40;
    const portIndex = 0; // Simplified

    if (type === 'input') {
      return {
        x: node.position.x,
        y: node.position.y + portOffset,
      };
    } else {
      return {
        x: node.position.x + 280, // Node width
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
      maxX = Math.max(maxX, node.position.x + 280);
      maxY = Math.max(maxY, node.position.y + 200);
    }

    return {
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
    };
  }
}
