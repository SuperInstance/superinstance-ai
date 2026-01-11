/**
 * si-agent-director - Workflow Templates Component
 *
 * Pre-built workflow templates that users can load and customize.
 * Organized by category (Tutor, DM Prep, Practice, Visualization).
 */

import * as React from 'react';
import { WorkflowTemplate, TemplateCategory, Workflow } from '../common';

// ============================================================================
// Props Interface
// ============================================================================

interface WorkflowTemplatesProps {
  templates: WorkflowTemplate[];
  onTemplateSelect: (workflow: Workflow) => void;
  categories: Array<{ id: TemplateCategory; label: string }>;
  onCategoryChange: (category: TemplateCategory) => void;
}

// ============================================================================
// Category Configuration
// ============================================================================

const CATEGORY_CONFIGS: Record<TemplateCategory, { icon: string; color: string; description: string }> = {
  [TemplateCategory.TUTOR]: {
    icon: 'fa-graduation-cap',
    color: '#3b82f6',
    description: 'Learning and tutoring workflows',
  },
  [TemplateCategory.DM_PREP]: {
    icon: 'fa-dungeon',
    color: '#8b5cf6',
    description: 'Dungeon master preparation tools',
  },
  [TemplateCategory.PRACTICE]: {
    icon: 'fa-dumbbell',
    color: '#22c55e',
    description: 'Practice and simulation workflows',
  },
  [TemplateCategory.VISUALIZATION]: {
    icon: 'fa-eye',
    color: '#f59e0b',
    description: 'Data visualization and analysis',
  },
  [TemplateCategory.CUSTOM]: {
    icon: 'fa-cube',
    color: '#64748b',
    description: 'Custom and blank templates',
  },
};

// ============================================================================
// Workflow Templates Component
// ============================================================================

export const WorkflowTemplates: React.FC<WorkflowTemplatesProps> = ({
  templates,
  onTemplateSelect,
  categories,
  onCategoryChange,
}) => {
  const [selectedCategory, setSelectedCategory] = React.useState<TemplateCategory>(TemplateCategory.TUTOR);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [selectedTemplate, setSelectedTemplate] = React.useState<WorkflowTemplate | null>(null);
  const [showPreview, setShowPreview] = React.useState(false);

  // Filter templates by category and search
  const filteredTemplates = React.useMemo(() => {
    return templates.filter((t) => {
      const matchesCategory = t.category === selectedCategory;
      const matchesSearch =
        t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.tags.some((tag) => tag.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesCategory && matchesSearch;
    });
  }, [templates, selectedCategory, searchQuery]);

  const handleCategoryChange = (category: TemplateCategory) => {
    setSelectedCategory(category);
    onCategoryChange(category);
  };

  const handleTemplateClick = (template: WorkflowTemplate) => {
    setSelectedTemplate(template);
    setShowPreview(true);
  };

  const handleUseTemplate = () => {
    if (selectedTemplate) {
      onTemplateSelect(selectedTemplate.preview as Workflow);
      setShowPreview(false);
      setSelectedTemplate(null);
    }
  };

  return (
    <div className="si-workflow-templates">
      {/* Search */}
      <div className="si-template-search">
        <div className="si-search-wrapper">
          <i className="fa fa-search si-search-icon" />
          <input
            type="text"
            className="si-search-input"
            placeholder="Search templates..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Category tabs */}
      <div className="si-template-categories">
        {categories.map((cat) => {
          const config = CATEGORY_CONFIGS[cat.id];
          const isActive = selectedCategory === cat.id;

          return (
            <button
              key={cat.id}
              className={`si-category-tab ${isActive ? 'active' : ''}`}
              onClick={() => handleCategoryChange(cat.id)}
              style={isActive ? { borderBottomColor: config.color } : undefined}
            >
              <i className={`fa ${config.icon}`} style={{ color: isActive ? config.color : undefined }} />
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Templates grid */}
      <div className="si-template-list">
        {filteredTemplates.length === 0 ? (
          <div className="si-template-empty">
            <i className="fa fa-search" />
            <p>No templates found</p>
          </div>
        ) : (
          filteredTemplates.map((template) => (
            <TemplateCard
              key={template.id}
              template={template}
              onClick={() => handleTemplateClick(template)}
              categoryConfig={CATEGORY_CONFIGS[template.category]}
            />
          ))
        )}
      </div>

      {/* Template preview modal */}
      {showPreview && selectedTemplate && (
        <TemplatePreviewModal
          template={selectedTemplate}
          onClose={() => {
            setShowPreview(false);
            setSelectedTemplate(null);
          }}
          onUse={handleUseTemplate}
        />
      )}
    </div>
  );
};

// ============================================================================
// Template Card Component
// ============================================================================

interface TemplateCardProps {
  template: WorkflowTemplate;
  onClick: () => void;
  categoryConfig: { icon: string; color: string; description: string };
}

const TemplateCard: React.FC<TemplateCardProps> = ({ template, onClick, categoryConfig }) => {
  const [isHovered, setIsHovered] = React.useState(false);

  return (
    <div
      className="si-template-card"
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Thumbnail/Preview */}
      <div className="si-template-thumbnail" style={{ borderColor: categoryConfig.color }}>
        {template.thumbnail ? (
          <img src={template.thumbnail} alt={template.name} />
        ) : (
          <div className="si-thumbnail-placeholder">
            <i className={`fa ${categoryConfig.icon}`} style={{ color: categoryConfig.color }} />
          </div>
        )}
        {isHovered && (
          <div className="si-template-overlay">
            <span>View Template</span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="si-template-content">
        <h4 className="si-template-name">{template.name}</h4>
        <p className="si-template-description">{template.description}</p>

        {/* Tags */}
        <div className="si-template-tags">
          {template.tags.slice(0, 3).map((tag) => (
            <span key={tag} className="si-template-tag">
              {tag}
            </span>
          ))}
        </div>

        {/* Footer */}
        <div className="si-template-footer">
          <span className={`si-difficulty si-difficulty-${template.difficulty}`}>
            {template.difficulty}
          </span>
          <span className="si-template-nodes">
            <i className="fa fa-cubes" />
            {template.preview.nodes.length} nodes
          </span>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Template Preview Modal
// ============================================================================

interface TemplatePreviewModalProps {
  template: WorkflowTemplate;
  onClose: () => void;
  onUse: () => void;
}

const TemplatePreviewModal: React.FC<TemplatePreviewModalProps> = ({
  template,
  onClose,
  onUse,
}) => {
  const categoryConfig = CATEGORY_CONFIGS[template.category];

  return (
    <div className="si-modal-overlay" onClick={onClose}>
      <div className="si-modal si-template-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="si-modal-header">
          <div className="si-modal-title-group">
            <div
              className="si-modal-icon"
              style={{ backgroundColor: categoryConfig.color }}
            >
              <i className={`fa ${categoryConfig.icon}`} />
            </div>
            <div>
              <h2 className="si-modal-title">{template.name}</h2>
              <span className="si-modal-subtitle">{template.description}</span>
            </div>
          </div>
          <button className="si-modal-close" onClick={onClose}>
            <i className="fa fa-times" />
          </button>
        </div>

        {/* Body */}
        <div className="si-modal-body">
          {/* Preview visualization */}
          <div className="si-template-preview">
            <div className="si-preview-canvas">
              {template.preview.nodes.map((node, index) => {
                const x = (index % 3) * 220 + 20;
                const y = Math.floor(index / 3) * 120 + 20;

                return (
                  <div
                    key={node.id}
                    className="si-preview-node"
                    style={{
                      left: x,
                      top: y,
                      borderColor: getNodeColor(node.type),
                    }}
                  >
                    <div className="si-preview-node-icon" style={{ backgroundColor: getNodeColor(node.type) }}>
                      <i className={`fa fa-cube`} />
                    </div>
                    <span className="si-preview-node-label">{node.type}</span>
                  </div>
                );
              })}

              {/* Connections */}
              <svg className="si-preview-connections">
                {template.preview.connections.map((conn, index) => {
                  const sourceIdx = template.preview.nodes.findIndex((n) => n.id === conn.sourceId);
                  const targetIdx = template.preview.nodes.findIndex((n) => n.id === conn.targetId);

                  if (sourceIdx < 0 || targetIdx < 0) return null;

                  const x1 = (sourceIdx % 3) * 220 + 70;
                  const y1 = Math.floor(sourceIdx / 3) * 120 + 45;
                  const x2 = (targetIdx % 3) * 220 + 70;
                  const y2 = Math.floor(targetIdx / 3) * 120 + 45;

                  return (
                    <line
                      key={conn.id || index}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#64748b"
                      strokeWidth="2"
                      markerEnd="url(#arrow-small)"
                    />
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Details */}
          <div className="si-template-details">
            <div className="si-detail-section">
              <h4>About this template</h4>
              <p>{template.description}</p>
            </div>

            <div className="si-detail-section">
              <h4>Includes</h4>
              <ul className="si-template-features">
                <li>
                  <i className="fa fa-cubes" />
                  {template.preview.nodes.length} agent nodes
                </li>
                <li>
                  <i className="fa fa-link" />
                  {template.preview.connections.length} connections
                </li>
                <li>
                  <i className="fa fa-layer-group" />
                  Difficulty: {template.difficulty}
                </li>
              </ul>
            </div>

            <div className="si-detail-section">
              <h4>Tags</h4>
              <div className="si-template-tags-list">
                {template.tags.map((tag) => (
                  <span key={tag} className="si-template-tag">
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Node list */}
            <div className="si-detail-section">
              <h4>Agents</h4>
              <div className="si-template-node-list">
                {template.preview.nodes.map((node) => (
                  <div key={node.id} className="si-node-list-item">
                    <div
                      className="si-node-icon-small"
                      style={{ backgroundColor: getNodeColor(node.type) }}
                    >
                      <i className={`fa fa-cube`} />
                    </div>
                    <span>{node.type}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="si-modal-footer">
          <button className="si-btn si-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="si-btn si-btn-primary" onClick={onUse}>
            <i className="fa fa-plus" />
            Use Template
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Helper Functions
// ============================================================================

function getNodeColor(type: string): string {
  const colors: Record<string, string> = {
    'zooplankton': '#3498db',
    'herring': '#2ecc71',
    'deckhand': '#f39c12',
    'captain': '#9b59b6',
    'whale': '#e74c3c',
    'fleet': '#1abc9c',
    'dog': '#e91e63',
  };
  return colors[type] || '#64748b';
}

// ============================================================================
// Template Builder Component (for creating custom templates)
// ============================================================================

interface TemplateBuilderProps {
  workflow: Workflow;
  onSave: (template: Omit<WorkflowTemplate, 'id' | 'thumbnail'>) => void;
  onCancel: () => void;
}

export const TemplateBuilder: React.FC<TemplateBuilderProps> = ({
  workflow,
  onSave,
  onCancel,
}) => {
  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [category, setCategory] = React.useState<TemplateCategory>(TemplateCategory.CUSTOM);
  const [tags, setTags] = React.useState<string[]>([]);
  const [tagInput, setTagInput] = React.useState('');
  const [difficulty, setDifficulty] = React.useState<'beginner' | 'intermediate' | 'advanced'>('beginner');

  const handleAddTag = () => {
    if (tagInput.trim() && !tags.includes(tagInput.trim())) {
      setTags([...tags, tagInput.trim()]);
      setTagInput('');
    }
  };

  const handleRemoveTag = (tag: string) => {
    setTags(tags.filter((t) => t !== tag));
  };

  const handleSave = () => {
    onSave({
      name,
      description,
      category,
      preview: workflow,
      tags,
      difficulty,
    });
  };

  return (
    <div className="si-modal-overlay" onClick={onCancel}>
      <div className="si-modal si-template-builder" onClick={(e) => e.stopPropagation()}>
        <div className="si-modal-header">
          <h2>Save as Template</h2>
          <button className="si-modal-close" onClick={onCancel}>
            <i className="fa fa-times" />
          </button>
        </div>

        <div className="si-modal-body">
          <div className="si-form-group">
            <label>Template Name</label>
            <input
              type="text"
              className="si-form-input"
              placeholder="My Awesome Workflow"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="si-form-group">
            <label>Description</label>
            <textarea
              className="si-form-textarea"
              rows={3}
              placeholder="Describe what this workflow does..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="si-form-row">
            <div className="si-form-group">
              <label>Category</label>
              <select
                className="si-form-select"
                value={category}
                onChange={(e) => setCategory(e.target.value as TemplateCategory)}
              >
                <option value={TemplateCategory.TUTOR}>Tutor</option>
                <option value={TemplateCategory.DM_PREP}>DM Prep</option>
                <option value={TemplateCategory.PRACTICE}>Practice</option>
                <option value={TemplateCategory.VISUALIZATION}>Visualization</option>
                <option value={TemplateCategory.CUSTOM}>Custom</option>
              </select>
            </div>

            <div className="si-form-group">
              <label>Difficulty</label>
              <select
                className="si-form-select"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as any)}
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div className="si-form-group">
            <label>Tags</label>
            <div className="si-tag-input-wrapper">
              <div className="si-tag-list">
                {tags.map((tag) => (
                  <span key={tag} className="si-tag">
                    {tag}
                    <button onClick={() => handleRemoveTag(tag)}>
                      <i className="fa fa-times" />
                    </button>
                  </span>
                ))}
              </div>
              <input
                type="text"
                className="si-tag-input"
                placeholder="Add tag..."
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
              />
            </div>
          </div>

          <div className="si-template-summary">
            <h4>Summary</h4>
            <p>
              This template includes <strong>{workflow.nodes.length}</strong> agents and{' '}
              <strong>{workflow.connections.length}</strong> connections.
            </p>
          </div>
        </div>

        <div className="si-modal-footer">
          <button className="si-btn si-btn-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button
            className="si-btn si-btn-primary"
            onClick={handleSave}
            disabled={!name.trim() || !description.trim()}
          >
            <i className="fa fa-save" />
            Save Template
          </button>
        </div>
      </div>
    </div>
  );
};
