/**
 * Common types and interfaces for spatial computing
 */

// ============================================================================
// Spatial Coordinate System
// ============================================================================

export interface Vector3D {
  x: number;
  y: number;
  z: number;
}

export interface Quaternion {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface SpatialTransform {
  position: Vector3D;
  rotation: Quaternion;
  scale: Vector3D;
}

// ============================================================================
// XR Interaction States
// ============================================================================

export enum XRInputDeviceType {
  CONTROLLER = 'controller',
  HAND = 'hand',
  EYE_TRACKING = 'eye_tracking',
  VOICE = 'voice'
}

export enum XRGestureType {
  POINT = 'point',
  GRAB = 'grab',
  PINCH = 'pinch',
  SWIPE = 'swipe',
  ROTATE = 'rotate',
  TWO_FINGER_TAP = 'two_finger_tap'
}

export interface XRInteractionState {
  deviceType: XRInputDeviceType;
  isConnected: boolean;
  batteryLevel?: number;
  position: Vector3D;
  rotation: Quaternion;
  gestures: XRGestureType[];
  primaryButtonPressed: boolean;
  secondaryButtonPressed: boolean;
  gripButtonPressed: boolean;
  triggerButtonPressed: boolean;
}

// ============================================================================
// Spatial Component System
// ============================================================================

export interface SpatialComponent {
  id: string;
  name: string;
  type: 'lambda' | 'xi' | 'mu' | 'pi' | 'tau' | 'kappa' | 'custom';
  position: Vector3D;
  rotation: Quaternion;
  scale: Vector3D;
  visible: boolean;
  interactive: boolean;
  connections: string[];
  metadata: Record<string, any>;
}

export interface LambdaComponent extends SpatialComponent {
  type: 'lambda';
  componentId: string;
  version: string;
  status: 'active' | 'inactive' | 'updating' | 'error';
  performance: {
    cpu: number;
    memory: number;
    network: number;
  };
}

export interface HotComponent extends SpatialComponent {
  type: 'hot_component';
  targetComponent: string;
  swapStrategy: 'hot_swap' | 'warm_swap' | 'cold_swap';
  progress: number;
  status: 'ready' | 'swapping' | 'completed' | 'failed';
}

// ============================================================================
// Spatial Visualization System
// ============================================================================

export interface SpatialVisualizationConfig {
  enableParticles: boolean;
  enableConnections: boolean;
  enableAnimations: boolean;
  enableLabels: boolean;
  cameraControls: {
    autoRotate: boolean;
    autoRotateSpeed: number;
    enableZoom: boolean;
    enablePan: boolean;
  };
  lighting: {
    ambientIntensity: number;
    directionalIntensity: number;
    pointLights: Array<{
      position: Vector3D;
      color: string;
      intensity: number;
    }>;
  };
}

export interface SpatialViewMode {
  name: string;
  description: string;
  cameraPreset: {
    position: Vector3D;
    target: Vector3D;
    up: Vector3D;
  };
  filter: {
    componentTypes?: string[];
    status?: string[];
    search?: string;
  };
}

// ============================================================================
// XR Debugging System
// ============================================================================

export interface SpatialDebugInfo {
  position: Vector3D;
  rotation: Quaternion;
  velocity: Vector3D;
  acceleration: Vector3D;
  errors: Array<{
    type: string;
    message: string;
    severity: 'info' | 'warning' | 'error' | 'critical';
    timestamp: number;
  }>;
}

export interface ErrorVisualization {
  id: string;
  type: 'error' | 'warning' | 'info';
  position: Vector3D;
  radius: number;
  color: string;
  message: string;
  lifetime: number;
}

// ============================================================================
// Spatial Collaboration System
// ============================================================================

export interface SpatialUser {
  id: string;
  name: string;
  avatar: string;
  position: Vector3D;
  rotation: Quaternion;
  activeComponent?: string;
  cursors: Array<{
    id: string;
    position: Vector3D;
    component: string;
  }>;
}

export interface CollaborationSession {
  id: string;
  users: SpatialUser[];
  sharedView: {
    cameraPosition: Vector3D;
    cameraRotation: Quaternion;
    selectedComponents: string[];
    annotations: Array<{
      id: string;
      userId: string;
      position: Vector3D;
      message: string;
      timestamp: number;
    }>;
  };
}

// ============================================================================
// Code Sculpting System
// ============================================================================

export interface CodeBlock {
  id: string;
  content: string;
  language: string;
  position: Vector3D;
  rotation: Quaternion;
  connections: string[];
  dependencies: string[];
  isExpanded: boolean;
  isEditable: boolean;
}

export interface CodeSculptingSession {
  blocks: CodeBlock[];
  activeBlock?: string;
  cameraTarget: Vector3D;
  viewMode: 'linear' | 'hierarchical' | 'network';
  editorMode: 'text' | 'visual' | 'hybrid';
}

// ============================================================================
// Agent Spatial Interface
// ============================================================================

export interface AgentAvatar {
  id: string;
  agentType: 'lambda' | 'xi' | 'mu' | 'pi' | 'tau' | 'kappa';
  position: Vector3D;
  rotation: Quaternion;
  scale: Vector3D;
  animations: {
    idle: string;
    active: string;
    working: string;
    error: string;
  };
  interactions: Array<{
    type: 'speech' | 'gesture' | 'teleport';
    target: string;
    timestamp: number;
  }>;
}

export interface SpatialAgentInterface {
  agents: AgentAvatar[];
  activeAgent?: string;
  conversationSpace: {
    messages: Array<{
      id: string;
      agentId: string;
      content: string;
      position: Vector3D;
      lifetime: number;
    }>;
  };
  taskVisualizations: Array<{
    agentId: string;
    taskId: string;
    type: 'coding' | 'debugging' | 'optimizing';
    progress: number;
    position: Vector3D;
  }>;
}

// ============================================================================
// Gesture Recognition System
// ============================================================================

export interface GesturePattern {
  id: string;
  name: string;
  description: string;
  sequence: XRGestureType[];
  threshold: number;
  action: string;
  target: 'component' | 'camera' | 'ui' | 'code';
}

export interface GestureRecognitionResult {
  patternId: string;
  confidence: number;
  startTime: number;
  endTime: number;
  position: Vector3D;
  targetId?: string;
}

// ============================================================================
// Spatial Computing API
// ============================================================================

export interface SpatialComputingAPI {
  // Component management
  addComponent(component: SpatialComponent): Promise<void>;
  updateComponent(id: string, updates: Partial<SpatialComponent>): Promise<void>;
  removeComponent(id: string): Promise<void>;
  connectComponents(sourceId: string, targetId: string): Promise<void>;
  disconnectComponents(sourceId: string, targetId: string): Promise<void>;

  // XR interaction
  registerDevice(device: XRInteractionState): Promise<void>;
  unregisterDevice(deviceId: string): Promise<void>;
  recognizeGesture(handId: string, gesture: XRGestureType): Promise<GestureRecognitionResult>;
  executeGestureAction(result: GestureRecognitionResult): Promise<void>;

  // Visualization
  updateVisualization(config: SpatialVisualizationConfig): Promise<void>;
  setViewMode(mode: SpatialViewMode): Promise<void>;
  captureScreenshot(): Promise<string>;

  // Collaboration
  joinCollaborationSession(sessionId: string): Promise<CollaborationSession>;
  leaveCollaborationSession(sessionId: string): Promise<void>;
  shareAnnotation(annotation: SpatialUser['cursors'][0]): Promise<void>;
  teleportUser(userId: string, position: Vector3D): Promise<void>;

  // Code sculpting
  createCodeBlock(content: string, position: Vector3D): Promise<CodeBlock>;
  updateCodeBlock(id: string, updates: Partial<CodeBlock>): Promise<void>;
  connectCodeBlocks(sourceId: string, targetId: string): Promise<void>;
  compileCodeSculpting(session: CodeSculptingSession): Promise<string>;

  // Agent interface
  spawnAgent(agent: AgentAvatar): Promise<void>;
  updateAgentPosition(agentId: string, position: Vector3D): Promise<void>;
  sendMessageToAgent(agentId: string, message: string): Promise<void>;
  requestAgentTask(agentId: string, task: string): Promise<void>;

  // Debugging
  setDebugVisibility(visible: boolean): Promise<void>;
  createErrorVisualization(error: ErrorVisualization): Promise<void>;
  clearDebugVisualizations(): Promise<void>;
}

// ============================================================================
// Events
// ============================================================================

export interface SpatialComputingEvents {
  onComponentAdded: (component: SpatialComponent) => void;
  onComponentUpdated: (component: SpatialComponent) => void;
  onComponentRemoved: (componentId: string) => void;
  onDeviceConnected: (device: XRInteractionState) => void;
  onDeviceDisconnected: (deviceId: string) => void;
  onGestureRecognized: (result: GestureRecognitionResult) => void;
  onViewModeChanged: (mode: SpatialViewMode) => void;
  onUserJoined: (user: SpatialUser) => void;
  onUserLeft: (userId: string) => void;
  onAnnotationShared: (annotation: SpatialUser['cursors'][0]) => void;
  onCodeBlockCreated: (block: CodeBlock) => void;
  onAgentSpawned: (agent: AgentAvatar) => void;
  onErrorVisualized: (error: ErrorVisualization) => void;
}