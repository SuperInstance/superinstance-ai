/**
 * si-creator-mode - Godot Panel Component
 *
 * Right column panel containing:
 * - Godot viewport (2/3 screen expandable)
 * - Collapsible scene tree
 * - Collapsible inspector
 */

import * as React from 'react';

// ============================================================================
// Types
// ============================================================================

interface GodotPanelProps {
  visible: boolean;
  sceneTreeVisible: boolean;
  inspectorVisible: boolean;
  viewportExpanded: boolean;
  onToggleSceneTree: () => void;
  onToggleInspector: () => void;
  onExpandViewport: () => void;
}

// ============================================================================
// Mock Scene Tree Data
// ============================================================================

const sceneTreeData: SceneTreeNode[] = [
  {
    path: 'Root',
    name: 'Root',
    type: 'Node3D',
    expanded: true,
    selected: false,
    children: [
      {
        path: 'Root/Player',
        name: 'Player',
        type: 'CharacterBody3D',
        expanded: true,
        selected: true,
        children: [
          { path: 'Root/Player/Mesh', name: 'Mesh', type: 'MeshInstance3D', expanded: false, selected: false, children: [] },
          { path: 'Root/Player/Camera', name: 'Camera', type: 'Camera3D', expanded: false, selected: false, children: [] },
          { path: 'Root/Player/Collision', name: 'Collision', type: 'CollisionShape3D', expanded: false, selected: false, children: [] },
        ],
      },
      {
        path: 'Root/Environment',
        name: 'Environment',
        type: 'Node3D',
        expanded: true,
        selected: false,
        children: [
          { path: 'Root/Environment/Ground', name: 'Ground', type: 'MeshInstance3D', expanded: false, selected: false, children: [] },
          { path: 'Root/Environment/Lighting', name: 'Lighting', type: 'DirectionalLight3D', expanded: false, selected: false, children: [] },
          { path: 'Root/Environment/Sky', name: 'Sky', type: 'WorldEnvironment', expanded: false, selected: false, children: [] },
        ],
      },
      {
        path: 'Root/Enemies',
        name: 'Enemies',
        type: 'Node3D',
        expanded: false,
        selected: false,
        children: [
          { path: 'Root/Enemies/Enemy1', name: 'Enemy1', type: 'CharacterBody3D', expanded: false, selected: false, children: [] },
          { path: 'Root/Enemies/Enemy2', name: 'Enemy2', type: 'CharacterBody3D', expanded: false, selected: false, children: [] },
        ],
      },
    ],
  },
];

// ============================================================================
// Mock Inspector Data
// ============================================================================

const inspectorData: InspectorSection[] = [
  {
    name: 'Transform',
    properties: [
      { name: 'Position', type: 'Vector3', value: { x: 0, y: 1, z: 0 }, editable: true },
      { name: 'Rotation', type: 'Vector3', value: { x: 0, y: 0, z: 0 }, editable: true },
      { name: 'Scale', type: 'Vector3', value: { x: 1, y: 1, z: 1 }, editable: true },
    ],
  },
  {
    name: 'Character',
    properties: [
      { name: 'Speed', type: 'float', value: 5.0, editable: true },
      { name: 'Health', type: 'int', value: 100, editable: true },
      { name: 'Name', type: 'String', value: 'Player', editable: true },
    ],
  },
  {
    name: 'Physics',
    properties: [
      { name: 'Gravity Scale', type: 'float', value: 1.0, editable: true },
      { name: 'Collision Layer', type: 'int', value: 1, editable: true },
      { name: 'Collision Mask', type: 'int', value: 1, editable: true },
    ],
  },
];

// ============================================================================
// Godot Panel Component
// ============================================================================

export const GodotPanel: React.FC<GodotPanelProps> = ({
  visible,
  sceneTreeVisible,
  inspectorVisible,
  viewportExpanded,
  onToggleSceneTree,
  onToggleInspector,
  onExpandViewport,
}) => {
  // Viewport state
  const [viewportMode, setViewportMode] = React.useState<'3d' | '2d'>('3d');
  const [isPlaying, setIsPlaying] = React.useState(false);

  if (!visible) return null;

  return (
    <div className={`si-godot-panel ${viewportExpanded ? 'si-godot-expanded' : ''}`}>
      {/* Godot Toolbar */}
      <div className="si-godot-toolbar">
        <div className="si-godot-tools">
          <button
            className={`si-godot-tool ${viewportMode === '3d' ? 'active' : ''}`}
            onClick={() => setViewportMode('3d')}
            title="3D View"
          >
            <i className="fa fa-cube" />
          </button>
          <button
            className={`si-godot-tool ${viewportMode === '2d' ? 'active' : ''}`}
            onClick={() => setViewportMode('2d')}
            title="2D View"
          >
            <i className="fa fa-square" />
          </button>
        </div>

        <div className="si-godot-playback">
          <button
            className={`si-godot-play-btn ${isPlaying ? 'playing' : ''}`}
            onClick={() => setIsPlaying(!isPlaying)}
            title={isPlaying ? 'Stop' : 'Play Scene'}
          >
            <i className={`fa ${isPlaying ? 'fa-stop' : 'fa-play'}`} />
          </button>
          <button className="si-godot-tool" title="Pause">
            <i className="fa fa-pause" />
          </button>
        </div>

        <div className="si-godot-view">
          <button className="si-godot-tool" title="Toggle Grid">
            <i className="fa fa-border-all" />
          </button>
          <button className="si-godot-tool" title="Toggle Gizmos">
            <i className="fa fa-arrows-alt" />
          </button>
        </div>

        <div className="si-godot-actions">
          <button
            className="si-godot-expand-btn"
            onClick={onExpandViewport}
            title={viewportExpanded ? 'Collapse Viewport' : 'Expand Viewport (2/3 screen)'}
          >
            <i className={`fa ${viewportExpanded ? 'fa-compress' : 'fa-expand'}`} />
          </button>
        </div>
      </div>

      {/* Godot Content Area */}
      <div className="si-godot-content">
        {/* Scene Tree - Collapsible Left Side Panel */}
        {sceneTreeVisible && !viewportExpanded && (
          <div className="si-godot-panel-section si-godot-scene-tree">
            <div className="si-godot-panel-header">
              <span>Scene Tree</span>
              <button onClick={onToggleSceneTree} title="Hide Scene Tree">
                <i className="fa fa-chevron-left" />
              </button>
            </div>
            <div className="si-godot-panel-body">
              <SceneTree nodes={sceneTreeData} level={0} />
            </div>
          </div>
        )}

        {/* Viewport - Center Area */}
        <div className={`si-godot-viewport ${viewportExpanded ? 'expanded' : ''}`}>
          {viewportMode === '3d' ? (
            <Viewport3D isPlaying={isPlaying} />
          ) : (
            <Viewport2D />
          )}

          {/* Viewport Overlay Controls */}
          <div className="si-viewport-overlay">
            <div className="si-viewport-info">
              <span>FPS: {isPlaying ? '60' : '--'}</span>
              <span>Objects: {countSceneNodes(sceneTreeData)}</span>
            </div>
          </div>
        </div>

        {/* Inspector - Collapsible Right Side Panel */}
        {inspectorVisible && !viewportExpanded && (
          <div className="si-godot-panel-section si-godot-inspector">
            <div className="si-godot-panel-header">
              <span>Inspector</span>
              <button onClick={onToggleInspector} title="Hide Inspector">
                <i className="fa fa-chevron-right" />
              </button>
            </div>
            <div className="si-godot-panel-body">
              <Inspector sections={inspectorData} />
            </div>
          </div>
        )}
      </div>

      {/* Collapsed Panel Toggle Buttons */}
      {viewportExpanded && (
        <div className="si-godot-panel-toggles">
          <button
            className="si-panel-toggle-btn"
            onClick={onToggleSceneTree}
            title="Show Scene Tree"
          >
            <i className="fa fa-sitemap" />
          </button>
          <button
            className="si-panel-toggle-btn"
            onClick={onToggleInspector}
            title="Show Inspector"
          >
            <i className="fa fa-sliders-h" />
          </button>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Scene Tree Component
// ============================================================================

interface SceneTreeNode {
  path: string;
  name: string;
  type: string;
  expanded: boolean;
  selected: boolean;
  children: SceneTreeNode[];
}

interface SceneTreeProps {
  nodes: SceneTreeNode[];
  level: number;
}

const SceneTree: React.FC<SceneTreeProps> = ({ nodes, level }) => {
  const [expandedNodes, setExpandedNodes] = React.useState<Set<string>>(new Set(['Root', 'Root/Player', 'Root/Environment']));
  const [selectedNode, setSelectedNode] = React.useState<string>('Root/Player');

  const toggleExpand = (path: string) => {
    setExpandedNodes((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  };

  const renderNode = (node: SceneTreeNode): React.ReactNode => {
    const isExpanded = expandedNodes.has(node.path);
    const isSelected = selectedNode === node.path;
    const hasChildren = node.children.length > 0;
    const indent = level * 16;

    return (
      <div key={node.path}>
        <div
          className={`si-scene-node ${isSelected ? 'selected' : ''}`}
          style={{ paddingLeft: `${indent + 8}px` }}
          onClick={() => setSelectedNode(node.path)}
          onDoubleClick={() => hasChildren && toggleExpand(node.path)}
        >
          {hasChildren && (
            <i
              className={`fa ${isExpanded ? 'fa-chevron-down' : 'fa-chevron-right'}`}
              style={{ fontSize: '10px', marginRight: '4px' }}
              onClick={(e) => {
                e.stopPropagation();
                toggleExpand(node.path);
              }}
            />
          )}
          <i className={`fa ${getIconForType(node.type)}`} style={{ fontSize: '12px', marginRight: '6px' }} />
          <span className="si-scene-node-name">{node.name}</span>
        </div>
        {hasChildren && isExpanded && (
          <SceneTree nodes={node.children} level={level + 1} />
        )}
      </div>
    );
  };

  return <>{nodes.map(renderNode)}</>;
};

const getIconForType = (type: string): string => {
  switch (type) {
    case 'Node3D': return 'fa-cube';
    case 'CharacterBody3D': return 'fa-user';
    case 'MeshInstance3D': return 'fa-shapes';
    case 'Camera3D': return 'fa-video';
    case 'CollisionShape3D': return 'fa-circle';
    case 'DirectionalLight3D': return 'fa-sun';
    case 'WorldEnvironment': return 'fa-globe';
    default: return 'fa-cube';
  }
};

const countSceneNodes = (nodes: SceneTreeNode[]): number => {
  let count = 0;
  for (const node of nodes) {
    count += 1 + countSceneNodes(node.children);
  }
  return count;
};

// ============================================================================
// Inspector Component
// ============================================================================

interface InspectorProperty {
  name: string;
  type: string;
  value: unknown;
  editable: boolean;
}

interface InspectorSection {
  name: string;
  properties: InspectorProperty[];
}

interface InspectorProps {
  sections: InspectorSection[];
}

const Inspector: React.FC<InspectorProps> = ({ sections }) => {
  return (
    <div className="si-inspector">
      {sections.map((section, i) => (
        <div key={i} className="si-inspector-section">
          <div className="si-inspector-section-header">
            {section.name}
            <i className="fa fa-chevron-down" style={{ fontSize: '10px' }} />
          </div>
          <div className="si-inspector-section-body">
            {section.properties.map((prop, j) => (
              <div key={j} className="si-inspector-property">
                <label>{prop.name}</label>
                <PropertyValue property={prop} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

interface PropertyValueProps {
  property: InspectorProperty;
}

const PropertyValue: React.FC<PropertyValueProps> = ({ property }) => {
  if (!property.editable) {
    return <span className="si-property-value">{String(property.value)}</span>;
  }

  switch (property.type) {
    case 'Vector3':
      const v = property.value as { x: number; y: number; z: number };
      return (
        <div className="si-vector3-input">
          <input type="number" value={v.x} step="0.1" />
          <input type="number" value={v.y} step="0.1" />
          <input type="number" value={v.z} step="0.1" />
        </div>
      );

    case 'float':
      return (
        <input
          type="number"
          value={property.value as number}
          step="0.1"
          className="si-property-input"
        />
      );

    case 'int':
      return (
        <input
          type="number"
          value={property.value as number}
          step="1"
          className="si-property-input"
        />
      );

    case 'String':
      return (
        <input
          type="text"
          value={property.value as string}
          className="si-property-input"
        />
      );

    default:
      return <span className="si-property-value">{String(property.value)}</span>;
  }
};

// ============================================================================
// Viewport3D Component
// ============================================================================

interface Viewport3DProps {
  isPlaying: boolean;
}

const Viewport3D: React.FC<Viewport3DProps> = ({ isPlaying }) => {
  return (
    <div className="si-viewport-3d">
      <div className="si-viewport-grid" />
      <div className="si-viewport-axes">
        <div className="si-viewport-axis si-axis-x" title="X Axis">X</div>
        <div className="si-viewport-axis si-axis-y" title="Y Axis">Y</div>
        <div className="si-viewport-axis si-axis-z" title="Z Axis">Z</div>
      </div>

      {/* 3D Scene Representation */}
      <div className="si-3d-scene">
        {/* Ground plane */}
        <div className="si-ground-plane" />

        {/* Player character */}
        <div className="si-scene-object si-player">
          <div className="si-player-mesh">
            <div className="si-mesh-body" />
            <div className="si-mesh-head" />
          </div>
        </div>

        {/* Camera indicator */}
        <div className="si-scene-object si-camera-indicator">
          <i className="fa fa-video" />
        </div>

        {/* Directional light */}
        <div className="si-scene-object si-light-indicator">
          <i className="fa fa-sun" />
        </div>
      </div>

      {isPlaying && (
        <div className="si-viewport-playing-indicator">
          <div className="si-playing-dot" />
          <span>PLAYING</span>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Viewport2D Component
// ============================================================================

const Viewport2D: React.FC = () => {
  return (
    <div className="si-viewport-2d">
      <div className="si-2d-grid" />

      {/* 2D Scene Representation */}
      <div className="si-2d-scene">
        <div className="si-2d-player">
          <div className="si-2d-sprite" />
        </div>
        <div className="si-2d-enemy">
          <div className="si-2d-sprite" />
        </div>
        <div className="si-2d-tilemap">
          {Array.from({ length: 20 }).map((_, i) => (
            <div key={i} className="si-2d-tile" />
          ))}
        </div>
      </div>
    </div>
  );
};
