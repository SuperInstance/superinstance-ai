/**
 * StudyLoG.AI - Concept Viewer Component
 *
 * Browsable dictionary of programming concepts with
 * definitions, examples, and related concepts.
 */

import * as React from 'react';
import {
  TutorWidgetState,
  Concept,
  LearningDomain,
} from '../../common/TutorTypes';
import { DigitalTutorFrontendService } from './digital-tutor-frontend-service';

// ============================================================================
// Props Interface
// ============================================================================

interface ConceptViewerProps {
  service: DigitalTutorFrontendService;
  state: TutorWidgetState;
  setState: (update: Partial<TutorWidgetState>) => void;
}

// ============================================================================
// Concept Card Component
// ============================================================================

interface ConceptCardProps {
  concept: Concept;
  onClick: () => void;
}

const ConceptCard: React.FC<ConceptCardProps> = ({ concept, onClick }) => {
  return (
    <div className="concept-card" onClick={onClick}>
      <div className="concept-header">
        <h3 className="concept-name">{concept.name}</h3>
        <span className={`difficulty-badge ${concept.difficulty}`}>
          {concept.difficulty}
        </span>
      </div>
      <p className="concept-definition">{concept.definition}</p>
      <div className="concept-footer">
        <span className="concept-domain">
          <i className="fas fa-tag" />
          {concept.domain}
        </span>
        <span className="concept-related">
          {concept.relatedConcepts.length} related
        </span>
      </div>
    </div>
  );
};

// ============================================================================
// Concept Detail Component
// ============================================================================

interface ConceptDetailProps {
  concept: Concept;
  onBack: () => void;
  onRelatedClick: (conceptId: string) => void;
}

const ConceptDetail: React.FC<ConceptDetailProps> = ({ concept, onBack, onRelatedClick }) => {
  const [showExamples, setShowExamples] = React.useState(true);
  const [showMisconceptions, setShowMisconceptions] = React.useState(false);

  return (
    <div className="concept-detail">
      <button className="back-btn" onClick={onBack}>
        <i className="fas fa-arrow-left" />
        Back to Concepts
      </button>

      <div className="detail-header">
        <div className="header-left">
          <h1 className="detail-title">{concept.name}</h1>
          <div className="detail-meta">
            <span className={`difficulty-badge ${concept.difficulty}`}>
              {concept.difficulty}
            </span>
            <span className="domain-badge">
              <i className="fas fa-tag" />
              {concept.domain}
            </span>
          </div>
        </div>
        <div className="header-actions">
          <button className="bookmark-btn" title="Bookmark concept">
            <i className="far fa-bookmark" />
          </button>
        </div>
      </div>

      {/* Aliases */}
      {concept.aliases.length > 0 && (
        <div className="aliases-section">
          <h4>Also known as</h4>
          <div className="aliases-list">
            {concept.aliases.map((alias) => (
              <span key={alias} className="alias-tag">
                {alias}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Definition */}
      <div className="definition-section">
        <h3>Definition</h3>
        <p className="definition-text">{concept.definition}</p>
      </div>

      {/* Explanation */}
      <div className="explanation-section">
        <h3>Explanation</h3>
        <p className="explanation-text">{concept.explanation}</p>
      </div>

      {/* Examples */}
      {concept.examples.length > 0 && (
        <div className="examples-section">
          <button
            className="section-toggle"
            onClick={() => setShowExamples(!showExamples)}
          >
            <h3>Examples</h3>
            <i className={`fas fa-chevron-${showExamples ? 'up' : 'down'}`} />
          </button>

          {showExamples && (
            <div className="examples-list">
              {concept.examples.map((example, idx) => (
                <div key={idx} className="code-example">
                  <div className="example-header">
                    <span className="language-badge">{example.language}</span>
                    <button
                      className="copy-btn"
                      title="Copy code"
                      onClick={() => navigator.clipboard.writeText(example.code)}
                    >
                      <i className="fas fa-copy" />
                    </button>
                  </div>
                  <pre><code>{example.code}</code></pre>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Misconceptions */}
      {concept.misconceptions && concept.misconceptions.length > 0 && (
        <div className="misconceptions-section">
          <button
            className="section-toggle"
            onClick={() => setShowMisconceptions(!showMisconceptions)}
          >
            <h3>
              <i className="fas fa-exclamation-triangle" />
              Common Misconceptions
            </h3>
            <i className={`fas fa-chevron-${showMisconceptions ? 'up' : 'down'}`} />
          </button>

          {showMisconceptions && (
            <div className="misconceptions-list">
              {concept.misconceptions.map((item, idx) => (
                <div key={idx} className="misconception-item">
                  <div className="misconception-wrong">
                    <i className="fas fa-times-circle wrong-icon" />
                    <span>{item.misconception}</span>
                  </div>
                  <div className="misconception-correct">
                    <i className="fas fa-check-circle correct-icon" />
                    <span>{item.correction}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Related Concepts */}
      {concept.relatedConcepts.length > 0 && (
        <div className="related-section">
          <h3>Related Concepts</h3>
          <div className="related-list">
            {concept.relatedConcepts.map((id) => (
              <button
                key={id}
                className="related-concept-btn"
                onClick={() => onRelatedClick(id)}
              >
                <i className="fas fa-link" />
                {id}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Prerequisites */}
      {concept.prerequisites.length > 0 && (
        <div className="prerequisites-section">
          <h3>Prerequisites</h3>
          <div className="prerequisites-list">
            {concept.prerequisites.map((id) => (
              <button
                key={id}
                className="prerequisite-btn"
                onClick={() => onRelatedClick(id)}
              >
                <i className="fas fa-book-open" />
                {id}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* References */}
      {concept.references && concept.references.length > 0 && (
        <div className="references-section">
          <h3>Further Reading</h3>
          <div className="references-list">
            {concept.references.map((ref, idx) => (
              <a
                key={idx}
                href={ref.url}
                target="_blank"
                rel="noopener noreferrer"
                className="reference-link"
              >
                <i className={`fas ${ref.type === 'video' ? 'fa-video' : ref.type === 'article' ? 'fa-newspaper' : 'fa-book'}`} />
                <span>{ref.title}</span>
                <i className="fas fa-external-link-alt" />
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Tags */}
      <div className="tags-section">
        {concept.tags.map((tag) => (
          <span key={tag} className="tag">
            {tag}
          </span>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// Main Concept Viewer Component
// ============================================================================

export const ConceptViewer: React.FC<ConceptViewerProps> = ({
  service,
  state,
  setState,
}) => {
  const [concepts, setConcepts] = React.useState<Concept[]>([]);
  const [selectedConcept, setSelectedConcept] = React.useState<Concept | null>(null);
  const [searchQuery, setSearchQuery] = React.useState(state.conceptSearch || '');
  const [domainFilter, setDomainFilter] = React.useState<LearningDomain | 'all'>('all');
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    loadConcepts();
  }, []);

  const loadConcepts = async () => {
    setLoading(true);
    try {
      const allConcepts = await service.getAllConcepts();
      setConcepts(allConcepts);
    } catch (error) {
      setState({ error: 'Failed to load concepts' });
    } finally {
      setLoading(false);
    }
  };

  const handleConceptClick = async (conceptId: string) => {
    try {
      const concept = await service.getConcept(conceptId);
      if (concept) {
        setSelectedConcept(concept);
      }
    } catch (error) {
      console.error('Error loading concept:', error);
    }
  };

  const handleRelatedClick = async (conceptId: string) => {
    await handleConceptClick(conceptId);
  };

  const handleBack = () => {
    setSelectedConcept(null);
  };

  // Filter concepts
  const filteredConcepts = concepts.filter((concept) => {
    const matchesSearch =
      !searchQuery ||
      concept.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      concept.aliases.some((a) => a.toLowerCase().includes(searchQuery.toLowerCase())) ||
      concept.definition.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesDomain = domainFilter === 'all' || concept.domain === domainFilter;

    return matchesSearch && matchesDomain;
  });

  // If a concept is selected, show detail view
  if (selectedConcept) {
    return (
      <div className="concept-viewer">
        <ConceptDetail
          concept={selectedConcept}
          onBack={handleBack}
          onRelatedClick={handleRelatedClick}
        />
      </div>
    );
  }

  // Show concept browser
  return (
    <div className="concept-viewer">
      <div className="browser-header">
        <h2>Concept Dictionary</h2>
        <p>Browse programming concepts and definitions</p>
      </div>

      {/* Search and Filter */}
      <div className="concept-controls">
        <div className="search-box">
          <i className="fas fa-search search-icon" />
          <input
            type="text"
            placeholder="Search concepts..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              className="clear-search"
              onClick={() => setSearchQuery('')}
            >
              <i className="fas fa-times" />
            </button>
          )}
        </div>

        <div className="domain-filter">
          <select
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value as LearningDomain | 'all')}
          >
            <option value="all">All Domains</option>
            <option value="programming">Programming</option>
            <option value="algorithms">Algorithms</option>
            <option value="ai-ml">AI/ML</option>
            <option value="web-dev">Web Development</option>
            <option value="game-dev">Game Development</option>
            <option value="godot">Godot</option>
          </select>
        </div>
      </div>

      {/* Concept Grid */}
      {loading ? (
        <div className="loading-state">
          <i className="fas fa-spinner fa-spin" />
          <p>Loading concepts...</p>
        </div>
      ) : (
        <>
          <div className="results-count">
            {filteredConcepts.length} concept{filteredConcepts.length !== 1 ? 's' : ''} found
          </div>

          <div className="concepts-grid">
            {filteredConcepts.map((concept) => (
              <ConceptCard
                key={concept.id}
                concept={concept}
                onClick={() => handleConceptClick(concept.id)}
              />
            ))}
          </div>
        </>
      )}

      {!loading && filteredConcepts.length === 0 && (
        <div className="empty-state">
          <i className="fas fa-search" />
          <p>No concepts found matching "{searchQuery}"</p>
          <span>Try a different search term</span>
        </div>
      )}
    </div>
  );
};
