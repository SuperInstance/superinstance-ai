/**
 * Parent-Child Collaboration Workspace Component
 *
 * Family-friendly workspace for parents and children creating together:
 * - Split workspace with guided assistance
 * - Age-appropriate UI modes
 * - Shared cursor with distinct colors
 * - Voice chat integration
 * - Achievement tracking for both
 * - Hint system for guidance
 *
 * WCAG 2.1 AA compliant with focus on accessibility for all ages.
 */

import * as React from 'react';
import { cn } from '../../lib/utils';
import { useAccessibility } from '../../contexts/accessibility-context';

// ============================================================================
// Types
// ============================================================================

export type UserRole = 'parent' | 'child';
export type AssistanceLevel = 'independent' | 'guided' | 'collaborative';

export interface User {
  id: string;
  name: string;
  role: UserRole;
  avatar?: string;
  color: string;
  age?: number;
}

export interface Hint {
  id: string;
  title: string;
  message: string;
  type: 'tip' | 'warning' | 'success' | 'info';
  showFor: UserRole | 'both';
  dismissible?: boolean;
}

export interface CollaborationWorkspaceProps {
  parentUser: User;
  childUser: User;
  assistanceLevel: AssistanceLevel;
  onAssistanceLevelChange?: (level: AssistanceLevel) => void;
  hints?: Hint[];
  onHintDismiss?: (hintId: string) => void;
  children: React.ReactNode;
  className?: string;
}

// ============================================================================
// Collaboration Workspace Component
// ============================================================================

export const CollaborationWorkspace: React.FC<CollaborationWorkspaceProps> = ({
  parentUser,
  childUser,
  assistanceLevel,
  onAssistanceLevelChange,
  hints = [],
  onHintDismiss,
  children,
  className,
}) => {
  const [activeHintIndex, setActiveHintIndex] = React.useState(0);
  const [showVoiceChat, setShowVoiceChat] = React.useState(false);
  const { announce } = useAccessibility();

  const currentHint = hints[activeHintIndex];
  const showHints = assistanceLevel !== 'independent' && hints.length > 0;

  const handleNextHint = () => {
    if (activeHintIndex < hints.length - 1) {
      setActiveHintIndex(activeHintIndex + 1);
      announce('Next hint displayed', 'polite');
    }
  };

  const handlePrevHint = () => {
    if (activeHintIndex > 0) {
      setActiveHintIndex(activeHintIndex - 1);
      announce('Previous hint displayed', 'polite');
    }
  };

  const handleHintDismiss = () => {
    if (currentHint?.dismissible && currentHint.id) {
      onHintDismiss?.(currentHint.id);
      announce('Hint dismissed', 'polite');
    }
  };

  return (
    <div className={cn('si-collab-workspace relative h-full flex flex-col', className)}>
      {/* Header */}
      <WorkspaceHeader
        parentUser={parentUser}
        childUser={childUser}
        assistanceLevel={assistanceLevel}
        onAssistanceLevelChange={onAssistanceLevelChange}
        onVoiceChatToggle={() => setShowVoiceChat(!showVoiceChat)}
        showVoiceChat={showVoiceChat}
      />

      {/* Main Content */}
      <div className="flex-1 relative overflow-hidden">
        {children}

        {/* Hint Panel */}
        {showHints && currentHint && (
          <HintPanel
            hint={currentHint}
            currentIndex={activeHintIndex}
            totalHints={hints.length}
            onNext={handleNextHint}
            onPrevious={handlePrevHint}
            onDismiss={currentHint.dismissible ? handleHintDismiss : undefined}
            currentUserRole={currentHint.showFor}
          />
        )}
      </div>

      {/* Voice Chat Panel */}
      {showVoiceChat && (
        <VoiceChatPanel
          parentUser={parentUser}
          childUser={childUser}
          onClose={() => setShowVoiceChat(false)}
        />
      )}
    </div>
  );
};

// ============================================================================
// Workspace Header Component
// ============================================================================

interface WorkspaceHeaderProps {
  parentUser: User;
  childUser: User;
  assistanceLevel: AssistanceLevel;
  onAssistanceLevelChange?: (level: AssistanceLevel) => void;
  onVoiceChatToggle: () => void;
  showVoiceChat: boolean;
}

const WorkspaceHeader: React.FC<WorkspaceHeaderProps> = ({
  parentUser,
  childUser,
  assistanceLevel,
  onAssistanceLevelChange,
  onVoiceChatToggle,
  showVoiceChat,
}) => {
  return (
    <header className="flex items-center justify-between p-4 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      {/* Users */}
      <div className="flex items-center gap-4">
        <UserBadge user={parentUser} />
        <div className="text-2xl text-muted-foreground">+</div>
        <UserBadge user={childUser} />
      </div>

      {/* Assistance Level Selector */}
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-muted-foreground">Mode:</span>
        <div className="flex gap-1 p-1 bg-muted rounded-lg">
          {(['independent', 'guided', 'collaborative'] as AssistanceLevel[]).map((level) => (
            <button
              key={level}
              onClick={() => onAssistanceLevelChange?.(level)}
              className={cn(
                'px-3 py-1.5 text-sm font-medium rounded-md transition-all',
                assistanceLevel === level
                  ? 'bg-background shadow-sm text-foreground'
                  : 'text-muted-foreground hover:text-foreground hover:bg-background/50'
              )}
              aria-pressed={assistanceLevel === level}
            >
              {level === 'independent' ? '🚀 Solo' : level === 'guided' ? '👨‍👩‍👧 Guide' : '🤝 Together'}
            </button>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <button
          onClick={onVoiceChatToggle}
          className={cn(
            'p-2 rounded-lg transition-all',
            showVoiceChat
              ? 'bg-primary text-primary-foreground'
              : 'hover:bg-muted text-muted-foreground hover:text-foreground'
          )}
          aria-label="Toggle voice chat"
          aria-pressed={showVoiceChat}
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
          </svg>
        </button>
      </div>
    </header>
  );
};

// ============================================================================
// User Badge Component
// ============================================================================

interface UserBadgeProps {
  user: User;
}

const UserBadge: React.FC<UserBadgeProps> = ({ user }) => {
  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-lg border-2 transition-all hover:shadow-md" style={{ borderColor: user.color }}>
      <div
        className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm"
        style={{ backgroundColor: user.color }}
      >
        {user.avatar ? (
          <img src={user.avatar} alt={user.name} className="w-full h-full rounded-full object-cover" />
        ) : (
          user.name.charAt(0).toUpperCase()
        )}
      </div>
      <div className="flex flex-col">
        <span className="text-sm font-medium">{user.name}</span>
        <span className="text-xs text-muted-foreground capitalize">{user.role}</span>
      </div>
    </div>
  );
};

// ============================================================================
// Hint Panel Component
// ============================================================================

interface HintPanelProps {
  hint: Hint;
  currentIndex: number;
  totalHints: number;
  onNext: () => void;
  onPrevious: () => void;
  onDismiss?: () => void;
  currentUserRole: UserRole | 'both';
}

const HintPanel: React.FC<HintPanelProps> = ({
  hint,
  currentIndex,
  totalHints,
  onNext,
  onPrevious,
  onDismiss,
  currentUserRole,
}) => {
  const hintStyles = {
    tip: 'bg-blue-50 border-blue-200 text-blue-900 dark:bg-blue-900/20 dark:border-blue-800 dark:text-blue-100',
    warning: 'bg-yellow-50 border-yellow-200 text-yellow-900 dark:bg-yellow-900/20 dark:border-yellow-800 dark:text-yellow-100',
    success: 'bg-green-50 border-green-200 text-green-900 dark:bg-green-900/20 dark:border-green-800 dark:text-green-100',
    info: 'bg-purple-50 border-purple-200 text-purple-900 dark:bg-purple-900/20 dark:border-purple-800 dark:text-purple-100',
  };

  const hintIcons = {
    tip: '💡',
    warning: '⚠️',
    success: '✨',
    info: 'ℹ️',
  };

  return (
    <div
      className={cn(
        'absolute bottom-4 left-4 right-4 max-w-2xl mx-auto rounded-xl border-2 p-4 shadow-lg animate-slide-up',
        hintStyles[hint.type]
      )}
      role="alert"
      aria-live="polite"
    >
      <div className="flex items-start gap-3">
        <span className="text-2xl" aria-hidden="true">
          {hintIcons[hint.type]}
        </span>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <h4 className="font-semibold">{hint.title}</h4>
            {currentUserRole !== 'both' && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-current/20 capitalize">
                {currentUserRole}
              </span>
            )}
          </div>
          <p className="text-sm opacity-90">{hint.message}</p>
        </div>
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="p-1 rounded hover:bg-current/10 transition-colors"
            aria-label="Dismiss hint"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Navigation */}
      {totalHints > 1 && (
        <div className="flex items-center justify-between mt-3 pt-3 border-t border-current/20">
          <span className="text-xs font-medium">
            Hint {currentIndex + 1} of {totalHints}
          </span>
          <div className="flex gap-2">
            <button
              onClick={onPrevious}
              disabled={currentIndex === 0}
              className="px-3 py-1 text-sm rounded-md hover:bg-current/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              aria-label="Previous hint"
            >
              ← Previous
            </button>
            <button
              onClick={onNext}
              disabled={currentIndex === totalHints - 1}
              className="px-3 py-1 text-sm rounded-md hover:bg-current/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              aria-label="Next hint"
            >
              Next →
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Voice Chat Panel Component
// ============================================================================

interface VoiceChatPanelProps {
  parentUser: User;
  childUser: User;
  onClose: () => void;
}

const VoiceChatPanel: React.FC<VoiceChatPanelProps> = ({ parentUser, childUser, onClose }) => {
  const [isMuted, setIsMuted] = React.useState(false);

  return (
    <div className="absolute top-16 right-4 w-80 bg-background rounded-xl shadow-2xl border animate-scale-in">
      <div className="flex items-center justify-between p-4 border-b">
        <h3 className="font-semibold">Voice Chat</h3>
        <button
          onClick={onClose}
          className="p-1 rounded hover:bg-muted transition-colors"
          aria-label="Close voice chat"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="p-4 space-y-4">
        {/* Parent */}
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold"
            style={{ backgroundColor: parentUser.color }}
          >
            {parentUser.name.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1">
            <div className="text-sm font-medium">{parentUser.name}</div>
            <div className="flex items-center gap-1">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
              </span>
              <span className="text-xs text-muted-foreground">Speaking</span>
            </div>
          </div>
        </div>

        {/* Child */}
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold"
            style={{ backgroundColor: childUser.color }}
          >
            {childUser.name.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1">
            <div className="text-sm font-medium">{childUser.name}</div>
            <div className="flex items-center gap-1">
              <span className="relative flex h-2 w-2">
                <span className="relative inline-flex rounded-full h-2 w-2 bg-gray-400"></span>
              </span>
              <span className="text-xs text-muted-foreground">Listening</span>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="flex justify-center gap-2 pt-2">
          <button
            onClick={() => setIsMuted(!isMuted)}
            className={cn(
              'p-4 rounded-full transition-all',
              isMuted
                ? 'bg-destructive text-destructive-foreground'
                : 'bg-primary text-primary-foreground hover:scale-105'
            )}
            aria-label={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? (
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
              </svg>
            ) : (
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Shared Cursor Component
// ============================================================================

interface SharedCursorProps {
  user: User;
  x: number;
  y: number;
  visible?: boolean;
}

export const SharedCursor: React.FC<SharedCursorProps> = ({ user, x, y, visible = true }) => {
  if (!visible) return null;

  return (
    <div
      className="fixed pointer-events-none z-50 transition-all duration-100 ease-out"
      style={{ left: x, top: y }}
    >
      <svg
        className="w-6 h-6 drop-shadow-lg"
        style={{ color: user.color }}
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d="M5.65376 12.4563L11.9998 2L18.3459 12.4563L11.9998 10.0002L5.65376 12.4563Z" />
        <path d="M11.9998 2V18" stroke="currentColor" strokeWidth="2" />
      </svg>
      <div
        className="absolute left-6 top-4 px-2 py-0.5 rounded text-xs font-medium text-white whitespace-nowrap"
        style={{ backgroundColor: user.color }}
      >
        {user.name}
      </div>
    </div>
  );
};

// ============================================================================
// Collaboration Activity Feed Component
// ============================================================================

interface Activity {
  id: string;
  user: User;
  action: string;
  timestamp: Date;
}

interface ActivityFeedProps {
  activities: Activity[];
  className?: string;
}

export const ActivityFeed: React.FC<ActivityFeedProps> = ({ activities, className }) => {
  return (
    <div className={cn('space-y-2', className)}>
      <h4 className="text-sm font-semibold text-muted-foreground mb-3">Activity</h4>
      <div className="space-y-2">
        {activities.slice(0, 5).map((activity) => (
          <div key={activity.id} className="flex items-start gap-2 text-sm">
            <div
              className="w-6 h-6 rounded-full flex-shrink-0 flex items-center justify-center text-white text-xs font-bold"
              style={{ backgroundColor: activity.user.color }}
            >
              {activity.user.name.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs">
                <span className="font-medium">{activity.user.name}</span> {activity.action}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatTimestamp(activity.timestamp)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

function formatTimestamp(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (seconds < 60) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return date.toLocaleDateString();
}
