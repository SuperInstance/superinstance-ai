/**
 * si-creator-mode - Editor Panel Component
 *
 * Center column panel with switchable modes:
 * - Markdown editor for character sheets
 * - Asset generator with parameter controls
 * - ComfyUI-style node graph for power users
 */

import * as React from 'react';
import { EditorMode, AssetType, ASSET_TYPE_CONFIGS } from '../../common';

// ============================================================================
// Types
// ============================================================================

interface EditorPanelProps {
  visible: boolean;
  mode: EditorMode;
  onModeChange: (mode: EditorMode) => void;
}

// ============================================================================
// Editor Panel Component
// ============================================================================

export const EditorPanel: React.FC<EditorPanelProps> = ({
  visible,
  mode,
  onModeChange,
}) => {
  // Markdown editor state
  const [markdownContent, setMarkdownContent] = React.useState(
    `# Character Sheet

## Basic Info
- **Name**: Sir Aldric the Brave
- **Class**: Paladin
- **Level**: 5
- **Background**: Noble

## Attributes
| Attribute | Score | Modifier |
|-----------|-------|----------|
| STR | 16 | +3 |
| DEX | 12 | +1 |
| CON | 14 | +2 |
| INT | 10 | 0 |
| WIS | 13 | +1 |
| CHA | 15 | +2 |

## Equipment
- Longsword of Light
- Shield of the Dawn
- Plate Armor
- Holy Symbol

## Abilities
1. **Divine Smite**: Deal extra radiant damage on weapon hits
2. **Lay on Hands**: Heal yourself or others
3. **Aura of Protection**: + to saving throws for nearby allies
`
  );

  // Asset generator state
  const [selectedAssetType, setSelectedAssetType] = React.useState<AssetType>(AssetType.CHARACTER);
  const [assetParameters, setAssetParameters] = React.useState<Record<string, unknown>>({});

  // Node graph state
  const [nodes, setNodes] = React.useState<NodeData[]>([
    { id: '1', type: 'input', position: { x: 50, y: 100 }, data: { label: 'Input' } },
    { id: '2', type: 'processor', position: { x: 250, y: 100 }, data: { label: 'AI Generate' } },
    { id: '3', type: 'output', position: { x: 450, y: 100 }, data: { label: 'Export' } },
  ]);
  const [connections, setConnections] = React.useState<ConnectionData[]>([
    { id: 'c1', from: '1', to: '2' },
    { id: 'c2', from: '2', to: '3' },
  ]);

  // Handle asset type change
  React.useEffect(() => {
    const config = ASSET_TYPE_CONFIGS[selectedAssetType];
    setAssetParameters({ ...config.defaultParameters });
  }, [selectedAssetType]);

  if (!visible) return null;

  return (
    <div className="si-editor-panel">
      {/* Editor Mode Tabs */}
      <div className="si-editor-modes">
        <button
          className={`si-mode-btn ${mode === EditorMode.MARKDOWN ? 'active' : ''}`}
          onClick={() => onModeChange(EditorMode.MARKDOWN)}
          title="Markdown Editor"
        >
          <i className="fa fa-file-alt" />
          <span>Sheet</span>
        </button>
        <button
          className={`si-mode-btn ${mode === EditorMode.ASSET_GENERATOR ? 'active' : ''}`}
          onClick={() => onModeChange(EditorMode.ASSET_GENERATOR)}
          title="Asset Generator"
        >
          <i className="fa fa-cog" />
          <span>Generate</span>
        </button>
        <button
          className={`si-mode-btn ${mode === EditorMode.NODE_GRAPH ? 'active' : ''}`}
          onClick={() => onModeChange(EditorMode.NODE_GRAPH)}
          title="Node Graph"
        >
          <i className="fa fa-project-diagram" />
          <span>Nodes</span>
        </button>
      </div>

      {/* Editor Content */}
      <div className="si-editor-content">
        {/* Markdown Editor */}
        {mode === EditorMode.MARKDOWN && (
          <div className="si-markdown-editor">
            <div className="si-markdown-toolbar">
              <button className="si-markdown-btn" title="Bold">
                <i className="fa fa-bold" />
              </button>
              <button className="si-markdown-btn" title="Italic">
                <i className="fa fa-italic" />
              </button>
              <button className="si-markdown-btn" title="Heading">
                <i className="fa fa-heading" />
              </button>
              <div className="si-markdown-divider" />
              <button className="si-markdown-btn" title="List">
                <i className="fa fa-list-ul" />
              </button>
              <button className="si-markdown-btn" title="Table">
                <i className="fa fa-table" />
              </button>
              <div className="si-markdown-divider" />
              <button className="si-markdown-btn" title="Preview">
                <i className="fa fa-eye" />
              </button>
              <button className="si-markdown-btn si-markdown-save" title="Save">
                <i className="fa fa-save" />
              </button>
            </div>
            <textarea
              className="si-markdown-textarea"
              value={markdownContent}
              onChange={(e) => setMarkdownContent(e.target.value)}
              placeholder="Write character sheet in Markdown..."
            />
          </div>
        )}

        {/* Asset Generator */}
        {mode === EditorMode.ASSET_GENERATOR && (
          <div className="si-asset-generator">
            <div className="si-asset-sidebar">
              <h3>Asset Type</h3>
              <div className="si-asset-types">
                {Object.values(AssetType).map((type) => {
                  const config = ASSET_TYPE_CONFIGS[type];
                  return (
                    <button
                      key={type}
                      className={`si-asset-type-btn ${selectedAssetType === type ? 'active' : ''}`}
                      onClick={() => setSelectedAssetType(type)}
                      style={{ borderLeftColor: config.color }}
                    >
                      <i className={`fa ${config.icon}`} style={{ color: config.color }} />
                      <span>{config.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="si-asset-main">
              <div className="si-asset-preview">
                <div className="si-asset-preview-placeholder">
                  <i className={`fa ${ASSET_TYPE_CONFIGS[selectedAssetType].icon}`}
                     style={{ fontSize: '48px', color: ASSET_TYPE_CONFIGS[selectedAssetType].color }} />
                  <p>Asset Preview</p>
                </div>
              </div>

              <div className="si-asset-parameters">
                <h3>Parameters</h3>
                <AssetParameterEditor
                  assetType={selectedAssetType}
                  parameters={assetParameters}
                  onChange={setAssetParameters}
                />
              </div>

              <div className="si-asset-actions">
                <button className="si-btn si-btn-secondary">
                  <i className="fa fa-magic" />
                  AI Suggest
                </button>
                <button className="si-btn si-btn-primary">
                  <i className="fa fa-cog" />
                  Generate Asset
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Node Graph */}
        {mode === EditorMode.NODE_GRAPH && (
          <div className="si-node-graph">
            <div className="si-node-toolbar">
              <button className="si-node-btn" title="Add Node">
                <i className="fa fa-plus" />
              </button>
              <button className="si-node-btn" title="Auto Layout">
                <i className="fa fa-sitemap" />
              </button>
              <button className="si-node-btn" title="Zoom In">
                <i className="fa fa-search-plus" />
              </button>
              <button className="si-node-btn" title="Zoom Out">
                <i className="fa fa-search-minus" />
              </button>
              <button className="si-node-btn" title="Fit">
                <i className="fa fa-expand" />
              </button>
              <div className="si-node-spacer" />
              <button className="si-node-btn si-node-run" title="Execute Graph">
                <i className="fa fa-play" />
                Run
              </button>
            </div>

            <div className="si-node-canvas">
              <svg className="si-node-connections">
                {connections.map((conn) => {
                  const fromNode = nodes.find((n) => n.id === conn.from);
                  const toNode = nodes.find((n) => n.id === conn.to);
                  if (!fromNode || !toNode) return null;

                  const fromX = fromNode.position.x + 150;
                  const fromY = fromNode.position.y + 30;
                  const toX = toNode.position.x;
                  const toY = toNode.position.y + 30;

                  return (
                    <path
                      key={conn.id}
                      d={`M ${fromX} ${fromY} C ${fromX + 50} ${fromY}, ${toX - 50} ${toY}, ${toX} ${toY}`}
                      fill="none"
                      stroke="#64748b"
                      strokeWidth="2"
                    />
                  );
                })}
              </svg>

              {nodes.map((node) => (
                <div
                  key={node.id}
                  className="si-node"
                  style={{
                    left: node.position.x,
                    top: node.position.y,
                  }}
                >
                  <div className="si-node-header">{node.data.label}</div>
                  <div className="si-node-ports">
                    <div className="si-node-port si-node-port-input" />
                    <div className="si-node-port si-node-port-output" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Asset Parameter Editor Component
// ============================================================================

interface AssetParameterEditorProps {
  assetType: AssetType;
  parameters: Record<string, unknown>;
  onChange: (params: Record<string, unknown>) => void;
}

const AssetParameterEditor: React.FC<AssetParameterEditorProps> = ({
  assetType,
  parameters,
  onChange,
}) => {
  const updateParam = (key: string, value: unknown) => {
    onChange({ ...parameters, [key]: value });
  };

  // Render parameter controls based on asset type
  const renderParameterControls = () => {
    switch (assetType) {
      case AssetType.CHARACTER:
        return (
          <>
            <div className="si-parameter-group">
              <label>Name</label>
              <input
                type="text"
                value={(parameters.name as string) || ''}
                onChange={(e) => updateParam('name', e.target.value)}
              />
            </div>
            <div className="si-parameter-group">
              <label>Class</label>
              <select
                value={(parameters.classType as string) || 'warrior'}
                onChange={(e) => updateParam('classType', e.target.value)}
              >
                <option value="warrior">Warrior</option>
                <option value="mage">Mage</option>
                <option value="rogue">Rogue</option>
                <option value="paladin">Paladin</option>
                <option value="ranger">Ranger</option>
              </select>
            </div>
            <div className="si-parameter-group">
              <label>Level</label>
              <input
                type="number"
                min="1"
                max="20"
                value={(parameters.level as number) || 1}
                onChange={(e) => updateParam('level', parseInt(e.target.value))}
              />
            </div>
            <div className="si-parameter-group">
              <label>Style</label>
              <select
                value={(parameters.style as string) || 'realistic'}
                onChange={(e) => updateParam('style', e.target.value)}
              >
                <option value="realistic">Realistic</option>
                <option value="stylized">Stylized</option>
                <option value="cartoon">Cartoon</option>
                <option value="pixel">Pixel Art</option>
              </select>
            </div>
          </>
        );

      case AssetType.MODEL_3D:
        return (
          <>
            <div className="si-parameter-group">
              <label>Polygon Count</label>
              <select
                value={(parameters.polygonCount as string) || 'medium'}
                onChange={(e) => updateParam('polygonCount', e.target.value)}
              >
                <option value="low">Low (500-1000)</option>
                <option value="medium">Medium (1000-5000)</option>
                <option value="high">High (5000-15000)</option>
              </select>
            </div>
            <div className="si-parameter-group">
              <label>
                <input
                  type="checkbox"
                  checked={(parameters.lod as boolean) || false}
                  onChange={(e) => updateParam('lod', e.target.checked)}
                />
                Include LODs
              </label>
            </div>
            <div className="si-parameter-group">
              <label>
                <input
                  type="checkbox"
                  checked={(parameters.collision as boolean) || false}
                  onChange={(e) => updateParam('collision', e.target.checked)}
                />
                Generate Collision
              </label>
            </div>
          </>
        );

      case AssetType.TEXTURE:
        return (
          <>
            <div className="si-parameter-group">
              <label>Resolution</label>
              <select
                value={(parameters.resolution as string) || '1024'}
                onChange={(e) => updateParam('resolution', e.target.value)}
              >
                <option value="512">512x512</option>
                <option value="1024">1024x1024</option>
                <option value="2048">2048x2048</option>
                <option value="4096">4096x4096</option>
              </select>
            </div>
            <div className="si-parameter-group">
              <label>Type</label>
              <select
                value={(parameters.textureType as string) || 'albedo'}
                onChange={(e) => updateParam('textureType', e.target.value)}
              >
                <option value="albedo">Albedo (Color)</option>
                <option value="normal">Normal Map</option>
                <option value="roughness">Roughness</option>
                <option value="metallic">Metallic</option>
                <option value="emission">Emission</option>
              </select>
            </div>
            <div className="si-parameter-group">
              <label>Description</label>
              <textarea
                rows={3}
                placeholder="Describe the texture..."
                value={(parameters.description as string) || ''}
                onChange={(e) => updateParam('description', e.target.value)}
              />
            </div>
          </>
        );

      default:
        return (
          <div className="si-parameter-group">
            <p>Parameters for {assetType} will appear here.</p>
          </div>
        );
    }
  };

  return <div className="si-parameter-editor">{renderParameterControls()}</div>;
};

// ============================================================================
// Types for Node Graph
// ============================================================================

interface NodeData {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: { label: string };
}

interface ConnectionData {
  id: string;
  from: string;
  to: string;
}
