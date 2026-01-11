/**
 * si-agent-director - Agent Node Component
 *
 * Individual agent node component for the workflow canvas.
 * Displays agent configuration, status, ports, and handles drag interactions.
 */

import * as React from 'react';
import { AgentNode as AgentNodeType, AgentStatus, AgentType } from '../common';

// ============================================================================
// Props Interface
// ============================================================================

interface AgentNodeProps {
  node: AgentNodeType;
  isSelected: boolean;
  isPaused: boolean;
  hasBreakpoint: boolean;
  zoom: number;
  onSelect: (e: React.MouseEvent) => void;
  onDragStart: (e: React.MouseEvent) => void;
  onPortClick: (portId: string, type: 'input' | 'output') => void;
  onDoubleClick: () => void;
  onDelete: () => void;
  onToggleBreakpoint: () => void;
}

// ============================================================================
// Status Indicators
// ============================================================================

const STATUS_CONFIGS: Record<AgentStatus, { color: string; icon: string; label: string }> = {
  [AgentStatus.idle]: { color: '#64748b', icon: 'fa-circle', label: 'Idle' },
  [AgentStatus.running]: { color: '#3b82f6', icon: 'fa-spinner fa-spin', label: 'Running' },
  [AgentStatus.completed]: { color: '#22c55e', icon: 'fa-check-circle', label: 'Completed' },
  [AgentStatus.error]: { color: '#ef4444', icon: 'fa-exclamation-circle', label: 'Error' },
  [AgentStatus.paused]: { color: '#f59e0b', icon: 'fa-pause-circle', label: 'Paused' },
};

// ============================================================================
// Agent Node Component
// ============================================================================

export const AgentNodeComponent: React.FC<AgentNodeProps> = React.memo(({
  node,
  isSelected,
  isPaused,
  hasBreakpoint,
  zoom,
  onSelect,
  onDragStart,
  onPortClick,
  onDoubleClick,
  onDelete,
  onToggleBreakpoint,
}) => {
  const [isHovered, setIsHovered] = React.useState(false);
  const [expanded, setExpanded] = React.useState(false);
  const nodeRef = React.useRef<HTMLDivElement>(null);

  const { config, status, position, result } = node;
  const statusConfig = STATUS_CONFIGS[status];

  // Calculate visual position
  const style: React.CSSProperties = {
    position: 'absolute',
    left: position.x,
    top: position.y,
    transform: `scale(${zoom})`,
    transformOrigin: 'top left',
    zIndex: isSelected ? 10 : 1,
  };

  const handleMouseEnter = () => setIsHovered(true);
  const handleMouseLeave = () => setIsHovered(false);

  const handleDragStart = (e: React.DragEvent) => {
    e.stopPropagation();
    onDragStart(e as any);
  };

  return (
    <div
      ref={nodeRef}
      className={`si-agent-node ${isSelected ? 'selected' : ''} ${status} ${isPaused ? 'paused' : ''}`}
      style={style}
      onMouseDown={(e) => {
        e.stopPropagation();
        onSelect(e);
      }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onDoubleClick();
      }}
      draggable
      onDragStart={handleDragStart}
    >
      {/* Header */}
      <div
        className="si-node-header"
        style={{ borderColor: config.ui.color }}
      >
        <div className="si-node-icon" style={{ backgroundColor: config.ui.color }}>
          <i className={`fa ${config.ui.icon}`} />
        </div>
        <div className="si-node-title">
          <span className="si-node-name">{node.label || config.name}</span>
          <span className="si-node-type">{config.type}</span>
        </div>
        <div className="si-node-status" style={{ color: statusConfig.color }}>
          <i className={`fa ${statusConfig.icon}`} />
        </div>
      </div>

      {/* Breakpoint indicator */}
      {hasBreakpoint && (
        <div className="si-node-breakpoint">
          <i className="fa fa-circle" />
        </div>
      )}

      {/* Progress bar for running nodes */}
      {status === AgentStatus.running && (
        <div className="si-node-progress">
          <div className="si-node-progress-bar" style={{ width: `${node.data.progress || 50}%` }} />
        </div>
      )}

      {/* Body */}
      <div className="si-node-body">
        <p className="si-node-description">{config.description}</p>

        {/* Input ports */}
        {config.inputs.length > 0 && (
          <div className="si-node-ports si-node-inputs">
            {config.inputs.map((port, index) => (
              <div
                key={port.id}
                className="si-node-port si-port-input"
                onClick={(e) => {
                  e.stopPropagation();
                  onPortClick(port.id, 'input');
                }}
                title={port.description || port.name}
              >
                <div className="si-port-handle" style={{ backgroundColor: getPortColor(port.type) }} />
                <span className="si-port-name">{port.name}</span>
                {port.required && <span className="si-port-required">*</span>}
              </div>
            ))}
          </div>
        )}

        {/* Output ports */}
        {config.outputs.length > 0 && (
          <div className="si-node-ports si-node-outputs">
            {config.outputs.map((port, index) => (
              <div
                key={port.id}
                className="si-node-port si-port-output"
                onClick={(e) => {
                  e.stopPropagation();
                  onPortClick(port.id, 'output');
                }}
                title={port.description || port.name}
              >
                <span className="si-port-name">{port.name}</span>
                <div className="si-port-handle" style={{ backgroundColor: getPortColor(port.type) }} />
              </div>
            ))}
          </div>
        )}

        {/* Result display for completed nodes */}
        {result && status === AgentStatus.completed && expanded && (
          <div className="si-node-result">
            <div className="si-result-header">
              <span>Result</span>
              <span className="si-result-duration">{Math.round(result.duration)}ms</span>
            </div>
            {result.data && (
              <pre className="si-result-data">
                {JSON.stringify(result.data, null, 2)}
              </pre>
            )}
          </div>
        )}

        {/* Error display */}
        {status === AgentStatus.error && node.data.error && (
          <div className="si-node-error">
            <i className="fa fa-exclamation-triangle" />
            <span>{String(node.data.error)}</span>
          </div>
        )}
      </div>

      {/* Hover actions */}
      {isHovered && (
        <div className="si-node-actions">
          <button
            className="si-node-action-btn"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(!expanded);
            }}
            title="Expand/Collapse"
          >
            <i className={`fa ${expanded ? 'fa-chevron-up' : 'fa-chevron-down'}`} />
          </button>
          <button
            className="si-node-action-btn"
            onClick={(e) => {
              e.stopPropagation();
              onToggleBreakpoint();
            }}
            title={hasBreakpoint ? 'Remove Breakpoint' : 'Add Breakpoint'}
          >
            <i className={`fa ${hasBreakpoint ? 'fa-bug' : 'fa-bug-slash'}`} />
          </button>
          <button
            className="si-node-action-btn si-btn-delete"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            title="Delete"
          >
            <i className="fa fa-trash" />
          </button>
        </div>
      )}

      {/* Selection ring */}
      {isSelected && <div className="si-node-selection-ring" />}
    </div>
  );
});

AgentNodeComponent.displayName = 'AgentNodeComponent';

// ============================================================================
// Helper Functions
// ============================================================================

function getPortColor(type: string): string {
  const colors: Record<string, string> = {
    'string': '#3b82f6',
    'number': '#22c55e',
    'boolean': '#f59e0b',
    'object': '#8b5cf6',
    'array': '#ec4899',
    'any': '#64748b',
    'stream': '#06b6d4',
    'message': '#ef4444',
    'result': '#10b981',
  };
  return colors[type] || colors['any'];
}

// ============================================================================
// Mini Node Component (for templates/preview)
// ============================================================================

interface MiniAgentNodeProps {
  type: AgentType;
  label?: string;
  onClick: () => void;
}

export const MiniAgentNode: React.FC<MiniAgentNodeProps> = ({ type, label, onClick }) => {
  const config = getNodeConfigForType(type);

  return (
    <div
      className="si-mini-agent-node"
      onClick={onClick}
      style={{ borderColor: config.color }}
    >
      <div className="si-mini-node-icon" style={{ backgroundColor: config.color }}>
        <i className={`fa ${config.icon}`} />
      </div>
      <span className="si-mini-node-label">{label || config.name}</span>
    </div>
  );
};

// ============================================================================
// Node Configuration Helpers
// ============================================================================

interface NodeConfig {
  name: string;
  icon: string;
  color: string;
  category: string;
}

function getNodeConfigForType(type: AgentType): NodeConfig {
  const configs: Record<AgentType, NodeConfig> = {
    [AgentType.ZOOPLANKTON]: {
      name: 'Zooplankton',
      icon: 'fa-circle',
      color: '#3498db',
      category: 'processing',
    },
    [AgentType.HERRING]: {
      name: 'Herring',
      icon: 'fa-fish',
      color: '#2ecc71',
      category: 'network',
    },
    [AgentType.DECKHAND]: {
      name: 'Deckhand',
      icon: 'fa-user',
      color: '#f39c12',
      category: 'specialist',
    },
    [AgentType.CAPTAIN]: {
      name: 'Captain',
      icon: 'fa-anchor',
      color: '#9b59b6',
      category: 'coordination',
    },
    [AgentType.WHALE]: {
      name: 'Whale',
      icon: 'fa-brain',
      color: '#e74c3c',
      category: 'coordination',
    },
    [AgentType.FLEET]: {
      name: 'Fleet',
      icon: 'fa-network-wired',
      color: '#1abc9c',
      category: 'network',
    },
    [AgentType.DOG]: {
      name: 'Dog',
      icon: 'fa-dog',
      color: '#e91e63',
      category: 'adapter',
    },
  };

  return configs[type] || configs[AgentType.CAPTAIN];
}
