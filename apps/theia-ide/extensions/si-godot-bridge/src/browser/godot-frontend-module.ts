/**
 * SuperInstance.AI Godot Frontend Module
 *
 * Optimized frontend components for Theia-Godot integration
 * with real-time performance for in-game vibe-coding.
 */

import { ContainerModule, injectable, inject } from '@theia/core/shared/inversify';
import { FrontendApplication } from '@theia/core/lib/browser/frontend-application';
import { Widget } from '@theia/core/lib/browser/widgets/widget';
import { MessageService } from '@theia/core/lib/common/message-service';
import { WebSocket } from 'ws';

import { GodotBackendContribution } from '../backend/godot-backend-module';
import { SceneOperation, SceneNode, Asset, VibeCommand, HotReloadRequest, BridgeConfig } from '../common/protocol';
import { BRIDGE_CONFIG, SceneOptimizer, AssetOptimizer, PerformanceMonitor } from '../common/index';

@injectable()
export class GodotPanelWidget extends Widget {
  private content: HTMLElement;
  private sceneTree: SceneTreeWidget;
  private viewport: ViewportWidget;
  private inspector: InspectorWidget;
  private statusBar: StatusBarWidget;
  private performanceMonitor: PerformanceMonitor;

  constructor(
    @inject(MessageService) private messageService: MessageService,
    @inject(GodotBackendContribution) private backend: GodotBackendContribution
  ) {
    super();
    this.id = 'godot-panel';
    this.title.label = 'Godot';
    this.title.closable = true;

    this.performanceMonitor = new PerformanceMonitor();
    this.setupUI();
    this.setupEventListeners();
  }

  private setupUI(): void {
    this.content = document.createElement('div');
    this.content.className = 'si-godot-panel-container';

    // Create panel sections
    this.sceneTree = new SceneTreeWidget(this.backend);
    this.viewport = new ViewportWidget();
    this.inspector = new InspectorWidget(this.backend);
    this.statusBar = new StatusBarWidget();

    // Layout using flexbox
    this.content.style.display = 'flex';
    this.content.style.flexDirection = 'column';
    this.content.style.height = '100%';

    // Main content area
    const mainContent = document.createElement('div');
    mainContent.style.display = 'flex';
    mainContent.style.flex = '1';
    mainContent.style.overflow = 'hidden';

    // Left panel - Scene Tree
    const leftPanel = document.createElement('div');
    leftPanel.className = 'si-godot-scene-tree-panel';
    leftPanel.style.width = '300px';
    leftPanel.style.borderRight = '1px solid var(--theia-sideBar-border)';
    leftPanel.appendChild(this.sceneTree.getHTMLElement());

    // Center - Viewport
    const centerPanel = document.createElement('div');
    centerPanel.className = 'si-godot-viewport-panel';
    centerPanel.style.flex = '1';
    centerPanel.appendChild(this.viewport.getHTMLElement());

    // Right panel - Inspector
    const rightPanel = document.createElement('div');
    rightPanel.className = 'si-godot-inspector-panel';
    rightPanel.style.width = '300px';
    rightPanel.style.borderLeft = '1px solid var(--theia-sideBar-border)';
    rightPanel.appendChild(this.inspector.getHTMLElement());

    mainContent.appendChild(leftPanel);
    mainContent.appendChild(centerPanel);
    mainContent.appendChild(rightPanel);

    // Add to main container
    this.content.appendChild(mainContent);
    this.content.appendChild(this.statusBar.getHTMLElement());

    this.node.appendChild(this.content);
  }

  private setupEventListeners(): void {
    // Listen for scene updates
    this.backend.onSceneUpdate.update((operations: SceneOperation[]) => {
      this.handleSceneUpdate(operations);
    });

    // Listen for performance metrics
    const perfInterval = setInterval(() => {
      const stats = this.performanceMonitor.getStats();
      this.statusBar.updatePerformance(stats);
    }, 1000);

    this.onDispose(() => clearInterval(perfInterval));
  }

  private handleSceneUpdate(operations: SceneOperation[]): void {
    // Update scene tree
    this.sceneTree.updateOperations(operations);

    // Update viewport
    this.viewport.updateScene(operations);

    // Update inspector if node is selected
    this.inspector.refresh();

    // Show notification for successful updates
    this.messageService.info(`Applied ${operations.length} scene changes`);
  }
}

@injectable()
export class SceneTreeWidget extends Widget {
  private container: HTMLElement;
  private treeContainer: HTMLElement;
  private selectedNode: SceneNode | null = null;
  private expandedNodes = new Set<string>();
  private sceneNodes = new Map<string, SceneNode>();

  constructor(@inject(GodotBackendContribution) private backend: GodotBackendContribution) {
    super();
    this.container = document.createElement('div');
    this.container.className = 'si-scene-tree';
    this.setupTree();
  }

  getHTMLElement(): HTMLElement {
    return this.container;
  }

  setupTree(): void {
    const header = document.createElement('div');
    header.className = 'si-panel-header';
    header.innerHTML = `
      <div class="si-header-title">Scene Tree</div>
      <div class="si-header-actions">
        <button class="theia-button" title="Add Node">
          <i class="fa fa-plus"></i>
        </button>
        <button class="theia-button" title="Refresh">
          <i class="fa fa-sync"></i>
        </button>
      </div>
    `;

    this.treeContainer = document.createElement('div');
    this.treeContainer.className = 'si-tree-container';

    this.container.appendChild(header);
    this.container.appendChild(this.treeContainer);

    // Load initial scene
    this.loadScene();
  }

  async loadScene(): Promise<void> {
    try {
      const scene = await this.backend.getScene();
      this.renderScene(scene);
    } catch (error) {
      console.error('Failed to load scene:', error);
    }
  }

  renderScene(nodes: SceneNode[]): void {
    // Clear existing tree
    this.treeContainer.innerHTML = '';
    this.sceneNodes.clear();

    // Build node map for quick lookup
    const buildNodeMap = (node: SceneNode) => {
      this.sceneNodes.set(node.id, node);
      node.children.forEach(buildNodeMap);
    };
    nodes.forEach(buildNodeMap);

    // Render tree
    this.renderNodeList(nodes, this.treeContainer, 0);
  }

  renderNodeList(nodes: SceneNode[], parent: HTMLElement, level: number): void {
    nodes.forEach(node => {
      const nodeElement = this.createNodeElement(node, level);
      parent.appendChild(nodeElement);

      if (node.children.length > 0 && this.expandedNodes.has(node.id)) {
        const childrenContainer = document.createElement('div');
        childrenContainer.className = 'si-tree-children';
        this.renderNodeList(node.children, childrenContainer, level + 1);
        nodeElement.appendChild(childrenContainer);
      }
    });
  }

  createNodeElement(node: SceneNode, level: number): HTMLElement {
    const nodeElement = document.createElement('div');
    nodeElement.className = `si-tree-node ${this.selectedNode?.id === node.id ? 'selected' : ''}`;
    nodeElement.style.paddingLeft = `${level * 20 + 8}px`;

    const hasChildren = node.children.length > 0;
    const isExpanded = this.expandedNodes.has(node.id);

    nodeElement.innerHTML = `
      <div class="si-node-content" data-node-id="${node.id}">
        ${hasChildren ? `
          <i class="si-node-toggle fa ${isExpanded ? 'fa-chevron-down' : 'fa-chevron-right'}"></i>
        ` : '<i class="fa fa-circle" style="font-size: 4px; margin: 0 6px;"></i>'}
        <i class="si-node-icon fa ${this.getNodeIcon(node.type)}"></i>
        <span class="si-node-name">${node.name}</span>
      </div>
    `;

    // Event listeners
    const contentElement = nodeElement.querySelector('.si-node-content');
    if (contentElement) {
      contentElement.addEventListener('click', () => {
        this.selectNode(node);
      });

      if (hasChildren) {
        const toggleElement = contentElement.querySelector('.si-node-toggle');
        toggleElement?.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleNode(node.id);
        });
      }
    }

    return nodeElement;
  }

  getNodeIcon(type: string): string {
    const iconMap: Record<string, string> = {
      'Node3D': 'fa-cube',
      'CharacterBody3D': 'fa-user',
      'MeshInstance3D': 'fa-shapes',
      'Camera3D': 'fa-video',
      'CollisionShape3D': 'fa-circle',
      'DirectionalLight3D': 'fa-sun',
      'WorldEnvironment': 'fa-globe',
      'AudioStreamPlayer': 'fa-volume-up',
      'AnimationPlayer': 'fa-play',
      'Label': 'fa-font',
      'Button': 'fa-mouse-pointer',
      'Area': 'fa-vector-square',
      'Timer': 'fa-clock',
      'RigidBody': 'fa-cube',
      'StaticBody': 'fa-cube',
      'Path': 'fa-route',
      'Navigation': 'fa-compass',
    };

    return iconMap[type] || 'fa-cube';
  }

  selectNode(node: SceneNode): void {
    this.selectedNode = node;
    this.renderScene(Array.from(this.sceneNodes.values()));
    // Trigger inspector update
    document.dispatchEvent(new CustomEvent('godot-node-selected', { detail: node }));
  }

  toggleNode(nodeId: string): void {
    if (this.expandedNodes.has(nodeId)) {
      this.expandedNodes.delete(nodeId);
    } else {
      this.expandedNodes.add(nodeId);
    }
    this.renderScene(Array.from(this.sceneNodes.values()));
  }

  updateOperations(operations: SceneOperation[]): void {
    operations.forEach(op => {
      switch (op.type) {
        case 'add':
          this.sceneNodes.set(op.node.id, op.node);
          break;
        case 'remove':
          this.sceneNodes.delete(op.node.id);
          break;
        case 'modify':
          const existing = this.sceneNodes.get(op.node.id);
          if (existing) {
            Object.assign(existing, op.node);
          }
          break;
      }
    });

    this.renderScene(Array.from(this.sceneNodes.values()));
  }
}

@injectable()
export class ViewportWidget extends Widget {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private viewport2D: HTMLElement;
  private viewport3D: HTMLElement;
  private currentMode: '2d' | '3d' = '3d';
  private animationFrame: number | null = null;

  constructor() {
    super();
    this.container = document.createElement('div');
    this.container.className = 'si-godot-viewport';
    this.setupViewport();
  }

  getHTMLElement(): HTMLElement {
    return this.container;
  }

  setupViewport(): void {
    // Toolbar
    const toolbar = document.createElement('div');
    toolbar.className = 'si-viewport-toolbar';

    toolbar.innerHTML = `
      <div class="si-toolbar-group">
        <button class="theia-button" title="3D View" onclick="this.parentElement.parentElement.querySelector('.si-godot-viewport').switchViewport('3d')">
          <i class="fa fa-cube"></i>
        </button>
        <button class="theia-button" title="2D View" onclick="this.parentElement.parentElement.querySelector('.si-godot-viewport').switchViewport('2d')">
          <i class="fa fa-square"></i>
        </button>
      </div>
      <div class="si-toolbar-group">
        <button class="theia-button" title="Play">
          <i class="fa fa-play"></i>
        </button>
        <button class="theia-button" title="Pause">
          <i class="fa fa-pause"></i>
        </button>
        <button class="theia-button" title="Stop">
          <i class="fa fa-stop"></i>
        </button>
      </div>
      <div class="si-toolbar-group">
        <button class="theia-button" title="Grid">
          <i class="fa fa-border-all"></i>
        </button>
        <button class="theia-button" title="Gizmos">
          <i class="fa fa-arrows-alt"></i>
        </button>
      </div>
    `;

    // Viewport container
    const viewportContainer = document.createElement('div');
    viewportContainer.className = 'si-viewport-container';

    // 3D Viewport
    this.viewport3D = document.createElement('div');
    this.viewport3D.className = 'si-viewport-3d active';
    this.canvas = document.createElement('canvas');
    this.canvas.width = 800;
    this.canvas.height = 600;
    this.viewport3D.appendChild(this.canvas);

    // 2D Viewport
    this.viewport2D = document.createElement('div');
    this.viewport2D.className = 'si-viewport-2d';

    // Add to container
    viewportContainer.appendChild(this.viewport3D);
    viewportContainer.appendChild(this.viewport2D);

    this.container.appendChild(toolbar);
    this.container.appendChild(viewportContainer);

    // Start rendering loop
    this.startRenderLoop();
  }

  switchViewport(mode: '2d' | '3d'): void {
    this.currentMode = mode;

    if (mode === '3d') {
      this.viewport3D.classList.add('active');
      this.viewport2D.classList.remove('active');
    } else {
      this.viewport2D.classList.add('active');
      this.viewport3D.classList.remove('active');
    }
  }

  startRenderLoop(): void {
    const render = () => {
      this.render();
      this.animationFrame = requestAnimationFrame(render);
    };
    render();
  }

  render(): void {
    if (this.currentMode === '3d') {
      this.render3D();
    } else {
      this.render2D();
    }
  }

  render3D(): void {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Draw grid
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1;
    for (let i = 0; i <= this.canvas.width; i += 50) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, this.canvas.height);
      ctx.stroke();
    }
    for (let i = 0; i <= this.canvas.height; i += 50) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(this.canvas.width, i);
      ctx.stroke();
    }

    // Draw axes
    const centerX = this.canvas.width / 2;
    const centerY = this.canvas.height / 2;

    // X axis (red)
    ctx.strokeStyle = '#ff0000';
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.lineTo(centerX + 50, centerY);
    ctx.stroke();

    // Y axis (green)
    ctx.strokeStyle = '#00ff00';
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.lineTo(centerX, centerY - 50);
    ctx.stroke();

    // Z axis (blue)
    ctx.strokeStyle = '#0000ff';
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.lineTo(centerX - 35, centerY - 35);
    ctx.stroke();
  }

  render2D(): void {
    // Simple 2D rendering placeholder
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Draw 2D grid
    ctx.strokeStyle = '#ddd';
    ctx.lineWidth = 1;
    for (let i = 0; i <= this.canvas.width; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, this.canvas.height);
      ctx.stroke();
    }
    for (let i = 0; i <= this.canvas.height; i += 32) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(this.canvas.width, i);
      ctx.stroke();
    }
  }

  updateScene(operations: SceneOperation[]): void {
    // Handle scene updates for rendering
    operations.forEach(op => {
      // This would update the 3D/2D scene representation
      // For now, just trigger a re-render
      if (this.currentMode === '3d') {
        this.render3D();
      } else {
        this.render2D();
      }
    });
  }
}

@injectable()
export class InspectorWidget extends Widget {
  private container: HTMLElement;
  private propertiesContainer: HTMLElement;

  constructor(@inject(GodotBackendContribution) private backend: GodotBackendContribution) {
    super();
    this.container = document.createElement('div');
    this.container.className = 'si-inspector';
    this.setupInspector();
  }

  getHTMLElement(): HTMLElement {
    return this.container;
  }

  setupInspector(): void {
    const header = document.createElement('div');
    header.className = 'si-panel-header';
    header.innerHTML = `
      <div class="si-header-title">Inspector</div>
      <div class="si-header-actions">
        <button class="theia-button" title="Refresh">
          <i class="fa fa-sync"></i>
        </button>
      </div>
    `;

    this.propertiesContainer = document.createElement('div');
    this.propertiesContainer.className = 'si-inspector-properties';

    this.container.appendChild(header);
    this.container.appendChild(this.propertiesContainer);

    // Show placeholder content
    this.showPlaceholder();
  }

  showPlaceholder(): void {
    this.propertiesContainer.innerHTML = `
      <div class="si-inspector-placeholder">
        <i class="fa fa-mouse-pointer"></i>
        <p>Select a node to inspect its properties</p>
      </div>
    `;
  }

  refresh(): void {
    // This would fetch selected node properties from backend
    // For now, refresh existing properties
    const nodeData = this.getSelectedNodeData();
    if (nodeData) {
      this.renderProperties(nodeData);
    } else {
      this.showPlaceholder();
    }
  }

  getSelectedNodeData(): any {
    // This would get the currently selected node data
    // For now, return mock data
    return {
      transform: {
        position: { x: 0, y: 1, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
      },
      mesh: {
        material: 'StandardMaterial',
        mesh: 'BoxMesh',
      },
    };
  }

  renderProperties(data: any): void {
    this.propertiesContainer.innerHTML = '';

    const renderProperty = (key: string, value: any, parent: HTMLElement) => {
      const propertyDiv = document.createElement('div');
      propertyDiv.className = 'si-inspector-property';

      const label = document.createElement('label');
      label.textContent = key;

      const valueContainer = document.createElement('div');
      valueContainer.className = 'si-inspector-value';

      if (typeof value === 'object' && value !== null) {
        // Nested object
        const expandBtn = document.createElement('i');
        expandBtn.className = 'fa fa-chevron-right';
        valueContainer.appendChild(expandBtn);

        const nestedContainer = document.createElement('div');
        nestedContainer.className = 'si-inspector-nested';
        nestedContainer.style.display = 'none';

        Object.entries(value).forEach(([nestedKey, nestedValue]) => {
          renderProperty(nestedKey, nestedValue, nestedContainer);
        });

        expandBtn.addEventListener('click', () => {
          const isExpanded = nestedContainer.style.display === 'block';
          nestedContainer.style.display = isExpanded ? 'none' : 'block';
          expandBtn.className = isExpanded ? 'fa fa-chevron-right' : 'fa fa-chevron-down';
        });

        valueContainer.appendChild(nestedContainer);
      } else {
        // Simple value
        const valueSpan = document.createElement('span');
        valueSpan.textContent = String(value);
        valueContainer.appendChild(valueSpan);
      }

      propertyDiv.appendChild(label);
      propertyDiv.appendChild(valueContainer);
      parent.appendChild(propertyDiv);
    };

    Object.entries(data).forEach(([key, value]) => {
      renderProperty(key, value, this.propertiesContainer);
    });
  }
}

@injectable()
export class StatusBarWidget extends Widget {
  private container: HTMLElement;
  private fpsElement: HTMLElement;
  private memoryElement: HTMLElement;
  private latencyElement: HTMLElement;

  constructor() {
    super();
    this.container = document.createElement('div');
    this.container.className = 'si-status-bar';
    this.setupStatusBar();
  }

  getHTMLElement(): HTMLElement {
    return this.container;
  }

  setupStatusBar(): void {
    this.container.style.display = 'flex';
    this.container.style.justifyContent = 'space-between';
    this.container.style.alignItems = 'center';
    this.container.style.padding = '4px 8px';
    this.container.style.backgroundColor = 'var(--theia-editorWidget-background)';
    this.container.style.borderTop = '1px solid var(--theia-editorWidget-border)';

    // FPS Counter
    this.fpsElement = document.createElement('div');
    this.fpsElement.innerHTML = '<i class="fa fa-tachometer-alt"></i> <span id="fps">60</span> FPS';

    // Memory Usage
    this.memoryElement = document.createElement('div');
    this.memoryElement.innerHTML = '<i class="fa fa-memory"></i> <span id="memory">0</span> MB';

    // Network Latency
    this.latencyElement = document.createElement('div');
    this.latencyElement.innerHTML = '<i class="fa fa-wifi"></i> <span id="latency">0</span> ms';

    this.container.appendChild(this.fpsElement);
    this.container.appendChild(this.memoryElement);
    this.container.appendChild(this.latencyElement);
  }

  updatePerformance(stats: any): void {
    // Update FPS
    const fpsElement = this.container.querySelector('#fps');
    if (fpsElement) {
      fpsElement.textContent = Math.round(stats.avgFrameRate);
    }

    // Update Memory
    const memoryElement = this.container.querySelector('#memory');
    if (memoryElement) {
      memoryElement.textContent = Math.round(stats.avgMemoryUsage / 1024 / 1024);
    }

    // Update Latency
    const latencyElement = this.container.querySelector('#latency');
    if (latencyElement) {
      latencyElement.textContent = Math.round(stats.avgNetworkLatency);
    }
  }
}

export const godotFrontendModule = new ContainerModule((bind, unbind, isBound, rebind) => {
  bind(GodotPanelWidget).toSelf().inSingletonScope();
  bind(SceneTreeWidget).toSelf().inSingletonScope();
  bind(ViewportWidget).toSelf().inSingletonScope();
  bind(InspectorWidget).toSelf().inSingletonScope();
  bind(StatusBarWidget).toSelf().inSingletonScope();
});