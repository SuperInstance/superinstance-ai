/**
 * SuperInstance.AI - Collaborative Vibe-Coding
 *
 * Multiplayer vibe-coding experience with real-time collaboration.
 * Shows multiple agents/users working together with visual cursors,
 * presence indicators, and shared canvas.
 *
 * @module CollaborativeVibeCoding
 */

import * as React from 'react';
import { particleSystem, soundEffects, celebrations } from '@superinstance/juice';

// ============================================================================
// Types
// ============================================================================

export interface Collaborator {
  id: string;
  name: string;
  avatar: string;
  color: string;
  cursor?: CursorPosition;
  status: 'active' | 'idle' | 'away';
  currentTask?: string;
  isAgent?: boolean;
}

export interface CursorPosition {
  x: number;
  y: number;
  line?: number;
  column?: number;
  filePath?: string;
}

export interface SharedCanvas {
  id: string;
  participants: Collaborator[];
  activeTask: string;
  canvas: CanvasElement[];
}

export interface CanvasElement {
  id: string;
  type: 'text' | 'shape' | 'image' | 'code';
  x: number;
  y: number;
  content: any;
  createdBy: string;
  collaborators: string[];
}

export interface CollaborativeVibeCodingProps {
  sessionId: string;
  currentUserId: string;
  onTaskAssignment?: (task: string, agentId: string) => void;
  onCanvasUpdate?: (element: CanvasElement) => void;
}

// ============================================================================
// Collaborative Vibe-Coding Component
// ============================================================================

export const CollaborativeVibeCoding: React.FC<CollaborativeVibeCodingProps> = ({
  sessionId,
  currentUserId,
  onTaskAssignment,
  onCanvasUpdate,
}) => {
  // Collaboration state
  const [collaborators, setCollaborators] = React.useState<Collaborator[]>([]);
  const [activeTask, setActiveTask] = React.useState('');
  const [sharedCanvas, setSharedCanvas] = React.useState<CanvasElement[]>([]);

  // UI state
  const [showPresence, setShowPresence] = React.useState(true);
  const [showCanvas, setShowCanvas] = React.useState(true);
  const [selectedAgent, setSelectedAgent] = React.useState<string | null>(null);

  // Refs
  const canvasRef = React.useRef<HTMLDivElement>(null);

  // ============================================================================
  // Initialize Collaboration
  // ============================================================================

  React.useEffect(() => {
    // Initialize mock collaborators (agents + users)
    const mockCollaborators: Collaborator[] = [
      {
        id: 'agent-architect',
        name: 'Architect Agent',
        avatar: '🏗️',
        color: '#4ECDC4',
        status: 'active',
        currentTask: 'Designing system architecture',
        isAgent: true,
      },
      {
        id: 'agent-builder',
        name: 'Builder Agent',
        avatar: '🔨',
        color: '#FF6B6B',
        status: 'active',
        currentTask: 'Implementing user authentication',
        isAgent: true,
      },
      {
        id: 'agent-tester',
        name: 'Tester Agent',
        avatar: '🧪',
        color: '#FFA07A',
        status: 'idle',
        currentTask: 'Writing test cases',
        isAgent: true,
      },
      {
        id: 'user-jane',
        name: 'Jane',
        avatar: '👩‍💻',
        color: '#98D8C8',
        status: 'active',
        currentTask: 'Reviewing PR #42',
        isAgent: false,
      },
    ];

    setCollaborators(mockCollaborators);
    setActiveTask('Build real-time collaboration features');

    // Initialize shared canvas
    const mockCanvas: CanvasElement[] = [
      {
        id: 'elem-1',
        type: 'code',
        x: 100,
        y: 100,
        content: {
          text: 'export function collaborate() {',
          language: 'typescript',
        },
        createdBy: 'agent-architect',
        collaborators: ['agent-builder', 'user-jane'],
      },
      {
        id: 'elem-2',
        type: 'shape',
        x: 300,
        y: 150,
        content: {
          shape: 'rectangle',
          width: 200,
          height: 100,
          color: '#4ECDC4',
        },
        createdBy: 'agent-builder',
        collaborators: [],
      },
    ];

    setSharedCanvas(mockCanvas);

    // Start cursor animation
    const interval = setInterval(() => {
      animateCursors();
    }, 100);

    return () => clearInterval(interval);
  }, []);

  // ============================================================================
  // Cursor Animation
  // ============================================================================

  const animateCursors = React.useCallback(() => {
    setCollaborators(prev =>
      prev.map(collab => {
        if (collab.id === currentUserId || !collab.cursor) return collab;

        // Random cursor movement
        const newX = collab.cursor.x + (Math.random() - 0.5) * 20;
        const newY = collab.cursor.y + (Math.random() - 0.5) * 20;

        return {
          ...collab,
          cursor: {
            ...collab.cursor,
            x: Math.max(0, Math.min(newX, 800)),
            y: Math.max(0, Math.min(newY, 600)),
          },
        };
      })
    );
  }, [currentUserId]);

  // ============================================================================
  // Task Assignment
  // ============================================================================

  const handleAssignTask = (agentId: string, task: string) => {
    const agent = collaborators.find(c => c.id === agentId);
    if (!agent) return;

    // Update agent status
    setCollaborators(prev =>
      prev.map(c =>
        c.id === agentId
          ? { ...c, status: 'active' as const, currentTask: task }
          : c
      )
    );

    // Trigger celebration
    particleSystem.burst('collab-canvas', {
      x: Math.random() * 800,
      y: Math.random() * 600,
    } as any, {
      count: 30,
      colors: [agent.color, '#4ECDC4', '#FFD700'],
      size: { min: 3, max: 6 },
      speed: { min: 2, max: 4 },
      lifetime: 1500,
      gravity: 0.1,
      spread: Math.PI * 2,
    });

    soundEffects.play({ type: 'magic' });

    onTaskAssignment?.(task, agentId);
  };

  // ============================================================================
  // Canvas Interaction
  // ============================================================================

  const handleCanvasClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    // Create new canvas element
    const newElement: CanvasElement = {
      id: `elem-${Date.now()}`,
      type: 'shape',
      x,
      y,
      content: {
        shape: 'circle',
        radius: 20,
        color: collaborators.find(c => c.id === currentUserId)?.color || '#4ECDC4',
      },
      createdBy: currentUserId,
      collaborators: [],
    };

    setSharedCanvas(prev => [...prev, newElement]);

    // Visual feedback
    particleSystem.burst('collab-canvas', { x, y } as any, {
      count: 20,
      colors: ['#4ECDC4', '#FFD700'],
      size: { min: 2, max: 5 },
      speed: { min: 1, max: 3 },
      lifetime: 1000,
      gravity: 0.1,
      spread: Math.PI * 2,
    });

    soundEffects.play({ type: 'typing' });

    onCanvasUpdate?.(newElement);
  };

  // ============================================================================
  // Render
  // ============================================================================

  const activeAgents = collaborators.filter(c => c.isAgent && c.status === 'active');
  const activeUsers = collaborators.filter(c => !c.isAgent && c.status === 'active');

  return (
    <div className="collaborative-vibe-coding">
      {/* Presence Panel */}
      {showPresence && (
        <div className="presence-panel">
          <div className="presence-header">
            <h3>
              <i className="fa fa-users" />
              Active Now
            </h3>
            <button
              className="presence-toggle"
              onClick={() => setShowPresence(false)}
            >
              <i className="fa fa-chevron-down" />
            </button>
          </div>

          {/* Agents */}
          <div className="presence-section">
            <div className="presence-section-title">
              <i className="fa fa-robot" />
              AI Agents
            </div>
            {collaborators.filter(c => c.isAgent).map(agent => (
              <CollaboratorCard
                key={agent.id}
                collaborator={agent}
                selected={selectedAgent === agent.id}
                onClick={() => setSelectedAgent(agent.id)}
                onAssignTask={(task) => handleAssignTask(agent.id, task)}
              />
            ))}
          </div>

          {/* Users */}
          <div className="presence-section">
            <div className="presence-section-title">
              <i className="fa fa-user" />
              Team Members
            </div>
            {collaborators.filter(c => !c.isAgent).map(user => (
              <CollaboratorCard
                key={user.id}
                collaborator={user}
                selected={selectedAgent === user.id}
                onClick={() => setSelectedAgent(user.id)}
              />
            ))}
          </div>
        </div>
      )}

      {!showPresence && (
        <button
          className="presence-expand"
          onClick={() => setShowPresence(true)}
        >
          <i className="fa fa-users" />
          {collaborators.length}
        </button>
      )}

      {/* Shared Canvas */}
      {showCanvas && (
        <div className="shared-canvas-container">
          <div className="shared-canvas-header">
            <h3>
              <i className="fa fa-chalkboard" />
              Shared Canvas
            </h3>
            <div className="canvas-controls">
              <button
                className="canvas-control-btn"
                onClick={() => setShowCanvas(false)}
                title="Minimize canvas"
              >
                <i className="fa fa-minus" />
              </button>
            </div>
          </div>

          <div
            ref={canvasRef}
            className="shared-canvas"
            onClick={handleCanvasClick}
          >
            {/* Canvas Elements */}
            {sharedCanvas.map(element => (
              <CanvasElementView
                key={element.id}
                element={element}
                collaborators={collaborators}
              />
            ))}

            {/* Collaborator Cursors */}
            {collaborators
              .filter(c => c.id !== currentUserId && c.cursor)
              .map(collab => (
                <CollaboratorCursor
                  key={collab.id}
                  collaborator={collab}
                />
              ))}
          </div>

          {/* Active Task Display */}
          {activeTask && (
            <div className="active-task-banner">
              <i className="fa fa-bullseye" />
              <span>{activeTask}</span>
              <div className="task-progress">
                {activeAgents.map(agent => (
                  <div
                    key={agent.id}
                    className="task-agent"
                    style={{ backgroundColor: agent.color }}
                    title={agent.name}
                  >
                    {agent.avatar}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {!showCanvas && (
        <button
          className="canvas-expand"
          onClick={() => setShowCanvas(true)}
        >
          <i className="fa fa-chalkboard" />
          Canvas
        </button>
      )}

      {/* Collaboration Stats */}
      <div className="collab-stats">
        <div className="stat-badge">
          <i className="fa fa-robot" />
          {activeAgents.length} agents active
        </div>
        <div className="stat-badge">
          <i className="fa fa-user" />
          {activeUsers.length} users online
        </div>
        <div className="stat-badge">
          <i className="fa fa-shapes" />
          {sharedCanvas.length} elements
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Collaborator Card Component
// ============================================================================

interface CollaboratorCardProps {
  collaborator: Collaborator;
  selected: boolean;
  onClick: () => void;
  onAssignTask?: (task: string) => void;
}

const CollaboratorCard: React.FC<CollaboratorCardProps> = ({
  collaborator,
  selected,
  onClick,
  onAssignTask,
}) => {
  const [showTaskInput, setShowTaskInput] = React.useState(false);
  const [taskInput, setTaskInput] = React.useState('');

  const handleAssignTask = () => {
    if (taskInput.trim()) {
      onAssignTask?.(taskInput);
      setTaskInput('');
      setShowTaskInput(false);
    }
  };

  return (
    <div
      className={`collaborator-card ${selected ? 'selected' : ''} ${collaborator.status}`}
      onClick={onClick}
      style={{ borderLeftColor: collaborator.color }}
    >
      <div className="collaborator-avatar">
        {collaborator.avatar}
      </div>
      <div className="collaborator-info">
        <div className="collaborator-name">{collaborator.name}</div>
        <div className="collaborator-status">
          {collaborator.currentTask || (
            <span className="status-idle">Waiting for task...</span>
          )}
        </div>
      </div>
      <div className="collaborator-actions">
        {collaborator.isAgent && (
          <button
            className="assign-task-btn"
            onClick={(e) => {
              e.stopPropagation();
              setShowTaskInput(!showTaskInput);
            }}
          >
            <i className="fa fa-plus" />
          </button>
        )}
      </div>

      {/* Task Assignment Input */}
      {showTaskInput && (
        <div className="task-assignment-input" onClick={(e) => e.stopPropagation()}>
          <input
            type="text"
            placeholder="Assign task..."
            value={taskInput}
            onChange={(e) => setTaskInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleAssignTask()}
            autoFocus
          />
          <button onClick={handleAssignTask}>
            <i className="fa fa-check" />
          </button>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Collaborator Cursor Component
// ============================================================================

interface CollaboratorCursorProps {
  collaborator: Collaborator;
}

const CollaboratorCursor: React.FC<CollaboratorCursorProps> = ({ collaborator }) => {
  if (!collaborator.cursor) return null;

  return (
    <div
      className="collaborator-cursor"
      style={{
        left: collaborator.cursor.x,
        top: collaborator.cursor.y,
        borderColor: collaborator.color,
      }}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke={collaborator.color}
        strokeWidth="2"
      >
        <path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z" />
      </svg>
      <div
        className="cursor-label"
        style={{ backgroundColor: collaborator.color }}
      >
        {collaborator.avatar} {collaborator.name}
      </div>
    </div>
  );
};

// ============================================================================
// Canvas Element Component
// ============================================================================

interface CanvasElementViewProps {
  element: CanvasElement;
  collaborators: Collaborator[];
}

const CanvasElementView: React.FC<CanvasElementViewProps> = ({ element, collaborators }) => {
  const creator = collaborators.find(c => c.id === element.createdBy);
  const collaboratorsOnElement = element.collaborators
    .map(id => collaborators.find(c => c.id === id))
    .filter(Boolean);

  const renderElement = () => {
    switch (element.type) {
      case 'shape':
        const shape = element.content as any;
        if (shape.shape === 'rectangle') {
          return (
            <div
              className="canvas-rectangle"
              style={{
                width: shape.width,
                height: shape.height,
                backgroundColor: shape.color,
              }}
            />
          );
        }
        if (shape.shape === 'circle') {
          return (
            <div
              className="canvas-circle"
              style={{
                width: shape.radius * 2,
                height: shape.radius * 2,
                backgroundColor: shape.color,
                borderRadius: '50%',
              }}
            />
          );
        }
        return null;

      case 'code':
        const code = element.content as any;
        return (
          <div className="canvas-code">
            <pre>
              <code>{code.text}</code>
            </pre>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div
      className="canvas-element"
      style={{
        left: element.x,
        top: element.y,
        borderColor: creator?.color,
      }}
    >
      {renderElement()}

      {/* Collaborator Avatars */}
      <div className="element-collaborators">
        {creator && (
          <div
            className="collaborator-avatar-small"
            style={{ borderColor: creator.color }}
            title={creator.name}
          >
            {creator.avatar}
          </div>
        )}
        {collaboratorsOnElement.map(c => (
          <div
            key={c!.id}
            className="collaborator-avatar-small"
            style={{ borderColor: c!.color }}
            title={c!.name}
          >
            {c!.avatar}
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// Styles (to be moved to CSS file)
// ============================================================================

const COLLAB_STYLES = `
.collaborative-vibe-coding {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
  color: #eee;
  overflow: hidden;
}

.presence-panel {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 280px;
  background: rgba(255, 255, 255, 0.05);
  border-right: 1px solid rgba(255, 255, 255, 0.1);
  display: flex;
  flex-direction: column;
  z-index: 10;
}

.presence-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 15px 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.presence-header h3 {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: 1rem;
}

.presence-toggle {
  background: transparent;
  border: none;
  color: rgba(255, 255, 255, 0.5);
  cursor: pointer;
  padding: 5px;
}

.presence-expand {
  position: absolute;
  left: 10px;
  top: 50%;
  transform: translateY(-50%);
  background: rgba(78, 205, 196, 0.2);
  border: 1px solid #4ecdc4;
  border-radius: 50%;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #4ecdc4;
  cursor: pointer;
  z-index: 10;
  transition: all 0.3s ease;
}

.presence-expand:hover {
  background: #4ecdc4;
  color: #1a1a2e;
}

.presence-section {
  padding: 15px 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}

.presence-section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.85rem;
  color: rgba(255, 255, 255, 0.5);
  margin-bottom: 10px;
  text-transform: uppercase;
  letter-spacing: 1px;
}

.collaborator-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px;
  margin-bottom: 8px;
  background: rgba(255, 255, 255, 0.03);
  border-left: 3px solid;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.3s ease;
  position: relative;
}

.collaborator-card:hover {
  background: rgba(255, 255, 255, 0.05);
  transform: translateX(5px);
}

.collaborator-card.selected {
  background: rgba(78, 205, 196, 0.1);
  border-left-color: #4ecdc4;
}

.collaborator-card.active {
  border-left-style: solid;
}

.collaborator-card.idle {
  border-left-style: dashed;
  opacity: 0.6;
}

.collaborator-avatar {
  font-size: 1.5rem;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 50%;
}

.collaborator-info {
  flex: 1;
  min-width: 0;
}

.collaborator-name {
  font-size: 0.9rem;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.collaborator-status {
  font-size: 0.75rem;
  color: rgba(255, 255, 255, 0.5);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.status-idle {
  font-style: italic;
}

.collaborator-actions {
  display: flex;
  gap: 5px;
}

.assign-task-btn {
  width: 24px;
  height: 24px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: transparent;
  color: rgba(255, 255, 255, 0.5);
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
}

.assign-task-btn:hover {
  background: #4ecdc4;
  border-color: #4ecdc4;
  color: #1a1a2e;
}

.task-assignment-input {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  display: flex;
  gap: 5px;
  padding: 8px;
  background: rgba(0, 0, 0, 0.9);
  border-radius: 8px;
  margin-top: 5px;
  z-index: 100;
}

.task-assignment-input input {
  flex: 1;
  padding: 8px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.05);
  color: #eee;
  font-size: 0.85rem;
}

.task-assignment-input button {
  width: 32px;
  height: 32px;
  border: none;
  background: #4ecdc4;
  color: #1a1a2e;
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.shared-canvas-container {
  flex: 1;
  display: flex;
  flex-direction: column;
  margin-left: 280px;
}

.shared-canvas-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 15px 20px;
  background: rgba(255, 255, 255, 0.05);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.shared-canvas-header h3 {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: 1rem;
}

.canvas-controls {
  display: flex;
  gap: 5px;
}

.canvas-control-btn {
  width: 32px;
  height: 32px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: transparent;
  color: rgba(255, 255, 255, 0.5);
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
}

.canvas-control-btn:hover {
  background: rgba(255, 255, 255, 0.05);
  color: #eee;
}

.shared-canvas {
  flex: 1;
  position: relative;
  background: rgba(0, 0, 0, 0.2);
  overflow: hidden;
  cursor: crosshair;
}

.shared-canvas::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.03) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px);
  background-size: 20px 20px;
  pointer-events: none;
}

.canvas-element {
  position: absolute;
  border: 2px dashed;
  border-radius: 8px;
  padding: 10px;
  cursor: move;
  transition: box-shadow 0.3s ease;
}

.canvas-element:hover {
  box-shadow: 0 5px 20px rgba(0, 0, 0, 0.3);
}

.canvas-rectangle {
  pointer-events: none;
}

.canvas-circle {
  pointer-events: none;
}

.canvas-code {
  background: rgba(0, 0, 0, 0.5);
  border-radius: 4px;
  padding: 10px;
}

.canvas-code pre {
  margin: 0;
  font-family: 'Fira Code', 'Monaco', 'Consolas', monospace;
  font-size: 0.85rem;
  line-height: 1.4;
}

.element-collaborators {
  position: absolute;
  top: -10px;
  right: -10px;
  display: flex;
  gap: -5px;
}

.collaborator-avatar-small {
  width: 24px;
  height: 24px;
  border: 2px solid;
  border-radius: 50%;
  background: #1a1a2e;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.75rem;
  margin-left: -5px;
}

.collaborator-cursor {
  position: absolute;
  pointer-events: none;
  z-index: 100;
  transition: all 0.1s ease;
}

.cursor-label {
  position: absolute;
  left: 20px;
  top: 20px;
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 0.75rem;
  white-space: nowrap;
  color: #1a1a2e;
  font-weight: 600;
}

.canvas-expand {
  position: absolute;
  right: 10px;
  top: 10px;
  background: rgba(78, 205, 196, 0.2);
  border: 1px solid #4ecdc4;
  border-radius: 8px;
  padding: 8px 16px;
  display: flex;
  align-items: center;
  gap: 8px;
  color: #4ecdc4;
  cursor: pointer;
  z-index: 10;
  transition: all 0.3s ease;
}

.canvas-expand:hover {
  background: #4ecdc4;
  color: #1a1a2e;
}

.active-task-banner {
  display: flex;
  align-items: center;
  gap: 15px;
  padding: 12px 20px;
  background: rgba(78, 205, 196, 0.1);
  border-top: 1px solid rgba(78, 205, 196, 0.3);
  font-size: 0.9rem;
}

.task-progress {
  display: flex;
  gap: 5px;
  margin-left: auto;
}

.task-agent {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.85rem;
  animation: pulse 2s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.8; transform: scale(1.05); }
}

.collab-stats {
  position: absolute;
  bottom: 20px;
  right: 20px;
  display: flex;
  gap: 10px;
  z-index: 10;
}

.stat-badge {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 20px;
  font-size: 0.85rem;
  color: rgba(255, 255, 255, 0.7);
}
`;
