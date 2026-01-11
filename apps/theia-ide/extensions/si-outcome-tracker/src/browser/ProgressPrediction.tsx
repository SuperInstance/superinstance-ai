/**
 * StudyLoG.AI - Progress Prediction Component
 *
 * ML-based predictions for learning progress,
 * stage completion estimates, and milestones.
 */

import * as React from 'react';
import {
  ProgressPrediction,
  StagePrediction,
  OverallPrediction,
  LEARNING_STAGES,
  LearningStageId,
} from '../../common';

// ============================================================================
// Types
// ============================================================================

interface ProgressPredictionProps {
  prediction: ProgressPrediction;
  onAdjustTarget?: (stageId: string, targetDate: number) => void;
}

// ============================================================================
// Stage Prediction Card Component
// ============================================================================

interface StagePredictionCardProps {
  stageId: LearningStageId;
  prediction: StagePrediction;
  onClick?: () => void;
}

const StagePredictionCard: React.FC<StagePredictionCardProps> = ({ stageId, prediction, onClick }) => {
  const stage = LEARNING_STAGES[stageId];
  const daysRemaining = prediction.estimatedDaysRemaining;
  const completionDate = new Date(prediction.predictedCompletionDate);

  const getProbabilityColor = (probability: number): string => {
    if (probability >= 0.8) return '#22c55e';
    if (probability >= 0.5) return '#f59e0b';
    return '#ef4444';
  };

  const getProbabilityLabel = (probability: number): string => {
    if (probability >= 0.8) return 'High';
    if (probability >= 0.5) return 'Medium';
    return 'Low';
  };

  return (
    <div className="stage-prediction-card" onClick={onClick}>
      <div className="card-header" style={{ borderColor: stage.color }}>
        <div className="stage-icon" style={{ backgroundColor: stage.color }}>
          <i className={`fa ${stage.icon}`} />
        </div>
        <div className="stage-info">
          <h4>{stage.name}</h4>
          <span className="stage-status">
            {daysRemaining > 0 ? `${daysRemaining} days remaining` : 'Complete!'}
          </span>
        </div>
        <div
          className="probability-badge"
          style={{ backgroundColor: getProbabilityColor(prediction.probability) }}
        >
          <span>{getProbabilityLabel(prediction.probability)}</span>
          <span>{Math.round(prediction.probability * 100)}%</span>
        </div>
      </div>

      <div className="card-body">
        <div className="prediction-date">
          <i className="fa fa-calendar" />
          <span>Est. Completion: {completionDate.toLocaleDateString()}</span>
        </div>

        <div className="prediction-confidence">
          <span>Confidence</span>
          <div className="confidence-bar">
            <div
              className="confidence-fill"
              style={{
                width: `${prediction.probability * 100}%`,
                backgroundColor: getProbabilityColor(prediction.probability),
              }}
            />
          </div>
        </div>

        {/* Influencing factors */}
        {prediction.factors.length > 0 && (
          <div className="prediction-factors">
            <span>Key Factors:</span>
            {prediction.factors.slice(0, 3).map((factor, index) => (
              <div key={index} className={`factor-item ${factor.impact > 0 ? 'positive' : 'negative'}`}>
                <i className={`fa ${factor.impact > 0 ? 'fa-arrow-up' : 'fa-arrow-down'}`} />
                <span>{factor.description}</span>
              </div>
            ))}
          </div>
        )}

        {/* Recommendations */}
        {prediction.recommendations && prediction.recommendations.length > 0 && (
          <div className="prediction-recommendations">
            <span>Recommendations:</span>
            {prediction.recommendations.map((rec, index) => (
              <div key={index} className="recommendation-item">
                <i className="fa fa-lightbulb" />
                <span>{rec}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Overall Prediction Component
// ============================================================================

interface OverallPredictionCardProps {
  prediction: OverallPrediction;
}

const OverallPredictionCard: React.FC<OverallPredictionCardProps> = ({ prediction }) => {
  const totalCompletionDate = new Date(prediction.allStagesCompletion);
  const today = new Date();
  const daysRemaining = Math.ceil((totalCompletionDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  return (
    <div className="overall-prediction-card">
      <div className="card-header">
        <div className="card-icon">
          <i className="fa fa-flag-checkered" />
        </div>
        <div className="card-info">
          <h3>Journey Completion</h3>
          <span className="card-subtitle">Your path to mastering StudyLoG.AI</span>
        </div>
      </div>

      <div className="card-body">
        {/* Main completion date */}
        <div className="completion-display">
          <div className="completion-date">
            <span className="date-label">Estimated Completion</span>
            <span className="date-value">{totalCompletionDate.toLocaleDateString()}</span>
          </div>
          <div className="days-remaining">
            <span className="days-number">{daysRemaining}</span>
            <span className="days-label">days remaining</span>
          </div>
        </div>

        {/* Projected stats */}
        <div className="projected-stats">
          <div className="stat-item">
            <i className="fa fa-star" />
            <div className="stat-content">
              <span className="stat-value">{prediction.totalXPAtCompletion.toLocaleString()}</span>
              <span className="stat-label">Total XP</span>
            </div>
          </div>
          <div className="stat-item">
            <i className="fa fa-crown" />
            <div className="stat-content">
              <span className="stat-value">Level {prediction.projectedLevel}</span>
              <span className="stat-label">Projected Level</span>
            </div>
          </div>
        </div>

        {/* Milestones */}
        {prediction.milestones.length > 0 && (
          <div className="milestones-list">
            <span className="milestones-label">Upcoming Milestones</span>
            {prediction.milestones.map((milestone, index) => {
              const milestoneDate = new Date(milestone.predictedDate);
              return (
                <div key={index} className="milestone-item">
                  <div className="milestone-marker" />
                  <div className="milestone-content">
                    <span className="milestone-name">{milestone.name}</span>
                    <span className="milestone-date">
                      {milestoneDate.toLocaleDateString()} • {milestone.xpTarget} XP
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Prediction Factors Component
// ============================================================================

interface PredictionFactorsProps {
  factors: ProgressPrediction['predictions'][number]['factors'];
}

const PredictionFactors: React.FC<PredictionFactorsProps> = ({ factors }) => {
  const positiveFactors = factors.filter((f) => f.impact > 0).sort((a, b) => b.impact - a.impact);
  const negativeFactors = factors.filter((f) => f.impact < 0).sort((a, b) => a.impact - b.impact);

  return (
    <div className="prediction-factors-panel">
      <h3>Prediction Factors</h3>
      <p className="factors-description">
        These factors influence your learning progress predictions
      </p>

      <div className="factors-grid">
        {/* Positive Factors */}
        <div className="factors-column positive">
          <h4>
            <i className="fa fa-arrow-up" />
            Accelerating You
          </h4>
          <div className="factors-list">
            {positiveFactors.map((factor, index) => (
              <div key={index} className="factor-item positive">
                <div className="factor-impact" style={{ width: `${factor.impact * 100}%` }} />
                <span className="factor-description">{factor.description}</span>
              </div>
            ))}
            {positiveFactors.length === 0 && (
              <div className="factors-empty">No strong positive factors identified</div>
            )}
          </div>
        </div>

        {/* Negative Factors */}
        <div className="factors-column negative">
          <h4>
            <i className="fa fa-arrow-down" />
            Slowing You Down
          </h4>
          <div className="factors-list">
            {negativeFactors.map((factor, index) => (
              <div key={index} className="factor-item negative">
                <div className="factor-impact" style={{ width: `${Math.abs(factor.impact) * 100}%` }} />
                <span className="factor-description">{factor.description}</span>
              </div>
            ))}
            {negativeFactors.length === 0 && (
              <div className="factors-empty">No significant obstacles identified</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Scenario Comparison Component
// ============================================================================

interface ScenarioComparisonProps {
  currentPrediction: ProgressPrediction;
}

const ScenarioComparison: React.FC<ScenarioComparisonProps> = ({ currentPrediction }) => {
  const [selectedScenario, setSelectedScenario] = React.useState<'current' | 'optimistic' | 'pessimistic'>('current');

  // Generate alternative scenarios
  const scenarios = {
    current: currentPrediction,
    optimistic: {
      ...currentPrediction,
      predictions: currentPrediction.predictions.map((p) => ({
        ...p,
        estimatedDaysRemaining: Math.round(p.estimatedDaysRemaining * 0.7),
        probability: Math.min(0.95, p.probability + 0.15),
        predictedCompletionDate: p.predictedCompletionDate - Math.round(p.estimatedDaysRemaining * 0.3 * 24 * 60 * 60 * 1000),
      })),
      overallPrediction: {
        ...currentPrediction.overallPrediction,
        allStagesCompletion: currentPrediction.overallPrediction.allStagesCompletion - Math.round(currentPrediction.overallPrediction.allStagesCompletion * 0.2 * 24 * 60 * 60 * 1000),
      },
    },
    pessimistic: {
      ...currentPrediction,
      predictions: currentPrediction.predictions.map((p) => ({
        ...p,
        estimatedDaysRemaining: Math.round(p.estimatedDaysRemaining * 1.5),
        probability: Math.max(0.3, p.probability - 0.2),
        predictedCompletionDate: p.predictedCompletionDate + Math.round(p.estimatedDaysRemaining * 0.5 * 24 * 60 * 60 * 1000),
      })),
      overallPrediction: {
        ...currentPrediction.overallPrediction,
        allStagesCompletion: currentPrediction.overallPrediction.allStagesCompletion + Math.round(currentPrediction.overallPrediction.allStagesCompletion * 0.3 * 24 * 60 * 60 * 1000),
      },
    },
  };

  const currentScenario = scenarios[selectedScenario];
  const completionDate = new Date(currentScenario.overallPrediction.allStagesCompletion);

  return (
    <div className="scenario-comparison">
      <h3>What-If Scenarios</h3>
      <p className="scenarios-description">
        See how different learning paces affect your completion timeline
      </p>

      {/* Scenario Selector */}
      <div className="scenario-selector">
        <button
          className={`scenario-btn ${selectedScenario === 'optimistic' ? 'optimistic' : ''}`}
          onClick={() => setSelectedScenario('optimistic')}
        >
          <i className="fa fa-rocket" />
          Optimistic
        </button>
        <button
          className={`scenario-btn ${selectedScenario === 'current' ? 'current' : ''}`}
          onClick={() => setSelectedScenario('current')}
        >
          <i className="fa fa-chart-line" />
          Current Pace
        </button>
        <button
          className={`scenario-btn ${selectedScenario === 'pessimistic' ? 'pessimistic' : ''}`}
          onClick={() => setSelectedScenario('pessimistic')}
        >
          <i className="fa fa-snail" />
          Conservative
        </button>
      </div>

      {/* Scenario Results */}
      <div className="scenario-results">
        <div className="result-completion">
          <span>Completion Date</span>
          <span className="result-date">{completionDate.toLocaleDateString()}</span>
        </div>
        <div className="result-confidence">
          <span>AI Confidence</span>
          <span className="result-value">{Math.round(currentScenario.confidence * 100)}%</span>
        </div>
      </div>

      {/* Stage predictions for selected scenario */}
      <div className="scenario-stages">
        {currentScenario.predictions.map((pred) => {
          const stage = LEARNING_STAGES[pred.stageId];
          return (
            <div key={pred.stageId} className="scenario-stage-item">
              <div className="stage-mini-icon" style={{ backgroundColor: stage.color }}>
                <i className={`fa ${stage.icon}`} />
              </div>
              <span className="stage-mini-name">{stage.name}</span>
              <span className="stage-mini-date">
                {new Date(pred.predictedCompletionDate).toLocaleDateString()}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// Target Adjustment Component
// ============================================================================

interface TargetAdjustmentProps {
  stageId: LearningStageId;
  currentTarget: number;
  onAdjust: (targetDate: number) => void;
}

const TargetAdjustment: React.FC<TargetAdjustmentProps> = ({ stageId, currentTarget, onAdjust }) => {
  const [sliderValue, setSliderValue] = React.useState(30); // days from now

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const days = parseInt(e.target.value);
    setSliderValue(days);
    const targetDate = Date.now() + days * 24 * 60 * 60 * 1000;
    onAdjust(targetDate);
  };

  const targetDate = new Date(Date.now() + sliderValue * 24 * 60 * 60 * 1000);

  return (
    <div className="target-adjustment">
      <h3>Set Target Date</h3>
      <p>Adjust your target completion date for this stage</p>

      <div className="target-slider-container">
        <div className="target-display">
          <span className="target-label">Target Date:</span>
          <span className="target-date">{targetDate.toLocaleDateString()}</span>
        </div>

        <input
          type="range"
          min={7}
          max={180}
          value={sliderValue}
          onChange={handleSliderChange}
          className="target-slider"
        />

        <div className="slider-labels">
          <span>1 week</span>
          <span>6 months</span>
        </div>
      </div>

      <button className="save-target-btn">Save Target</button>
    </div>
  );
};

// ============================================================================
// Main Progress Prediction Component
// ============================================================================

export const ProgressPredictionView: React.FC<ProgressPredictionProps> = ({
  prediction,
  onAdjustTarget,
}) => {
  const [selectedStage, setSelectedStage] = React.useState<LearningStageId | null>(null);
  const [showTargetAdjustment, setShowTargetAdjustment] = React.useState(false);

  return (
    <div className="progress-prediction-view">
      {/* Header */}
      <div className="prediction-header">
        <div className="header-left">
          <h2>Progress Predictions</h2>
          <p>AI-powered forecasts for your learning journey</p>
        </div>
        <div className="header-actions">
          <div className="confidence-badge">
            <i className="fa fa-brain" />
            <span>{Math.round(prediction.confidence * 100)}% confidence</span>
          </div>
          <span className="model-version">Model v{prediction.modelVersion}</span>
        </div>
      </div>

      {/* Overall Prediction */}
      <div className="prediction-overview">
        <OverallPredictionCard prediction={prediction.overallPrediction} />

        {/* Key Insights */}
        <div className="prediction-insights">
          <h3>Key Insights</h3>
          <div className="insights-list">
            <div className="insight-item">
              <i className="fa fa-lightbulb" style={{ color: '#f59e0b' }} />
              <span>
                At your current pace, you'll reach <strong>Level {prediction.overallPrediction.projectedLevel}</strong> by completion
              </span>
            </div>
            <div className="insight-item">
              <i className="fa fa-fire" style={{ color: '#ef4444' }} />
              <span>
                Maintaining a consistent streak can reduce your completion time by up to <strong>30%</strong>
              </span>
            </div>
            <div className="insight-item">
              <i className="fa fa-chart-line" style={{ color: '#22c55e' }} />
              <span>
                Focus on <strong>Cognitive Mill</strong> modules to unlock advanced content faster
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Stage Predictions */}
      <div className="stage-predictions">
        <h3>Stage-by-Stage Predictions</h3>
        <div className="predictions-grid">
          {prediction.predictions.map((pred) => (
            <StagePredictionCard
              key={pred.stageId}
              stageId={pred.stageId}
              prediction={pred}
              onClick={() => {
                setSelectedStage(pred.stageId);
                setShowTargetAdjustment(true);
              }}
            />
          ))}
        </div>
      </div>

      {/* Prediction Factors */}
      {prediction.predictions.length > 0 && (
        <PredictionFactors factors={prediction.predictions[0].factors} />
      )}

      {/* Scenario Comparison */}
      <ScenarioComparison currentPrediction={prediction} />

      {/* Target Adjustment Modal */}
      {showTargetAdjustment && selectedStage && (
        <div className="target-adjustment-modal" onClick={() => setShowTargetAdjustment(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Adjust Target</h3>
              <button
                className="modal-close"
                onClick={() => setShowTargetAdjustment(false)}
              >
                <i className="fa fa-times" />
              </button>
            </div>
            <TargetAdjustment
              stageId={selectedStage}
              currentTarget={prediction.predictions.find((p) => p.stageId === selectedStage)?.predictedCompletionDate || 0}
              onAdjust={(targetDate) => onAdjustTarget?.(selectedStage, targetDate)}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default ProgressPredictionView;
