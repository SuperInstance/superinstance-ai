/**
 * Progressive Discovery System - Guide users from novice to expert
 *
 * This system implements the "Guided Discovery" principle:
 * - Gentle tutorials when needed
 * - Progressive complexity
 * - Celebrate every success
 * - Build confidence gradually
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, FlaskConical, Target, Lightbulb, ArrowRight, CheckCircle, Circle, X } from 'lucide-react';
import type { DiscoveryPath, DiscoveryStage, CreatorPersona } from '../core/types';

// ============================================================================
// PROGRESSIVE DISCOVERY COMPONENT
// ============================================================================

export interface ProgressiveDiscoveryProps {
  currentPersona: CreatorPersona;
  activePaths: DiscoveryPath[];
  availablePaths: DiscoveryPath[];
  onStartPath: (pathId: string) => void;
  onCompleteStage: (pathId: string, stageId: string) => void;
  onDismiss: () => void;
}

export const ProgressiveDiscovery: React.FC<ProgressiveDiscoveryProps> = ({
  currentPersona,
  activePaths,
  availablePaths,
  onStartPath,
  onCompleteStage,
  onDismiss,
}) => {
  const [selectedPath, setSelectedPath] = useState<DiscoveryPath | null>(null);
  const [currentStage, setCurrentStage] = useState<DiscoveryStage | null>(null);

  // Auto-select first available path if none active
  useEffect(() => {
    if (activePaths.length === 0 && availablePaths.length > 0 && !selectedPath) {
      setSelectedPath(availablePaths[0]);
    }
  }, [activePaths, availablePaths, selectedPath]);

  return (
    <motion.div
      initial={{ opacity: 0, x: 300 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 300 }}
      className="fixed right-0 top-0 bottom-0 w-[480px] bg-white shadow-2xl z-40 overflow-hidden flex flex-col"
    >
      {/* Header */}
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold text-gray-900">Discovery Paths</h2>
          <button
            onClick={onDismiss}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="px-3 py-1 bg-indigo-100 text-indigo-700 rounded-full text-sm font-semibold">
            {currentPersona}
          </div>
          <div className="text-sm text-gray-600">
            {activePaths.length} active path{activePaths.length !== 1 ? 's' : ''}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {currentStage ? (
          <StageContent
            stage={currentStage}
            path={selectedPath!}
            onComplete={() => {
              onCompleteStage(selectedPath!.id, currentStage.id);
              setCurrentStage(null);
            }}
            onBack={() => setCurrentStage(null)}
          />
        ) : selectedPath ? (
          <PathContent
            path={selectedPath}
            isActive={activePaths.some(p => p.id === selectedPath.id)}
            onStart={() => onStartPath(selectedPath.id)}
            onSelectStage={setCurrentStage}
          />
        ) : (
          <PathList
            paths={availablePaths}
            onSelectPath={setSelectedPath}
          />
        )}
      </div>
    </motion.div>
  );
};

// ============================================================================
// PATH LIST
// ============================================================================

interface PathListProps {
  paths: DiscoveryPath[];
  onSelectPath: (path: DiscoveryPath) => void;
}

const PathList: React.FC<PathListProps> = ({ paths, onSelectPath }) => {
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">Choose Your Path</h3>

      {paths.map((path, index) => (
        <motion.button
          key={path.id}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: index * 0.1 }}
          onClick={() => onSelectPath(path)}
          className="w-full text-left p-4 bg-gray-50 hover:bg-indigo-50 rounded-xl border-2 border-gray-200 hover:border-indigo-300 transition-all"
        >
          <h4 className="font-bold text-gray-900 mb-1">{path.name}</h4>
          <p className="text-sm text-gray-600 mb-2">{path.description}</p>

          <div className="flex items-center gap-4 text-xs text-gray-500">
            <span className="flex items-center gap-1">
              <BookOpen className="w-3 h-3" />
              {path.stages.length} stages
            </span>
            <span className="px-2 py-1 bg-gray-200 rounded-full">
              {path.forPersona}
            </span>
          </div>
        </motion.button>
      ))}
    </div>
  );
};

// ============================================================================
// PATH CONTENT
// ============================================================================

interface PathContentProps {
  path: DiscoveryPath;
  isActive: boolean;
  onStart: () => void;
  onSelectStage: (stage: DiscoveryStage) => void;
}

const PathContent: React.FC<PathContentProps> = ({
  path,
  isActive,
  onStart,
  onSelectStage,
}) => {
  const completedStages = path.stages.filter(s => s.isCompleted).length;
  const totalStages = path.stages.length;
  const progress = (completedStages / totalStages) * 100;

  return (
    <div className="space-y-6">
      {/* Back Button */}
      <button
        onClick={() => window.location.reload()}
        className="text-sm text-gray-600 hover:text-gray-900 flex items-center gap-2"
      >
        <ArrowRight className="w-4 h-4 rotate-180" />
        Back to paths
      </button>

      {/* Path Header */}
      <div>
        <h3 className="text-2xl font-bold text-gray-900 mb-2">{path.name}</h3>
        <p className="text-gray-600 mb-4">{path.description}</p>

        {!isActive && (
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={onStart}
            className="w-full py-3 bg-gradient-to-r from-indigo-500 to-purple-500 text-white font-semibold rounded-xl hover:from-indigo-600 hover:to-purple-600 transition-all"
          >
            Start This Path
          </motion.button>
        )}
      </div>

      {/* Progress Bar */}
      {isActive && (
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: '100%' }}
          className="space-y-2"
        >
          <div className="flex justify-between text-sm text-gray-600">
            <span>Progress</span>
            <span>{completedStages} of {totalStages} stages</span>
          </div>
          <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.5 }}
              className="h-full bg-gradient-to-r from-indigo-500 to-purple-500"
            />
          </div>
        </motion.div>
      )}

      {/* Stages List */}
      <div className="space-y-3">
        <h4 className="font-semibold text-gray-900">Stages</h4>

        {path.stages.map((stage, index) => {
          const isLocked = !isActive && index > 0;
          const isCompleted = stage.isCompleted;
          const isCurrent = isActive && !isCompleted && (index === 0 || path.stages[index - 1].isCompleted);

          return (
            <motion.button
              key={stage.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
              onClick={() => !isLocked && onSelectStage(stage)}
              disabled={isLocked}
              className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                isLocked
                  ? 'bg-gray-50 border-gray-200 opacity-50 cursor-not-allowed'
                  : isCompleted
                  ? 'bg-green-50 border-green-200 hover:border-green-300'
                  : isCurrent
                  ? 'bg-indigo-50 border-indigo-300 hover:border-indigo-400'
                  : 'bg-gray-50 border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="mt-1">
                  {isLocked ? (
                    <Circle className="w-5 h-5 text-gray-400" />
                  ) : isCompleted ? (
                    <CheckCircle className="w-5 h-5 text-green-500" />
                  ) : (
                    <Circle className="w-5 h-5 text-indigo-500" />
                  )}
                </div>

                <div className="flex-1">
                  <h5 className={`font-semibold ${isLocked ? 'text-gray-400' : 'text-gray-900'}`}>
                    {stage.name}
                  </h5>
                  <p className="text-sm text-gray-600 mt-1">{stage.description}</p>

                  <div className="flex items-center gap-2 mt-2">
                    {stage.discoveryMethod === 'tutorial' && (
                      <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs">
                        <BookOpen className="w-3 h-3 inline mr-1" />
                        Tutorial
                      </span>
                    )}
                    {stage.discoveryMethod === 'experiment' && (
                      <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded text-xs">
                        <FlaskConical className="w-3 h-3 inline mr-1" />
                        Experiment
                      </span>
                    )}
                    {stage.discoveryMethod === 'guided' && (
                      <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs">
                        <Lightbulb className="w-3 h-3 inline mr-1" />
                        Guided
                      </span>
                    )}
                    {stage.discoveryMethod === 'challenge' && (
                      <span className="px-2 py-1 bg-orange-100 text-orange-700 rounded text-xs">
                        <Target className="w-3 h-3 inline mr-1" />
                        Challenge
                      </span>
                    )}
                  </div>
                </div>

                {isCurrent && (
                  <ArrowRight className="w-5 h-5 text-indigo-500" />
                )}
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// STAGE CONTENT
// ============================================================================

interface StageContentProps {
  stage: DiscoveryStage;
  path: DiscoveryPath;
  onComplete: () => void;
  onBack: () => void;
}

const StageContent: React.FC<StageContentProps> = ({ stage, path, onComplete, onBack }) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [isComplete, setIsComplete] = useState(false);

  if (stage.content.tutorial) {
    return (
      <TutorialStage
        stage={stage}
        tutorial={stage.content.tutorial}
        currentStep={currentStep}
        onNextStep={() => setCurrentStep(s => s + 1)}
        onComplete={() => {
          setIsComplete(true);
          onComplete();
        }}
        onBack={onBack}
      />
    );
  }

  if (stage.content.experiment) {
    return (
      <ExperimentStage
        stage={stage}
        experiment={stage.content.experiment}
        onComplete={onComplete}
        onBack={onBack}
      />
    );
  }

  if (stage.content.challenge) {
    return (
      <ChallengeStage
        stage={stage}
        challenge={stage.content.challenge}
        onComplete={onComplete}
        onBack={onBack}
      />
    );
  }

  return null;
};

// ============================================================================
// TUTORIAL STAGE
// ============================================================================

interface TutorialStageProps {
  stage: DiscoveryStage;
  tutorial: any;
  currentStep: number;
  onNextStep: () => void;
  onComplete: () => void;
  onBack: () => void;
}

const TutorialStage: React.FC<TutorialStageProps> = ({
  stage,
  tutorial,
  currentStep,
  onNextStep,
  onComplete,
  onBack,
}) => {
  const step = tutorial.steps[currentStep];
  const isLastStep = currentStep === tutorial.steps.length - 1;

  return (
    <div className="space-y-6">
      {/* Back Button */}
      <button
        onClick={onBack}
        className="text-sm text-gray-600 hover:text-gray-900 flex items-center gap-2"
      >
        <ArrowRight className="w-4 h-4 rotate-180" />
        Back to path
      </button>

      {/* Progress */}
      <div className="flex items-center gap-2">
        {tutorial.steps.map((_, i) => (
          <div
            key={i}
            className={`flex-1 h-1 rounded-full ${
              i <= currentStep ? 'bg-indigo-500' : 'bg-gray-200'
            }`}
          />
        ))}
      </div>

      {/* Step Content */}
      <motion.div
        key={currentStep}
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        className="bg-indigo-50 rounded-xl p-6 border-2 border-indigo-200"
      >
        <h4 className="text-xl font-bold text-gray-900 mb-2">
          Step {currentStep + 1}: {step.title}
        </h4>
        <p className="text-gray-700 mb-4">{step.instruction}</p>

        {step.voicePrompt && (
          <div className="bg-white rounded-lg p-4 mb-4 border border-indigo-200">
            <div className="flex items-center gap-2 text-indigo-700 font-semibold mb-2">
              <span className="w-2 h-2 bg-indigo-500 rounded-full animate-pulse" />
              Voice Guided
            </div>
            <p className="text-sm text-gray-600 italic">"{step.voicePrompt}"</p>
          </div>
        )}

        {step.visualHint && (
          <div className="bg-white rounded-lg p-4 border border-indigo-200">
            <div className="text-sm text-gray-500 mb-2">Hint:</div>
            <div className="text-gray-700">{step.visualHint}</div>
          </div>
        )}
      </motion.div>

      {/* Actions */}
      <div className="flex gap-3">
        {currentStep > 0 && (
          <button
            onClick={() => onNextStep()}
            className="flex-1 py-3 bg-gray-200 text-gray-700 font-semibold rounded-xl hover:bg-gray-300 transition-colors"
          >
            Previous
          </button>
        )}

        <button
          onClick={isLastStep ? onComplete : onNextStep}
          className="flex-1 py-3 bg-gradient-to-r from-indigo-500 to-purple-500 text-white font-semibold rounded-xl hover:from-indigo-600 hover:to-purple-600 transition-all"
        >
          {isLastStep ? 'Complete Stage' : 'Next Step'}
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// EXPERIMENT STAGE
// ============================================================================

interface ExperimentStageProps {
  stage: DiscoveryStage;
  experiment: any;
  onComplete: () => void;
  onBack: () => void;
}

const ExperimentStage: React.FC<ExperimentStageProps> = ({
  stage,
  experiment,
  onComplete,
  onBack,
}) => {
  const [hasExperimented, setHasExperimented] = useState(false);

  return (
    <div className="space-y-6">
      <button
        onClick={onBack}
        className="text-sm text-gray-600 hover:text-gray-900 flex items-center gap-2"
      >
        <ArrowRight className="w-4 h-4 rotate-180" />
        Back to path
      </button>

      <div className="bg-purple-50 rounded-xl p-6 border-2 border-purple-200">
        <div className="flex items-center gap-2 mb-4">
          <FlaskConical className="w-6 h-6 text-purple-600" />
          <h4 className="text-xl font-bold text-gray-900">Experiment Time!</h4>
        </div>

        <p className="text-gray-700 mb-4">{experiment.prompt}</p>

        <div className="bg-white rounded-lg p-4 mb-4 border border-purple-200">
          <div className="text-sm text-gray-500 mb-2">Guidance:</div>
          <div className="text-gray-700">{experiment.guidance}</div>
        </div>

        {experiment.safeFailureGuarantee && (
          <div className="flex items-center gap-2 text-sm text-green-700 mb-2">
            <CheckCircle className="w-4 h-4" />
            Safe to experiment - you can always undo
          </div>
        )}

        <div className="mb-4">
          <div className="text-sm text-gray-500 mb-2">Example outcomes:</div>
          <div className="flex flex-wrap gap-2">
            {experiment.exampleOutcomes.map((outcome: string, i: number) => (
              <span
                key={i}
                className="px-3 py-1 bg-white rounded-full text-sm text-gray-700 border border-purple-200"
              >
                {outcome}
              </span>
            ))}
          </div>
        </div>
      </div>

      <button
        onClick={() => {
          setHasExperimented(true);
          setTimeout(onComplete, 500);
        }}
        disabled={!hasExperimented}
        className="w-full py-3 bg-gradient-to-r from-purple-500 to-pink-500 text-white font-semibold rounded-xl hover:from-purple-600 hover:to-pink-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
      >
        I've Experimented!
      </button>
    </div>
  );
};

// ============================================================================
// CHALLENGE STAGE
// ============================================================================

interface ChallengeStageProps {
  stage: DiscoveryStage;
  challenge: any;
  onComplete: () => void;
  onBack: () => void;
}

const ChallengeStage: React.FC<ChallengeStageProps> = ({
  stage,
  challenge,
  onComplete,
  onBack,
}) => {
  const [showHint, setShowHint] = useState(false);
  const [hintIndex, setHintIndex] = useState(0);

  return (
    <div className="space-y-6">
      <button
        onClick={onBack}
        className="text-sm text-gray-600 hover:text-gray-900 flex items-center gap-2"
      >
        <ArrowRight className="w-4 h-4 rotate-180" />
        Back to path
      </button>

      <div className="bg-orange-50 rounded-xl p-6 border-2 border-orange-200">
        <div className="flex items-center gap-2 mb-4">
          <Target className="w-6 h-6 text-orange-600" />
          <h4 className="text-xl font-bold text-gray-900">{challenge.title}</h4>
        </div>

        <p className="text-gray-700 mb-4">{challenge.description}</p>

        <div className="mb-4">
          <div className="text-sm text-gray-500 mb-2">Constraints:</div>
          <ul className="space-y-1">
            {challenge.constraints.map((constraint: string, i: number) => (
              <li key={i} className="text-sm text-gray-700 flex items-start gap-2">
                <span className="text-orange-500">•</span>
                {constraint}
              </li>
            ))}
          </ul>
        </div>

        <div className="mb-4">
          <div className="text-sm text-gray-500 mb-2">Success Criteria:</div>
          <ul className="space-y-1">
            {challenge.successCriteria.map((criteria: string, i: number) => (
              <li key={i} className="text-sm text-gray-700 flex items-start gap-2">
                <span className="text-green-500">✓</span>
                {criteria}
              </li>
            ))}
          </ul>
        </div>

        {showHint && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-lg p-4 border border-orange-200"
          >
            <div className="text-sm text-gray-500 mb-2">Hint {hintIndex + 1}:</div>
            <div className="text-gray-700">{challenge.hints[hintIndex]}</div>
            {hintIndex < challenge.hints.length - 1 && (
              <button
                onClick={() => setHintIndex(hintIndex + 1)}
                className="mt-2 text-sm text-orange-600 hover:text-orange-700"
              >
                Next hint →
              </button>
            )}
          </motion.div>
        )}
      </div>

      <div className="flex gap-3">
        <button
          onClick={() => setShowHint(!showHint)}
          className="flex-1 py-3 bg-gray-200 text-gray-700 font-semibold rounded-xl hover:bg-gray-300 transition-colors"
        >
          {showHint ? 'Hide Hint' : 'Show Hint'}
        </button>

        <button
          onClick={onComplete}
          className="flex-1 py-3 bg-gradient-to-r from-orange-500 to-red-500 text-white font-semibold rounded-xl hover:from-orange-600 hover:to-red-600 transition-all"
        >
          Complete Challenge
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// PROGRESSIVE DISCOVERY HOOK
// ============================================================================

export const useProgressiveDiscovery = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedPath, setSelectedPath] = useState<DiscoveryPath | null>(null);
  const [selectedStage, setSelectedStage] = useState<DiscoveryStage | null>(null);

  const open = () => setIsOpen(true);
  const close = () => {
    setIsOpen(false);
    setSelectedPath(null);
    setSelectedStage(null);
  };

  const startPath = (path: DiscoveryPath) => {
    setSelectedPath(path);
    setSelectedStage(path.stages[0]);
  };

  return {
    isOpen,
    selectedPath,
    selectedStage,
    open,
    close,
    startPath,
  };
};
