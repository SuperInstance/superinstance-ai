/**
 * SuperInstance.AI - Setup Wizard Service Selector
 *
 * Service selection component with filtering, categorization, and
 * service detail cards.
 */

import * as React from 'react';
import {
  ServiceConfig,
  ServiceCategory,
  SetupComplexity,
  ALL_SERVICES,
  getRecommendedServices,
  getQuickStartServices,
  getServicesByCategory,
} from './service-definitions';

export interface ServiceSelectorProps {
  selectedServices: ServiceConfig[];
  onToggleService: (service: ServiceConfig) => void;
  onContinue: () => void;
  onBack: () => void;
}

type FilterType = 'all' | 'recommended' | 'quick' | ServiceCategory;
type ComplexityFilter = 'all' | 'low' | 'medium' | 'high';

export const ServiceSelector: React.FC<ServiceSelectorProps> = ({
  selectedServices,
  onToggleService,
  onContinue,
  onBack,
}) => {
  const [filter, setFilter] = React.useState<FilterType>('all');
  const [complexityFilter, setComplexityFilter] = React.useState<ComplexityFilter>('all');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [expandedService, setExpandedService] = React.useState<string | null>(null);

  // Get filtered services
  const getFilteredServices = (): ServiceConfig[] => {
    let services = ALL_SERVICES;

    // Apply recommendation/quick filter
    if (filter === 'recommended') {
      services = getRecommendedServices();
    } else if (filter === 'quick') {
      services = getQuickStartServices();
    } else if (filter !== 'all') {
      services = getServicesByCategory(filter as ServiceCategory);
    }

    // Apply complexity filter
    if (complexityFilter !== 'all') {
      services = services.filter((s) => s.setupComplexity === complexityFilter);
    }

    // Apply search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      services = services.filter(
        (s) =>
          s.name.toLowerCase().includes(query) ||
          s.description.toLowerCase().includes(query) ||
          s.id.includes(query)
      );
    }

    return services;
  };

  const filteredServices = getFilteredServices();
  const isServiceSelected = (service: ServiceConfig) =>
    selectedServices.some((s) => s.id === service.id);

  const filterOptions: { value: FilterType; label: string; icon: string }[] = [
    { value: 'all', label: 'All Services', icon: 'fa-th' },
    { value: 'recommended', label: 'Recommended', icon: 'fa-star' },
    { value: 'quick', label: 'Quick Start', icon: 'fa-bolt' },
    { value: 'inference', label: 'AI Inference', icon: 'fa-brain' },
    { value: 'search', label: 'Search', icon: 'fa-search' },
    { value: 'knowledge', label: 'Knowledge', icon: 'fa-book' },
    { value: 'storage', label: 'Storage', icon: 'fa-database' },
    { value: 'database', label: 'Database', icon: 'fa-table' },
    { value: 'vector', label: 'Vector DB', icon: 'fa-bezier-curve' },
  ];

  return (
    <div className="setup-wizard-content service-selector">
      <div className="selector-header">
        <h1>Select Services to Configure</h1>
        <p className="selector-subtitle">
          Choose which free AI/ML services you want to set up. You can always
          add more later.
        </p>
      </div>

      {/* Selection Summary */}
      <div className="selection-summary">
        <div className="summary-count">
          <i className="fa fa-check-circle" />
          <strong>{selectedServices.length}</strong> services selected
        </div>
        <div className="summary-savings">
          Estimated savings: <strong>
            {selectedServices.length > 0 ? '$30/month' : '$0'}
          </strong>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="selector-controls">
        <div className="search-bar">
          <i className="fa fa-search" />
          <input
            type="text"
            placeholder="Search services..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-input"
          />
          {searchQuery && (
            <button
              className="clear-search"
              onClick={() => setSearchQuery('')}
            >
              <i className="fa fa-times" />
            </button>
          )}
        </div>

        <div className="filter-tabs">
          {filterOptions.map((option) => (
            <button
              key={option.value}
              className={`filter-tab ${filter === option.value ? 'active' : ''}`}
              onClick={() => setFilter(option.value)}
            >
              <i className={`fa ${option.icon}`} />
              <span>{option.label}</span>
            </button>
          ))}
        </div>

        <div className="complexity-filter">
          <span className="filter-label">Setup Complexity:</span>
          {(['all', 'low', 'medium', 'high'] as ComplexityFilter[]).map((level) => (
            <button
              key={level}
              className={`complexity-btn ${complexityFilter === level ? 'active' : ''}`}
              onClick={() => setComplexityFilter(level)}
            >
              {level === 'all' ? 'All' : level.charAt(0).toUpperCase() + level.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Service Grid */}
      <div className="service-grid">
        {filteredServices.length === 0 ? (
          <div className="empty-state">
            <i className="fa fa-search" />
            <p>No services match your filters</p>
            <button
              className="si-button secondary"
              onClick={() => {
                setFilter('all');
                setComplexityFilter('all');
                setSearchQuery('');
              }}
            >
              Clear Filters
            </button>
          </div>
        ) : (
          filteredServices.map((service) => (
            <div
              key={service.id}
              className={`service-card ${isServiceSelected(service) ? 'selected' : ''} ${
                expandedService === service.id ? 'expanded' : ''
              }`}
            >
              {/* Card Header */}
              <div
                className="service-card-header"
                onClick={() => setExpandedService(
                  expandedService === service.id ? null : service.id
                )}
              >
                <div className="service-checkbox">
                  <input
                    type="checkbox"
                    checked={isServiceSelected(service)}
                    onChange={(e) => {
                      e.stopPropagation();
                      onToggleService(service);
                    }}
                  />
                  <span className="checkbox-custom">
                    <i className="fa fa-check" />
                  </span>
                </div>

                <div
                  className="service-icon"
                  style={{ backgroundColor: service.color }}
                >
                  <i className={`fa ${service.icon}`} />
                </div>

                <div className="service-meta">
                  <h3 className="service-name">{service.name}</h3>
                  <p className="service-description">{service.description}</p>
                </div>

                <div className="service-badges">
                  <span className="service-badge category-badge">
                    {service.category}
                  </span>
                  <span className={`service-badge complexity-badge ${service.setupComplexity}`}>
                    {service.setupComplexity}
                  </span>
                </div>

                <button className="expand-btn">
                  <i className={`fa ${expandedService === service.id ? 'fa-chevron-up' : 'fa-chevron-down'}`} />
                </button>
              </div>

              {/* Expanded Details */}
              {expandedService === service.id && (
                <div className="service-card-details">
                  <div className="detail-section">
                    <h4>Free Tier</h4>
                    <p>{service.freeTier}</p>
                  </div>

                  <div className="detail-section">
                    <h4>Features</h4>
                    <ul className="features-list">
                      {service.features?.map((feature, idx) => (
                        <li key={idx}>
                          <i className="fa fa-check" />
                          {feature}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {service.models && service.models.length > 0 && (
                    <div className="detail-section">
                      <h4>Available Models</h4>
                      <div className="models-list">
                        {service.models.slice(0, 4).map((model) => (
                          <span key={model} className="model-tag">
                            {model.split('/').pop()}
                          </span>
                        ))}
                        {service.models.length > 4 && (
                          <span className="model-tag more">
                            +{service.models.length - 4} more
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {service.requiresApiKey && (
                    <div className="detail-section">
                      <h4>Setup</h4>
                      <ul className="setup-steps">
                        {service.setupInstructions.slice(0, 2).map((step, idx) => (
                          <li key={idx}>{idx + 1}. {step}</li>
                        ))}
                        {service.setupInstructions.length > 2 && (
                          <li className="more-steps">
                            +{service.setupInstructions.length - 2} more steps
                          </li>
                        )}
                      </ul>
                    </div>
                  )}

                  <div className="detail-section detail-links">
                    <a
                      href={service.documentationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="doc-link"
                    >
                      <i className="fa fa-external-link-alt" />
                      View Documentation
                    </a>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Recommended Services */}
      {filter === 'all' && selectedServices.length === 0 && (
        <div className="recommended-banner">
          <i className="fa fa-lightbulb" />
          <div className="banner-content">
            <strong>New to SuperInstance?</strong> We recommend starting with Ollama
            (local, free) and Cloudflare Workers AI (fast edge inference).
          </div>
          <button
            className="si-button secondary small"
            onClick={() => {
              const ollama = ALL_SERVICES.find((s) => s.id === 'ollama');
              const cf = ALL_SERVICES.find((s) => s.id === 'cloudflare-workers-ai');
              if (ollama && !isServiceSelected(ollama)) onToggleService(ollama);
              if (cf && !isServiceSelected(cf)) onToggleService(cf);
            }}
          >
            Quick Add Recommended
          </button>
        </div>
      )}

      {/* Navigation */}
      <div className="selector-navigation">
        <button className="si-button secondary" onClick={onBack}>
          <i className="fa fa-arrow-left" />
          Back
        </button>
        <div className="nav-spacer" />
        <button
          className="si-button primary"
          onClick={onContinue}
          disabled={selectedServices.length === 0}
        >
          Continue
          <i className="fa fa-arrow-right" />
        </button>
      </div>
    </div>
  );
};

export default ServiceSelector;
