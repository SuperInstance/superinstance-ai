/**
 * StudyLoG.AI - Code Explainer Component
 *
 * Displays code explanations with key points, related concepts,
 * and interactive breakdown.
 */

import * as React from 'react';
import {
  TutorWidgetState,
  Explanation,
  CodeLanguage,
  Suggestion,
} from '../../common/TutorTypes';
import { DigitalTutorFrontendService } from './digital-tutor-frontend-service';

// ============================================================================
// Props Interface
// ============================================================================

interface CodeExplainerProps {
  service: DigitalTutorFrontendService;
  state: TutorWidgetState;
  setState: (update: Partial<TutorWidgetState>) => void;
}

// ============================================================================
// Syntax Highlighted Code Component
// ============================================================================

interface CodeDisplayProps {
  code: string;
  language: CodeLanguage;
  highlights?: number[];
  onLineClick?: (line: number) => void;
}

const CodeDisplay: React.FC<CodeDisplayProps> = ({ code, language, highlights, onLineClick }) => {
  const lines = code.split('\n');

  return (
    <div className={`code-display language-${language}`}>
      <div className="code-header">
        <span className="code-language">{language}</span>
        <button className="copy-btn" title="Copy code">
          <i className="fas fa-copy" />
        </button>
      </div>
      <div className="code-content">
        {lines.map((line, idx) => (
          <div
            key={idx}
            className={`code-line ${highlights?.includes(idx + 1) ? 'highlighted' : ''}`}
            onClick={() => onLineClick?.(idx + 1)}
          >
            <span className="line-number">{idx + 1}</span>
            <span className="line-content">{line || ' '}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// Key Point Component
// ============================================================================

interface KeyPointItemProps {
  text: string;
  codeRef?: {
    line: number;
    snippet: string;
  };
  critical: boolean;
  onHighlight?: (line: number) => void;
}

const KeyPointItem: React.FC<KeyPointItemProps> = ({ text, codeRef, critical, onHighlight }) => {
  const [expanded, setExpanded] = React.useState(false);

  return (
    <div className={`key-point ${critical ? 'critical' : ''}`}>
      <div className="key-point-header" onClick={() => setExpanded(!expanded)}>
        <i className={`fas ${critical ? 'fa-exclamation-circle' : 'fa-info-circle'}`} />
        <span className="key-point-text">{text}</span>
        <i className={`fas fa-chevron-${expanded ? 'up' : 'down'} expand-icon`} />
      </div>
      {codeRef && expanded && (
        <div className="key-point-code-ref">
          <span className="ref-label">Reference at line {codeRef.line}:</span>
          <code className="ref-snippet">{codeRef.snippet}</code>
          {onHighlight && (
            <button className="highlight-btn" onClick={() => onHighlight(codeRef.line)}>
              <i className="fas fa-crosshairs" />
              Highlight
            </button>
          )}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Related Concept Tag Component
// ============================================================================

interface ConceptTagProps {
  name: string;
  description: string;
  onClick: () => void;
}

const ConceptTag: React.FC<ConceptTagProps> = ({ name, description, onClick }) => {
  return (
    <button className="concept-tag" onClick={onClick} title={description}>
      <i className="fas fa-tag" />
      <span>{name}</span>
    </button>
  );
};

// ============================================================================
// Suggestion Card Component
// ============================================================================

interface SuggestionCardProps {
  suggestion: Suggestion;
  onApply: () => void;
  onDismiss: () => void;
}

const SuggestionCard: React.FC<SuggestionCardProps> = ({ suggestion, onApply, onDismiss }) => {
  const [expanded, setExpanded] = React.useState(false);

  const typeIcons: Record<Suggestion['type'], string> = {
    optimization: 'fa-bolt',
    readability: 'fa-eye',
    'best-practice': 'fa-check-circle',
    'bug-fix': 'fa-bug',
    security: 'fa-shield-alt',
    performance: 'fa-tachometer-alt',
  };

  const impactColors: Record<Suggestion['impact'], string> = {
    low: '#10b981',
    medium: '#f59e0b',
    high: '#ef4444',
  };

  return (
    <div className="suggestion-card" style={{ borderLeftColor: impactColors[suggestion.impact] }}>
      <div className="suggestion-header" onClick={() => setExpanded(!expanded)}>
        <div className="suggestion-title-row">
          <i className={`fas ${typeIcons[suggestion.type]}`} style={{ color: impactColors[suggestion.impact] }} />
          <span className="suggestion-title">{suggestion.title}</span>
          <span className="suggestion-impact">{suggestion.impact}</span>
        </div>
        <i className={`fas fa-chevron-${expanded ? 'up' : 'down'}`} />
      </div>

      {expanded && (
        <div className="suggestion-details">
          <p className="suggestion-description">{suggestion.description}</p>

          <div className="suggestion-comparison">
            <div className="code-comparison before">
              <span className="comparison-label">Before:</span>
              <pre>{suggestion.originalCode}</pre>
            </div>
            <div className="comparison-arrow">
              <i className="fas fa-arrow-down" />
            </div>
            <div className="code-comparison after">
              <span className="comparison-label">After:</span>
              <pre>{suggestion.suggestedCode}</pre>
            </div>
          </div>

          <p className="suggestion-reasoning">
            <i className="fas fa-lightbulb" />
            {suggestion.reasoning}
          </p>

          <div className="suggestion-actions">
            <button className="apply-suggestion-btn" onClick={onApply}>
              <i className="fas fa-check" />
              Apply
            </button>
            <button className="dismiss-suggestion-btn" onClick={onDismiss}>
              <i className="fas fa-times" />
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Main Code Explainer Component
// ============================================================================

export const CodeExplainer: React.FC<CodeExplainerProps> = ({
  service,
  state,
  setState,
}) => {
  const [explanation, setExplanation] = React.useState<Explanation | null>(state.currentExplanation);
  const [suggestions, setSuggestions] = React.useState<Suggestion[]>([]);
  const [codeInput, setCodeInput] = React.useState('');
  const [language, setLanguage] = React.useState<CodeLanguage>('javascript');
  const [activeTab, setActiveTab] = React.useState<'explain' | 'suggest'>('explain');
  const [highlightedLines, setHighlightedLines] = React.useState<number[]>([]);

  const handleExplainCode = async () => {
    if (!codeInput.trim()) {
      setState({ error: 'Please enter some code to explain' });
      return;
    }

    setState({ isProcessing: true, error: null });

    try {
      const result = await service.explainCode({
        code: codeInput,
        language,
        skillLevel: state.progress?.overallLevel || 'beginner',
      });

      setExplanation(result);
      setState({ currentExplanation: result });
    } catch (error) {
      setState({ error: 'Failed to explain code. Please try again.' });
    } finally {
      setState({ isProcessing: false });
    }
  };

  const handleGetSuggestions = async () => {
    if (!codeInput.trim()) {
      setState({ error: 'Please enter some code to analyze' });
      return;
    }

    setState({ isProcessing: true, error: null });

    try {
      const result = await service.suggestImprovement({
        code: codeInput,
        language,
        maxSuggestions: 5,
      });

      setSuggestions(result);
    } catch (error) {
      setState({ error: 'Failed to get suggestions. Please try again.' });
    } finally {
      setState({ isProcessing: false });
    }
  };

  const handleLineClick = (line: number) => {
    setHighlightedLines((prev) =>
      prev.includes(line) ? prev.filter((l) => l !== line) : [...prev, line]
    );
  };

  const handleConceptClick = (conceptId: string) => {
    setState({
      viewMode: 'concepts',
      conceptSearch: conceptId,
    });
  };

  const handleSampleCode = () => {
    const samples: Record<CodeLanguage, string> = {
      javascript: `// Async data fetching example
async function fetchUserData(userId) {
  try {
    const response = await fetch(\`/api/users/\${userId}\`);
    const data = await response.json();

    if (data.posts) {
      const posts = data.posts.map(post => ({
        id: post.id,
        title: post.title,
        author: data.name
      }));
      return posts;
    }
  } catch (error) {
    console.error('Failed to fetch user:', error);
    return [];
  }
}`,
      typescript: `interface User {
  id: number;
  name: string;
  posts: Post[];
}

interface Post {
  id: number;
  title: string;
}

async function fetchUserData(userId: number): Promise<Post[]> {
  const response = await fetch(\`/api/users/\${userId}\`);
  const data: User = await response.json();
  return data.posts || [];
}`,
      python: `# Async data fetching with aiohttp
import aiohttp

async def fetch_user_data(user_id: int) -> dict:
    async with aiohttp.ClientSession() as session:
        url = f"/api/users/{user_id}"
        async with session.get(url) as response:
            data = await response.json()
            return data.get("posts", [])`,
      java: `public class UserDataFetcher {
    private static final String BASE_URL = "/api/users/";

    public List<Post> fetchUserData(int userId) {
        String url = BASE_URL + userId;
        ResponseEntity<User> response = restTemplate.getForEntity(url, User.class);
        return response.getBody().getPosts();
    }
}`,
      csharp: `public async Task<List<Post>> FetchUserDataAsync(int userId)
{
    var url = $"/api/users/{userId}";
    var response = await httpClient.GetAsync(url);
    var data = await response.Content.ReadFromJsonAsync<User>();
    return data?.Posts ?? new List<Post>();
}`,
      cpp: `// C++ example with vector iteration
#include <vector>
#include <string>

std::vector<std::string> processItems(const std::vector<int>& items) {
    std::vector<std::string> result;
    for (const auto& item : items) {
        result.push_back("Item: " + std::to_string(item));
    }
    return result;
}`,
      go: `// Go example with goroutines
func processItems(items []int) []string {
    result := make([]string, len(items))
    for i, item := range items {
        result[i] = fmt.Sprintf("Item: %d", item)
    }
    return result
}`,
      rust: `// Rust example with iterators
fn process_items(items: Vec<i32>) -> Vec<String> {
    items.iter()
        .map(|item| format!("Item: {}", item))
        .collect()
}`,
      gdscript: `# Godot signal example
extends Node2D

signal health_changed(new_health)

var health: int = 100

func take_damage(amount: int) -> void:
    health -= amount
    emit_signal("health_changed", health)`,
      other: '// Enter your code here',
    };

    setCodeInput(samples[language]);
  };

  const setCodeInput = (code: string) => {
    setCodeInput(code);
  };

  return (
    <div className="code-explainer">
      <div className="explainer-tabs">
        <button
          className={`explainer-tab ${activeTab === 'explain' ? 'active' : ''}`}
          onClick={() => setActiveTab('explain')}
        >
          <i className="fas fa-lightbulb" />
          Explain Code
        </button>
        <button
          className={`explainer-tab ${activeTab === 'suggest' ? 'active' : ''}`}
          onClick={() => setActiveTab('suggest')}
        >
          <i className="fas fa-magic" />
          Get Suggestions
        </button>
      </div>

      {/* Language Selector */}
      <div className="language-selector">
        <label>Language:</label>
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value as CodeLanguage)}
        >
          <option value="javascript">JavaScript</option>
          <option value="typescript">TypeScript</option>
          <option value="python">Python</option>
          <option value="java">Java</option>
          <option value="csharp">C#</option>
          <option value="cpp">C++</option>
          <option value="go">Go</option>
          <option value="rust">Rust</option>
          <option value="gdscript">GDScript</option>
        </select>
        <button className="sample-code-btn" onClick={handleSampleCode}>
          <i className="fas fa-flask" />
          Load Sample
        </button>
      </div>

      {/* Code Input */}
      <div className="code-input-container">
        <textarea
          className="code-input"
          value={codeInput}
          onChange={(e) => setCodeInput(e.target.value)}
          placeholder="Paste your code here or click 'Load Sample' to see an example..."
          spellCheck={false}
        />
      </div>

      {/* Action Buttons */}
      <div className="explainer-actions">
        {activeTab === 'explain' ? (
          <button
            className="primary-btn"
            onClick={handleExplainCode}
            disabled={state.isProcessing || !codeInput.trim()}
          >
            <i className="fas fa-lightbulb" />
            Explain Code
          </button>
        ) : (
          <button
            className="primary-btn"
            onClick={handleGetSuggestions}
            disabled={state.isProcessing || !codeInput.trim()}
          >
            <i className="fas fa-magic" />
            Get Suggestions
          </button>
        )}
        <button className="secondary-btn" onClick={() => setCodeInput('')}>
          <i className="fas fa-eraser" />
          Clear
        </button>
      </div>

      {/* Explanation Results */}
      {activeTab === 'explain' && explanation && (
        <div className="explanation-results">
          <div className="explanation-summary">
            <h3>Summary</h3>
            <p>{explanation.summary}</p>
            <div className="explanation-meta">
              <span className="meta-item">
                <i className="fas fa-signal" />
                Difficulty: {explanation.difficulty}
              </span>
              <span className="meta-item">
                <i className="fas fa-clock" />
                ~{explanation.estimatedTime}s read time
              </span>
            </div>
          </div>

          {explanation.codeBlocks.length > 0 && (
            <div className="explanation-code">
              <h3>Code Analysis</h3>
              <CodeDisplay
                code={explanation.codeBlocks[0].code}
                language={explanation.codeBlocks[0].language}
                highlights={highlightedLines}
                onLineClick={handleLineClick}
              />
            </div>
          )}

          {explanation.keyPoints.length > 0 && (
            <div className="key-points-section">
              <h3>Key Points</h3>
              <div className="key-points-list">
                {explanation.keyPoints.map((point, idx) => (
                  <KeyPointItem
                    key={idx}
                    {...point}
                    onHighlight={(line) => setHighlightedLines([line])}
                  />
                ))}
              </div>
            </div>
          )}

          {explanation.relatedConcepts.length > 0 && (
            <div className="related-concepts">
              <h3>Related Concepts</h3>
              <div className="concept-tags">
                {explanation.relatedConcepts.map((concept) => (
                  <ConceptTag
                    key={concept.id}
                    {...concept}
                    onClick={() => handleConceptClick(concept.id)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Suggestions Results */}
      {activeTab === 'suggest' && suggestions.length > 0 && (
        <div className="suggestions-results">
          <div className="suggestions-header">
            <h3>Suggestions</h3>
            <span className="suggestions-count">{suggestions.length} found</span>
          </div>
          <div className="suggestions-list">
            {suggestions.map((suggestion) => (
              <SuggestionCard
                key={suggestion.id}
                suggestion={suggestion}
                onApply={() => setState({ error: 'Apply suggestion: Feature coming soon!' })}
                onDismiss={() => setSuggestions((prev) => prev.filter((s) => s.id !== suggestion.id))}
              />
            ))}
          </div>
        </div>
      )}

      {activeTab === 'suggest' && suggestions.length === 0 && !state.isProcessing && codeInput && (
        <div className="empty-state">
          <i className="fas fa-check-circle" />
          <p>No suggestions found for this code.</p>
          <span>Your code looks great!</span>
        </div>
      )}
    </div>
  );
};
