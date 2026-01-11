import { TokenFlowNode } from '../types';

export const tokenFlowNodes: TokenFlowNode[] = [
  // Input layer
  { id: 'input-1', label: 'Input', type: 'input', position: { x: 10, y: 50 } },
  { id: 'input-2', label: 'Tokenize', type: 'input', position: { x: 10, y: 75 } },

  // Layer 1
  { id: 'att1-1', label: 'Attn 1', type: 'attention', position: { x: 30, y: 40 } },
  { id: 'mlp1-1', label: 'MLP 1', type: 'mlp', position: { x: 30, y: 60 } },
  { id: 'norm1-1', label: 'Norm 1', type: 'mlp', position: { x: 30, y: 80 } },

  // Layer 2
  { id: 'att2-1', label: 'Attn 2', type: 'attention', position: { x: 50, y: 40 } },
  { id: 'mlp2-1', label: 'MLP 2', type: 'mlp', position: { x: 50, y: 60 } },
  { id: 'norm2-1', label: 'Norm 2', type: 'mlp', position: { x: 50, y: 80 } },

  // Layer 3
  { id: 'att3-1', label: 'Attn 3', type: 'attention', position: { x: 70, y: 40 } },
  { id: 'mlp3-1', label: 'MLP 3', type: 'mlp', position: { x: 70, y: 60 } },
  { id: 'norm3-1', label: 'Norm 3', type: 'mlp', position: { x: 70, y: 80 } },

  // Output
  { id: 'output-1', label: 'Output', type: 'output', position: { x: 90, y: 50 } },
  { id: 'output-2', label: 'Generate', type: 'output', position: { x: 90, y: 75 } },
];

export const sampleTokens = [
  { text: 'AI', emoji: '🤖' },
  { text: 'is', emoji: '🔗' },
  { text: 'amazing', emoji: '✨' },
  { text: '!', emoji: '💫' },
];

export const attentionPatterns = {
  'AI': { 'is': 0.2, 'amazing': 0.5, '!': 0.1 },
  'is': { 'AI': 0.3, 'amazing': 0.6, '!': 0.1 },
  'amazing': { 'AI': 0.4, 'is': 0.4, '!': 0.2 },
  '!': { 'amazing': 0.5, 'is': 0.3, 'AI': 0.2 },
};

export const neuralNetworkData = {
  layers: [
    {
      name: 'Embedding',
      neurons: 512,
      description: 'Convert tokens to dense vectors',
    },
    {
      name: 'Transformer Block 1',
      neurons: 512,
      description: 'First attention + feed-forward pass',
    },
    {
      name: 'Transformer Block 2',
      neurons: 512,
      description: 'Second attention + feed-forward pass',
    },
    {
      name: 'Transformer Block 3',
      neurons: 512,
      description: 'Third attention + feed-forward pass',
    },
    {
      name: 'Output Head',
      neurons: 50257,
      description: 'Predict next token probability',
    },
  ],
};

export const workflowExample = {
  nodes: [
    { id: 'input', type: 'router', label: 'User Input', status: 'completed' as const },
    { id: 'escalation', type: 'escalation', label: 'Escalation Check', status: 'completed' as const },
    { id: 'whale', type: 'agent', label: 'Whale Orchestrator', status: 'completed' as const, agent: 'whale' as const },
    { id: 'fleet', type: 'parallel', label: 'Fleet Dispatch', status: 'active' as const },
    { id: 'captain1', type: 'agent', label: 'Captain: Research', status: 'active' as const, agent: 'captain' as const },
    { id: 'captain2', type: 'agent', label: 'Captain: Examples', status: 'pending' as const, agent: 'captain' as const },
    { id: 'deckhand', type: 'agent', label: 'Deckhand: Quick Check', status: 'pending' as const, agent: 'deckhand' as const },
    { id: 'aggregate', type: 'router', label: 'Aggregate Results', status: 'pending' as const },
    { id: 'response', type: 'router', label: 'Generate Response', status: 'pending' as const },
  ],
  edges: [
    { from: 'input', to: 'escalation' },
    { from: 'escalation', to: 'whale' },
    { from: 'whale', to: 'fleet' },
    { from: 'fleet', to: 'captain1' },
    { from: 'fleet', to: 'captain2' },
    { from: 'fleet', to: 'deckhand' },
    { from: 'captain1', to: 'aggregate' },
    { from: 'captain2', to: 'aggregate' },
    { from: 'deckhand', to: 'aggregate' },
    { from: 'aggregate', to: 'response' },
  ],
};
