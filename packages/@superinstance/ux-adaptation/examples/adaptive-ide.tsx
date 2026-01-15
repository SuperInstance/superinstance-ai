/**
 * Complete example: Adaptive IDE for Game Development
 *
 * This example demonstrates a full-featured IDE that adapts to:
 * - Current task (coding, debugging, playing, testing)
 * - User skill level
 * - Flow state
 * - Frustration level
 * - Energy level
 * - Collaboration state
 */

import React, { useEffect, useState } from 'react';
import {
  createAdaptationEngine,
  setUXAdaptationEngine,
  useUXAdaptation,
  useBehaviorTracker,
  AdaptiveContainer,
  AdaptiveLayout,
  type BehaviorContext
} from '@superinstance/ux-adaptation';

// Initialize the engine
const engine = createAdaptationEngine({
  enableLearning: true,
  enablePredictions: true,
  adaptationSensitivity: 0.7,
  minConfidenceThreshold: 0.6
});
setUXAdaptationEngine(engine);

// ========================================================================
// Main IDE Component
// ========================================================================

export function AdaptiveIDE() {
  const {
    currentContext,
    activeAdaptations,
    trackBehavior,
    acceptAdaptation,
    rejectAdaptation
  } = useUXAdaptation({
    enabled: true,
    onContextChange: (context) => {
      console.log('Context changed:', context);
    },
    onAdaptation: (adaptation) => {
      console.log('Adaptation applied:', adaptation);
    }
  });

  const { startTracking } = useBehaviorTracker();

  useEffect(() => {
    startTracking();
  }, []);

  return (
    <div className="adaptive-ide">
      <IDEHeader context={currentContext} />
      <AdaptiveLayout
        currentTask={currentContext.task}
        currentSkillLevel={currentContext.skillLevel}
        regions={[
          {
            id: 'editor',
            component: <CodeEditor />,
            priority: 1,
            tasks: ['coding', 'debugging', 'refactoring', 'documenting']
          },
          {
            id: 'game-preview',
            component: <GamePreview />,
            priority: 2,
            tasks: ['playing', 'testing']
          },
          {
            id: 'terminal',
            component: <Terminal />,
            priority: 3,
            tasks: ['coding', 'debugging', 'deploying']
          },
          {
            id: 'debugger',
            component: <Debugger />,
            priority: 4,
            tasks: ['debugging']
          },
          {
            id: 'inspector',
            component: <Inspector />,
            priority: 5,
            tasks: ['debugging', 'testing']
          },
          {
            id: 'documentation',
            component: <Documentation />,
            priority: 6,
            tasks: ['learning', 'documenting']
          },
          {
            id: 'collaboration',
            component: <CollaborationPanel />,
            priority: 7,
            skills: ['intermediate', 'advanced']
          }
        ]}
      />
      <AdaptationBanner
        adaptations={activeAdaptations}
        onAccept={acceptAdaptation}
        onReject={rejectAdaptation}
      />
      <ContextIndicator context={currentContext} />
    </div>
  );
}

// ========================================================================
// IDE Components
// ========================================================================

function IDEHeader({ context }: { context: BehaviorContext }) {
  return (
    <header className="ide-header">
      <h1>SuperInstance Game IDE</h1>
      <div className="context-info">
        <span>Task: {context.task || 'Unknown'}</span>
        <span>Skill: {context.skillLevel || 'Unknown'}</span>
        <span>Flow: {context.flowState || 'Unknown'}</span>
      </div>
    </header>
  );
}

function CodeEditor() {
  const { currentContext } = useUXAdaptation();

  // Adapt to skill level
  const showHints = currentContext.skillLevel === 'beginner';
  const showAdvanced = currentContext.skillLevel === 'expert' || currentContext.skillLevel === 'advanced';

  return (
    <AdaptiveContainer id="code-editor" className="code-editor">
      <div className="editor-toolbar">
        <button>Save</button>
        <button>Format</button>
        {showAdvanced && <button>Refactor</button>}
        {showHints && <button>Get Help</button>}
      </div>
      <div className="editor-content">
        {/* Editor implementation */}
      </div>
      {showHints && (
        <div className="editor-hints">
          <p>Tip: Press Ctrl+Space for autocomplete</p>
        </div>
      )}
    </AdaptiveContainer>
  );
}

function GamePreview() {
  return (
    <AdaptiveContainer
      id="game-preview"
      className="game-preview"
      onAdaptation={(changes) => {
        console.log('Game preview adapted:', changes);
      }}
    >
      <div className="game-toolbar">
        <button>Play</button>
        <button>Pause</button>
        <button>Stop</button>
      </div>
      <div className="game-canvas">
        {/* Game preview implementation */}
      </div>
    </AdaptiveContainer>
  );
}

function Terminal() {
  return (
    <AdaptiveContainer id="terminal" className="terminal">
      <div className="terminal-output">
        <div>$ npm run dev</div>
        <div>Server running on port 3000</div>
      </div>
      <div className="terminal-input">
        <span>$ </span>
        <input type="text" placeholder="Enter command..." />
      </div>
    </AdaptiveContainer>
  );
}

function Debugger() {
  return (
    <AdaptiveContainer id="debugger" className="debugger">
      <div className="debugger-controls">
        <button>Step Over</button>
        <button>Step Into</button>
        <button>Continue</button>
      </div>
      <div className="debugger-vars">
        <h3>Variables</h3>
        <div>playerHealth = 100</div>
        <div>enemyCount = 5</div>
      </div>
    </AdaptiveContainer>
  );
}

function Inspector() {
  return (
    <AdaptiveContainer id="inspector" className="inspector">
      <h3>Inspector</h3>
      <div className="inspector-tree">
        {/* Scene tree */}
      </div>
    </AdaptiveContainer>
  );
}

function Documentation() {
  return (
    <AdaptiveContainer id="documentation" className="documentation">
      <h3>Documentation</h3>
      <div className="docs-content">
        {/* Documentation content */}
      </div>
    </AdaptiveContainer>
  );
}

function CollaborationPanel() {
  return (
    <AdaptiveContainer id="collaboration" className="collaboration">
      <h3>Collaboration</h3>
      <div className="collab-users">
        <div>Active users: 3</div>
      </div>
    </AdaptiveContainer>
  );
}

// ========================================================================
// UI Helpers
// ========================================================================

function AdaptationBanner({
  adaptations,
  onAccept,
  onReject
}: {
  adaptations: any[];
  onAccept: (id: string) => void;
  onReject: (id: string) => void;
}) {
  if (adaptations.length === 0) return null;

  return (
    <div className="adaptation-banner">
      <p>Interface adapted based on your behavior:</p>
      <ul>
        {adaptations.map(adaptation => (
          <li key={adaptation.id}>
            {adaptation.reason.description}
            <button onClick={() => onAccept(adaptation.id)}>Keep</button>
            <button onClick={() => onReject(adaptation.id)}>Revert</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ContextIndicator({ context }: { context: BehaviorContext }) {
  const indicators = [];

  if (context.flowState === 'deep_focus') {
    indicators.push(<span key="flow" className="indicator flow">🎯 Deep Focus</span>);
  }

  if (context.frustrationLevel === 'high' || context.frustrationLevel === 'critical') {
    indicators.push(<span key="frustration" className="indicator frustration">😤 Frustrated</span>);
  }

  if (context.energyLevel === 'low' || context.energyLevel === 'exhausted') {
    indicators.push(<span key="energy" className="indicator energy">😴 Low Energy</span>);
  }

  if (indicators.length === 0) return null;

  return (
    <div className="context-indicators">
      {indicators}
    </div>
  );
}

// ========================================================================
// Usage Example
// ========================================================================

// Example of manual behavior tracking
function ManualTrackingExample() {
  useEffect(() => {
    // Track when user starts coding
    const handleEditorFocus = () => {
      engine.trackBehavior({
        type: 'feature_use',
        data: { feature: 'editor' },
        context: { task: 'coding' }
      });
    };

    // Track when user saves
    const handleSave = () => {
      engine.trackBehavior({
        type: 'command',
        data: { command: 'save', args: { file: 'game.ts' } },
        context: { task: 'coding' }
      });
    };

    // Track when user encounters error
    const handleError = (error: Error) => {
      engine.trackBehavior({
        type: 'error',
        data: {
          errorType: error.name,
          errorMessage: error.message
        },
        context: { task: 'debugging' }
      });
    };

    // Set up event listeners
    document.addEventListener('editor-focus', handleEditorFocus);
    document.addEventListener('save', handleSave);
    window.addEventListener('error', (e) => handleError(e.error));

    return () => {
      document.removeEventListener('editor-focus', handleEditorFocus);
      document.removeEventListener('save', handleSave);
      window.removeEventListener('error', (e) => handleError(e.error));
    };
  }, []);

  return null;
}

// Example of context-specific behavior
function ContextSpecificBehavior() {
  const { currentContext } = useUXAdaptation();

  useEffect(() => {
    switch (currentContext.task) {
      case 'coding':
        console.log('User is coding - optimize for code editing');
        break;

      case 'debugging':
        console.log('User is debugging - surface debugging tools');
        break;

      case 'playing':
        console.log('User is playing - maximize game view');
        break;

      case 'testing':
        console.log('User is testing - show test results');
        break;
    }
  }, [currentContext.task]);

  useEffect(() => {
    if (currentContext.frustrationLevel === 'high') {
      console.log('User frustrated - offer help');
    }
  }, [currentContext.frustrationLevel]);

  useEffect(() => {
    if (currentContext.flowState === 'deep_focus') {
      console.log('User in deep focus - minimize interruptions');
    }
  }, [currentContext.flowState]);

  return null;
}

export default AdaptiveIDE;
