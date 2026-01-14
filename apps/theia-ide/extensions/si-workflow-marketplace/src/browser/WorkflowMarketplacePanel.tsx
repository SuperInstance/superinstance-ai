/**
 * Workflow Marketplace Panel
 *
 * Discover, install, and share AI agent workflows
 */

import * as React from 'react';
import './style/workflow-marketplace.css';

// ============================================================================
// Types
// ============================================================================

export interface WorkflowTemplate {
  id: string;
  name: string;
  description: string;
  longDescription?: string;

  category: WorkflowCategory;
  tags: string[];

  creator: {
    id: string;
    username: string;
    displayName: string;
    avatar?: string;
    verified: boolean;
  };

  thumbnail?: string;
  screenshots: string[];
  demo?: string;

  // Workflow definition
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  variables: WorkflowVariable[];

  // Metrics
  rating: number;
  installs: number;
  views: number;

  // Pricing
  free: boolean;
  price?: number;

  // Versioning
  version: string;
  godotVersions: string[];

  // Timestamps
  createdAt: number;
  updatedAt: number;

  // License
  license: string;
}

export type WorkflowCategory =
  | 'game_creation'
  | 'level_design'
  | 'asset_generation'
  | 'testing'
  | 'deployment'
  | 'automation'
  | 'education'
  | 'custom';

export interface WorkflowNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: {
    label: string;
    config?: Record<string, any>;
  };
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
}

export interface WorkflowVariable {
  name: string;
  type: string;
  defaultValue?: any;
  description?: string;
}

// ============================================================================
// Workflow Marketplace Panel Component
// ============================================================================

interface WorkflowMarketplacePanelProps {
  onInstallWorkflow: (workflowId: string) => Promise<void>;
  onCreateWorkflow: (template?: WorkflowTemplate) => void;
  onOpenWorkflow: (workflowId: string) => void;
}

export const WorkflowMarketplacePanel: React.FC<WorkflowMarketplacePanelProps> = ({
  onInstallWorkflow,
  onCreateWorkflow,
  onOpenWorkflow,
}) => {
  const [view, setView] = React.useState<'browse' | 'installed' | 'create' | 'details'>('browse');
  const [workflows, setWorkflows] = React.useState<WorkflowTemplate[]>([]);
  const [selectedWorkflow, setSelectedWorkflow] = React.useState<WorkflowTemplate | null>(null);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [selectedCategory, setSelectedCategory] = React.useState<WorkflowCategory | 'all'>('all');
  const [sortBy, setSortBy] = React.useState<'popular' | 'newest' | 'rating'>('popular');

  React.useEffect(() => {
    loadWorkflows();
  }, []);

  const loadWorkflows = async () => {
    // Load workflows from API
    // For now, use mock data
    setWorkflows(getMockWorkflows());
  };

  const filteredWorkflows = React.useMemo(() => {
    let filtered = workflows;

    if (selectedCategory !== 'all') {
      filtered = filtered.filter(w => w.category === selectedCategory);
    }

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(w =>
        w.name.toLowerCase().includes(query) ||
        w.description.toLowerCase().includes(query) ||
        w.tags.some(t => t.toLowerCase().includes(query))
      );
    }

    // Sort
    filtered = [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'popular':
          return b.installs - a.installs;
        case 'newest':
          return b.createdAt - a.createdAt;
        case 'rating':
          return b.rating - a.rating;
        default:
          return 0;
      }
    });

    return filtered;
  }, [workflows, searchQuery, selectedCategory, sortBy]);

  return (
    <div className="workflow-marketplace">
      {view === 'browse' && (
        <WorkflowBrowseView
          workflows={filteredWorkflows}
          searchQuery={searchQuery}
          selectedCategory={selectedCategory}
          sortBy={sortBy}
          onSearchChange={setSearchQuery}
          onCategoryChange={setSelectedCategory}
          onSortChange={setSortBy}
          onWorkflowClick={(workflow) => {
            setSelectedWorkflow(workflow);
            setView('details');
          }}
          onInstall={onInstallWorkflow}
          onCreateNew={() => setView('create')}
        />
      )}

      {view === 'details' && selectedWorkflow && (
        <WorkflowDetailsView
          workflow={selectedWorkflow}
          onBack={() => setView('browse')}
          onInstall={() => onInstallWorkflow(selectedWorkflow.id)}
          onUseTemplate={() => onCreateWorkflow(selectedWorkflow)}
        />
      )}

      {view === 'create' && (
        <WorkflowCreateView
          onBack={() => setView('browse')}
          onCreate={(workflow) => {
            if (workflow) {
              // Handle publishing
            }
            setView('browse');
          }}
        />
      )}
    </div>
  );
};

// ============================================================================
// Browse View Component
// ============================================================================

interface WorkflowBrowseViewProps {
  workflows: WorkflowTemplate[];
  searchQuery: string;
  selectedCategory: WorkflowCategory | 'all';
  sortBy: string;
  onSearchChange: (query: string) => void;
  onCategoryChange: (category: WorkflowCategory | 'all') => void;
  onSortChange: (sort: 'popular' | 'newest' | 'rating') => void;
  onWorkflowClick: (workflow: WorkflowTemplate) => void;
  onInstall: (workflowId: string) => Promise<void>;
  onCreateNew: () => void;
}

const WorkflowBrowseView: React.FC<WorkflowBrowseViewProps> = ({
  workflows,
  searchQuery,
  selectedCategory,
  sortBy,
  onSearchChange,
  onCategoryChange,
  onSortChange,
  onWorkflowClick,
  onInstall,
  onCreateNew,
}) => {
  const categories: (WorkflowCategory | 'all')[] = [
    'all',
    'game_creation',
    'level_design',
    'asset_generation',
    'testing',
    'deployment',
    'automation',
    'education',
    'custom',
  ];

  return (
    <div className="workflow-browse-view">
      <div className="workflow-header">
        <div className="header-left">
          <h1>
            <i className="fa fa-sitemap" />
            Workflow Marketplace
          </h1>
          <p>Discover and share AI agent workflows</p>
        </div>

        <button className="btn-create-workflow" onClick={onCreateNew}>
          <i className="fa fa-plus" />
          Create Workflow
        </button>
      </div>

      <div className="workflow-toolbar">
        <div className="search-bar">
          <i className="fa fa-search" />
          <input
            type="text"
            placeholder="Search workflows..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>

        <div className="filter-controls">
          <select
            value={selectedCategory}
            onChange={(e) => onCategoryChange(e.target.value as any)}
          >
            {categories.map(cat => (
              <option key={cat} value={cat}>
                {cat === 'all' ? 'All Categories' : formatCategory(cat)}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as any)}
          >
            <option value="popular">Most Popular</option>
            <option value="newest">Newest</option>
            <option value="rating">Highest Rated</option>
          </select>
        </div>
      </div>

      <div className="workflow-results-count">
        {workflows.length} workflows found
      </div>

      <div className="workflow-grid">
        {workflows.map(workflow => (
          <WorkflowCard
            key={workflow.id}
            workflow={workflow}
            onClick={() => onWorkflowClick(workflow)}
            onInstall={() => onInstall(workflow.id)}
          />
        ))}
      </div>

      {workflows.length === 0 && (
        <div className="empty-state">
          <i className="fa fa-sitemap fa-3x" />
          <h3>No workflows found</h3>
          <p>Try adjusting your search or filters</p>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Workflow Card Component
// ============================================================================

interface WorkflowCardProps {
  workflow: WorkflowTemplate;
  onClick: () => void;
  onInstall: () => void;
}

const WorkflowCard: React.FC<WorkflowCardProps> = ({ workflow, onClick, onInstall }) => {
  return (
    <div className="workflow-card" onClick={onClick}>
      {workflow.thumbnail && (
        <div className="workflow-thumbnail">
          <img src={workflow.thumbnail} alt={workflow.name} />
        </div>
      )}

      <div className="workflow-info">
        <div className="workflow-header">
          <h3>{workflow.name}</h3>
          {!workflow.free && (
            <span className="price-badge">${workflow.price}</span>
          )}
        </div>

        <p className="workflow-description">{workflow.description}</p>

        <div className="workflow-meta">
          <span className="category-badge">{formatCategory(workflow.category)}</span>

          <div className="workflow-stats">
            <span title="Rating">
              <i className="fa fa-star" />
              {workflow.rating.toFixed(1)}
            </span>
            <span title="Installs">
              <i className="fa fa-download" />
              {formatNumber(workflow.installs)}
            </span>
          </div>
        </div>

        <div className="workflow-footer">
          <div className="workflow-creator">
            <img
              src={workflow.creator.avatar || '/default-avatar.png'}
              alt={workflow.creator.displayName}
            />
            <span>{workflow.creator.displayName}</span>
            {workflow.creator.verified && (
              <i className="fa fa-check-circle verified-badge" />
            )}
          </div>

          <button
            className="btn-install-workflow"
            onClick={(e) => {
              e.stopPropagation();
              onInstall();
            }}
          >
            <i className="fa fa-plus" />
            Add
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Workflow Details View Component
// ============================================================================

interface WorkflowDetailsViewProps {
  workflow: WorkflowTemplate;
  onBack: () => void;
  onInstall: () => void;
  onUseTemplate: () => void;
}

const WorkflowDetailsView: React.FC<WorkflowDetailsViewProps> = ({
  workflow,
  onBack,
  onInstall,
  onUseTemplate,
}) => {
  const [tab, setTab] = React.useState<'overview' | 'nodes' | 'reviews'>('overview');

  return (
    <div className="workflow-details-view">
      <button className="btn-back" onClick={onBack}>
        <i className="fa fa-arrow-left" />
        Back to Marketplace
      </button>

      <div className="details-content">
        <div className="details-main">
          {workflow.thumbnail && (
            <div className="details-thumbnail">
              <img src={workflow.thumbnail} alt={workflow.name} />
            </div>
          )}

          <div className="details-info">
            <h1>{workflow.name}</h1>
            <p className="details-description">{workflow.description}</p>

            {workflow.longDescription && (
              <div className="details-long-description">
                {workflow.longDescription}
              </div>
            )}

            <div className="details-meta">
              <span className="category-badge">{formatCategory(workflow.category)}</span>

              <div className="meta-stats">
                <span>
                  <i className="fa fa-star" />
                  {workflow.rating.toFixed(1)} rating
                </span>
                <span>
                  <i className="fa fa-download" />
                  {formatNumber(workflow.installs)} installs
                </span>
                <span>
                  <i className="fa fa-eye" />
                  {formatNumber(workflow.views)} views
                </span>
              </div>
            </div>

            <div className="details-actions">
              <button className="btn-primary" onClick={onInstall}>
                <i className="fa fa-plus" />
                Add to My Workflows
              </button>

              <button className="btn-secondary" onClick={onUseTemplate}>
                <i className="fa fa-copy" />
                Use as Template
              </button>
            </div>

            <div className="details-creator">
              <img
                src={workflow.creator.avatar || '/default-avatar.png'}
                alt={workflow.creator.displayName}
              />
              <div>
                <span className="creator-name">{workflow.creator.displayName}</span>
                {workflow.creator.verified && (
                  <i className="fa fa-check-circle verified-badge" />
                )}
                <span className="creator-username">@{workflow.creator.username}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="details-tabs">
          <button
            className={tab === 'overview' ? 'active' : ''}
            onClick={() => setTab('overview')}
          >
            Overview
          </button>
          <button
            className={tab === 'nodes' ? 'active' : ''}
            onClick={() => setTab('nodes')}
          >
            Workflow Nodes ({workflow.nodes.length})
          </button>
          <button
            className={tab === 'reviews' ? 'active' : ''}
            onClick={() => setTab('reviews')}
          >
            Reviews
          </button>
        </div>

        <div className="details-tab-content">
          {tab === 'overview' && (
            <div className="tab-overview">
              <h3>Tags</h3>
              <div className="tags-list">
                {workflow.tags.map(tag => (
                  <span key={tag} className="tag">#{tag}</span>
                ))}
              </div>

              <h3>Version</h3>
              <p>v{workflow.version} • Compatible with Godot {workflow.godotVersions.join(', ')}</p>

              <h3>License</h3>
              <p>{workflow.license}</p>
            </div>
          )}

          {tab === 'nodes' && (
            <div className="tab-nodes">
              <h3>Workflow Structure</h3>
              <div className="nodes-list">
                {workflow.nodes.map(node => (
                  <div key={node.id} className="node-item">
                    <span className="node-type">{node.type}</span>
                    <span className="node-label">{node.data.label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'reviews' && (
            <div className="tab-reviews">
              <p>Reviews coming soon...</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Workflow Create View Component
// ============================================================================

interface WorkflowCreateViewProps {
  onBack: () => void;
  onCreate: (workflow?: WorkflowTemplate) => void;
}

const WorkflowCreateView: React.FC<WorkflowCreateViewProps> = ({ onBack, onCreate }) => {
  return (
    <div className="workflow-create-view">
      <button className="btn-back" onClick={onBack}>
        <i className="fa fa-arrow-left" />
        Back to Marketplace
      </button>

      <div className="create-content">
        <h1>Create New Workflow</h1>
        <p>Design an AI agent workflow by adding and connecting nodes</p>

        <div className="create-options">
          <div className="create-option" onClick={() => onCreate()}>
            <i className="fa fa-plus-circle fa-3x" />
            <h3>Start from Scratch</h3>
            <p>Create a custom workflow from scratch</p>
          </div>

          <div className="create-option" onClick={() => onCreate()}>
            <i className="fa fa-file-code fa-3x" />
            <h3>Import from File</h3>
            <p>Import an existing workflow definition</p>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Helper Functions
// ============================================================================

function formatCategory(category: WorkflowCategory): string {
  return category.split('_').map(word =>
    word.charAt(0).toUpperCase() + word.slice(1)
  ).join(' ');
}

function formatNumber(num: number): string {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
  return num.toString();
}

function getMockWorkflows(): WorkflowTemplate[] {
  return [
    {
      id: '1',
      name: 'Auto Level Generator',
      description: 'Automatically generate game levels with AI',
      category: 'level_design',
      tags: ['procedural', 'ai', 'level-generation'],
      creator: {
        id: 'u1',
        username: 'gamedev_pro',
        displayName: 'GameDev Pro',
        verified: true,
      },
      nodes: [
        { id: '1', type: 'trigger', position: { x: 100, y: 100 }, data: { label: 'Start' } },
        { id: '2', type: 'agent', position: { x: 300, y: 100 }, data: { label: 'Generate Layout' } },
        { id: '3', type: 'agent', position: { x: 500, y: 100 }, data: { label: 'Place Enemies' } },
      ],
      edges: [
        { id: 'e1', source: '1', target: '2' },
        { id: 'e2', source: '2', target: '3' },
      ],
      variables: [],
      rating: 4.8,
      installs: 1250,
      views: 5600,
      free: true,
      version: '1.2.0',
      godotVersions: ['4.2', '4.3'],
      createdAt: Date.now() - 30 * 24 * 60 * 60 * 1000,
      updatedAt: Date.now() - 7 * 24 * 60 * 60 * 1000,
      license: 'MIT',
    },
    // Add more mock workflows...
  ];
}
