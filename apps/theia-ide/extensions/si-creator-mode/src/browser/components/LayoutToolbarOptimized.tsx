/**
 * si-creator-mode - Enhanced Layout Toolbar Component (OPTIMIZED)
 *
 * Performance optimizations:
 * - React.memo for all components to prevent unnecessary re-renders
 * - useCallback for event handlers to maintain referential equality
 * - useMemo for expensive calculations and derived data
 * - Custom comparison functions for precise re-render control
 * - Cleanup of timers and event listeners
 * - Batch state updates to reduce render cycles
 *
 * Modern, accessible toolbar with:
 * - Smooth animations and transitions
 * - Keyboard navigation support
 * - Visual feedback for all actions
 * - Family-friendly design
 * - Progress indicators
 * - Achievement celebrations
 *
 * Enhanced with SuperInstance UI components for superior UX.
 */

import * as React from 'react';
import { CreatorLayoutMode, EditorMode, PanelArea } from '../../common';

// ============================================================================
// Types
// ============================================================================

interface LayoutToolbarProps {
  layoutMode: CreatorLayoutMode;
  editorMode: EditorMode;
  onLayoutModeChange: (mode: CreatorLayoutMode) => void;
  onEditorModeChange: (mode: EditorMode) => void;
  onTogglePanel: (panel: PanelArea) => void;
  progress?: number;
  showAchievements?: boolean;
}

interface ToolbarButtonProps {
  icon: string;
  label: string;
  active?: boolean;
  onClick: () => void;
  shortcut?: string;
  ariaLabel?: string;
  badge?: number | string;
}

// ============================================================================
// Enhanced Toolbar Button Component (Optimized with React.memo)
// ============================================================================

const ToolbarButton: React.FC<ToolbarButtonProps> = React.memo(({
  icon,
  label,
  active = false,
  onClick,
  shortcut,
  ariaLabel,
  badge,
}) => {
  const [isPressed, setIsPressed] = React.useState(false);
  const timeoutRef = React.useRef<ReturnType<typeof setTimeout>>();

  // Memoize callbacks to prevent unnecessary re-renders
  const handleKeyDown = React.useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleClick();
    }
  }, []);

  const handleClick = React.useCallback(() => {
    setIsPressed(true);

    // Clear existing timeout to prevent memory leaks
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    timeoutRef.current = setTimeout(() => {
      setIsPressed(false);
    }, 200);

    onClick();
  }, [onClick]);

  // Cleanup timeout on unmount
  React.useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  // Memoize class names to avoid recalculation
  const buttonClassName = React.useMemo(
    () => {
      const classNames = [
        'si-toolbar-btn group relative',
        'flex flex-col items-center gap-1.5',
        'px-4 py-2.5 rounded-lg',
        'transition-all duration-200',
        'hover:scale-105 active:scale-95',
        'focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2',
      ];

      if (active) {
        classNames.push('bg-primary text-primary-foreground shadow-md');
      } else {
        classNames.push('bg-muted/50 hover:bg-muted text-foreground');
      }

      if (isPressed) {
        classNames.push('animate-pulse');
      }

      return classNames.join(' ');
    },
    [active, isPressed]
  );

  return (
    <button
      className={buttonClassName}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      aria-pressed={active}
      aria-label={ariaLabel || label}
      role="button"
      tabIndex={0}
    >
      <div className="relative">
        <i className={`fa text-lg ${icon}`} aria-hidden="true" />
        {badge != null && (
          <span className="absolute -top-2 -right-2 min-w-[1.25rem] h-5 px-1 flex items-center justify-center bg-red-500 text-white text-xs font-bold rounded-full animate-bounce">
            {badge}
          </span>
        )}
      </div>
      <span className="text-xs font-medium">{label}</span>
      {shortcut && (
        <span className="absolute bottom-0.5 right-1 text-[10px] text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
          {shortcut}
        </span>
      )}
    </button>
  );
}, (prevProps, nextProps) => {
  // Custom comparison to prevent unnecessary re-renders
  return (
    prevProps.active === nextProps.active &&
    prevProps.badge === nextProps.badge &&
    prevProps.icon === nextProps.icon &&
    prevProps.label === nextProps.label &&
    prevProps.onClick === nextProps.onClick &&
    prevProps.shortcut === nextProps.shortcut &&
    prevProps.ariaLabel === nextProps.ariaLabel
  );
});

ToolbarButton.displayName = 'ToolbarButton';

// ============================================================================
// Progress Ring Component (Optimized with React.memo)
// ============================================================================

interface ProgressRingProps {
  progress: number;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

const ProgressRing: React.FC<ProgressRingProps> = React.memo(({
  progress,
  size = 32,
  strokeWidth = 3,
  className,
}) => {
  // Memoize calculations to prevent recalculation on every render
  const ringMetrics = React.useMemo(() => {
    const radius = (size - strokeWidth) / 2;
    const circumference = radius * 2 * Math.PI;
    const offset = circumference - (Math.min(progress, 100) / 100) * circumference;
    return { radius, circumference, offset };
  }, [size, strokeWidth, progress]);

  const isComplete = React.useMemo(() => progress >= 100, [progress]);

  const titleText = React.useMemo(() => `${Math.round(progress)}% complete`, [progress]);

  return (
    <div className={`relative ${className || ''}`} title={titleText}>
      <svg width={size} height={size} className="transform -rotate-90">
        {/* Background circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={ringMetrics.radius}
          stroke="currentColor"
          strokeWidth={strokeWidth}
          fill="none"
          className="text-muted opacity-20"
        />
        {/* Progress circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={ringMetrics.radius}
          stroke="currentColor"
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={ringMetrics.circumference}
          strokeDashoffset={ringMetrics.offset}
          strokeLinecap="round"
          className="text-primary transition-all duration-300"
        />
      </svg>
      {isComplete && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-lg animate-bounce">✓</span>
        </div>
      )}
    </div>
  );
}, (prevProps, nextProps) => {
  // Only re-render if progress changes significantly (more than 1%)
  return Math.abs(prevProps.progress - nextProps.progress) < 1 &&
         prevProps.size === nextProps.size &&
         prevProps.strokeWidth === nextProps.strokeWidth &&
         prevProps.className === nextProps.className;
});

ProgressRing.displayName = 'ProgressRing';

// ============================================================================
// Enhanced Layout Toolbar Component (Optimized)
// ============================================================================

export const LayoutToolbar: React.FC<LayoutToolbarProps> = React.memo(({
  layoutMode,
  editorMode,
  onLayoutModeChange,
  onEditorModeChange,
  onTogglePanel,
  progress = 0,
  showAchievements = false,
}) => {
  const [showTooltip, setShowTooltip] = React.useState<string | null>(null);
  const [celebrationTriggered, setCelebrationTriggered] = React.useState(false);
  const celebrationTimeoutRef = React.useRef<ReturnType<typeof setTimeout>>();

  // Memoize layout modes to prevent recreation
  const layoutModes = React.useMemo<Array<{
    mode: CreatorLayoutMode;
    icon: string;
    label: string;
    description: string;
    shortcut: string;
  }>(() => [
    {
      mode: CreatorLayoutMode.BEGINNER,
      icon: 'fa-seedling',
      label: 'Beginner',
      description: 'Simplified view for newcomers',
      shortcut: '⌘⇧B',
    },
    {
      mode: CreatorLayoutMode.INTERMEDIATE,
      icon: 'fa-layer-group',
      label: 'Intermediate',
      description: 'AI assistant + game preview',
      shortcut: '⌘⇧I',
    },
    {
      mode: CreatorLayoutMode.ADVANCED,
      icon: 'fa-rocket',
      label: 'Creator',
      description: 'Full 3-column professional layout',
      shortcut: '⌘⇧A',
    },
  ], []);

  // Memoize editor modes to prevent recreation
  const editorModes = React.useMemo<Array<{
    mode: EditorMode;
    icon: string;
    label: string;
    description: string;
  }>(() => [
    {
      mode: EditorMode.MARKDOWN,
      icon: 'fa-file-alt',
      label: 'Markdown',
      description: 'Write documentation and notes',
    },
    {
      mode: EditorMode.ASSET_GENERATOR,
      icon: 'fa-cog',
      label: 'Assets',
      description: 'Generate game assets with AI',
    },
    {
      mode: EditorMode.NODE_GRAPH,
      icon: 'fa-project-diagram',
      label: 'Nodes',
      description: 'Visual programming interface',
    },
  ], []);

  // Memoize callbacks to prevent child re-renders
  const handleLayoutModeChange = React.useCallback((mode: CreatorLayoutMode) => {
    onLayoutModeChange(mode);
  }, [onLayoutModeChange]);

  const handleEditorModeChange = React.useCallback((mode: EditorMode) => {
    onEditorModeChange(mode);
  }, [onEditorModeChange]);

  const handleTogglePanel = React.useCallback((panel: PanelArea) => {
    onTogglePanel(panel);
  }, [onTogglePanel]);

  // Optimized celebration effect with cleanup
  React.useEffect(() => {
    if (progress >= 100 && !celebrationTriggered) {
      setCelebrationTriggered(true);

      // Clear existing timeout
      if (celebrationTimeoutRef.current) {
        clearTimeout(celebrationTimeoutRef.current);
      }

      celebrationTimeoutRef.current = setTimeout(() => {
        setCelebrationTriggered(false);
      }, 3000);
    }

    // Cleanup
    return () => {
      if (celebrationTimeoutRef.current) {
        clearTimeout(celebrationTimeoutRef.current);
      }
    };
  }, [progress, celebrationTriggered]);

  // Memoize conditional rendering
  const shouldShowEditorModes = React.useMemo(
    () => layoutMode === CreatorLayoutMode.ADVANCED,
    [layoutMode]
  );

  const shouldShowProgress = React.useMemo(
    () => progress > 0,
    [progress]
  );

  const shouldShowEditorPanel = React.useMemo(
    () => layoutMode === CreatorLayoutMode.ADVANCED,
    [layoutMode]
  );

  return (
    <div className="si-layout-toolbar-enhanced">
      {celebrationTriggered && progress >= 100 && (
        <div className="absolute inset-0 pointer-events-none z-50">
          {/* Celebration overlay would go here */}
          <div className="text-center pt-8">
            <div className="text-4xl animate-bounce">🎉</div>
          </div>
        </div>
      )}

      {/* Left Section - Brand & Layout Mode */}
      <div className="si-toolbar-left">
        {/* Logo */}
        <div className="si-toolbar-brand">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white text-lg shadow-lg">
            <i className="fa fa-th-large" />
          </div>
          <div className="flex flex-col">
            <span className="font-bold text-sm">Creator Mode</span>
            <span className="text-xs text-muted-foreground">SuperInstance.AI</span>
          </div>
        </div>

        {/* Divider */}
        <div className="si-toolbar-divider" />

        {/* Layout Mode Selector */}
        <div className="si-toolbar-group">
          <span className="si-toolbar-group-label">Layout</span>
          <div className="si-toolbar-buttons" role="group" aria-label="Layout modes">
            {layoutModes.map(({ mode, icon, label, description, shortcut }) => (
              <ToolbarButton
                key={mode}
                icon={icon}
                label={label}
                active={layoutMode === mode}
                onClick={handleLayoutModeChange}
                shortcut={shortcut}
                ariaLabel={`${label} mode: ${description}`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Center Section - Editor Mode & Progress */}
      <div className="si-toolbar-center">
        {shouldShowEditorModes && (
          <div className="si-toolbar-group">
            <span className="si-toolbar-group-label">Editor</span>
            <div className="si-toolbar-buttons" role="group" aria-label="Editor modes">
              {editorModes.map(({ mode, icon, label, description }) => (
                <ToolbarButton
                  key={mode}
                  icon={icon}
                  label={label}
                  active={editorMode === mode}
                  onClick={handleEditorModeChange}
                  ariaLabel={`${label} editor: ${description}`}
                />
              ))}
            </div>
          </div>
        )}

        {/* Progress Indicator */}
        {shouldShowProgress && (
          <div className="si-toolbar-progress">
            <ProgressRing progress={progress} />
          </div>
        )}
      </div>

      {/* Right Section - Panels & Actions */}
      <div className="si-toolbar-right">
        {/* Panel Toggles */}
        <div className="si-toolbar-group">
          <span className="si-toolbar-group-label">Panels</span>
          <div className="si-toolbar-buttons" role="group" aria-label="Panel toggles">
            <ToolbarButton
              icon="fa-comments"
              label="AI Chat"
              onClick={() => handleTogglePanel(PanelArea.LEFT)}
              shortcut="⌘⇧L"
              ariaLabel="Toggle AI Chat panel"
            />
            {shouldShowEditorPanel && (
              <ToolbarButton
                icon="fa-edit"
                label="Editor"
                onClick={() => handleTogglePanel(PanelArea.CENTER)}
                shortcut="⌘⇧E"
                ariaLabel="Toggle Editor panel"
              />
            )}
            <ToolbarButton
              icon="fa-cube"
              label="Game"
              onClick={() => handleTogglePanel(PanelArea.RIGHT)}
              shortcut="⌘⇧R"
              ariaLabel="Toggle Game Preview panel"
            />
          </div>
        </div>

        {/* Divider */}
        <div className="si-toolbar-divider" />

        {/* Actions */}
        <div className="si-toolbar-actions">
          {showAchievements && (
            <button
              className="si-toolbar-action-btn"
              title="Achievements"
              aria-label="View achievements"
              onClick={() => {/* TODO: Open achievements */}}
            >
              <i className="fa fa-trophy text-yellow-500" />
            </button>
          )}
          <button
            className="si-toolbar-action-btn"
            title="Settings"
            aria-label="Open settings"
            onClick={() => {/* TODO: Open settings */}}
          >
            <i className="fa fa-cog" />
          </button>
          <button
            className="si-toolbar-action-btn"
            title="Help"
            aria-label="Get help"
            onClick={() => {/* TODO: Open help */}}
          >
            <i className="fa fa-question-circle" />
          </button>
        </div>
      </div>

      {/* Tooltip */}
      {showTooltip && (
        <div className="si-tooltip" role="tooltip">
          {showTooltip}
        </div>
      )}
    </div>
  );
}, (prevProps, nextProps) => {
  // Custom comparison to prevent unnecessary re-renders
  return (
    prevProps.layoutMode === nextProps.layoutMode &&
    prevProps.editorMode === nextProps.editorMode &&
    prevProps.progress === nextProps.progress &&
    prevProps.showAchievements === nextProps.showAchievements &&
    prevProps.onLayoutModeChange === nextProps.onLayoutModeChange &&
    prevProps.onEditorModeChange === nextProps.onEditorModeChange &&
    prevProps.onTogglePanel === nextProps.onTogglePanel
  );
});

LayoutToolbar.displayName = 'LayoutToolbar';
