/**
 * SuperInstance.AI - Ultimate Vibe-Coding Experience
 *
 * Main integration component that combines all vibe-coding features:
 * - Voice-to-Code with real-time streaming
 * - Magical particle effects
 * - Sound and haptic feedback
 * - Visual diff panel
 * - Collaborative multi-agent sessions
 *
 * @module VibeCodingExperience
 */

import * as React from 'react';
import { VoiceToCodeExperience, VoiceCommand } from './components/VoiceToCodeExperience';
import { MagicalDiffPanel, MagicalDiff } from './components/MagicalDiffPanel';
import { CollaborativeVibeCoding } from './components/CollaborativeVibeCoding';
import { particleSystem, celebrations, soundEffects } from '@superinstance/juice';

// ============================================================================
// Types
// ============================================================================

export interface VibeCodingSession {
  id: string;
  startedAt: number;
  commands: VoiceCommand[];
  diffs: MagicalDiff[];
  collaborators: string[];
}

export interface VibeCodingExperienceProps {
  sessionId?: string;
  userId?: string;
  enableVoice?: boolean;
  enableCollaboration?: boolean;
  enableParticles?: boolean;
  enableSound?: boolean;
  enableHaptics?: boolean;
  onSessionComplete?: (session: VibeCodingSession) => void;
}

export type ExperienceMode = 'voice' | 'collaborative' | 'review' | 'split';

// ============================================================================
// Main Vibe-Coding Experience Component
// ============================================================================

export const VibeCodingExperience: React.FC<VibeCodingExperienceProps> = ({
  sessionId = `session-${Date.now()}`,
  userId = 'user-current',
  enableVoice = true,
  enableCollaboration = true,
  enableParticles = true,
  enableSound = true,
  enableHaptics = true,
  onSessionComplete,
}) => {
  // Session state
  const [session, setSession] = React.useState<VibeCodingSession>({
    id: sessionId,
    startedAt: Date.now(),
    commands: [],
    diffs: [],
    collaborators: [],
  });

  // UI state
  const [mode, setMode] = React.useState<ExperienceMode>('split');
  const [showCelebration, setShowCelebration] = React.useState(false);

  // Voice state
  const [currentCommand, setCurrentCommand] = React.useState<VoiceCommand | null>(null);
  const [generatedCode, setGeneratedCode] = React.useState('');
  const [generatedFilePath, setGeneratedFilePath] = React.useState('');

  // Diff state
  const [pendingDiffs, setPendingDiffs] = React.useState<MagicalDiff[]>([]);

  // Canvas ref
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  // ============================================================================
  // Initialize Canvas
  // ============================================================================

  React.useEffect(() => {
    if (!enableParticles || !canvasRef.current) return;

    const canvas = canvasRef.current;
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;

    // Add canvas ID for particle system
    canvas.id = 'vibe-coding-main-canvas';

    const handleResize = () => {
      if (canvasRef.current) {
        canvasRef.current.width = canvasRef.current.offsetWidth;
        canvasRef.current.height = canvasRef.current.offsetHeight;
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [enableParticles]);

  // ============================================================================
  // Handle Voice Commands
  // ============================================================================

  const handleCommandRecognized = React.useCallback((command: VoiceCommand) => {
    console.log('🎤 Command recognized:', command);

    setCurrentCommand(command);
    setSession(prev => ({
      ...prev,
      commands: [...prev.commands, command],
    }));

    // Trigger particle burst
    if (enableParticles && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      particleSystem.burst('vibe-coding-main-canvas', {
        x: rect.width / 2,
        y: rect.height / 2,
      } as any, {
        count: 30,
        colors: ['#4ECDC4', '#45B7D1', '#FFD700'],
        size: { min: 3, max: 6 },
        speed: { min: 2, max: 4 },
        lifetime: 1200,
        gravity: 0.1,
        spread: Math.PI * 2,
      });
    }

    // Play sound
    if (enableSound) {
      soundEffects.play({ type: 'magic' });
    }
  }, [enableParticles, enableSound]);

  // ============================================================================
  // Handle Code Generation
  // ============================================================================

  const handleCodeGenerated = React.useCallback((code: string, filePath: string) => {
    console.log('✨ Code generated:', { filePath, length: code.length });

    setGeneratedCode(code);
    setGeneratedFilePath(filePath);

    // Create a diff for the generated code
    const newDiff: MagicalDiff = {
      id: `diff-${Date.now()}`,
      path: filePath,
      operation: 'create',
      newContent: code,
      hunks: [{
        oldStart: 1,
        oldLines: 0,
        newStart: 1,
        newLines: code.split('\n').length,
        lines: code.split('\n').map((line, i) => ({
          type: 'addition' as const,
          newNumber: i + 1,
          content: line,
        })),
      }],
      changes: {
        additions: code.split('\n').length,
        deletions: 0,
        modifications: 0,
      },
    };

    setPendingDiffs(prev => [...prev, newDiff]);
    setSession(prev => ({
      ...prev,
      diffs: [...prev.diffs, newDiff],
    }));

    // Celebration
    if (enableParticles) {
      celebrations.celebrate({
        type: 'sparkles',
        duration: 2000,
        intensity: 0.7,
      });
    }

    setShowCelebration(true);
    setTimeout(() => setShowCelebration(false), 3000);
  }, [enableParticles]);

  // ============================================================================
  // Handle Diff Actions
  // ============================================================================

  const handleApplyDiff = React.useCallback((diff: MagicalDiff) => {
    console.log('✅ Applied diff:', diff.id);

    setPendingDiffs(prev => prev.filter(d => d.id !== diff.id));

    if (enableSound) {
      soundEffects.play({ type: 'success' });
    }

    if (enableParticles) {
      particleSystem.burst('vibe-coding-main-canvas', {
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
      } as any, {
        count: 40,
        colors: ['#4ECDC4', '#98D8C8'],
        size: { min: 3, max: 6 },
        speed: { min: 2, max: 4 },
        lifetime: 1500,
        gravity: 0.15,
        spread: Math.PI * 2,
      });
    }
  }, [enableParticles, enableSound]);

  const handleRejectDiff = React.useCallback((diff: MagicalDiff) => {
    console.log('❌ Rejected diff:', diff.id);

    setPendingDiffs(prev => prev.filter(d => d.id !== diff.id));

    if (enableSound) {
      soundEffects.play({ type: 'error' });
    }
  }, [enableSound]);

  const handleApplyAllDiffs = React.useCallback(() => {
    console.log('✅ Applied all diffs');

    setPendingDiffs([]);

    if (enableParticles) {
      celebrations.celebrate({
        type: 'confetti',
        duration: 3000,
        intensity: 1.0,
      });
    }

    // Trigger session complete callback
    onSessionComplete?.(session);
  }, [enableParticles, session, onSessionComplete]);

  const handleRejectAllDiffs = React.useCallback(() => {
    console.log('❌ Rejected all diffs');

    setPendingDiffs([]);
  }, []);

  // ============================================================================
  // Handle Collaboration
  // ============================================================================

  const handleTaskAssignment = React.useCallback((task: string, agentId: string) => {
    console.log('👥 Task assigned:', { task, agentId });

    setSession(prev => ({
      ...prev,
      collaborators: [...prev.collaborators, agentId],
    }));
  }, []);

  const handleCanvasUpdate = React.useCallback((element: any) => {
    console.log('🎨 Canvas updated:', element);
  }, []);

  // ============================================================================
  // Render
  // ============================================================================

  return (
    <div className="vibe-coding-experience">
      {/* Particle Canvas */}
      {enableParticles && (
        <canvas
          ref={canvasRef}
          className="vibe-coding-particles"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            zIndex: 9999,
          }}
        />
      )}

      {/* Celebration Overlay */}
      {showCelebration && (
        <div className="celebration-overlay">
          <div className="celebration-content">
            <i className="fa fa-sparkles fa-3x" />
            <h2>Magic Complete! ✨</h2>
            <p>Your code has been generated</p>
          </div>
        </div>
      )}

      {/* Mode Selector */}
      <div className="experience-mode-selector">
        <button
          className={`mode-btn ${mode === 'voice' ? 'active' : ''}`}
          onClick={() => setMode('voice')}
          title="Voice-to-Code"
        >
          <i className="fa fa-microphone" />
          Voice
        </button>
        <button
          className={`mode-btn ${mode === 'collaborative' ? 'active' : ''}`}
          onClick={() => setMode('collaborative')}
          title="Multi-Agent Collaboration"
        >
          <i className="fa fa-users" />
          Collaborate
        </button>
        <button
          className={`mode-btn ${mode === 'review' ? 'active' : ''}`}
          onClick={() => setMode('review')}
          title="Review Changes"
        >
          <i className="fa fa-code-compare" />
          Review
        </button>
        <button
          className={`mode-btn ${mode === 'split' ? 'active' : ''}`}
          onClick={() => setMode('split')}
          title="Split View"
        >
          <i className="fa fa-columns" />
          Split
        </button>
      </div>

      {/* Main Content */}
      <div className="experience-content">
        {/* Voice-to-Code */}
        {(mode === 'voice' || mode === 'split') && enableVoice && (
          <div className={`experience-panel ${mode === 'split' ? 'split-left' : 'full'}`}>
            <VoiceToCodeExperience
              onCommandRecognized={handleCommandRecognized}
              onCodeGenerated={handleCodeGenerated}
              onError={(error) => console.error('Voice error:', error)}
            />
          </div>
        )}

        {/* Diff Panel */}
        {(mode === 'review' || mode === 'split') && (
          <div className={`experience-panel ${mode === 'split' ? 'split-right' : 'full'}`}>
            <MagicalDiffPanel
              diffs={pendingDiffs}
              onApply={handleApplyDiff}
              onReject={handleRejectDiff}
              onApplyAll={handleApplyAllDiffs}
              onRejectAll={handleRejectAllDiffs}
            />
          </div>
        )}

        {/* Collaborative Panel */}
        {mode === 'collaborative' && enableCollaboration && (
          <div className="experience-panel full">
            <CollaborativeVibeCoding
              sessionId={sessionId}
              currentUserId={userId}
              onTaskAssignment={handleTaskAssignment}
              onCanvasUpdate={handleCanvasUpdate}
            />
          </div>
        )}
      </div>

      {/* Session Stats */}
      <div className="session-stats">
        <div className="stat-item">
          <i className="fa fa-clock" />
          <span>{Math.floor((Date.now() - session.startedAt) / 1000)}s</span>
        </div>
        <div className="stat-item">
          <i className="fa fa-comment" />
          <span>{session.commands.length}</span>
        </div>
        <div className="stat-item">
          <i className="fa fa-code-compare" />
          <span>{session.diffs.length}</span>
        </div>
        <div className="stat-item">
          <i className="fa fa-users" />
          <span>{session.collaborators.length}</span>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Styles (to be moved to CSS file)
// ============================================================================

const EXPERIENCE_STYLES = `
.vibe-coding-experience {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
  color: #eee;
  overflow: hidden;
}

.vibe-coding-particles {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 9999;
}

.celebration-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10000;
  animation: fadeIn 0.3s ease;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

.celebration-content {
  text-align: center;
  animation: scaleIn 0.5s ease;
}

@keyframes scaleIn {
  from {
    opacity: 0;
    transform: scale(0.5);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.celebration-content i {
  color: #FFD700;
  margin-bottom: 20px;
  animation: spin 3s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.celebration-content h2 {
  font-size: 2.5rem;
  margin-bottom: 10px;
  background: linear-gradient(135deg, #4ECDC4, #FFD700);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.celebration-content p {
  font-size: 1.2rem;
  color: rgba(255, 255, 255, 0.7);
}

.experience-mode-selector {
  display: flex;
  gap: 10px;
  padding: 15px 20px;
  background: rgba(255, 255, 255, 0.05);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.mode-btn {
  padding: 10px 20px;
  border: 2px solid rgba(255, 255, 255, 0.2);
  border-radius: 25px;
  background: transparent;
  color: rgba(255, 255, 255, 0.7);
  font-size: 0.9rem;
  cursor: pointer;
  transition: all 0.3s ease;
  display: flex;
  align-items: center;
  gap: 8px;
}

.mode-btn:hover {
  border-color: #4ECDC4;
  color: #4ECDC4;
  transform: translateY(-2px);
}

.mode-btn.active {
  background: #4ECDC4;
  border-color: #4ECDC4;
  color: #1a1a2e;
}

.experience-content {
  flex: 1;
  display: flex;
  overflow: hidden;
}

.experience-panel {
  position: relative;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.experience-panel.full {
  flex: 1;
}

.experience-panel.split-left {
  flex: 1;
  border-right: 1px solid rgba(255, 255, 255, 0.1);
}

.experience-panel.split-right {
  flex: 1;
}

.session-stats {
  position: absolute;
  bottom: 20px;
  right: 20px;
  display: flex;
  gap: 10px;
  padding: 10px 15px;
  background: rgba(0, 0, 0, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 25px;
  backdrop-filter: blur(10px);
  z-index: 100;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 0.85rem;
  color: rgba(255, 255, 255, 0.7);
}

.stat-item i {
  color: #4ECDC4;
}
`;

export default VibeCodingExperience;
