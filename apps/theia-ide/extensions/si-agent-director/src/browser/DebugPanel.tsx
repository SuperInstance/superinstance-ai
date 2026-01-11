/**
 * si-agent-director - Debug Panel Component
 *
 * Step-through debugging interface for workflow execution.
 * Provides controls for stepping, breakpoints, and execution inspection.
 */

import * as React from 'react';
import { DebugState, Workflow, AgentNode, AgentStatus } from '../common';

// ============================================================================
// Props Interface
// ============================================================================

interface DebugPanelProps {
  debugState: DebugState;
  workflow: Workflow;
  onStep: () => void;
  onStepOver: () => void;
  onContinue: () => void;
  onStop: () => void;
  onClearBreakpoints: () => void;
}

// ============================================================================
// Debug Panel Component
// ============================================================================

export const DebugPanel: React.FC<DebugPanelProps> = ({
  debugState,
  workflow,
  onStep,
  onStepOver,
  onContinue,
  onStop,
  onClearBreakpoints,
}) => {
  const [selectedStep, setSelectedStep] = React.useState<number | null>(null);
  const [showVariables, setShowVariables] = React.useState(false);

  const { active, currentStep, totalSteps, breakpoints, history, pausedAt } = debugState;

  const currentNode = workflow.nodes[currentStep];
  const pausedNode = pausedAt ? workflow.nodes.find((n) => n.id === pausedAt) : null;

  return (
    <div className="si-debug-panel">
      {/* Controls */}
      <div className="si-debug-controls">
        <div className="si-debug-main-controls">
          <button
            className="si-debug-btn"
            onClick={onStep}
            disabled={!active}
            title="Step (F10)"
          >
            <i className="fa fa-step-forward" />
            <span>Step</span>
          </button>
          <button
            className="si-debug-btn"
            onClick={onStepOver}
            disabled={!active}
            title="Step Over (F11)"
          >
            <i className="fa fa-level-down-alt" />
            <span>Over</span>
          </button>
          <button
            className="si-debug-btn"
            onClick={onContinue}
            disabled={!active || pausedAt !== undefined}
            title="Continue (F5)"
          >
            <i className="fa fa-play" />
            <span>Continue</span>
          </button>
          <button
            className="si-debug-btn si-debug-stop"
            onClick={onStop}
            disabled={!active}
            title="Stop (Shift+F5)"
          >
            <i className="fa fa-stop" />
            <span>Stop</span>
          </button>
        </div>

        <div className="si-debug-breakpoint-controls">
          <button
            className="si-debug-btn"
            onClick={onClearBreakpoints}
            disabled={breakpoints.length === 0}
            title="Clear all breakpoints"
          >
            <i className="fa fa-bug-slash" />
            <span>Clear BP</span>
          </button>
        </div>
      </div>

      {/* Status bar */}
      <div className="si-debug-status">
        <div className="si-debug-progress">
          <div className="si-progress-bar">
            <div
              className="si-progress-fill"
              style={{ width: `${totalSteps > 0 ? (currentStep / totalSteps) * 100 : 0}%` }}
            />
          </div>
          <span className="si-progress-text">
            Step {currentStep} / {totalSteps}
          </span>
        </div>

        {pausedAt && (
          <div className="si-debug-paused">
            <i className="fa fa-pause-circle" />
            <span>Paused at {pausedNode?.label || pausedNode?.config.name || pausedAt}</span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="si-debug-content">
        <div className="si-debug-tabs">
          <button
            className={`si-debug-tab ${!showVariables ? 'active' : ''}`}
            onClick={() => setShowVariables(false)}
          >
            <i className="fa fa-list" />
            Execution
          </button>
          <button
            className={`si-debug-tab ${showVariables ? 'active' : ''}`}
            onClick={() => setShowVariables(true)}
          >
            <i className="fa fa-code" />
            Variables
          </button>
          <span className="si-debug-tab-badge">{breakpoints.length} BP</span>
        </div>

        <div className="si-debug-tab-content">
          {!showVariables ? (
            <ExecutionView
              workflow={workflow}
              currentStep={currentStep}
              history={history}
              selectedStep={selectedStep}
              onSelectStep={setSelectedStep}
              breakpoints={breakpoints}
            />
          ) : (
            <VariablesView
              currentNode={currentNode}
              pausedNode={pausedNode}
            />
          )}
        </div>
      </div>

      {/* Breakpoints list */}
      {breakpoints.length > 0 && (
        <div className="si-debug-breakpoints">
          <h4>Breakpoints</h4>
          <div className="si-breakpoint-list">
            {breakpoints.map((bpId) => {
              const node = workflow.nodes.find((n) => n.id === bpId);
              if (!node) return null;

              return (
                <div key={bpId} className="si-breakpoint-item">
                  <i className="fa fa-circle si-bp-icon" />
                  <span>{node.label || node.config.name}</span>
                  <span className="si-bp-type">{node.type}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Execution View Component
// ============================================================================

interface ExecutionViewProps {
  workflow: Workflow;
  currentStep: number;
  history: any[];
  selectedStep: number | null;
  onSelectStep: (step: number | null) => void;
  breakpoints: string[];
}

const ExecutionView: React.FC<ExecutionViewProps> = ({
  workflow,
  currentStep,
  history,
  selectedStep,
  onSelectStep,
  breakpoints,
}) => {
  return (
    <div className="si-execution-view">
      {workflow.nodes.length === 0 ? (
        <div className="si-debug-empty">
          <i className="fa fa-bug" />
          <p>Start workflow execution to begin debugging</p>
        </div>
      ) : (
        <div className="si-execution-list">
          {workflow.nodes.map((node, index) => {
            const isCurrent = index === currentStep;
            const isPast = index < currentStep;
            const isFuture = index > currentStep;
            const hasBreakpoint = breakpoints.includes(node.id);
            const isSelected = selectedStep === index;

            return (
              <ExecutionStep
                key={node.id}
                node={node}
                index={index}
                isCurrent={isCurrent}
                isPast={isPast}
                isFuture={isFuture}
                hasBreakpoint={hasBreakpoint}
                isSelected={isSelected}
                onClick={() => onSelectStep(isSelected ? null : index)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Execution Step Component
// ============================================================================

interface ExecutionStepProps {
  node: AgentNode;
  index: number;
  isCurrent: boolean;
  isPast: boolean;
  isFuture: boolean;
  hasBreakpoint: boolean;
  isSelected: boolean;
  onClick: () => void;
}

const ExecutionStep: React.FC<ExecutionStepProps> = ({
  node,
  index,
  isCurrent,
  isPast,
  isFuture,
  hasBreakpoint,
  isSelected,
  onClick,
}) => {
  const statusConfig = {
    [AgentStatus.idle]: { icon: 'fa-circle', color: '#64748b' },
    [AgentStatus.running]: { icon: 'fa-spinner fa-spin', color: '#3b82f6' },
    [AgentStatus.completed]: { icon: 'fa-check-circle', color: '#22c55e' },
    [AgentStatus.error]: { icon: 'fa-exclamation-circle', color: '#ef4444' },
    [AgentStatus.paused]: { icon: 'fa-pause-circle', color: '#f59e0b' },
  };

  const config = statusConfig[node.status];

  return (
    <div
      className={`si-execution-step ${isCurrent ? 'current' : ''} ${isPast ? 'past' : ''} ${isFuture ? 'future' : ''} ${isSelected ? 'selected' : ''} ${hasBreakpoint ? 'has-breakpoint' : ''}`}
      onClick={onClick}
    >
      {/* Step indicator */}
      <div className="si-step-indicator">
        {isPast ? (
          <i className="fa fa-check" />
        ) : isCurrent ? (
          <i className={`fa ${config.icon}`} style={{ color: config.color }} />
        ) : (
          <span>{index + 1}</span>
        )}
      </div>

      {/* Breakpoint indicator */}
      {hasBreakpoint && (
        <div className="si-step-breakpoint">
          <i className="fa fa-circle" />
        </div>
      )}

      {/* Node info */}
      <div className="si-step-node">
        <div
          className="si-step-icon"
          style={{ backgroundColor: node.config.ui.color }}
        >
          <i className={`fa ${node.config.ui.icon}`} />
        </div>
        <div className="si-step-info">
          <span className="si-step-name">{node.label || node.config.name}</span>
          <span className="si-step-type">{node.type}</span>
        </div>
      </div>

      {/* Status/result */}
      <div className="si-step-result">
        {node.result && (
          <span className="si-result-duration">
            {Math.round(node.result.duration)}ms
          </span>
        )}
        {node.status === AgentStatus.error && (
          <i className="fa fa-exclamation-circle si-error-icon" />
        )}
      </div>

      {/* Current step arrow */}
      {isCurrent && (
        <div className="si-step-arrow">
          <i className="fa fa-chevron-right" />
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Variables View Component
// ============================================================================

interface VariablesViewProps {
  currentNode?: AgentNode;
  pausedNode?: AgentNode | null;
}

const VariablesView: React.FC<VariablesViewProps> = ({ currentNode, pausedNode }) => {
  const displayNode = pausedNode || currentNode;

  if (!displayNode) {
    return (
      <div className="si-variables-empty">
        <i className="fa fa-code" />
        <p>Execute a step to inspect variables</p>
      </div>
    );
  }

  return (
    <div className="si-variables-view">
      <div className="si-variables-header">
        <h4>{displayNode.label || displayNode.config.name}</h4>
        <span className="si-variables-type">{displayNode.type}</span>
      </div>

      {/* Input variables */}
      <div className="si-variable-section">
        <h5>Inputs</h5>
        {displayNode.config.inputs.length === 0 ? (
          <p className="si-no-variables">No input ports</p>
        ) : (
          <div className="si-variable-list">
            {displayNode.config.inputs.map((port) => (
              <VariableItem
                key={port.id}
                name={port.name}
                type={port.type}
                value={displayNode.data[port.id] ?? port.defaultValue}
              />
            ))}
          </div>
        )}
      </div>

      {/* Output variables */}
      <div className="si-variable-section">
        <h5>Outputs</h5>
        {displayNode.config.outputs.length === 0 ? (
          <p className="si-no-variables">No output ports</p>
        ) : (
          <div className="si-variable-list">
            {displayNode.config.outputs.map((port) => (
              <VariableItem
                key={port.id}
                name={port.name}
                type={port.type}
                value={displayNode.result?.data}
              />
            ))}
          </div>
        )}
      </div>

      {/* Parameters */}
      {Object.keys(displayNode.config.parameters).length > 0 && (
        <div className="si-variable-section">
          <h5>Parameters</h5>
          <div className="si-variable-list">
            {Object.entries(displayNode.config.parameters).map(([key, value]) => (
              <VariableItem
                key={key}
                name={key}
                type="parameter"
                value={value}
              />
            ))}
          </div>
        </div>
      )}

      {/* Result */}
      {displayNode.result && (
        <div className="si-variable-section">
          <h5>Result</h5>
          <div className="si-result-preview">
            <div className="si-result-meta">
              <span className={`si-result-success ${displayNode.result.success ? 'success' : 'error'}`}>
                {displayNode.result.success ? 'Success' : 'Failed'}
              </span>
              <span className="si-result-time">
                {Math.round(displayNode.result.duration)}ms
              </span>
            </div>
            {displayNode.result.data && (
              <pre className="si-result-data">
                {JSON.stringify(displayNode.result.data, null, 2)}
              </pre>
            )}
            {displayNode.result.error && (
              <div className="si-result-error">
                <i className="fa fa-exclamation-triangle" />
                {displayNode.result.error}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Variable Item Component
// ============================================================================

interface VariableItemProps {
  name: string;
  type: string;
  value: unknown;
}

const VariableItem: React.FC<VariableItemProps> = ({ name, type, value }) => {
  const [expanded, setExpanded] = React.useState(false);

  const formatValue = (val: unknown): string => {
    if (val === null) return 'null';
    if (val === undefined) return 'undefined';
    if (typeof val === 'string') return `"${val}"`;
    if (typeof val === 'object') return expanded ? JSON.stringify(val, null, 2) : '{...}';
    return String(val);
  };

  const isObject = typeof value === 'object' && value !== null;

  return (
    <div
      className={`si-variable-item ${isObject ? 'si-variable-object' : ''}`}
      onClick={() => isObject && setExpanded(!expanded)}
    >
      <div className="si-variable-header">
        <span className="si-variable-name">{name}</span>
        <span className="si-variable-type">{type}</span>
        <span className="si-variable-value">{formatValue(value)}</span>
        {isObject && (
          <i className={`fa fa-chevron-${expanded ? 'down' : 'right'} si-variable-expand`} />
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Call Stack Component
// ============================================================================

interface CallStackProps {
  stack: Array<{ nodeId: string; nodeName: string; line: number }>;
  currentFrame: number;
  onFrameSelect: (index: number) => void;
}

export const CallStack: React.FC<CallStackProps> = ({ stack, currentFrame, onFrameSelect }) => {
  return (
    <div className="si-callstack">
      <h4>Call Stack</h4>
      {stack.length === 0 ? (
        <p className="si-callstack-empty">No active calls</p>
      ) : (
        <div className="si-callstack-frames">
          {stack.map((frame, index) => (
            <div
              key={index}
              className={`si-callstack-frame ${index === currentFrame ? 'current' : ''}`}
              onClick={() => onFrameSelect(index)}
            >
              <i className="fa fa-cube" />
              <span className="si-frame-name">{frame.nodeName}</span>
              <span className="si-frame-line">:{frame.line}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Watch Panel Component
// ============================================================================

interface WatchPanelProps {
  expressions: Array<{ id: string; expression: string; value?: unknown }>;
  onAddExpression: (expression: string) => void;
  onRemoveExpression: (id: string) => void;
  onUpdateExpression: (id: string, expression: string) => void;
}

export const WatchPanel: React.FC<WatchPanelProps> = ({
  expressions,
  onAddExpression,
  onRemoveExpression,
  onUpdateExpression,
}) => {
  const [newExpression, setNewExpression] = React.useState('');
  const [adding, setAdding] = React.useState(false);

  const handleAdd = () => {
    if (newExpression.trim()) {
      onAddExpression(newExpression.trim());
      setNewExpression('');
      setAdding(false);
    }
  };

  return (
    <div className="si-watch-panel">
      <div className="si-watch-header">
        <h4>Watch</h4>
        <button
          className="si-watch-add"
          onClick={() => setAdding(true)}
        >
          <i className="fa fa-plus" />
        </button>
      </div>

      {adding && (
        <div className="si-watch-add-form">
          <input
            type="text"
            className="si-watch-input"
            placeholder="Enter expression..."
            value={newExpression}
            onChange={(e) => setNewExpression(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleAdd();
              if (e.key === 'Escape') setAdding(false);
            }}
            autoFocus
          />
        </div>
      )}

      <div className="si-watch-expressions">
        {expressions.map((expr) => (
          <div key={expr.id} className="si-watch-expression">
            <span className="si-watch-expr">{expr.expression}</span>
            <span className="si-watch-value">
              {expr.value !== undefined ? JSON.stringify(expr.value) : '<not available>'}
            </span>
            <button
              className="si-watch-remove"
              onClick={() => onRemoveExpression(expr.id)}
            >
              <i className="fa fa-times" />
            </button>
          </div>
        ))}
        {expressions.length === 0 && !adding && (
          <p className="si-watch-empty">
            <i className="fa fa-eye" />
            Add expressions to watch
          </p>
        )}
      </div>
    </div>
  );
};
