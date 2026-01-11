/**
 * si-asset-generator - Generator Node Component
 *
 * Individual node component for the asset generation workflow canvas.
 * Renders parameters, inputs, outputs, and status indicators.
 */

import * as React from 'react';
import {
  GeneratorNode as GeneratorNodeType,
  NodeStatus,
  PortDataType,
} from '../common';

interface GeneratorNodeProps {
  node: GeneratorNodeType;
  isSelected?: boolean;
  zoom: number;
  onSelect: (e: React.MouseEvent) => void;
  onDragStart: (e: React.MouseEvent, nodeId: string) => void;
  onPortClick: (nodeId: string, portId: string, type: 'input' | 'output') => void;
  onDoubleClick: () => void;
  onValueChange: (paramId: string, value: unknown) => void;
  onDelete: () => void;
  onBypass?: () => void;
}

export const GeneratorNodeComponent: React.FC<GeneratorNodeProps> = ({
  node,
  isSelected,
  zoom,
  onSelect,
  onDragStart,
  onPortClick,
  onDoubleClick,
  onValueChange,
  onDelete,
  onBypass,
}) => {
  const nodeRef = React.useRef<HTMLDivElement>(null);

  // Get node configuration for rendering
  const getNodeConfig = () => {
    // This would normally come from NodeRegistry
    const configs: Record<string, { title: string; icon: string; color: string }> = {
      prompt: { title: 'Prompt', icon: 'fa-comment-alt', color: '#3b82f6' },
      negative_prompt: { title: 'Negative', icon: 'fa-comment-slash', color: '#ef4444' },
      model_select: { title: 'Model', icon: 'fa-cube', color: '#8b5cf6' },
      lora: { title: 'LoRA', icon: 'fa-layer-group', color: '#06b6d4' },
      steps: { title: 'Steps', icon: 'fa-shoe-prints', color: '#f59e0b' },
      cfg_scale: { title: 'CFG', icon: 'fa-sliders-h', color: '#10b981' },
      seed: { title: 'Seed', icon: 'fa-seedling', color: '#22c55e' },
      sampler: { title: 'Sampler', icon: 'fa-random', color: '#6366f1' },
      scheduler: { title: 'Scheduler', icon: 'fa-clock', color: '#8b5cf6' },
      image_scale: { title: 'Dimensions', icon: 'fa-expand-arrows-alt', color: '#ec4899' },
      output_preview: { title: 'Preview', icon: 'fa-eye', color: '#0ea5e9' },
      output_save: { title: 'Save', icon: 'fa-save', color: '#22c55e' },
      batch: { title: 'Batch', icon: 'fa-layer-group', color: '#f59e0b' },
      vibe_prompt: { title: 'Vibe Prompt', icon: 'fa-magic', color: '#a855f7' },
    };
    return configs[node.type] || { title: 'Node', icon: 'fa-cube', color: '#64748b' };
  };

  const config = getNodeConfig();
  const statusColors: Record<NodeStatus, string> = {
    idle: '#64748b',
    running: '#3b82f6',
    completed: '#22c55e',
    error: '#ef4444',
    bypassed: '#94a3b8',
  };

  const renderParameterValue = (paramId: string, value: unknown) => {
    const valueStr = String(value);

    if (paramId === 'text' || paramId === 'prompt' || paramId === 'description') {
      return (
        <textarea
          className="si-node-textarea"
          value={valueStr}
          onChange={(e) => onValueChange(paramId, e.target.value)}
          onClick={(e) => e.stopPropagation()}
          rows={3}
          placeholder="Enter prompt..."
        />
      );
    }

    if (typeof value === 'number') {
      return (
        <div className="si-node-number-control">
          <input
            type="range"
            min={0}
            max={paramId === 'seed' ? 4294967295 : paramId === 'weight' ? 2 : 100}
            step={paramId === 'steps' ? 1 : 0.05}
            value={value as number}
            onChange={(e) => onValueChange(paramId, parseFloat(e.target.value))}
            onClick={(e) => e.stopPropagation()}
            className="si-node-slider"
          />
          <input
            type="number"
            value={value as number}
            onChange={(e) => onValueChange(paramId, parseFloat(e.target.value) || 0)}
            onClick={(e) => e.stopPropagation()}
            className="si-node-number-input"
          />
        </div>
      );
    }

    if (typeof value === 'boolean') {
      return (
        <label className="si-node-toggle" onClick={(e) => e.stopPropagation()}>
          <input
            type="checkbox"
            checked={value as boolean}
            onChange={(e) => onValueChange(paramId, e.target.checked)}
          />
          <span>{value ? 'On' : 'Off'}</span>
        </label>
      );
    }

    return (
      <input
        type="text"
        value={valueStr}
        onChange={(e) => onValueChange(paramId, e.target.value)}
        onClick={(e) => e.stopPropagation()}
        className="si-node-input"
      />
    );
  };

  return (
    <div
      ref={nodeRef}
      className={`si-generator-node ${isSelected ? 'selected' : ''} ${node.status}`}
      style={{
        left: `${node.position.x}px`,
        top: `${node.position.y}px`,
        borderColor: statusColors[node.status],
      }}
      onMouseDown={(e) => {
        if (e.button === 0) {
          onDragStart(e, node.id);
        }
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onSelect(e);
        }
      }}
      onDoubleClick={onDoubleClick}
    >
      {/* Node Header */}
      <div className="si-node-header" style={{ backgroundColor: config.color }}>
        <div className="si-node-icon">
          <i className={`fa ${config.icon}`} />
        </div>
        <div className="si-node-title">
          <span className="si-node-name">{config.title}</span>
          {node.label && <span className="si-node-label">{node.label}</span>}
        </div>
        <div className="si-node-status">
          {node.status === 'running' && <i className="fa fa-spinner fa-spin" />}
          {node.status === 'completed' && <i className="fa fa-check" />}
          {node.status === 'error' && <i className="fa fa-exclamation-triangle" />}
        </div>
      </div>

      {/* Node Body */}
      <div className="si-node-body">
        {/* Render parameters */}
        {Object.entries(node.values).length > 0 && (
          <div className="si-node-parameters">
            {Object.entries(node.values).map(([key, value]) => (
              <div key={key} className="si-node-parameter">
                <label className="si-node-parameter-label">
                  {key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}
                </label>
                {renderParameterValue(key, value)}
              </div>
            ))}
          </div>
        )}

        {/* Render result if available */}
        {node.result && node.result.preview && (
          <div className="si-node-preview">
            <img src={node.result.preview} alt="Preview" />
          </div>
        )}

        {/* Render error if any */}
        {node.status === 'error' && node.result?.error && (
          <div className="si-node-error">
            <i className="fa fa-exclamation-circle" />
            <span>{node.result.error}</span>
          </div>
        )}
      </div>

      {/* Input Ports */}
      {node.inputs.length > 0 && (
        <div className="si-node-inputs">
          {node.inputs.map((conn, idx) => (
            <div
              key={`input-${idx}`}
              className="si-node-port si-port-input"
              onClick={(e) => {
                e.stopPropagation();
                onPortClick(node.id, conn.sourcePort, 'input');
              }}
            >
              <div className="si-port-handle" style={{ backgroundColor: config.color }} />
              <span className="si-port-name">{conn.sourcePort}</span>
            </div>
          ))}
        </div>
      )}

      {/* Output Ports */}
      {node.outputs.length > 0 && (
        <div className="si-node-outputs">
          {node.outputs.map((conn, idx) => (
            <div
              key={`output-${idx}`}
              className="si-node-port si-port-output"
              onClick={(e) => {
                e.stopPropagation();
                onPortClick(node.id, conn.targetPort, 'output');
              }}
            >
              <span className="si-port-name">{conn.targetPort}</span>
              <div className="si-port-handle" style={{ backgroundColor: config.color }} />
            </div>
          ))}
        </div>
      )}

      {/* Node Actions */}
      <div className="si-node-actions">
        {onBypass && (
          <button
            className="si-node-action-btn"
            onClick={(e) => {
              e.stopPropagation();
              onBypass();
            }}
            title={node.status === 'bypassed' ? 'Enable' : 'Bypass'}
          >
            <i className={`fa ${node.status === 'bypassed' ? 'fa-eye' : 'fa-eye-slash'}`} />
          </button>
        )}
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

      {/* Selection Ring */}
      {isSelected && <div className="si-node-selection-ring" />}
    </div>
  );
};

/**
 * Mini node component for template preview
 */
export interface MiniNodeProps {
  type: string;
  label?: string;
  color?: string;
  icon?: string;
}

export const MiniNode: React.FC<MiniNodeProps> = ({
  type,
  label,
  color = '#64748b',
  icon = 'fa-cube',
}) => {
  return (
    <div className="si-mini-node" style={{ borderColor: color }}>
      <div className="si-mini-node-header" style={{ backgroundColor: color }}>
        <i className={`fa ${icon}`} />
      </div>
      {label && <span className="si-mini-node-label">{label}</span>}
    </div>
  );
};
