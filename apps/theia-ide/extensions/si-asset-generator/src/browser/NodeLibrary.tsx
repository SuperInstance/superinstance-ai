/**
 * si-asset-generator - Node Library Component
 *
 * Side panel library containing all available generator nodes.
 * Nodes can be dragged onto the canvas or clicked to add.
 */

import * as React from 'react';
import { NodeType, NodeCategory, AssetType, getNodeCategory } from '../common';

interface NodeLibraryProps {
  assetType: AssetType;
  onNodeDragStart: (type: NodeType) => void;
  onNodeSelect: (type: NodeType) => void;
}

interface NodeItem {
  type: NodeType;
  name: string;
  description: string;
  icon: string;
  color: string;
  category: NodeCategory;
}

const NODE_LIBRARY: NodeItem[] = [
  // Input nodes
  {
    type: NodeType.PROMPT,
    name: 'Prompt',
    description: 'Text prompt for generation',
    icon: 'fa-comment-alt',
    color: '#3b82f6',
    category: NodeCategory.INPUT,
  },
  {
    type: NodeType.NEGATIVE_PROMPT,
    name: 'Negative Prompt',
    description: 'What to avoid in generation',
    icon: 'fa-comment-slash',
    color: '#ef4444',
    category: NodeCategory.INPUT,
  },
  {
    type: NodeType.MODEL_SELECT,
    name: 'Model',
    description: 'Choose AI model',
    icon: 'fa-cube',
    color: '#8b5cf6',
    category: NodeCategory.INPUT,
  },
  {
    type: NodeType.LORA,
    name: 'LoRA',
    description: 'Style modifier',
    icon: 'fa-layer-group',
    color: '#06b6d4',
    category: NodeCategory.INPUT,
  },
  {
    type: NodeType.EMBEDDING,
    name: 'Embedding',
    description: 'Textual inversion',
    icon: 'fa-tags',
    color: '#8b5cf6',
    category: NodeCategory.INPUT,
  },
  // Parameter nodes
  {
    type: NodeType.STEPS,
    name: 'Steps',
    description: 'Sampling steps',
    icon: 'fa-shoe-prints',
    color: '#f59e0b',
    category: NodeCategory.PARAMETER,
  },
  {
    type: NodeType.CFG_SCALE,
    name: 'CFG Scale',
    description: 'Prompt adherence',
    icon: 'fa-sliders-h',
    color: '#10b981',
    category: NodeCategory.PARAMETER,
  },
  {
    type: NodeType.SEED,
    name: 'Seed',
    description: 'Random seed',
    icon: 'fa-seedling',
    color: '#22c55e',
    category: NodeCategory.PARAMETER,
  },
  {
    type: NodeType.SAMPLER,
    name: 'Sampler',
    description: 'Sampling method',
    icon: 'fa-random',
    color: '#6366f1',
    category: NodeCategory.PARAMETER,
  },
  {
    type: NodeType.SCHEDULER,
    name: 'Scheduler',
    description: 'Schedule type',
    icon: 'fa-clock',
    color: '#8b5cf6',
    category: NodeCategory.PARAMETER,
  },
  {
    type: NodeType.IMAGE_SCALE,
    name: 'Dimensions',
    description: 'Image size',
    icon: 'fa-expand-arrows-alt',
    color: '#ec4899',
    category: NodeCategory.PARAMETER,
  },
  // Processing nodes
  {
    type: NodeType.IMAGE_SCALE,
    name: 'Image Scale',
    description: 'Resize image',
    icon: 'fa-expand',
    color: '#ec4899',
    category: NodeCategory.PROCESSING,
  },
  {
    type: NodeType.IMAGE_CROP,
    name: 'Image Crop',
    description: 'Crop image',
    icon: 'fa-crop',
    color: '#ec4899',
    category: NodeCategory.PROCESSING,
  },
  {
    type: NodeType.IMAGE_ROTATE,
    name: 'Image Rotate',
    description: 'Rotate image',
    icon: 'fa-sync',
    color: '#ec4899',
    category: NodeCategory.PROCESSING,
  },
  // Generation nodes
  {
    type: NodeType.MESH_GENERATE,
    name: 'Mesh Generate',
    description: 'Generate 3D mesh',
    icon: 'fa-cubes',
    color: '#f59e0b',
    category: NodeCategory.GENERATION,
  },
  {
    type: NodeType.TEXTURE_GENERATE,
    name: 'Texture Generate',
    description: 'Generate texture',
    icon: 'fa-image',
    color: '#f59e0b',
    category: NodeCategory.GENERATION,
  },
  {
    type: NodeType.AUDIO_SYNTH,
    name: 'Audio Synth',
    description: 'Synthesize audio',
    icon: 'fa-music',
    color: '#f59e0b',
    category: NodeCategory.GENERATION,
  },
  // Output nodes
  {
    type: NodeType.OUTPUT_PREVIEW,
    name: 'Preview',
    description: 'Preview output',
    icon: 'fa-eye',
    color: '#0ea5e9',
    category: NodeCategory.OUTPUT,
  },
  {
    type: NodeType.OUTPUT_SAVE,
    name: 'Save',
    description: 'Save to file',
    icon: 'fa-save',
    color: '#22c55e',
    category: NodeCategory.OUTPUT,
  },
  {
    type: NodeType.OUTPUT_ANIMATE,
    name: 'Animate',
    description: 'Create animation',
    icon: 'fa-film',
    color: '#0ea5e9',
    category: NodeCategory.OUTPUT,
  },
  // Control nodes
  {
    type: NodeType.BATCH,
    name: 'Batch',
    description: 'Multiple outputs',
    icon: 'fa-layer-group',
    color: '#f59e0b',
    category: NodeCategory.CONTROL,
  },
  {
    type: NodeType.CONDITION,
    name: 'Condition',
    description: 'Conditional flow',
    icon: 'fa-code-branch',
    color: '#64748b',
    category: NodeCategory.CONTROL,
  },
  {
    type: NodeType.ITERATE,
    name: 'Iterate',
    description: 'Loop nodes',
    icon: 'fa-redo',
    color: '#64748b',
    category: NodeCategory.CONTROL,
  },
  // Vibe coding
  {
    type: NodeType.VIBE_PROMPT,
    name: 'Vibe Prompt',
    description: 'AI builds workflow',
    icon: 'fa-magic',
    color: '#a855f7',
    category: NodeCategory.VIBE_CODING,
  },
  {
    type: NodeType.AGENT_FILL,
    name: 'Agent Fill',
    description: 'AI fills parameters',
    icon: 'fa-robot',
    color: '#a855f7',
    category: NodeCategory.VIBE_CODING,
  },
];

const CATEGORY_LABELS: Record<NodeCategory, string> = {
  [NodeCategory.INPUT]: 'Input',
  [NodeCategory.PARAMETER]: 'Parameters',
  [NodeCategory.PROCESSING]: 'Processing',
  [NodeCategory.GENERATION]: 'Generation',
  [NodeCategory.OUTPUT]: 'Output',
  [NodeCategory.CONTROL]: 'Control Flow',
  [NodeCategory.ADVANCED]: 'Advanced',
  [NodeCategory.VIBE_CODING]: 'Vibe Coding',
};

export const NodeLibrary: React.FC<NodeLibraryProps> = ({
  assetType,
  onNodeDragStart,
  onNodeSelect,
}) => {
  const [searchQuery, setSearchQuery] = React.useState('');
  const [selectedCategory, setSelectedCategory] = React.useState<NodeCategory | 'all'>('all');

  // Filter nodes by search query and category
  const filteredNodes = NODE_LIBRARY.filter((node) => {
    const matchesSearch =
      node.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      node.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || node.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Group nodes by category
  const groupedNodes: Record<NodeCategory | 'other', NodeItem[]> = {
    [NodeCategory.INPUT]: [],
    [NodeCategory.PARAMETER]: [],
    [NodeCategory.PROCESSING]: [],
    [NodeCategory.GENERATION]: [],
    [NodeCategory.OUTPUT]: [],
    [NodeCategory.CONTROL]: [],
    [NodeCategory.VIBE_CODING]: [],
    other: [],
  };

  filteredNodes.forEach((node) => {
    if (groupedNodes[node.category]) {
      groupedNodes[node.category].push(node);
    } else {
      groupedNodes.other.push(node);
    }
  });

  const handleDragStart = (e: React.DragEvent, type: NodeType) => {
    e.dataTransfer.setData('application/json', type);
    onNodeDragStart(type);
  };

  return (
    <div className="si-node-library">
      {/* Search */}
      <div className="si-library-search">
        <div className="si-search-input-wrapper">
          <i className="fa fa-search si-search-icon" />
          <input
            type="text"
            className="si-search-input"
            placeholder="Search nodes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              className="si-search-clear"
              onClick={() => setSearchQuery('')}
            >
              <i className="fa fa-times" />
            </button>
          )}
        </div>
      </div>

      {/* Category Filter */}
      <div className="si-library-filter">
        <button
          className={`si-filter-chip ${selectedCategory === 'all' ? 'active' : ''}`}
          onClick={() => setSelectedCategory('all')}
        >
          All
        </button>
        {(Object.values(NodeCategory) as NodeCategory[]).map((cat) => (
          <button
            key={cat}
            className={`si-filter-chip ${selectedCategory === cat ? 'active' : ''}`}
            onClick={() => setSelectedCategory(cat)}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {/* Node List */}
      <div className="si-library-nodes">
        {filteredNodes.length === 0 ? (
          <div className="si-library-empty">
            <i className="fa fa-search" />
            <p>No nodes found</p>
          </div>
        ) : selectedCategory !== 'all' ? (
          // Single category view
          <div className="si-nodes-flat">
            {filteredNodes.map((node) => (
              <div
                key={node.type}
                className="si-library-item"
                draggable
                onDragStart={(e) => handleDragStart(e, node.type)}
                onClick={() => onNodeSelect(node.type)}
              >
                <div
                  className="si-item-icon"
                  style={{ backgroundColor: node.color }}
                >
                  <i className={`fa ${node.icon}`} />
                </div>
                <div className="si-item-content">
                  <div className="si-item-header">
                    <span className="si-item-name">{node.name}</span>
                  </div>
                  <span className="si-item-description">{node.description}</span>
                </div>
                <button className="si-item-add">
                  <i className="fa fa-plus" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          // Grouped view
          Object.entries(groupedNodes).map(([category, nodes]) =>
            nodes.length > 0 ? (
              <div key={category} className="si-library-category">
                <div className="si-category-header">
                  <div className="si-category-icon">
                    <i className="fa fa-folder" />
                  </div>
                  <div className="si-category-info">
                    <span className="si-category-label">
                      {CATEGORY_LABELS[category as NodeCategory] || category}
                    </span>
                    <span className="si-category-count">{nodes.length}</span>
                  </div>
                  <i className="fa fa-chevron-down si-category-chevron" />
                </div>
                <div className="si-category-nodes">
                  {nodes.map((node) => (
                    <div
                      key={node.type}
                      className="si-library-item"
                      draggable
                      onDragStart={(e) => handleDragStart(e, node.type)}
                      onClick={() => onNodeSelect(node.type)}
                    >
                      <div
                        className="si-item-icon"
                        style={{ backgroundColor: node.color }}
                      >
                        <i className={`fa ${node.icon}`} />
                      </div>
                      <div className="si-item-content">
                        <span className="si-item-name">{node.name}</span>
                        <span className="si-item-description">{node.description}</span>
                      </div>
                      <button className="si-item-add">
                        <i className="fa fa-plus" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null
          )
        )}
      </div>

      {/* Stats */}
      <div className="si-library-stats">
        <i className="fa fa-cube" />
        <span>{filteredNodes.length} nodes available</span>
      </div>
    </div>
  );
};
