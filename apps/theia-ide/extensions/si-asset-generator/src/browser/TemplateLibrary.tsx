/**
 * si-asset-generator - Template Library Component
 *
 * Displays available workflow templates for quick starting.
 */

import * as React from 'react';
import { WorkflowTemplate, AssetType } from '../common';
import { getFeaturedTemplates, getTemplatesByAssetType } from '../common/WorkflowTemplates';

interface TemplateLibraryProps {
  assetType: AssetType;
  onTemplateSelect: (template: WorkflowTemplate) => void;
}

export const TemplateLibrary: React.FC<TemplateLibraryProps> = ({
  assetType,
  onTemplateSelect,
}) => {
  const [selectedCategory, setSelectedCategory] = React.useState<'featured' | AssetType>('featured');

  const templates = selectedCategory === 'featured'
    ? getFeaturedTemplates()
    : getTemplatesByAssetType(selectedCategory);

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'beginner': return '#22c55e';
      case 'intermediate': return '#f59e0b';
      case 'advanced': return '#ef4444';
      default: return '#64748b';
    }
  };

  const getEstimatedCostDisplay = (cost: number) => {
    if (cost < 0.01) return `${(cost * 1000).toFixed(0)} credits`;
    return `$${cost.toFixed(3)}`;
  };

  return (
    <div className="si-template-library">
      {/* Category Filter */}
      <div className="si-template-categories">
        <button
          className={`si-template-tab ${selectedCategory === 'featured' ? 'active' : ''}`}
          onClick={() => setSelectedCategory('featured')}
        >
          <i className="fa fa-star" />
          Featured
        </button>
        <button
          className={`si-template-tab ${selectedCategory === AssetType.SPRITE_PIXEL ? 'active' : ''}`}
          onClick={() => setSelectedCategory(AssetType.SPRITE_PIXEL)}
        >
          Pixel Art
        </button>
        <button
          className={`si-template-tab ${selectedCategory === AssetType.SPRITE_ISOMETRIC ? 'active' : ''}`}
          onClick={() => setSelectedCategory(AssetType.SPRITE_ISOMETRIC)}
        >
          Isometric
        </button>
        <button
          className={`si-template-tab ${selectedCategory === AssetType.MODEL_3D ? 'active' : ''}`}
          onClick={() => setSelectedCategory(AssetType.MODEL_3D)}
        >
          3D Models
        </button>
        <button
          className={`si-template-tab ${selectedCategory === AssetType.AUDIO_SFX ? 'active' : ''}`}
          onClick={() => setSelectedCategory(AssetType.AUDIO_SFX)}
        >
          Audio
        </button>
      </div>

      {/* Template List */}
      <div className="si-template-list">
        {templates.map((template) => (
          <div
            key={template.id}
            className="si-template-card"
            onClick={() => onTemplateSelect(template)}
          >
            <div className="si-template-thumbnail">
              <div className="si-thumbnail-placeholder">
                <i className="fa fa-image" />
              </div>
              <div className="si-template-difficulty-badge" style={{
                backgroundColor: getDifficultyColor(template.difficulty)
              }}>
                {template.difficulty}
              </div>
            </div>
            <div className="si-template-content">
              <h4 className="si-template-name">{template.name}</h4>
              <p className="si-template-description">{template.description}</p>
              <div className="si-template-tags">
                {template.tags.slice(0, 3).map((tag) => (
                  <span key={tag} className="si-template-tag">
                    {tag}
                  </span>
                ))}
              </div>
              <div className="si-template-footer">
                <span className="si-template-cost">
                  <i className="fa fa-coins" />
                  {getEstimatedCostDisplay(template.estimatedCost)}
                </span>
                <span className="si-template-nodes">
                  <i className="fa fa-cubes" />
                  {template.preview.nodes.length} nodes
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
