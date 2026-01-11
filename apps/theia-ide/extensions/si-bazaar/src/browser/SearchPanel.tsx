/**
 * StudyLoG.AI - Bazaar Search Panel
 *
 * Search and filter sidebar for the marketplace.
 */

import * as React from 'react';
import { ContentType, ContentCategory, CONTENT_TYPE_NAMES, CONTENT_TYPE_ICONS, CATEGORY_NAMES, POPULAR_TAGS, GODOT_VERSIONS } from '../common';

type BazaarViewType = 'browse' | 'installed' | 'downloads' | 'publish' | 'profile' | 'item' | 'creator';

interface SearchPanelProps {
  service: any;
  onSearch: (query: string, filters: SearchFilters) => void;
  onViewChange: (view: BazaarViewType, data?: any) => void;
}

interface SearchFilters {
  types?: ContentType[];
  categories?: ContentCategory[];
  tags?: string[];
  priceRange?: { min?: number; max?: number; freeOnly?: boolean };
  godotVersion?: string;
}

interface SearchPanelState {
  searchQuery: string;
  filters: SearchFilters;
  expandedSections: Set<string>;
  priceRange: { min: string; max: string };
}

// ============================================================================
// Filter Section Component
// ============================================================================

interface FilterSectionProps {
  title: string;
  icon: string;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

const FilterSection: React.FC<FilterSectionProps> = ({ title, icon, expanded, onToggle, children }) => (
  <div className="filter-section">
    <button className="filter-header" onClick={onToggle}>
      <i className={`fa ${icon}`} />
      <span>{title}</span>
      <i className={`fa fa-chevron-${expanded ? 'up' : 'down'}`} />
    </button>
    {expanded && <div className="filter-content">{children}</div>}
  </div>
);

// ============================================================================
// Checkbox Filter Component
// ============================================================================

interface CheckboxFilterProps {
  label: string;
  icon?: string;
  count?: number;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

const CheckboxFilter: React.FC<CheckboxFilterProps> = ({ label, icon, count, checked, onChange }) => (
  <label className={`filter-checkbox ${checked ? 'checked' : ''}`}>
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    {icon && <i className={`fa ${icon}`} />}
    <span className="filter-label">{label}</span>
    {count !== undefined && <span className="filter-count">({count})</span>}
  </label>
);

// ============================================================================
// Featured Collections
// ============================================================================

interface FeaturedCard {
  id: string;
  title: string;
  thumbnail: string;
  itemCount: number;
}

const featuredCollections: FeaturedCard[] = [
  { id: '1', title: 'Essential Plugins', thumbnail: 'https://picsum.photos/300/150?random=fc1', itemCount: 12 },
  { id: '2', title: 'Starter Kits', thumbnail: 'https://picsum.photos/300/150?random=fc2', itemCount: 8 },
  { id: '3', title: 'Shaders Library', thumbnail: 'https://picsum.photos/300/150?random=fc3', itemCount: 25 },
];

// ============================================================================
// Main Search Panel Component
// ============================================================================

export const SearchPanel: React.FC<SearchPanelProps> = ({ service, onSearch, onViewChange }) => {
  const [state, setState] = React.useState<SearchPanelState>({
    searchQuery: '',
    filters: {
      types: [],
      categories: [],
      tags: [],
      priceRange: { freeOnly: false },
    },
    expandedSections: new Set(['types', 'categories', 'price']),
    priceRange: { min: '', max: '' },
  });

  const toggleSection = (section: string) => {
    const newExpanded = new Set(state.expandedSections);
    if (newExpanded.has(section)) {
      newExpanded.delete(section);
    } else {
      newExpanded.add(section);
    }
    setState(prev => ({ ...prev, expandedSections: newExpanded }));
  };

  const toggleType = (type: ContentType) => {
    const newTypes = state.filters.types?.includes(type)
      ? state.filters.types.filter(t => t !== type)
      : [...(state.filters.types || []), type];
    const newFilters = { ...state.filters, types: newTypes };
    setState(prev => ({ ...prev, filters: newFilters }));
    onSearch(state.searchQuery, newFilters);
  };

  const toggleCategory = (category: ContentCategory) => {
    const newCategories = state.filters.categories?.includes(category)
      ? state.filters.categories.filter(c => c !== category)
      : [...(state.filters.categories || []), category];
    const newFilters = { ...state.filters, categories: newCategories };
    setState(prev => ({ ...prev, filters: newFilters }));
    onSearch(state.searchQuery, newFilters);
  };

  const toggleTag = (tag: string) => {
    const newTags = state.filters.tags?.includes(tag)
      ? state.filters.tags.filter(t => t !== tag)
      : [...(state.filters.tags || []), tag];
    const newFilters = { ...state.filters, tags: newTags };
    setState(prev => ({ ...prev, filters: newFilters }));
    onSearch(state.searchQuery, newFilters);
  };

  const toggleFreeOnly = () => {
    const newPriceRange = { ...state.filters.priceRange, freeOnly: !state.filters.priceRange?.freeOnly };
    const newFilters = { ...state.filters, priceRange: newPriceRange };
    setState(prev => ({ ...prev, filters: newFilters }));
    onSearch(state.searchQuery, newFilters);
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value;
    setState(prev => ({ ...prev, searchQuery: query }));
    onSearch(query, state.filters);
  };

  const clearFilters = () => {
    const newFilters: SearchFilters = {
      types: [],
      categories: [],
      tags: [],
      priceRange: { freeOnly: false },
    };
    setState(prev => ({
      ...prev,
      filters: newFilters,
      priceRange: { min: '', max: '' },
      searchQuery: '',
    }));
    onSearch('', newFilters);
  };

  const hasActiveFilters = () => {
    return (
      (state.filters.types && state.filters.types.length > 0) ||
      (state.filters.categories && state.filters.categories.length > 0) ||
      (state.filters.tags && state.filters.tags.length > 0) ||
      state.filters.priceRange?.freeOnly
    );
  };

  return (
    <div className="bazaar-search-panel">
      {/* Search Box */}
      <div className="search-box-container">
        <div className="search-input-wrapper">
          <i className="fa fa-search" />
          <input
            type="text"
            className="search-input"
            placeholder="Search assets, scripts, tutorials..."
            value={state.searchQuery}
            onChange={handleSearchChange}
          />
          {state.searchQuery && (
            <button
              className="search-clear"
              onClick={() => {
                setState(prev => ({ ...prev, searchQuery: '' }));
                onSearch('', state.filters);
              }}
            >
              <i className="fa fa-times" />
            </button>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="quick-actions">
        <button
          className={`quick-action ${state.filters.priceRange?.freeOnly ? 'active' : ''}`}
          onClick={toggleFreeOnly}
        >
          <i className="fa fa-gift" />
          Free Only
        </button>
        <button className="quick-action" onClick={() => onViewChange('installed')}>
          <i className="fa fa-download" />
          Installed
        </button>
        <button className="quick-action" onClick={() => onViewChange('downloads')}>
          <i className="fa fa-history" />
          History
        </button>
      </div>

      {/* Filters */}
      <div className="search-filters">
        {hasActiveFilters() && (
          <div className="filter-summary">
            <span>Active filters</span>
            <button className="clear-filters" onClick={clearFilters}>
              Clear all
            </button>
          </div>
        )}

        {/* Content Types */}
        <FilterSection
          title="Content Type"
          icon="fa-cube"
          expanded={state.expandedSections.has('types')}
          onToggle={() => toggleSection('types')}
        >
          <div className="filter-grid">
            {(Object.keys(CONTENT_TYPE_NAMES) as ContentType[]).map(type => (
              <CheckboxFilter
                key={type}
                label={CONTENT_TYPE_NAMES[type]}
                icon={CONTENT_TYPE_ICONS[type]}
                checked={state.filters.types?.includes(type) || false}
                onChange={(checked) => toggleType(type)}
              />
            ))}
          </div>
        </FilterSection>

        {/* Categories */}
        <FilterSection
          title="Categories"
          icon="fa-folder"
          expanded={state.expandedSections.has('categories')}
          onToggle={() => toggleSection('categories')}
        >
          <div className="filter-list">
            {(Object.keys(CATEGORY_NAMES) as ContentCategory[]).map(category => (
              <CheckboxFilter
                key={category}
                label={CATEGORY_NAMES[category]}
                checked={state.filters.categories?.includes(category) || false}
                onChange={(checked) => toggleCategory(category)}
              />
            ))}
          </div>
        </FilterSection>

        {/* Price Range */}
        <FilterSection
          title="Price"
          icon="fa-dollar-sign"
          expanded={state.expandedSections.has('price')}
          onToggle={() => toggleSection('price')}
        >
          <div className="price-filter">
            <label className="filter-checkbox">
              <input
                type="checkbox"
                checked={state.filters.priceRange?.freeOnly || false}
                onChange={toggleFreeOnly}
              />
              <span className="filter-label">Free items only</span>
            </label>
            <div className="price-range-inputs">
              <input
                type="number"
                placeholder="Min"
                className="price-input"
                value={state.priceRange.min}
                onChange={(e) => setState(prev => ({
                  ...prev,
                  priceRange: { ...prev.priceRange, min: e.target.value },
                }))}
              />
              <span>-</span>
              <input
                type="number"
                placeholder="Max"
                className="price-input"
                value={state.priceRange.max}
                onChange={(e) => setState(prev => ({
                  ...prev,
                  priceRange: { ...prev.priceRange, max: e.target.value },
                }))}
              />
            </div>
          </div>
        </FilterSection>

        {/* Godot Version */}
        <FilterSection
          title="Godot Version"
          icon="fa-gamepad"
          expanded={state.expandedSections.has('godot')}
          onToggle={() => toggleSection('godot')}
        >
          <div className="filter-list">
            {GODOT_VERSIONS.map(version => (
              <label
                key={version}
                className={`filter-checkbox ${state.filters.godotVersion === version ? 'checked' : ''}`}
              >
                <input
                  type="radio"
                  name="godot-version"
                  checked={state.filters.godotVersion === version}
                  onChange={() => {
                    const newFilters = { ...state.filters, godotVersion: version };
                    setState(prev => ({ ...prev, filters: newFilters }));
                    onSearch(state.searchQuery, newFilters);
                  }}
                />
                <span className="filter-label">Godot {version}</span>
              </label>
            ))}
          </div>
        </FilterSection>

        {/* Popular Tags */}
        <FilterSection
          title="Popular Tags"
          icon="fa-tags"
          expanded={state.expandedSections.has('tags')}
          onToggle={() => toggleSection('tags')}
        >
          <div className="tags-cloud">
            {POPULAR_TAGS.slice(0, 15).map(tag => (
              <button
                key={tag}
                className={`tag-button ${state.filters.tags?.includes(tag) ? 'active' : ''}`}
                onClick={() => toggleTag(tag)}
              >
                #{tag}
              </button>
            ))}
          </div>
        </FilterSection>
      </div>

      {/* Featured Collections */}
      <div className="featured-collections">
        <h3>Featured Collections</h3>
        <div className="collections-grid">
          {featuredCollections.map(collection => (
            <div
              key={collection.id}
              className="collection-card"
              onClick={() => onViewChange('browse')}
            >
              <img src={collection.thumbnail} alt={collection.title} />
              <div className="collection-info">
                <span className="collection-title">{collection.title}</span>
                <span className="collection-count">{collection.itemCount} items</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
