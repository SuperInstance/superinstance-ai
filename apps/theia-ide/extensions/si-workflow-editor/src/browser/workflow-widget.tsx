/**
 * Workflow Editor Widget
 *
 * Main React component for the visual workflow editor.
 */

import * as React from 'react';
import { useState, useCallback, useEffect } from 'react';
import {
  ReactFlow,
  Node,
  Edge,
  addEdge,
  Connection,
  useNodesState,
  useEdgesState,
  Controls,
  Background,
  MiniMap,
  BackgroundVariant,
  NodeTypes,
  MarkerType,
} from 'reactflow';
import 'reactflow/dist/style.css';

import type {
  WorkflowDefinition,
  WorkflowNode,
  NodeType,
  AgentType,
  DecisionSource,
  LearningPhase,
  FlowNodeData,
} from '../common/workflow-types';
import { getWorkflowService } from '../node/workflow-service';

// ============================================================================
// Custom Node Components
// ============================================================================

interface AgentNodeProps {
  data: FlowNodeData & {
    agentType?: AgentType;
    decisionSource?: DecisionSource;
  };
}

const AgentNode: React.FC<AgentNodeProps> = ({ data }) => {
  const agentColors: Record<AgentType, string> = {
    zooplankton: '#3b82f6',
    herring: '#10b981',
    deckhand: '#f59e0b',
    captain: '#8b5cf6',
    whale: '#ec4899',
    fleet: '#6366f1',
    dog: '#14b8a6',
  };

  const color = data.agentType ? agentColors[data.agentType] : '#6b7280';

  return (
    <div
      style={{
        padding: '10px 15px',
        borderRadius: '8px',
        background: color,
        color: 'white',
        border: '2px solid white',
        minWidth: '150px',
        textAlign: 'center',
      }}
    >
      <div style={{ fontWeight: 'bold', fontSize: '14px' }}>{data.name}</div>
      <div style={{ fontSize: '11px', opacity: 0.9 }}>
        {data.agentType && `Agent: ${data.agentType}`}
      </div>
      <div style={{ fontSize: '11px', opacity: 0.9 }}>
        {data.decisionSource && `Tier: ${data.decisionSource.toUpperCase()}`}
      </div>
    </div>
  );
};

interface RouterNodeProps {
  data: FlowNodeData;
}

const RouterNode: React.FC<RouterNodeProps> = ({ data }) => (
  <div
    style={{
      padding: '10px 15px',
      borderRadius: '20px',
      background: '#f59e0b',
      color: 'white',
      border: '2px solid white',
      minWidth: '120px',
      textAlign: 'center',
    }}
  >
    <div style={{ fontWeight: 'bold', fontSize: '14px' }}>{data.name}</div>
    <div style={{ fontSize: '11px', opacity: 0.9 }}>Router</div>
  </div>
);

interface EscalationNodeProps {
  data: FlowNodeData;
}

const EscalationNode: React.FC<EscalationNodeProps> = ({ data }) => (
  <div
    style={{
      padding: '10px 15px',
      borderRadius: '8px',
      background: '#ef4444',
      color: 'white',
      border: '2px solid white',
      minWidth: '150px',
      textAlign: 'center',
    }}
  >
    <div style={{ fontWeight: 'bold', fontSize: '14px' }}>{data.name}</div>
    <div style={{ fontSize: '11px', opacity: 0.9 }}>Escalation Check</div>
  </div>
);

interface MemoryNodeProps {
  data: FlowNodeData;
}

const MemoryNode: React.FC<MemoryNodeProps> = ({ data }) => (
  <div
    style={{
      padding: '10px 15px',
      borderRadius: '8px',
      background: '#8b5cf6',
      color: 'white',
      border: '2px solid white',
      minWidth: '150px',
      textAlign: 'center',
    }}
  >
    <div style={{ fontWeight: 'bold', fontSize: '14px' }}>{data.name}</div>
    <div style={{ fontSize: '11px', opacity: 0.9 }}>Memory Operation</div>
  </div>
);

const nodeTypes: NodeTypes = {
  agent: AgentNode,
  router: RouterNode,
  escalation: EscalationNode,
  memory: MemoryNode,
  parallel: MemoryNode,
  subgraph: MemoryNode,
  human_input: MemoryNode,
  outcome: MemoryNode,
  transform: MemoryNode,
};

// ============================================================================
// Node Palette Component
// ============================================================================

interface NodePaletteProps {
  onAddNode: (type: NodeType, config?: Record<string, unknown>) => void;
}

const NodePalette: React.FC<NodePaletteProps> = ({ onAddNode }) => {
  const nodeTemplates: Array<{
    type: NodeType;
    label: string;
    description: string;
    defaultConfig?: Record<string, unknown>;
  }> = [
    { type: 'agent', label: 'Agent', description: 'Single agent invocation', defaultConfig: { agentType: 'captain' } },
    { type: 'router', label: 'Router', description: 'Conditional branching' },
    { type: 'parallel', label: 'Parallel', description: 'Parallel execution' },
    { type: 'escalation', label: 'Escalation', description: 'Escalation engine check' },
    { type: 'memory', label: 'Memory', description: 'Memory operation' },
    { type: 'human_input', label: 'Human Input', description: 'Wait for human input' },
    { type: 'outcome', label: 'Outcome', description: 'Record outcome' },
    { type: 'transform', label: 'Transform', description: 'State transformation' },
  ];

  return (
    <div
      style={{
        position: 'absolute',
        left: '10px',
        top: '10px',
        width: '200px',
        background: 'white',
        border: '1px solid #e5e7eb',
        borderRadius: '8px',
        padding: '10px',
        zIndex: 10,
        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
      }}
    >
      <h3 style={{ margin: '0 0 10px 0', fontSize: '14px', fontWeight: 'bold' }}>
        Node Palette
      </h3>
      {nodeTemplates.map((template) => (
        <button
          key={template.type}
          onClick={() => onAddNode(template.type, template.defaultConfig)}
          style={{
            display: 'block',
            width: '100%',
            padding: '8px',
            margin: '5px 0',
            background: '#f3f4f6',
            border: '1px solid #d1d5db',
            borderRadius: '4px',
            cursor: 'pointer',
            textAlign: 'left',
          }}
          title={template.description}
        >
          <div style={{ fontWeight: 'bold', fontSize: '12px' }}>{template.label}</div>
          <div style={{ fontSize: '10px', color: '#6b7280' }}>{template.description}</div>
        </button>
      ))}
    </div>
  );
};

// ============================================================================
// Workflow Editor Component
// ============================================================================

export interface WorkflowEditorProps {
  workflowId?: string;
  onSave?: (workflow: WorkflowDefinition) => void;
  onExecute?: (executionId: string) => void;
}

export const WorkflowEditor: React.FC<WorkflowEditorProps> = ({
  workflowId,
  onSave,
  onExecute,
}) => {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [workflowName, setWorkflowName] = useState('Untitled Workflow');
  const [workflowPhase, setWorkflowPhase] = useState<LearningPhase>('cognitive-mill');
  const [isExecuting, setIsExecuting] = useState(false);
  const [executionStatus, setExecutionStatus] = useState<string>('');

  // Load workflow if ID provided
  useEffect(() => {
    if (workflowId) {
      loadWorkflow(workflowId);
    }
  }, [workflowId]);

  const loadWorkflow = useCallback(async (id: string) => {
    try {
      const service = getWorkflowService();
      const workflow = await service.getWorkflow(id);
      if (workflow) {
        setWorkflowName(workflow.name);
        setWorkflowPhase(workflow.phase);

        // Convert workflow nodes to React Flow nodes
        const flowNodes: Node<FlowNodeData>[] = workflow.nodes.map((node, index) => ({
          id: node.id,
          type: node.type,
          position: { x: index * 200, y: 100 },
          data: {
            id: node.id,
            type: node.type,
            name: node.name,
            agentType: node.agentType,
            decisionSource: node.decisionSource,
            config: node.config,
          },
        }));

        // Convert edges
        const flowEdges: Edge[] = [];
        workflow.nodes.forEach((node) => {
          if (node.next) {
            const nextEdges = Array.isArray(node.next) ? node.next : [node.next];
            nextEdges.forEach((edge) => {
              flowEdges.push({
                id: `${node.id}-${edge.to}`,
                source: node.id,
                target: edge.to,
                label: edge.label,
                markerEnd: { type: MarkerType.ArrowClosed },
              });
            });
          }
        });

        setNodes(flowNodes);
        setEdges(flowEdges);
      }
    } catch (error) {
      console.error('Failed to load workflow:', error);
    }
  }, [setNodes, setEdges]);

  const onConnect = useCallback(
    (params: Edge | Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  );

  const addNode = useCallback(
    (type: NodeType, config?: Record<string, unknown>) => {
      const id = `node_${Date.now()}`;
      const newNode: Node<FlowNodeData> = {
        id,
        type,
        position: { x: Math.random() * 400 + 100, y: Math.random() * 300 + 100 },
        data: {
          id,
          type,
          name: `${type.charAt(0).toUpperCase() + type.slice(1)} Node`,
          config,
        },
      };
      setNodes((nds) => [...nds, newNode]);
    },
    [setNodes]
  );

  const saveWorkflow = useCallback(async () => {
    try {
      const service = getWorkflowService();

      // Convert React Flow nodes to workflow nodes
      const workflowNodes: WorkflowNode[] = nodes.map((node) => ({
        id: node.id,
        type: node.data.type,
        name: node.data.name,
        agentType: node.data.agentType,
        decisionSource: node.data.decisionSource,
        config: node.data.config,
        next: undefined, // Would parse from edges
      }));

      // Parse edges to set next
      workflowNodes.forEach((node) => {
        const outgoingEdges = edges.filter((e) => e.source === node.id);
        if (outgoingEdges.length === 1) {
          node.next = { to: outgoingEdges[0].target };
        } else if (outgoingEdges.length > 1) {
          node.next = outgoingEdges.map((e) => ({
            to: e.target,
            label: e.label,
          }));
        }
      });

      const workflow: Omit<WorkflowDefinition, 'id' | 'createdAt' | 'updatedAt'> = {
        name: workflowName,
        description: `Workflow ${workflowName}`,
        version: '1.0.0',
        phase: workflowPhase,
        nodes: workflowNodes,
        startNodeId: workflowNodes[0]?.id,
        metadata: {
          author: 'SuperInstance.AI',
          tags: [],
        },
      };

      const saved = await service.createWorkflow(workflow);
      onSave?.(saved);
      setExecutionStatus('Workflow saved successfully!');
    } catch (error) {
      console.error('Failed to save workflow:', error);
      setExecutionStatus('Failed to save workflow');
    }
  }, [nodes, edges, workflowName, workflowPhase, onSave]);

  const executeWorkflow = useCallback(async () => {
    setIsExecuting(true);
    setExecutionStatus('Executing workflow...');

    try {
      const service = getWorkflowService();

      // First save the workflow
      if (!workflowId) {
        await saveWorkflow();
      }

      // Execute with test student ID
      const result = await service.executeWorkflow(
        workflowId || 'local',
        'test_student',
        { test: true },
        {
          sessionId: 'test_session',
          phase: workflowPhase,
          stage: 1,
          progressRatio: 0.5,
          resources: {},
        }
      );

      onExecute?.(result.id);
      setExecutionStatus(`Execution started: ${result.id}`);
    } catch (error) {
      console.error('Failed to execute workflow:', error);
      setExecutionStatus('Failed to execute workflow');
    } finally {
      setIsExecuting(false);
    }
  }, [workflowId, workflowPhase, saveWorkflow, onExecute]);

  return (
    <div style={{ width: '100%', height: '100vh', position: 'relative' }}>
      {/* Header */}
      <div
        style={{
          position: 'absolute',
          top: '10px',
          left: '220px',
          right: '10px',
          background: 'white',
          padding: '10px',
          borderRadius: '8px',
          boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
          zIndex: 10,
          display: 'flex',
          gap: '10px',
          alignItems: 'center',
        }}
      >
        <input
          type="text"
          value={workflowName}
          onChange={(e) => setWorkflowName(e.target.value)}
          style={{
            padding: '5px 10px',
            border: '1px solid #d1d5db',
            borderRadius: '4px',
            fontSize: '14px',
          }}
          placeholder="Workflow name"
        />
        <select
          value={workflowPhase}
          onChange={(e) => setWorkflowPhase(e.target.value as LearningPhase)}
          style={{
            padding: '5px 10px',
            border: '1px solid #d1d5db',
            borderRadius: '4px',
            fontSize: '14px',
          }}
        >
          <option value="cognitive-mill">Cognitive Mill</option>
          <option value="intelligence-ranch">Intelligence Ranch</option>
          <option value="sitka-sound">Sitka Sound</option>
          <option value="digital-twins">Digital Twins</option>
        </select>
        <button
          onClick={saveWorkflow}
          style={{
            padding: '5px 15px',
            background: '#3b82f6',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
        >
          Save
        </button>
        <button
          onClick={executeWorkflow}
          disabled={isExecuting}
          style={{
            padding: '5px 15px',
            background: isExecuting ? '#9ca3af' : '#10b981',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: isExecuting ? 'not-allowed' : 'pointer',
          }}
        >
          {isExecuting ? 'Executing...' : 'Execute'}
        </button>
        {executionStatus && (
          <span style={{ fontSize: '12px', color: '#6b7280' }}>{executionStatus}</span>
        )}
      </div>

      {/* Node Palette */}
      <NodePalette onAddNode={addNode} />

      {/* React Flow Canvas */}
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        fitView
      >
        <Background variant={BackgroundVariant.Dots} gap={12} size={1} />
        <Controls />
        <MiniMap />
      </ReactFlow>
    </div>
  );
};

export default WorkflowEditor;
