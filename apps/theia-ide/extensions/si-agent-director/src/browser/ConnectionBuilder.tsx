/**
 * si-agent-director - Connection Builder Component
 *
 * Handles creation and visualization of connections between agent nodes.
 * Provides a visual interface for wiring agents together.
 */

import * as React from 'react';
import { Connection, AgentNode, PortDataType } from '../common';

// ============================================================================
// Props Interface
// ============================================================================

interface ConnectionBuilderProps {
  nodes: AgentNode[];
  connections: Connection[];
  onConnectionCreate: (sourceId: string, sourcePort: string, targetId: string, targetPort: string) => void;
  onConnectionDelete: (connectionId: string) => void;
  onConnectionSelect: (connectionId: string, selected: boolean) => void;
}

// ============================================================================
// Connection Path Types
// ============================================================================

type ConnectionPath = {
  sourceId: string;
  sourcePort: string;
  targetId: string;
  targetPort: string;
  path: string;
  valid: boolean;
};

// ============================================================================
// Connection Builder Component
// ============================================================================

export const ConnectionBuilder: React.FC<ConnectionBuilderProps> = ({
  nodes,
  connections,
  onConnectionCreate,
  onConnectionDelete,
  onConnectionSelect,
}) => {
  const [dragState, setDragState] = React.useState<{
    active: boolean;
    sourceId: string | null;
    sourcePort: string | null;
    mousePos: { x: number; y: number };
  }>({
    active: false,
    sourceId: null,
    sourcePort: null,
    mousePos: { x: 0, y: 0 },
  });

  const svgRef = React.useRef<SVGSVGElement>(null);

  // Handle connection start
  const handleConnectionStart = (nodeId: string, portId: string, portType: 'input' | 'output') => {
    if (portType !== 'output') return;

    setDragState({
      active: true,
      sourceId: nodeId,
      sourcePort: portId,
      mousePos: { x: 0, y: 0 },
    });
  };

  // Handle connection complete
  const handleConnectionComplete = (targetId: string, targetPort: string) => {
    if (!dragState.active || !dragState.sourceId || !dragState.sourcePort) return;

    // Validate connection
    if (dragState.sourceId === targetId) return; // Can't connect to same node

    onConnectionCreate(
      dragState.sourceId,
      dragState.sourcePort,
      targetId,
      targetPort
    );

    setDragState({
      active: false,
      sourceId: null,
      sourcePort: null,
      mousePos: { x: 0, y: 0 },
    });
  };

  // Handle connection cancel
  const handleConnectionCancel = () => {
    setDragState({
      active: false,
      sourceId: null,
      sourcePort: null,
      mousePos: { x: 0, y: 0 },
    });
  };

  // Calculate connection path
  const calculatePath = (source: { x: number; y: number }, target: { x: number; y: number }): string => {
    const dx = Math.abs(target.x - source.x) * 0.5;
    return `M ${source.x} ${source.y} C ${source.x + dx} ${source.y}, ${target.x - dx} ${target.y}, ${target.x} ${target.y}`;
  };

  // Get port position
  const getPortPosition = (nodeId: string, portId: string, type: 'input' | 'output'): { x: number; y: number } | null => {
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) return null;

    const portIndex = type === 'input'
      ? node.config.inputs.findIndex((p) => p.id === portId)
      : node.config.outputs.findIndex((p) => p.id === portId);

    const portSpacing = 20;
    const portOffset = 30 + portIndex * portSpacing;

    if (type === 'input') {
      return { x: node.position.x, y: node.position.y + portOffset };
    } else {
      return { x: node.position.x + 200, y: node.position.y + portOffset };
    }
  };

  return (
    <div className="si-connection-builder">
      {/* SVG layer for connections */}
      <svg
        ref={svgRef}
        className="si-connections-svg"
        width="100%"
        height="100%"
        onMouseMove={(e) => {
          if (dragState.active) {
            const rect = svgRef.current?.getBoundingClientRect();
            if (rect) {
              setDragState({
                ...dragState,
                mousePos: {
                  x: e.clientX - rect.left,
                  y: e.clientY - rect.top,
                },
              });
            }
          }
        }}
        onMouseUp={() => {
          if (dragState.active) {
            handleConnectionCancel();
          }
        }}
      >
        <defs>
          {/* Arrow markers */}
          <marker
            id="arrow-default"
            markerWidth="10"
            markerHeight="7"
            refX="9"
            refY="3.5"
            orient="auto"
          >
            <polygon points="0 0, 10 3.5, 0 7" fill="#64748b" />
          </marker>

          <marker
            id="arrow-active"
            markerWidth="10"
            markerHeight="7"
            refX="9"
            refY="3.5"
            orient="auto"
          >
            <polygon points="0 0, 10 3.5, 0 7" fill="#3b82f6" />
          </marker>

          <marker
            id="arrow-error"
            markerWidth="10"
            markerHeight="7"
            refX="9"
            refY="3.5"
            orient="auto"
          >
            <polygon points="0 0, 10 3.5, 0 7" fill="#ef4444" />
          </marker>

          {/* Connection glow filter */}
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Render existing connections */}
        {connections.map((conn) => {
          const sourcePos = getPortPosition(conn.sourceId, conn.sourcePort, 'output');
          const targetPos = getPortPosition(conn.targetId, conn.targetPort, 'input');

          if (!sourcePos || !targetPos) return null;

          const path = calculatePath(sourcePos, targetPos);

          return (
            <g key={conn.id} className={`si-connection-group ${conn.state}`}>
              {/* Connection path */}
              <path
                d={path}
                className="si-connection-path"
                stroke={conn.state === 'active' ? '#3b82f6' : conn.state === 'error' ? '#ef4444' : '#64748b'}
                fill="none"
                strokeWidth="2"
                markerEnd={`url(#arrow-${conn.state})`}
              />

              {/* Wider invisible path for easier clicking */}
              <path
                d={path}
                className="si-connection-hitbox"
                stroke="transparent"
                strokeWidth="12"
                fill="none"
                onClick={() => onConnectionSelect(conn.id, true)}
                onDoubleClick={() => onConnectionDelete(conn.id)}
                style={{ cursor: 'pointer' }}
              />

              {/* Data flow animation for active connections */}
              {conn.state === 'active' && (
                <>
                  <circle r="3" fill="#3b82f6">
                    <animateMotion
                      dur="1s"
                      repeatCount="indefinite"
                      path={path}
                    />
                  </circle>
                </>
              )}

              {/* Connection label on hover */}
              <title>
                {conn.sourceId}:{conn.sourcePort} &gt; {conn.targetId}:{conn.targetPort}
              </title>
            </g>
          );
        })}

        {/* Drag preview */}
        {dragState.active && dragState.sourceId && dragState.sourcePort && (
          <>
            <path
              d={calculatePath(
                getPortPosition(dragState.sourceId, dragState.sourcePort, 'output') || { x: 0, y: 0 },
                dragState.mousePos
              )}
              className="si-connection-preview"
              stroke="#3b82f6"
              strokeWidth="2"
              strokeDasharray="5,5"
              fill="none"
              markerEnd="url(#arrow-active)"
            />
          </>
        )}
      </svg>

      {/* Connection indicator for valid drop targets */}
      {dragState.active && (
        <div className="si-connection-drop-targets">
          {nodes.map((node) => {
            if (node.id === dragState.sourceId) return null;

            return (
              <div
                key={node.id}
                className="si-drop-target-node"
                style={{
                  left: node.position.x,
                  top: node.position.y,
                  width: 200,
                  height: 100,
                }}
                onMouseUp={(e) => {
                  e.stopPropagation();
                  // Find closest input port
                  const firstInput = node.config.inputs[0];
                  if (firstInput) {
                    handleConnectionComplete(node.id, firstInput.id);
                  }
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Connection Properties Panel
// ============================================================================

interface ConnectionPropertiesProps {
  connection: Connection | null;
  sourceNode: AgentNode | null;
  targetNode: AgentNode | null;
  onUpdate: (connectionId: string, updates: Partial<Connection>) => void;
  onDelete: (connectionId: string) => void;
}

export const ConnectionProperties: React.FC<ConnectionPropertiesProps> = ({
  connection,
  sourceNode,
  targetNode,
  onUpdate,
  onDelete,
}) => {
  if (!connection) {
    return (
      <div className="si-connection-properties si-empty">
        <p>Select a connection to view properties</p>
      </div>
    );
  }

  const handleDataTypeChange = (dataType: PortDataType) => {
    onUpdate(connection.id, { dataType });
  };

  return (
    <div className="si-connection-properties">
      <div className="si-properties-header">
        <h3>Connection Properties</h3>
        <button
          className="si-btn-delete"
          onClick={() => onDelete(connection.id)}
          title="Delete connection"
        >
          <i className="fa fa-trash" />
        </button>
      </div>

      <div className="si-properties-body">
        {/* Source */}
        <div className="si-property-group">
          <label>Source</label>
          <div className="si-property-value">
            <div className="si-node-ref" style={{ borderColor: sourceNode?.config.ui.color }}>
              <i className={`fa ${sourceNode?.config.ui.icon}`} />
              <span>{sourceNode?.label || sourceNode?.config.name}</span>
            </div>
            <span className="si-port-ref">{connection.sourcePort}</span>
          </div>
        </div>

        {/* Target */}
        <div className="si-property-group">
          <label>Target</label>
          <div className="si-property-value">
            <div className="si-node-ref" style={{ borderColor: targetNode?.config.ui.color }}>
              <i className={`fa ${targetNode?.config.ui.icon}`} />
              <span>{targetNode?.label || targetNode?.config.name}</span>
            </div>
            <span className="si-port-ref">{connection.targetPort}</span>
          </div>
        </div>

        {/* Data Type */}
        <div className="si-property-group">
          <label>Data Type</label>
          <select
            className="si-property-select"
            value={connection.dataType}
            onChange={(e) => handleDataTypeChange(e.target.value as PortDataType)}
          >
            <option value={PortDataType.ANY}>Any</option>
            <option value={PortDataType.STRING}>String</option>
            <option value={PortDataType.NUMBER}>Number</option>
            <option value={PortDataType.BOOLEAN}>Boolean</option>
            <option value={PortDataType.OBJECT}>Object</option>
            <option value={PortDataType.ARRAY}>Array</option>
            <option value={PortDataType.STREAM}>Stream</option>
            <option value={PortDataType.MESSAGE}>Message</option>
            <option value={PortDataType.RESULT}>Result</option>
          </select>
        </div>

        {/* State */}
        <div className="si-property-group">
          <label>State</label>
          <div className={`si-connection-state ${connection.state}`}>
            <i className={`fa ${
              connection.state === 'active' ? 'fa-circle-notch fa-spin' :
              connection.state === 'error' ? 'fa-exclamation-circle' :
              'fa-circle'
            }`} />
            <span>{connection.state}</span>
          </div>
        </div>

        {/* Data preview (if active) */}
        {connection.state === 'active' && connection.data && (
          <div className="si-property-group">
            <label>Current Data</label>
            <pre className="si-data-preview">
              {JSON.stringify(connection.data, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Connection Validator
// ============================================================================

interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export const validateConnection = (
  sourceId: string,
  sourcePort: string,
  targetId: string,
  targetPort: string,
  nodes: AgentNode[],
  existingConnections: Connection[]
): ValidationResult => {
  const errors: string[] = [];

  // Check self-connection
  if (sourceId === targetId) {
    errors.push('Cannot connect a node to itself');
  }

  // Check nodes exist
  const sourceNode = nodes.find((n) => n.id === sourceId);
  const targetNode = nodes.find((n) => n.id === targetId);

  if (!sourceNode) {
    errors.push(`Source node not found: ${sourceId}`);
  }

  if (!targetNode) {
    errors.push(`Target node not found: ${targetId}`);
  }

  // Check ports exist
  if (sourceNode) {
    const sourcePortDef = sourceNode.config.outputs.find((p) => p.id === sourcePort);
    if (!sourcePortDef) {
      errors.push(`Source port not found: ${sourcePort}`);
    }
  }

  if (targetNode) {
    const targetPortDef = targetNode.config.inputs.find((p) => p.id === targetPort);
    if (!targetPortDef) {
      errors.push(`Target port not found: ${targetPort}`);
    }
  }

  // Check for duplicate connections
  const duplicate = existingConnections.find(
    (c) => c.sourceId === sourceId && c.targetId === targetId
  );
  if (duplicate) {
    errors.push('Connection already exists between these nodes');
  }

  // Check for circular dependencies
  const wouldCreateCycle = checkForCycle(sourceId, targetId, nodes, existingConnections);
  if (wouldCreateCycle) {
    errors.push('This connection would create a circular dependency');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
};

const checkForCycle = (
  sourceId: string,
  targetId: string,
  nodes: AgentNode[],
  connections: Connection[]
): boolean => {
  // Build adjacency list
  const graph = new Map<string, string[]>();
  for (const node of nodes) {
    graph.set(node.id, []);
  }
  for (const conn of connections) {
    const targets = graph.get(conn.sourceId) || [];
    targets.push(conn.targetId);
    graph.set(conn.sourceId, targets);
  }

  // Add new connection
  const targets = graph.get(sourceId) || [];
  targets.push(targetId);
  graph.set(sourceId, targets);

  // DFS to detect cycle
  const visited = new Set<string>();
  const recursionStack = new Set<string>();

  const hasCycle = (nodeId: string): boolean => {
    if (recursionStack.has(nodeId)) return true;
    if (visited.has(nodeId)) return false;

    visited.add(nodeId);
    recursionStack.add(nodeId);

    const neighbors = graph.get(nodeId) || [];
    for (const neighbor of neighbors) {
      if (hasCycle(neighbor)) return true;
    }

    recursionStack.delete(nodeId);
    return false;
  };

  return hasCycle(targetId);
};

// ============================================================================
// Quick Connection Component
// ============================================================================

interface QuickConnectionProps {
  sourceNode: AgentNode;
  targetNode: AgentNode;
  onConnect: (sourcePort: string, targetPort: string) => void;
  onCancel: () => void;
}

export const QuickConnection: React.FC<QuickConnectionProps> = ({
  sourceNode,
  targetNode,
  onConnect,
  onCancel,
}) => {
  const [selectedSourcePort, setSelectedSourcePort] = React.useState<string>('');
  const [selectedTargetPort, setSelectedTargetPort] = React.useState<string>('');

  const handleConnect = () => {
    if (selectedSourcePort && selectedTargetPort) {
      onConnect(selectedSourcePort, selectedTargetPort);
    }
  };

  return (
    <div className="si-quick-connection">
      <div className="si-quick-connection-header">
        <h3>Connect Agents</h3>
        <button className="si-btn-close" onClick={onCancel}>
          <i className="fa fa-times" />
        </button>
      </div>

      <div className="si-quick-connection-body">
        {/* Source */}
        <div className="si-connection-side">
          <label>From: {sourceNode.label || sourceNode.config.name}</label>
          <select
            className="si-port-select"
            value={selectedSourcePort}
            onChange={(e) => setSelectedSourcePort(e.target.value)}
          >
            <option value="">Select output port...</option>
            {sourceNode.config.outputs.map((port) => (
              <option key={port.id} value={port.id}>
                {port.name} ({port.type})
              </option>
            ))}
          </select>
        </div>

        {/* Arrow */}
        <div className="si-connection-arrow">
          <i className="fa fa-arrow-right" />
        </div>

        {/* Target */}
        <div className="si-connection-side">
          <label>To: {targetNode.label || targetNode.config.name}</label>
          <select
            className="si-port-select"
            value={selectedTargetPort}
            onChange={(e) => setSelectedTargetPort(e.target.value)}
          >
            <option value="">Select input port...</option>
            {targetNode.config.inputs.map((port) => (
              <option key={port.id} value={port.id}>
                {port.name} ({port.type})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="si-quick-connection-footer">
        <button className="si-btn si-btn-secondary" onClick={onCancel}>
          Cancel
        </button>
        <button
          className="si-btn si-btn-primary"
          onClick={handleConnect}
          disabled={!selectedSourcePort || !selectedTargetPort}
        >
          <i className="fa fa-link" />
          Connect
        </button>
      </div>
    </div>
  );
};
