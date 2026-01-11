/**
 * StudyLoG.AI - Learning Path Component
 *
 * Displays a personalized learning path with nodes representing
 * tutorials, quizzes, and milestones.
 */

import * as React from 'react';
import {
  TutorWidgetState,
  LearningPath as LearningPathType,
  PathNode,
  GeneratePathRequest,
} from '../../common/TutorTypes';
import { DigitalTutorFrontendService } from './digital-tutor-frontend-service';

// ============================================================================
// Props Interface
// ============================================================================

interface LearningPathProps {
  service: DigitalTutorFrontendService;
  state: TutorWidgetState;
  setState: (update: Partial<TutorWidgetState>) => void;
}

// ============================================================================
// Path Node Component
// ============================================================================

interface PathNodeCardProps {
  node: PathNode;
  position: { x: number; y: number };
  onClick: () => void;
}

const PathNodeCard: React.FC<PathNodeCardProps> = ({ node, position, onClick }) => {
  const getNodeIcon = () => {
    switch (node.type) {
      case 'tutorial': return 'fa-book';
      case 'quiz': return 'fa-question-circle';
      case 'concept': return 'fa-lightbulb';
      case 'exercise': return 'fa-code';
      default: return 'fa-circle';
    }
  };

  const getStatusClass = () => {
    switch (node.status) {
      case 'completed': return 'completed';
      case 'in-progress': return 'in-progress';
      case 'available': return 'available';
      default: return 'locked';
    }
  };

  return (
    <div
      className={`path-node ${getStatusClass()}`}
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
      }}
      onClick={onClick}
    >
      <div className="node-icon">
        <i className={`fas ${getNodeIcon()}`} />
      </div>
      <div className="node-label">
        <span className="node-type">{node.type}</span>
      </div>
      {node.status === 'completed' && (
        <div className="node-check">
          <i className="fas fa-check" />
        </div>
      )}
      {node.status === 'locked' && (
        <div className="node-lock">
          <i className="fas fa-lock" />
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Path Setup Component
// ============================================================================

interface PathSetupProps {
  onGenerate: (request: GeneratePathRequest) => void;
  isGenerating: boolean;
  currentLevel: TutorWidgetState['progress']['overallLevel'];
}

const PathSetup: React.FC<PathSetupProps> = ({ onGenerate, isGenerating, currentLevel }) => {
  const [selectedDomains, setSelectedDomains] = React.useState<string[]>(['programming']);
  const [timeAvailable, setTimeAvailable] = React.useState(5);
  const [goals, setGoals] = React.useState<string[]>([]);

  const domains: Array<{ id: string; label: string; icon: string; color: string }> = [
    { id: 'programming', label: 'Programming', icon: 'fa-code', color: '#3b82f6' },
    { id: 'ai-ml', label: 'AI/ML', icon: 'fa-brain', color: '#8b5cf6' },
    { id: 'web-dev', label: 'Web Dev', icon: 'fa-globe', color: '#10b981' },
    { id: 'game-dev', label: 'Game Dev', icon: 'fa-gamepad', color: '#f59e0b' },
    { id: 'algorithms', label: 'Algorithms', icon: 'fa-sitemap', color: '#ec4899' },
  ];

  const goalOptions: Array<{ id: string; label: string; icon: string }> = [
    { id: 'learn-basics', label: 'Learn the basics', icon: 'fa-seedling' },
    { id: 'intermediate', label: 'Reach intermediate', icon: 'fa-chart-line' },
    { id: 'advanced', label: 'Master advanced topics', icon: 'fa-crown' },
    { id: 'project', label: 'Build a project', icon: 'fa-project-diagram' },
  ];

  const toggleDomain = (domainId: string) => {
    setSelectedDomains((prev) =>
      prev.includes(domainId)
        ? prev.filter((d) => d !== domainId)
        : [...prev, domainId]
    );
  };

  const toggleGoal = (goalId: string) => {
    setGoals((prev) =>
      prev.includes(goalId)
        ? prev.filter((g) => g !== goalId)
        : [...prev, goalId]
    );
  };

  const handleGenerate = () => {
    onGenerate({
      currentLevel: currentLevel || 'beginner',
      goals: goals.length > 0 ? goals : ['learn-basics'],
      preferredDomains: selectedDomains as any,
      timeAvailable: timeAvailable * 60, // Convert to minutes
      preferences: {
        prefersHandsOn: true,
        prefersQuizzes: true,
      },
    });
  };

  return (
    <div className="path-setup">
      <div className="setup-header">
        <i className="fas fa-route" />
        <h2>Create Your Learning Path</h2>
        <p>Get a personalized learning journey based on your goals</p>
      </div>

      {/* Domains Selection */}
      <div className="setup-section">
        <h3>What do you want to learn?</h3>
        <p className="section-description">Select one or more domains to focus on</p>
        <div className="domains-grid">
          {domains.map((domain) => (
            <button
              key={domain.id}
              className={`domain-option ${selectedDomains.includes(domain.id) ? 'selected' : ''}`}
              onClick={() => toggleDomain(domain.id)}
              style={{ '--domain-color': domain.color } as React.CSSProperties}
            >
              <i className={`fas ${domain.icon}`} style={{ color: domain.color }} />
              <span>{domain.label}</span>
              {selectedDomains.includes(domain.id) && (
                <i className="fas fa-check check-icon" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Goals Selection */}
      <div className="setup-section">
        <h3>What are your goals?</h3>
        <p className="section-description">Select what you want to achieve</p>
        <div className="goals-grid">
          {goalOptions.map((goal) => (
            <button
              key={goal.id}
              className={`goal-option ${goals.includes(goal.id) ? 'selected' : ''}`}
              onClick={() => toggleGoal(goal.id)}
            >
              <i className={`fas ${goal.icon}`} />
              <span>{goal.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Time Availability */}
      <div className="setup-section">
        <h3>How much time can you dedicate per week?</h3>
        <div className="time-options">
          {[2, 5, 10, 15].map((hours) => (
            <button
              key={hours}
              className={`time-option ${timeAvailable === hours ? 'selected' : ''}`}
              onClick={() => setTimeAvailable(hours)}
            >
              {hours} {hours === 1 ? 'hour' : 'hours'}
            </button>
          ))}
        </div>
      </div>

      {/* Generate Button */}
      <button
        className="generate-path-btn"
        onClick={handleGenerate}
        disabled={isGenerating || selectedDomains.length === 0}
      >
        {isGenerating ? (
          <>
            <i className="fas fa-spinner fa-spin" />
            Generating...
          </>
        ) : (
          <>
            <i className="fas fa-magic" />
            Generate Learning Path
          </>
        )}
      </button>

      {/* Current Level Display */}
      <div className="current-level-indicator">
        <span>Current Level: </span>
        <strong>{currentLevel}</strong>
      </div>
    </div>
  );
};

// ============================================================================
// Path Visualization Component
// ============================================================================

interface PathVisualizationProps {
  path: LearningPathType;
  onNodeClick: (node: PathNode) => void;
  onBack: () => void;
}

const PathVisualization: React.FC<PathVisualizationProps> = ({ path, onNodeClick, onBack }) => {
  const canvasRef = React.useRef<HTMLDivElement>(null);
  const [scale, setScale] = React.useState(1);

  const handleZoomIn = () => setScale((s) => Math.min(s + 0.1, 2));
  const handleZoomOut = () => setScale((s) => Math.max(s - 0.1, 0.5));
  const handleResetZoom = () => setScale(1);

  // Calculate canvas bounds
  const maxX = Math.max(...path.nodes.map((n) => n.position.x));
  const maxY = Math.max(...path.nodes.map((n) => n.position.y));

  return (
    <div className="path-visualization">
      <div className="viz-header">
        <button className="back-btn" onClick={onBack}>
          <i className="fas fa-arrow-left" />
          Back
        </button>
        <h2>{path.name}</h2>
        <div className="viz-controls">
          <button onClick={handleZoomOut} title="Zoom out">
            <i className="fas fa-search-minus" />
          </button>
          <button onClick={handleResetZoom} title="Reset zoom">
            <i className="fas fa-compress-arrows-alt" />
          </button>
          <button onClick={handleZoomIn} title="Zoom in">
            <i className="fas fa-search-plus" />
          </button>
        </div>
      </div>

      <div className="viz-info">
        <div className="info-item">
          <i className="fas fa-clock" />
          <span>~{path.estimatedTime} hours</span>
        </div>
        <div className="info-item">
          <i className="fas fa-list-ol" />
          <span>{path.nodes.length} steps</span>
        </div>
        <div className="info-item">
          <i className="fas fa-signal" />
          <span>Target: {path.targetLevel}</span>
        </div>
      </div>

      <div className="viz-canvas-container">
        <div
          ref={canvasRef}
          className="viz-canvas"
          style={{
            width: `${Math.max(maxX + 200, 800)}px`,
            height: `${Math.max(maxY + 200, 400)}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        >
          {/* Draw connections */}
          <svg className="connections-svg">
            {path.nodes.map((node) =>
              node.prerequisites.map((preqId) => {
                const preqNode = path.nodes.find((n) => n.id === preqId);
                if (!preqNode) return null;

                return (
                  <line
                    key={`${preqId}-${node.id}`}
                    x1={preqNode.position.x + 50}
                    y1={preqNode.position.y + 50}
                    x2={node.position.x + 50}
                    y2={node.position.y + 50}
                    className="connection-line"
                  />
                );
              })
            )}
          </svg>

          {/* Draw nodes */}
          {path.nodes.map((node) => (
            <PathNodeCard
              key={node.id}
              node={node}
              position={node.position}
              onClick={() => onNodeClick(node)}
            />
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="viz-legend">
        <div className="legend-item">
          <div className="legend-dot available" />
          <span>Available</span>
        </div>
        <div className="legend-item">
          <div className="legend-dot in-progress" />
          <span>In Progress</span>
        </div>
        <div className="legend-item">
          <div className="legend-dot completed" />
          <span>Completed</span>
        </div>
        <div className="legend-item">
          <div className="legend-dot locked" />
          <span>Locked</span>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Main Learning Path Component
// ============================================================================

export const LearningPath: React.FC<LearningPathProps> = ({
  service,
  state,
  setState,
}) => {
  const [path, setPath] = React.useState<LearningPathType | null>(null);
  const [isGenerating, setIsGenerating] = React.useState(false);

  const handleGeneratePath = async (request: GeneratePathRequest) => {
    setIsGenerating(true);
    setState({ isProcessing: true });

    try {
      const generatedPath = await service.generateLearningPath(request);
      setPath(generatedPath);
    } catch (error) {
      setState({ error: 'Failed to generate learning path' });
    } finally {
      setIsGenerating(false);
      setState({ isProcessing: false });
    }
  };

  const handleNodeClick = (node: PathNode) => {
    if (node.status === 'locked') {
      setState({ error: 'Complete prerequisites to unlock this content' });
      return;
    }

    // Navigate based on content type
    switch (node.type) {
      case 'tutorial':
        setState({ viewMode: 'tutorial' });
        break;
      case 'quiz':
        setState({ viewMode: 'quiz' });
        break;
      case 'concept':
        setState({ viewMode: 'concepts' });
        break;
    }
  };

  const handleBack = () => {
    setPath(null);
  };

  if (path) {
    return (
      <PathVisualization
        path={path}
        onNodeClick={handleNodeClick}
        onBack={handleBack}
      />
    );
  }

  return (
    <div className="learning-path">
      <PathSetup
        onGenerate={handleGeneratePath}
        isGenerating={isGenerating}
        currentLevel={state.progress?.overallLevel || 'beginner'}
      />
    </div>
  );
};
