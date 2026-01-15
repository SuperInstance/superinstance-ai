/**
 * Spatial Computing Widget - Main UI component for spatial computing interface
 *
 * Provides the primary interface for spatial computing capabilities,
 * including 3D visualization, gesture control, and XR integration.
 *
 * @module SpatialComputingWidget
 *
 * @description
 * This widget integrates all spatial computing functionality:
 *
 * - **3D Component Visualization**: Interactive 3D view of Lambda's architecture
 * - **Gesture Recognition**: Hand tracking and gesture control
 * - **Spatial Collaboration**: Multi-user spatial workspace
 * - **Code Sculpting**: 3D code editing environment
 * - **Agent Interaction**: Spatial AI agent interfaces
 *
 * @architecture
 * The widget orchestrates between:
 * - Three.js renderer for 3D visualization
 * - Gesture recognition system
 * - Backend workers for data synchronization
 * - Theia integration for editor features
 */

import * as React from 'react';
import * as ReactDOM from 'react-dom';
import {
    injectable, inject, postConstruct,
    Emitter, DisposableCollection,
    Widget, DockPanel, WidgetManager
} from '@theia/core/lib/common';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application';
import { MessageService } from '@theia/core/lib/common/message-service';
import { FileSystem, FileService } from '@theia/filesystem/lib/browser';
import { MonacoEditorFactory } from '@theia/monaco/lib/browser/monaco-editor-factory';
import { SpatialComputingAPI, SpatialComponent, SpatialUser, CodeSculptingSession } from '../common';
import { SpatialRenderer } from './SpatialRenderer';
import { GestureRecognizer } from './GestureRecognition';
import { SpatialCollaborationPanel } from './components/SpatialCollaborationPanel';
import { CodeSculptingPanel } from './components/CodeSculptingPanel';
import { AgentInterfacePanel } from './components/AgentInterfacePanel';
import { GestureControlPanel } from './components/GestureControlPanel';

/**
 * Main spatial computing widget class
 */
@injectable()
export class SpatialComputingWidget extends Widget {
    static readonly ID = 'spatial-computing-widget';
    static readonly LABEL = 'Spatial Computing Interface';

    @inject(MessageService)
    protected readonly messageService: MessageService;

    @inject(FileService)
    protected readonly fileService: FileService;

    @inject(MonacoEditorFactory)
    protected readonly monacoEditorFactory: MonacoEditorFactory;

    @inject(SpatialComputingAPI)
    protected readonly spatialAPI: SpatialComputingAPI;

    // Main widget state
    protected widgetElement: HTMLElement;
    protected spatialRenderer: SpatialRenderer;
    protected gestureRecognizer: GestureRecognizer;
    protected collaborationPanel: SpatialCollaborationPanel;
    protected codeSculptingPanel: CodeSculptingPanel;
    protected agentInterfacePanel: AgentInterfacePanel;
    protected gestureControlPanel: GestureControlPanel;

    // Event management
    protected toDispose = new DisposableCollection();
    protected eventEmitter = new Emitter<any>();

    // Current state
    protected currentViewMode: '3d' | '2d' | 'code' | 'collaboration' = '3d';
    protected isXREnabled = false;
    protected session: CodeSculptingSession | null = null;
    protected users = new Map<string, SpatialUser>();
    protected activeComponents = new Map<string, SpatialComponent>();

    @postConstruct()
    protected async init(): Promise<void> {
        this.id = SpatialComputingWidget.ID;
        this.label = SpatialComputingWidget.LABEL;

        // Initialize widget elements
        this.initWidget();

        // Initialize spatial renderer
        await this.initSpatialRenderer();

        // Initialize gesture recognition
        await this.initGestureRecognizer();

        // Initialize UI panels
        await this.initPanels();

        // Setup event handlers
        this.setupEventHandlers();

        // Start spatial computing session
        await this.startSpatialSession();
    }

    /**
     * Initialize main widget DOM structure
     */
    private initWidget(): void {
        this.widgetElement = document.createElement('div');
        this.widgetElement.className = 'spatial-computing-widget';
        this.widgetElement.style.position = 'relative';
        this.widgetElement.style.width = '100%';
        this.widgetElement.style.height = '100%';
        this.widgetElement.style.overflow = 'hidden';

        // Create main layout
        const layout = document.createElement('div');
        layout.className = 'spatial-layout';
        layout.style.display = 'flex';
        layout.style.flexDirection = 'column';
        layout.style.height = '100%';

        // Create header toolbar
        const toolbar = this.createToolbar();
        layout.appendChild(toolbar);

        // Create main content area
        const contentArea = document.createElement('div');
        contentArea.className = 'spatial-content-area';
        contentArea.style.flex = '1';
        contentArea.style.position = 'relative';

        // Add renderer canvas container
        const canvasContainer = document.createElement('div');
        canvasContainer.className = 'spatial-canvas-container';
        canvasContainer.style.position = 'absolute';
        canvasContainer.style.top = '0';
        canvasContainer.style.left = '0';
        canvasContainer.style.width = '100%';
        canvasContainer.style.height = '100%';
        canvasContainer.style.backgroundColor = '#0a0a0a';

        contentArea.appendChild(canvasContainer);
        layout.appendChild(contentArea);

        // Create side panels container
        const sidePanels = document.createElement('div');
        sidePanels.className = 'spatial-side-panels';
        sidePanels.style.display = 'flex';
        sidePanels.style.flexDirection = 'row';

        // Add collaboration panel
        const collaborationContainer = document.createElement('div');
        collaborationContainer.className = 'collaboration-panel-container';
        collaborationContainer.style.width = '300px';
        collaborationContainer.style.backgroundColor = '#1e1e1e';
        collaborationContainer.style.borderRight = '1px solid #333';
        collaborationContainer.style.overflow = 'auto';

        sidePanels.appendChild(collaborationContainer);
        layout.appendChild(sidePanels);

        // Add widget content
        this.widgetElement.appendChild(layout);
        this.node.appendChild(this.widgetElement);

        // Store references for later use
        (this as any).canvasContainer = canvasContainer;
        (this as any).collaborationContainer = collaborationContainer;
    }

    /**
     * Create toolbar with controls
     */
    private createToolbar(): HTMLElement {
        const toolbar = document.createElement('div');
        toolbar.className = 'spatial-toolbar';
        toolbar.style.display = 'flex';
        toolbar.style.alignItems = 'center';
        toolbar.style.padding = '8px';
        toolbar.style.backgroundColor = '#1e1e1e';
        toolbar.style.borderBottom = '1px solid #333';

        // View mode buttons
        const viewModes = [
            { mode: '3d', label: '3D View', icon: '🎮' },
            { mode: '2d', label: '2D View', icon: '📊' },
            { mode: 'code', label: 'Code', icon: '💻' },
            { mode: 'collaboration', label: 'Collaborate', icon: '👥' }
        ];

        viewModes.forEach(({ mode, label, icon }) => {
            const button = document.createElement('button');
            button.className = `spatial-toolbar-button ${this.currentViewMode === mode ? 'active' : ''}`;
            button.textContent = icon;
            button.title = label;
            button.style.marginRight = '8px';
            button.style.padding = '8px';
            button.style.border = 'none';
            button.style.borderRadius = '4px';
            button.style.backgroundColor = 'transparent';
            button.style.color = '#ccc';
            button.style.cursor = 'pointer';

            button.addEventListener('click', () => this.switchViewMode(mode as any));
            toolbar.appendChild(button);
        });

        // Separator
        const separator1 = document.createElement('div');
        separator1.style.width = '1px';
        separator1.style.height = '24px';
        separator1.style.backgroundColor = '#333';
        separator1.style.margin = '0 16px';
        toolbar.appendChild(separator1);

        // XR controls
        const xrButton = document.createElement('button');
        xrButton.className = 'spatial-toolbar-button';
        xrButton.textContent = '🥽';
        xrButton.title = 'Toggle XR Mode';
        xrButton.style.padding = '8px';
        xrButton.style.border = 'none';
        xrButton.style.borderRadius = '4px';
        xrButton.style.backgroundColor = 'transparent';
        xrButton.style.color = this.isXREnabled ? '#4CAF50' : '#ccc';
        xrButton.style.cursor = 'pointer';

        xrButton.addEventListener('click', () => this.toggleXRMode());
        toolbar.appendChild(xrButton);

        // Separator
        const separator2 = document.createElement('div');
        separator2.style.width = '1px';
        separator2.style.height = '24px';
        separator2.style.backgroundColor = '#333';
        separator2.style.margin = '0 16px';
        toolbar.appendChild(separator2);

        // Action buttons
        const actions = [
            { action: 'capture', label: '📸 Capture View', icon: '📸' },
            { action: 'reset', label: '🔄 Reset View', icon: '🔄' },
            { action: 'help', label: '❓ Help', icon: '❓' }
        ];

        actions.forEach(({ action, label, icon }) => {
            const button = document.createElement('button');
            button.className = 'spatial-toolbar-button';
            button.textContent = icon;
            button.title = label;
            button.style.padding = '8px';
            button.style.border = 'none';
            button.style.borderRadius = '4px';
            button.style.backgroundColor = 'transparent';
            button.style.color = '#ccc';
            button.style.cursor = 'pointer';

            button.addEventListener('click', () => this.handleToolbarAction(action));
            toolbar.appendChild(button);
        });

        return toolbar;
    }

    /**
     * Initialize spatial renderer
     */
    private async initSpatialRenderer(): Promise<void> {
        const canvasContainer = (this as any).canvasContainer;

        this.spatialRenderer = new SpatialRenderer(canvasContainer, {
            enableParticles: true,
            enableConnections: true,
            enableAnimations: true,
            enableLabels: true,
            cameraControls: {
                autoRotate: true,
                autoRotateSpeed: 0.5,
                enableZoom: true,
                enablePan: true
            },
            lighting: {
                ambientIntensity: 0.4,
                directionalIntensity: 0.6,
                pointLights: [
                    {
                        position: { x: 10, y: 10, z: 10 },
                        color: '#ffffff',
                        intensity: 1
                    }
                ]
            }
        });

        // Setup event handlers for renderer
        this.spatialRenderer.onComponentRendered((componentId) => {
            this.onComponentClick(componentId);
        });

        this.spatialRenderer.onFrameRendered(() => {
            this.updateFrame();
        });

        this.spatialRenderer.onViewUpdated(() => {
            this.onViewUpdate();
        });
    }

    /**
     * Initialize gesture recognition
     */
    private async initGestureRecognizer(): Promise<void> {
        this.gestureRecognizer = new GestureRecognizer();
        await this.gestureRecognizer.initialize();

        // Setup gesture event handlers
        this.gestureRecognizer.onGestureDetected((gesture, confidence) => {
            this.onGestureDetected(gesture, confidence);
        });

        this.gestureRecognizer.onGestureStart((gestureId, gesture, confidence) => {
            this.onGestureStart(gestureId, gesture, confidence);
        });

        this.gestureRecognizer.onGestureEnd((gestureId) => {
            this.onGestureEnd(gestureId);
        });

        // Start gesture detection loop
        this.startGestureDetection();
    }

    /**
     * Initialize UI panels
     */
    private async initPanels(): Promise<void> {
        // Collaboration panel
        this.collaborationPanel = new SpatialCollaborationPanel(
            this.spatialAPI,
            this.eventEmitter
        );
        const collaborationContainer = (this as any).collaborationContainer;
        ReactDOM.render(
            React.createElement(this.collaborationPanel),
            collaborationContainer
        );

        // Code sculpting panel
        this.codeSculptingPanel = new CodeSculptingPanel(
            this.spatialAPI,
            this.monacoEditorFactory
        );

        // Agent interface panel
        this.agentInterfacePanel = new AgentInterfacePanel(
            this.spatialAPI,
            this.eventEmitter
        );

        // Gesture control panel
        this.gestureControlPanel = new GestureControlPanel(
            this.gestureRecognizer,
            this.spatialAPI
        );
    }

    /**
     * Setup event handlers
     */
    private setupEventHandlers(): void {
        // Listen to spatial API events
        this.spatialAPI.onComponentAdded((component) => {
            this.addComponentToScene(component);
        });

        this.spatialAPI.onComponentUpdated((component) => {
            this.updateComponentInScene(component);
        });

        this.spatialAPI.onComponentRemoved((componentId) => {
            this.removeComponentFromScene(componentId);
        });

        this.spatialAPI.onUserJoined((user) => {
            this.addUser(user);
        });

        this.spatialAPI.onUserLeft((userId) => {
            this.removeUser(userId);
        });

        this.spatialAPI.onAnnotationShared((annotation) => {
            this.handleSharedAnnotation(annotation);
        });
    }

    /**
     * Start spatial computing session
     */
    private async startSpatialSession(): Promise<void> {
        try {
            // Initialize with some default components
            await this.loadDefaultComponents();

            // Start collaboration session
            await this.spatialAPI.joinCollaborationSession('default');

            this.messageService.info('Spatial computing session started');
        } catch (error) {
            console.error('Failed to start spatial session:', error);
            this.messageService.error('Failed to start spatial computing session');
        }
    }

    /**
     * Load default components for demonstration
     */
    private async loadDefaultComponents(): Promise<void> {
        const defaultComponents: SpatialComponent[] = [
            {
                id: 'lambda-core',
                name: 'Lambda Core',
                type: 'lambda',
                position: { x: 0, y: 0, z: 0 },
                rotation: { x: 0, y: 0, z: 0, w: 1 },
                scale: { x: 1, y: 1, z: 1 },
                visible: true,
                interactive: true,
                connections: [],
                metadata: { version: '1.0.0', status: 'active' }
            },
            {
                id: 'xi-ai',
                name: 'Xi AI',
                type: 'xi',
                position: { x: 5, y: 0, z: 0 },
                rotation: { x: 0, y: 0, z: 0, w: 1 },
                scale: { x: 1, y: 1, z: 1 },
                visible: true,
                interactive: true,
                connections: ['lambda-core'],
                metadata: { version: '1.0.0', status: 'active' }
            },
            {
                id: 'mu-spells',
                name: 'Mu Spells',
                type: 'mu',
                position: { x: -5, y: 0, z: 0 },
                rotation: { x: 0, y: 0, z: 0, w: 1 },
                scale: { x: 1, y: 1, z: 1 },
                visible: true,
                interactive: true,
                connections: ['lambda-core'],
                metadata: { version: '1.0.0', status: 'active' }
            }
        ];

        for (const component of defaultComponents) {
            await this.spatialAPI.addComponent(component);
            this.addComponentToScene(component);
        }

        // Create connections
        await this.spatialAPI.connectComponents('lambda-core', 'xi-ai');
        await this.spatialAPI.connectComponents('lambda-core', 'mu-spells');
    }

    /**
     * Add component to 3D scene
     */
    private async addComponentToScene(component: SpatialComponent): Promise<void> {
        await this.spatialRenderer.addComponent(component);
        this.activeComponents.set(component.id, component);
    }

    /**
     * Update component in 3D scene
     */
    private updateComponentInScene(component: SpatialComponent): void {
        this.spatialRenderer.updateComponent(component.id, component);
        this.activeComponents.set(component.id, component);
    }

    /**
     * Remove component from 3D scene
     */
    private removeComponentFromScene(componentId: string): void {
        this.spatialRenderer.removeComponent(componentId);
        this.activeComponents.delete(componentId);
    }

    /**
     * Switch view mode
     */
    private async switchViewMode(mode: '3d' | '2d' | 'code' | 'collaboration'): Promise<void> {
        this.currentViewMode = mode;

        // Update toolbar button states
        const toolbar = this.widgetElement.querySelector('.spatial-toolbar');
        const buttons = toolbar?.querySelectorAll('.spatial-toolbar-button');
        buttons?.forEach((button, index) => {
            if (index < 4) { // View mode buttons
                button.classList.toggle('active',
                    ['3d', '2d', 'code', 'collaboration'][index] === mode
                );
            }
        });

        // Handle view mode changes
        switch (mode) {
            case '3d':
                this.spatialRenderer.start();
                break;
            case '2d':
                this.spatialRenderer.stop();
                // TODO: Implement 2D view
                break;
            case 'code':
                this.spatialRenderer.stop();
                await this.showCodeSculptingView();
                break;
            case 'collaboration':
                this.spatialRenderer.stop();
                await this.showCollaborationView();
                break;
        }

        this.eventEmitter.fire({ type: 'viewModeChanged', mode });
    }

    /**
     * Toggle XR mode
     */
    private async toggleXRMode(): Promise<void> {
        this.isXREnabled = !this.isXREnabled;

        if (this.isXREnabled) {
            await this.enableXR();
        } else {
            await this.disableXR();
        }

        // Update button color
        const toolbar = this.widgetElement.querySelector('.spatial-toolbar');
        const xrButton = toolbar?.querySelector('button[title="Toggle XR Mode"]');
        if (xrButton) {
            xrButton.style.color = this.isXREnabled ? '#4CAF50' : '#ccc';
        }
    }

    /**
     * Enable XR mode
     */
    private async enableXR(): Promise<void> {
        try {
            // Check for WebXR support
            if (!('xr' in navigator)) {
                throw new Error('WebXR not supported');
            }

            // Request immersive session
            const session = await (navigator as any).xr.requestSession('immersive-vr', {
                optionalFeatures: ['hand-tracking', 'local-floor']
            });

            // Setup WebXR session
            await this.spatialRenderer.getRenderer().xr.setSession(session);

            // Start gesture recognition with XR
            await this.startXRGestureDetection();

            this.messageService.info('XR mode enabled');
        } catch (error) {
            console.error('Failed to enable XR:', error);
            this.messageService.error('Failed to enable XR mode');
            this.isXREnabled = false;
        }
    }

    /**
     * Disable XR mode
     */
    private async disableXR(): Promise<void> {
        try {
            const session = this.spatialRenderer.getRenderer().xr.getSession();
            if (session) {
                await session.end();
            }

            this.spatialRenderer.getRenderer().xr.setSession(null);

            this.messageService.info('XR mode disabled');
        } catch (error) {
            console.error('Failed to disable XR:', error);
        }
    }

    /**
     * Start gesture detection for XR
     */
    private async startXRGestureDetection(): Promise<void> {
        // This would set up XR-specific gesture detection
        // using the WebXR Hand Tracking API
        console.log('Starting XR gesture detection');
    }

    /**
     * Show code sculpting view
     */
    private async showCodeSculptingView(): Promise<void> {
        // Switch to code sculpting panel
        const codePanel = document.createElement('div');
        codePanel.className = 'code-sculpting-panel';
        codePanel.style.flex = '1';
        codePanel.style.backgroundColor = '#1e1e1e';

        // Inject code sculpting panel
        const container = this.widgetElement.querySelector('.spatial-content-area');
        if (container) {
            container.innerHTML = '';
            container.appendChild(codePanel);
        }

        ReactDOM.render(
            React.createElement(this.codeSculptingPanel),
            codePanel
        );
    }

    /**
     * Show collaboration view
     */
    private async showCollaborationView(): Promise<void {
        // Enhanced collaboration view
        const collaborationContainer = this.widgetElement.querySelector('.spatial-content-area');
        if (collaborationContainer) {
            collaborationContainer.innerHTML = '';
            collaborationContainer.style.display = 'flex';
            collaborationContainer.style.flexDirection = 'row';
        }

        // Add main collaboration area
        const mainArea = document.createElement('div');
        mainArea.style.flex = '1';
        mainArea.style.backgroundColor = '#0a0a0a';
        collaborationContainer.appendChild(mainArea);

        // Add collaboration panel (re-enlarged)
        const fullCollaborationPanel = document.createElement('div');
        fullCollaborationPanel.style.width = '400px';
        fullCollaborationPanel.style.backgroundColor = '#1e1e1e';
        collaborationContainer.appendChild(fullCollaborationPanel);

        ReactDOM.render(
            React.createElement(this.collaborationPanel, { expanded: true }),
            fullCollaborationPanel
        );
    }

    /**
     * Handle toolbar actions
     */
    private handleToolbarAction(action: string): void {
        switch (action) {
            case 'capture':
                this.captureView();
                break;
            case 'reset':
                this.resetView();
                break;
            case 'help':
                this.showHelp();
                break;
        }
    }

    /**
     * Capture current view as screenshot
     */
    private async captureView(): Promise<void> {
        try {
            const screenshot = await this.spatialRenderer.captureScreenshot();

            // Create download link
            const link = document.createElement('a');
            link.download = `spatial-view-${Date.now()}.png`;
            link.href = screenshot;
            link.click();

            this.messageService.info('View captured');
        } catch (error) {
            console.error('Failed to capture view:', error);
            this.messageService.error('Failed to capture view');
        }
    }

    /**
     * Reset 3D view to default
     */
    private resetView(): void {
        this.spatialRenderer.setViewMode({
            name: 'Default',
            description: 'Default 3D view',
            cameraPreset: {
                position: { x: 0, y: 5, z: 15 },
                target: { x: 0, y: 0, z: 0 },
                up: { x: 0, y: 1, z: 0 }
            },
            filter: {}
        });

        this.messageService.info('View reset');
    }

    /**
     * Show help dialog
     */
    private showHelp(): void {
        const helpContent = `
            <div style="padding: 16px; font-family: Arial, sans-serif;">
                <h2>Spatial Computing Help</h2>
                <h3>Navigation:</h3>
                <ul>
                    <li>Left click + drag: Rotate view</li>
                    <li>Right click + drag: Pan view</li>
                    <li>Mouse wheel: Zoom in/out</li>
                </ul>
                <h3>Gestures:</h3>
                <ul>
                    <li>Point: Select component</li>
                    <li>Grab: Move component</li>
                    <li>Pinch: Scale component</li>
                    <li>Two finger tap: Create connection</li>
                </ul>
                <h3>Keyboard Shortcuts:</h3>
                <ul>
                    <li>Space: Toggle auto-rotation</li>
                    <li>R: Reset view</li>
                    <li>C: Capture screenshot</li>
                    <li>G: Toggle gesture control</li>
                </ul>
            </div>
        `;

        const helpDialog = document.createElement('div');
        helpDialog.style.position = 'fixed';
        helpDialog.style.top = '50%';
        helpDialog.style.left = '50%';
        helpDialog.style.transform = 'translate(-50%, -50%)';
        helpDialog.style.backgroundColor = '#2e2e2e';
        helpDialog.style.border = '1px solid #444';
        helpDialog.style.borderRadius = '8px';
        helpDialog.style.padding = '20px';
        helpDialog.style.zIndex = '1000';
        helpDialog.style.maxWidth = '600px';
        helpDialog.innerHTML = helpContent;

        // Close button
        const closeButton = document.createElement('button');
        closeButton.textContent = '✕';
        closeButton.style.position = 'absolute';
        closeButton.style.top = '8px';
        closeButton.style.right = '8px';
        closeButton.style.border = 'none';
        closeButton.style.background = 'none';
        closeButton.style.color = '#ccc';
        closeButton.style.fontSize = '16px';
        closeButton.style.cursor = 'pointer';
        closeButton.onclick = () => helpDialog.remove();

        helpDialog.appendChild(closeButton);
        document.body.appendChild(helpDialog);
    }

    /**
     * Handle component click
     */
    private async onComponentClick(componentId: string): Promise<void> {
        console.log('Component clicked:', componentId);
        this.messageService.info(`Component ${componentId} selected`);

        // Emit event for external handling
        this.eventEmitter.fire({ type: 'componentSelected', componentId });
    }

    /**
     * Handle gesture detection
     */
    private onGestureDetected(gesture: any, confidence: number): void {
        console.log('Gesture detected:', gesture, confidence);

        // Map gestures to actions
        switch (gesture) {
            case 'point_and_select':
                // Handle selection
                break;
            case 'grab_and_move':
                // Handle movement
                break;
            case 'pinch_and_scale':
                // Handle scaling
                break;
            // Add more gesture handlers
        }
    }

    /**
     * Handle gesture start
     */
    private onGestureStart(gestureId: string, gesture: any, confidence: number): void {
        console.log('Gesture started:', gestureId, gesture);
    }

    /**
     * Handle gesture end
     */
    private onGestureEnd(gestureId: string): void {
        console.log('Gesture ended:', gestureId);
    }

    /**
     * Handle frame update
     */
    private updateFrame(): void {
        // Update frame-specific logic
        // This could include animation updates, state synchronization, etc.
    }

    /**
     * Handle view update
     */
    private onViewUpdate(): void {
        // Handle view parameter changes
    }

    /**
     * Add user to collaboration
     */
    private addUser(user: SpatialUser): void {
        this.users.set(user.id, user);
        this.collaborationPanel?.addUser(user);
    }

    /**
     * Remove user from collaboration
     */
    private removeUser(userId: string): void {
        this.users.delete(userId);
        this.collaborationPanel?.removeUser(userId);
    }

    /**
     * Handle shared annotation
     */
    private handleSharedAnnotation(annotation: any): void {
        // Add visual annotation to the scene
        console.log('Shared annotation:', annotation);
    }

    /**
     * Start gesture detection loop
     */
    private startGestureDetection(): void {
        // This would start a continuous gesture detection loop
        // using camera input or XR hand tracking
        console.log('Starting gesture detection loop');
    }

    /**
     * Dispose widget and resources
     */
    dispose(): void {
        this.toDispose.dispose();

        // Dispose renderer
        this.spatialRenderer?.dispose();

        // Dispose gesture recognizer
        this.gestureRecognizer?.dispose();

        // Clean up React components
        if (this.collaborationPanel) {
            ReactDOM.unmountComponentAtNode((this as any).collaborationContainer);
        }

        super.dispose();
    }
}