/**
 * Real-time Collaboration Panel
 *
 * Multi-user editing sessions with cursor tracking and presence awareness
 */

import * as React from 'react';
import './style/bazaar.css';

// ============================================================================
// Types
// ============================================================================

interface CollaborationSession {
  id: string;
  projectId: string;
  hostId: string;
  title: string;
  description?: string;
  maxParticipants: number;
  currentParticipants: number;
  status: 'active' | 'paused' | 'ended';
  voiceEnabled: boolean;
  videoEnabled: boolean;
  participants: CollaborationParticipant[];
  createdAt: number;
}

interface CollaborationParticipant {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  role: 'host' | 'editor' | 'viewer';
  joinedAt: number;
  lastActive: number;
  cursorPosition?: CursorPosition;
  selection?: Selection;
}

interface CursorPosition {
  file: string;
  line: number;
  column: number;
}

interface Selection {
  file: string;
  start: { line: number; column: number };
  end: { line: number; column: number };
}

interface CollaborationPanelProps {
  userId: string;
  projectId: string;
  onCreateSession: (data: any) => Promise<void>;
  onJoinSession: (sessionId: string) => Promise<void>;
  onLeaveSession: (sessionId: string) => Promise<void>;
  onUpdateCursor: (sessionId: string, position: CursorPosition) => Promise<void>;
  onUpdateSelection: (sessionId: string, selection: Selection) => Promise<void>;
}

// ============================================================================
// Session List Component
// ============================================================================

interface SessionListProps {
  projectId: string;
  userId: string;
  onJoinSession: (session: CollaborationSession) => void;
  onCreateSession: () => void;
  onRefresh: () => void;
  sessions: CollaborationSession[];
  loading: boolean;
}

const SessionList: React.FC<SessionListProps> = ({
  projectId,
  userId,
  onJoinSession,
  onCreateSession,
  onRefresh,
  sessions,
  loading,
}) => {
  const [filter, setFilter] = React.useState<'all' | 'open' | 'full'>('all');

  const filteredSessions = sessions.filter(session => {
    if (filter === 'open') return session.currentParticipants < session.maxParticipants;
    if (filter === 'full') return session.currentParticipants >= session.maxParticipants;
    return true;
  });

  return (
    <div className="collab-session-list">
      <div className="collab-header">
        <h2>Collaboration Sessions</h2>
        <div className="collab-actions">
          <button className="btn-refresh" onClick={onRefresh} title="Refresh">
            <i className="fa fa-refresh" />
          </button>
          <button className="btn-create" onClick={onCreateSession}>
            <i className="fa fa-plus" />
            New Session
          </button>
        </div>
      </div>

      <div className="collab-filters">
        <button
          className={filter === 'all' ? 'active' : ''}
          onClick={() => setFilter('all')}
        >
          All ({sessions.length})
        </button>
        <button
          className={filter === 'open' ? 'active' : ''}
          onClick={() => setFilter('open')}
        >
          Open ({sessions.filter(s => s.currentParticipants < s.maxParticipants).length})
        </button>
        <button
          className={filter === 'full' ? 'active' : ''}
          onClick={() => setFilter('full')}
        >
          Full ({sessions.filter(s => s.currentParticipants >= s.maxParticipants).length})
        </button>
      </div>

      {loading ? (
        <div className="collab-loading">
          <i className="fa fa-spinner fa-spin" />
          <p>Loading sessions...</p>
        </div>
      ) : filteredSessions.length === 0 ? (
        <div className="collab-empty">
          <i className="fa fa-users fa-3x" />
          <h3>No active sessions</h3>
          <p>Create a new session to collaborate with others</p>
          <button className="btn-primary" onClick={onCreateSession}>
            Create Session
          </button>
        </div>
      ) : (
        <div className="collab-sessions">
          {filteredSessions.map(session => (
            <SessionCard
              key={session.id}
              session={session}
              canJoin={session.currentParticipants < session.maxParticipants}
              onJoin={() => onJoinSession(session)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Session Card Component
// ============================================================================

interface SessionCardProps {
  session: CollaborationSession;
  canJoin: boolean;
  onJoin: () => void;
}

const SessionCard: React.FC<SessionCardProps> = ({ session, canJoin, onJoin }) => {
  const participantAvatars = session.participants.slice(0, 5);

  return (
    <div className="collab-session-card">
      <div className="session-header">
        <h3>{session.title}</h3>
        <span className={`session-status ${session.status}`}>
          {session.status}
        </span>
      </div>

      {session.description && (
        <p className="session-description">{session.description}</p>
      )}

      <div className="session-info">
        <div className="session-participants">
          <div className="participant-avatars">
            {participantAvatars.map(p => (
              <img
                key={p.userId}
                src={p.avatarUrl || '/default-avatar.png'}
                alt={p.displayName}
                className="participant-avatar"
                title={p.displayName}
              />
            ))}
            {session.currentParticipants > 5 && (
              <span className="participant-more">
                +{session.currentParticipants - 5}
              </span>
            )}
          </div>
          <span className="participant-count">
            {session.currentParticipants}/{session.maxParticipants}
          </span>
        </div>

        <div className="session-features">
          {session.voiceEnabled && (
            <span className="feature-badge" title="Voice enabled">
              <i className="fa fa-microphone" />
            </span>
          )}
          {session.videoEnabled && (
            <span className="feature-badge" title="Video enabled">
              <i className="fa fa-video-camera" />
            </span>
          )}
        </div>
      </div>

      <div className="session-footer">
        <span className="session-duration">
          <i className="fa fa-clock" />
          {formatDuration(Date.now() - session.createdAt)}
        </span>

        {canJoin ? (
          <button className="btn-join" onClick={onJoin}>
            <i className="fa fa-sign-in" />
            Join Session
          </button>
        ) : (
          <button className="btn-full" disabled>
            <i className="fa fa-ban" />
            Session Full
          </button>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Active Session Component
// ============================================================================

interface ActiveSessionProps {
  session: CollaborationSession;
  userId: string;
  onLeave: () => void;
  onUpdateCursor: (position: CursorPosition) => void;
  onUpdateSelection: (selection: Selection) => void;
}

const ActiveSession: React.FC<ActiveSessionProps> = ({
  session,
  userId,
  onLeave,
  onUpdateCursor,
  onUpdateSelection,
}) => {
  const [showParticipants, setShowParticipants] = React.useState(true);
  const [chatOpen, setChatOpen] = React.useState(false);

  const currentUser = session.participants.find(p => p.userId === userId);

  return (
    <div className="collab-active-session">
      <div className="session-toolbar">
        <div className="toolbar-left">
          <h2>{session.title}</h2>
          <span className="participant-badge">
            <i className="fa fa-users" />
            {session.currentParticipants}/{session.maxParticipants}
          </span>
        </div>

        <div className="toolbar-actions">
          <button
            className={`btn-participants ${showParticipants ? 'active' : ''}`}
            onClick={() => setShowParticipants(!showParticipants)}
            title="Toggle participants"
          >
            <i className="fa fa-users" />
          </button>

          {session.voiceEnabled && (
            <button
              className={`btn-voice ${chatOpen ? 'active' : ''}`}
              onClick={() => setChatOpen(!chatOpen)}
              title="Voice chat"
            >
              <i className="fa fa-microphone" />
            </button>
          )}

          <button
            className="btn-leave"
            onClick={onLeave}
            title="Leave session"
          >
            <i className="fa fa-sign-out" />
            Leave
          </button>
        </div>
      </div>

      <div className="session-content">
        {showParticipants && (
          <ParticipantsPanel
            participants={session.participants}
            currentUserId={userId}
          />
        )}

        <div className="session-workspace">
          <div className="workspace-placeholder">
            <i className="fa fa-code fa-3x" />
            <h3>Collaboration Workspace</h3>
            <p>Open a file to start collaborating</p>

            {/* Cursor indicators would be rendered here */}
            <div className="cursor-indicators">
              {session.participants
                .filter(p => p.userId !== userId && p.cursorPosition)
                .map(p => (
                  <CursorIndicator
                    key={p.userId}
                    participant={p}
                    position={p.cursorPosition!}
                  />
                ))}
            </div>
          </div>
        </div>

        {chatOpen && (
          <ChatPanel
            sessionId={session.id}
            participants={session.participants}
          />
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Participants Panel
// ============================================================================

interface ParticipantsPanelProps {
  participants: CollaborationParticipant[];
  currentUserId: string;
}

const ParticipantsPanel: React.FC<ParticipantsPanelProps> = ({
  participants,
  currentUserId,
}) => {
  return (
    <div className="collab-participants-panel">
      <h3>Participants</h3>

      <div className="participants-list">
        {participants.map(participant => (
          <ParticipantItem
            key={participant.userId}
            participant={participant}
            isCurrentUser={participant.userId === currentUserId}
          />
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// Participant Item Component
// ============================================================================

interface ParticipantItemProps {
  participant: CollaborationParticipant;
  isCurrentUser: boolean;
}

const ParticipantItem: React.FC<ParticipantItemProps> = ({
  participant,
  isCurrentUser,
}) => {
  return (
    <div className={`participant-item ${isCurrentUser ? 'current-user' : ''}`}>
      <img
        src={participant.avatarUrl || '/default-avatar.png'}
        alt={participant.displayName}
        className="participant-avatar"
      />

      <div className="participant-info">
        <span className="participant-name">
          {participant.displayName}
          {isCurrentUser && <span className="you-badge"> (You)</span>}
        </span>

        <div className="participant-meta">
          <span className={`role-badge ${participant.role}`}>
            {participant.role}
          </span>

          {participant.cursorPosition && (
            <span className="location-badge">
              {participant.cursorPosition.file}:{participant.cursorPosition.line}
            </span>
          )}
        </div>
      </div>

      <div className="participant-status">
        <span className="status-indicator online" />
      </div>
    </div>
  );
};

// ============================================================================
// Cursor Indicator Component
// ============================================================================

interface CursorIndicatorProps {
  participant: CollaborationParticipant;
  position: CursorPosition;
}

const CursorIndicator: React.FC<CursorIndicatorProps> = ({ participant, position }) => {
  const colors = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A',
    '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E2'
  ];

  const colorIndex = participant.userId.length % colors.length;
  const color = colors[colorIndex];

  return (
    <div
      className="cursor-indicator"
      style={{
        borderColor: color,
        color: color,
      }}
      title={`${participant.displayName} is here`}
    >
      <i className="fa fa-caret-down" />
      <span className="cursor-label">{participant.displayName}</span>
    </div>
  );
};

// ============================================================================
// Chat Panel Component
// ============================================================================

interface ChatPanelProps {
  sessionId: string;
  participants: CollaborationParticipant[];
}

const ChatPanel: React.FC<ChatPanelProps> = ({ sessionId, participants }) => {
  const [messages, setMessages] = React.useState<Array<{
    id: string;
    userId: string;
    userName: string;
    content: string;
    timestamp: number;
  }>>([]);

  const [inputValue, setInputValue] = React.useState('');

  const handleSend = () => {
    if (!inputValue.trim()) return;

    const newMessage = {
      id: crypto.randomUUID(),
      userId: 'current', // Would be actual user ID
      userName: 'You',
      content: inputValue,
      timestamp: Date.now(),
    };

    setMessages([...messages, newMessage]);
    setInputValue('');
  };

  return (
    <div className="collab-chat-panel">
      <div className="chat-header">
        <h3>Session Chat</h3>
      </div>

      <div className="chat-messages">
        {messages.length === 0 ? (
          <div className="chat-empty">
            <p>No messages yet</p>
            <p className="hint">Start the conversation!</p>
          </div>
        ) : (
          messages.map(msg => (
            <div key={msg.id} className="chat-message">
              <span className="message-author">{msg.userName}</span>
              <span className="message-content">{msg.content}</span>
              <span className="message-time">
                {new Date(msg.timestamp).toLocaleTimeString()}
              </span>
            </div>
          ))
        )}
      </div>

      <div className="chat-input">
        <input
          type="text"
          placeholder="Type a message..."
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && handleSend()}
        />
        <button onClick={handleSend}>
          <i className="fa fa-send" />
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// Create Session Dialog
// ============================================================================

interface CreateSessionDialogProps {
  onClose: () => void;
  onCreate: (data: any) => void;
}

const CreateSessionDialog: React.FC<CreateSessionDialogProps> = ({ onClose, onCreate }) => {
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [maxParticipants, setMaxParticipants] = React.useState(4);
  const [voiceEnabled, setVoiceEnabled] = React.useState(false);
  const [videoEnabled, setVideoEnabled] = React.useState(false);

  const handleSubmit = () => {
    onCreate({
      title,
      description,
      maxParticipants,
      voiceEnabled,
      videoEnabled,
    });
  };

  return (
    <div className="dialog-overlay">
      <div className="dialog create-session-dialog">
        <div className="dialog-header">
          <h2>Create Collaboration Session</h2>
          <button className="btn-close" onClick={onClose}>
            <i className="fa fa-times" />
          </button>
        </div>

        <div className="dialog-body">
          <div className="form-group">
            <label>Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Working on Level 3"
            />
          </div>

          <div className="form-group">
            <label>Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What are you working on?"
              rows={3}
            />
          </div>

          <div className="form-group">
            <label>Max Participants</label>
            <select
              value={maxParticipants}
              onChange={(e) => setMaxParticipants(parseInt(e.target.value))}
            >
              <option value={2}>2 participants</option>
              <option value={4}>4 participants</option>
              <option value={6}>6 participants</option>
              <option value={10}>10 participants</option>
            </select>
          </div>

          <div className="form-group checkboxes">
            <label>
              <input
                type="checkbox"
                checked={voiceEnabled}
                onChange={(e) => setVoiceEnabled(e.target.checked)}
              />
              <span>Enable voice chat</span>
            </label>

            <label>
              <input
                type="checkbox"
                checked={videoEnabled}
                onChange={(e) => setVideoEnabled(e.target.checked)}
              />
              <span>Enable video</span>
            </label>
          </div>
        </div>

        <div className="dialog-footer">
          <button className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn-primary"
            onClick={handleSubmit}
            disabled={!title.trim()}
          >
            Create Session
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Main Collaboration Panel
// ============================================================================

export const CollaborationPanel: React.FC<CollaborationPanelProps> = (props) => {
  const [view, setView] = React.useState<'list' | 'active' | 'create'>('list');
  const [sessions, setSessions] = React.useState<CollaborationSession[]>([]);
  const [activeSession, setActiveSession] = React.useState<CollaborationSession | null>(null);
  const [loading, setLoading] = React.useState(false);

  const handleCreateSession = async (data: any) => {
    await props.onCreateSession(data);
    setView('list');
  };

  const handleJoinSession = async (session: CollaborationSession) => {
    await props.onJoinSession(session.id);
    setActiveSession(session);
    setView('active');
  };

  const handleLeaveSession = async () => {
    if (activeSession) {
      await props.onLeaveSession(activeSession.id);
    }
    setActiveSession(null);
    setView('list');
  };

  return (
    <div className="collab-panel">
      {view === 'list' && (
        <SessionList
          {...props}
          sessions={sessions}
          loading={loading}
          onJoinSession={handleJoinSession}
          onCreateSession={() => setView('create')}
          onRefresh={() => {/* Load sessions */}}
        />
      )}

      {view === 'active' && activeSession && (
        <ActiveSession
          session={activeSession}
          userId={props.userId}
          onLeave={handleLeaveSession}
          onUpdateCursor={(pos) => props.onUpdateCursor(activeSession.id, pos)}
          onUpdateSelection={(sel) => props.onUpdateSelection(activeSession.id, sel)}
        />
      )}

      {view === 'create' && (
        <CreateSessionDialog
          onClose={() => setView('list')}
          onCreate={handleCreateSession}
        />
      )}
    </div>
  );
};

// ============================================================================
// Helper Functions
// ============================================================================

function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  if (minutes > 0) return `${minutes}m`;
  return 'Just now';
}
