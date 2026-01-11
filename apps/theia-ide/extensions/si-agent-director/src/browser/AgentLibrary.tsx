/**
 * si-agent-director - Agent Library Component
 *
 * Draggable palette of all available agents organized by category.
 * Agents can be dragged from the library onto the canvas.
 */

import * as React from 'react';
import { AgentConfig, AgentCategory, AgentType } from '../common';

// ============================================================================
// Props Interface
// ============================================================================

interface AgentLibraryProps {
  agents: AgentConfig[];
  onAgentDragStart: (type: AgentType) => void;
  onAgentSelect: (type: AgentType) => void;
}

// ============================================================================
// Category Configuration
// ============================================================================

const CATEGORIES: Record<AgentCategory, { label: string; icon: string; description: string }> = {
  [AgentCategory.PROCESSING]: {
    label: 'Processing',
    icon: 'fa-cogs',
    description: 'Token-level and data processing agents',
  },
  [AgentCategory.COORDINATION]: {
    label: 'Coordination',
    icon: 'fa-sitemap',
    description: 'Directors and orchestrators',
  },
  [AgentCategory.SPECIALIST]: {
    label: 'Specialists',
    icon: 'fa-user-tie',
    description: 'Specialized task agents',
  },
  [AgentCategory.NETWORK]: {
    label: 'Network',
    icon: 'fa-network-wired',
    description: 'Swarm and collective intelligence',
  },
  [AgentCategory.ADAPTER]: {
    label: 'Adapters',
    icon: 'fa-plug',
    description: 'Fine-tuning and model adapters',
  },
};

// ============================================================================
// Agent Library Component
// ============================================================================

export const AgentLibrary: React.FC<AgentLibraryProps> = ({
  agents,
  onAgentDragStart,
  onAgentSelect,
}) => {
  const [selectedCategory, setSelectedCategory] = React.useState<AgentCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [expandedCategories, setExpandedCategories] = React.useState<Set<AgentCategory>>(
    new Set(Object.values(CATEGORIES).map((_, i) => i as unknown as AgentCategory))
  );

  // Group agents by category
  const groupedAgents = React.useMemo(() => {
    const groups: Record<string, AgentConfig[]> = {};
    for (const agent of agents) {
      const cat = agent.category;
      if (!groups[cat]) {
        groups[cat] = [];
      }
      groups[cat].push(agent);
    }
    return groups;
  }, [agents]);

  // Filter agents
  const filteredAgents = React.useMemo(() => {
    if (selectedCategory === 'all') {
      return agents.filter((a) =>
        a.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        a.description.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    return agents.filter((a) =>
      a.category === selectedCategory &&
      (a.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        a.description.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  }, [agents, selectedCategory, searchQuery]);

  const toggleCategory = (category: AgentCategory) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
  };

  const handleDragStart = (e: React.DragEvent, type: AgentType) => {
    e.dataTransfer.setData('application/json', type);
    e.dataTransfer.effectAllowed = 'copy';
    onAgentDragStart(type);
  };

  const handleAgentClick = (type: AgentType, e: React.MouseEvent) => {
    e.stopPropagation();
    onAgentSelect(type);
  };

  return (
    <div className="si-agent-library">
      {/* Search */}
      <div className="si-library-search">
        <div className="si-search-input-wrapper">
          <i className="fa fa-search si-search-icon" />
          <input
            type="text"
            className="si-search-input"
            placeholder="Search agents..."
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
        {Object.entries(CATEGORIES).map(([key, config]) => (
          <button
            key={key}
            className={`si-filter-chip ${selectedCategory === key ? 'active' : ''}`}
            onClick={() => setSelectedCategory(key as AgentCategory)}
          >
            <i className={`fa ${config.icon}`} />
            {config.label}
          </button>
        ))}
      </div>

      {/* Agent List */}
      <div className="si-library-agents">
        {searchQuery || selectedCategory !== 'all' ? (
          // Flat list when filtered
          <div className="si-agents-flat">
            {filteredAgents.length === 0 ? (
              <div className="si-library-empty">
                <i className="fa fa-search" />
                <p>No agents found</p>
              </div>
            ) : (
              filteredAgents.map((agent) => (
                <AgentLibraryItem
                  key={agent.type}
                  agent={agent}
                  onDragStart={handleDragStart}
                  onClick={handleAgentClick}
                />
              ))
            )}
          </div>
        ) : (
          // Grouped list
          Object.entries(groupedAgents).map(([category, agents]) => (
            <AgentCategoryGroup
              key={category}
              category={category as AgentCategory}
              agents={agents}
              expanded={expandedCategories.has(category as AgentCategory)}
              onToggle={() => toggleCategory(category as AgentCategory)}
              onDragStart={handleDragStart}
              onClick={handleAgentClick}
            />
          ))
        )}
      </div>

      {/* Stats */}
      <div className="si-library-stats">
        <span>
          <i className="fa fa-cube" />
          {agents.length} Agents
        </span>
      </div>
    </div>
  );
};

// ============================================================================
// Category Group Component
// ============================================================================

interface AgentCategoryGroupProps {
  category: AgentCategory;
  agents: AgentConfig[];
  expanded: boolean;
  onToggle: () => void;
  onDragStart: (e: React.DragEvent, type: AgentType) => void;
  onClick: (type: AgentType, e: React.MouseEvent) => void;
}

const AgentCategoryGroup: React.FC<AgentCategoryGroupProps> = ({
  category,
  agents,
  expanded,
  onToggle,
  onDragStart,
  onClick,
}) => {
  const config = CATEGORIES[category];

  return (
    <div className="si-library-category">
      <button
        className="si-category-header"
        onClick={onToggle}
      >
        <i className={`fa fa-chevron-${expanded ? 'down' : 'right'} si-category-chevron`} />
        <div className="si-category-icon" style={{ color: getCategoryColor(category) }}>
          <i className={`fa ${config.icon}`} />
        </div>
        <div className="si-category-info">
          <span className="si-category-label">{config.label}</span>
          <span className="si-category-count">{agents.length}</span>
        </div>
      </button>

      {expanded && (
        <div className="si-category-agents">
          {agents.map((agent) => (
            <AgentLibraryItem
              key={agent.type}
              agent={agent}
              onDragStart={onDragStart}
              onClick={onClick}
            />
          ))}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Agent Library Item Component
// ============================================================================

interface AgentLibraryItemProps {
  agent: AgentConfig;
  onDragStart: (e: React.DragEvent, type: AgentType) => void;
  onClick: (type: AgentType, e: React.MouseEvent) => void;
}

const AgentLibraryItem: React.FC<AgentLibraryItemProps> = ({
  agent,
  onDragStart,
  onClick,
}) => {
  const [isHovered, setIsHovered] = React.useState(false);

  return (
    <div
      className="si-library-item"
      draggable
      onDragStart={(e) => onDragStart(e, agent.type)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={(e) => onClick(agent.type, e)}
    >
      <div
        className="si-item-icon"
        style={{ backgroundColor: agent.ui.color }}
      >
        <i className={`fa ${agent.ui.icon}`} />
      </div>
      <div className="si-item-content">
        <div className="si-item-header">
          <span className="si-item-name">{agent.name}</span>
          <span className="si-item-type">{agent.type}</span>
        </div>
        <p className="si-item-description">{agent.description}</p>

        {/* Capabilities badges */}
        <div className="si-item-capabilities">
          {agent.capabilities.slice(0, 3).map((cap) => (
            <span key={cap} className="si-capability-badge">
              {formatCapability(cap)}
            </span>
          ))}
          {agent.capabilities.length > 3 && (
            <span className="si-capability-more">
              +{agent.capabilities.length - 3}
            </span>
          )}
        </div>
      </div>

      {/* Add button on hover */}
      {isHovered && (
        <button className="si-item-add">
          <i className="fa fa-plus" />
        </button>
      )}
    </div>
  );
};

// ============================================================================
// Helper Functions
// ============================================================================

function getCategoryColor(category: AgentCategory): string {
  const colors: Record<AgentCategory, string> = {
    [AgentCategory.PROCESSING]: '#3498db',
    [AgentCategory.COORDINATION]: '#9b59b6',
    [AgentCategory.SPECIALIST]: '#f39c12',
    [AgentCategory.NETWORK]: '#2ecc71',
    [AgentCategory.ADAPTER]: '#e91e63',
  };
  return colors[category];
}

function formatCapability(cap: string): string {
  return cap
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

// ============================================================================
// Quick Add Component (floating palette)
// ============================================================================

interface QuickAddPaletteProps {
  agents: AgentConfig[];
  onAgentSelect: (type: AgentType) => void;
  position: { x: number; y: number };
  onClose: () => void;
}

export const QuickAddPalette: React.FC<QuickAddPaletteProps> = ({
  agents,
  onAgentSelect,
  position,
  onClose,
}) => {
  const [search, setSearch] = React.useState('');
  const ref = React.useRef<HTMLDivElement>(null);

  // Close on click outside
  React.useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [onClose]);

  const filtered = agents.filter((a) =>
    a.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div
      ref={ref}
      className="si-quick-add-palette"
      style={{ left: position.x, top: position.y }}
    >
      <input
        type="text"
        className="si-quick-add-input"
        placeholder="Add agent..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        autoFocus
      />
      <div className="si-quick-add-list">
        {filtered.map((agent) => (
          <button
            key={agent.type}
            className="si-quick-add-item"
            onClick={() => {
              onAgentSelect(agent.type);
              onClose();
            }}
          >
            <div className="si-quick-add-icon" style={{ backgroundColor: agent.ui.color }}>
              <i className={`fa ${agent.ui.icon}`} />
            </div>
            <span className="si-quick-add-name">{agent.name}</span>
            <span className="si-quick-add-type">{agent.type}</span>
          </button>
        ))}
        {filtered.length === 0 && (
          <div className="si-quick-add-empty">
            No agents found
          </div>
        )}
      </div>
    </div>
  );
};
