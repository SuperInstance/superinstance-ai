/**
 * Spatial Collaboration Panel - Multi-user spatial workspace interface
 *
 * Provides real-time collaboration features for multiple developers in
 * the spatial computing environment.
 *
 * @module SpatialCollaborationPanel
 */

import * as React from 'react';
import { SpatialUser, SpatialComponent } from '../../common';

interface SpatialCollaborationPanelProps {
  spatialAPI: any;
  eventEmitter: any;
  expanded?: boolean;
}

interface SpatialCollaborationPanelState {
  users: SpatialUser[];
  selectedUser: string | null;
  annotations: Array<{
    id: string;
    userId: string;
    message: string;
    timestamp: number;
    position: { x: number; y: number; z: number };
  }>;
  chatMessages: Array<{
    id: string;
    userId: string;
    userName: string;
    message: string;
    timestamp: number;
    type: 'text' | 'gesture' | 'system';
  }>;
  newMessage: string;
  isExpanded: boolean;
}

export class SpatialCollaborationPanel extends React.Component<SpatialCollaborationPanelProps, SpatialCollaborationPanelState> {
  private updateInterval: NodeJS.Timeout | null = null;

  constructor(props: SpatialCollaborationPanelProps) {
    super(props);
    this.state = {
      users: [],
      selectedUser: null,
      annotations: [],
      chatMessages: [],
      newMessage: '',
      isExpanded: props.expanded || false
    };

    this.setupEventListeners();
  }

  componentDidMount() {
    // Start periodic updates
    this.startPeriodicUpdates();
  }

  componentWillUnmount() {
    this.stopPeriodicUpdates();
  }

  /**
   * Setup event listeners for collaboration events
   */
  private setupEventListeners(): void {
    const { eventEmitter } = this.props;

    // Listen to user updates
    this.removeUserListener = eventEmitter.on('userUpdated', (user: SpatialUser) => {
      this.updateUser(user);
    });

    // Listen to annotations
    this.removeAnnotationListener = eventEmitter.on('annotationAdded', (annotation: any) => {
      this.addAnnotation(annotation);
    });

    // Listen to chat messages
    this.removeChatListener = eventEmitter.on('chatMessage', (message: any) => {
      this.addChatMessage(message);
    });
  }

  /**
   * Start periodic updates for collaboration data
   */
  private startPeriodicUpdates(): void {
    this.updateInterval = setInterval(async () => {
      await this.fetchCollaborationData();
    }, 2000); // Update every 2 seconds
  }

  /**
   * Stop periodic updates
   */
  private stopPeriodicUpdates(): void {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }
  }

  /**
   * Fetch collaboration data from backend
   */
  private async fetchCollaborationData(): Promise<void> {
    try {
      const response = await fetch('/collaboration?sessionId=default');
      const data = await response.json();
      this.setState({ users: data.users || [] });
    } catch (error) {
      console.error('Failed to fetch collaboration data:', error);
    }
  }

  /**
   * Update user in state
   */
  private updateUser(user: SpatialUser): void {
    this.setState(prevState => ({
      users: prevState.users.map(u =>
        u.id === user.id ? user : u
      )
    }));
  }

  /**
   * Add annotation to state
   */
  private addAnnotation(annotation: any): void {
    this.setState(prevState => ({
      annotations: [
        ...prevState.annotations,
        {
          id: `anno_${Date.now()}`,
          userId: annotation.userId,
          message: annotation.message,
          timestamp: Date.now(),
          position: annotation.position
        }
      ]
    }));
  }

  /**
   * Add chat message to state
   */
  private addChatMessage(message: any): void {
    this.setState(prevState => ({
      chatMessages: [
        ...prevState.chatMessages,
        {
          id: `msg_${Date.now()}`,
          userId: message.userId,
          userName: message.userName,
          message: message.message,
          timestamp: Date.now(),
          type: message.type || 'text'
        }
      ]
    }));
  }

  /**
   * Handle sending a chat message
   */
  private handleSendMessage = async (): Promise<void> => {
    const { newMessage } = this.state;
    if (!newMessage.trim()) return;

    try {
      await fetch('/collaboration', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'chat_message',
          message: newMessage,
          sessionId: 'default'
        })
      });

      this.setState({ newMessage: '' });
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  };

  /**
   * Handle user selection
   */
  private handleUserSelect = (userId: string): void => {
    this.setState({ selectedUser: userId });
  };

  /**
   * Handle toggle expansion
   */
  private handleToggleExpand = (): void => {
    this.setState(prevState => ({
      isExpanded: !prevState.isExpanded
    }));
  };

  /**
   * Handle share annotation
   */
  private handleShareAnnotation = async (): Promise<void> => {
    try {
      await fetch('/collaboration', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'annotation',
          message: this.state.newMessage,
          position: { x: 0, y: 0, z: 0 }, // Would be actual position
          sessionId: 'default'
        })
      });

      this.setState({ newMessage: '' });
    } catch (error) {
      console.error('Failed to share annotation:', error);
    }
  };

  render() {
    const {
      users,
      selectedUser,
      annotations,
      chatMessages,
      newMessage,
      isExpanded
    } = this.state;

    const panelWidth = isExpanded ? '400px' : '300px';

    return (
      <div className="spatial-collaboration-panel" style={{ width: panelWidth }}>
        {/* Header */}
        <div className="panel-header">
          <div className="panel-title">
            <span>👥 Collaboration</span>
            <span className="user-count">({users.length})</span>
          </div>
          <button
            className="expand-toggle"
            onClick={this.handleToggleExpand}
          >
            {isExpanded ? '«' : '»'}
          </button>
        </div>

        <div className="panel-content" style={{ display: isExpanded ? 'flex' : 'none' }}>
          {/* Active Users */}
          <div className="users-section">
            <h3>Active Users</h3>
            <div className="users-list">
              {users.map(user => (
                <div
                  key={user.id}
                  className={`user-item ${selectedUser === user.id ? 'selected' : ''}`}
                  onClick={() => this.handleUserSelect(user.id)}
                >
                  <div className="user-avatar">
                    {user.avatar || '👤'}
                  </div>
                  <div className="user-info">
                    <div className="user-name">{user.name}</div>
                    <div className="user-status">
                      {user.activeComponent ? 'Working' : 'Active'}
                    </div>
                  </div>
                  <div className="user-position">
                    ({Math.round(user.position.x)}, {Math.round(user.position.y)}, {Math.round(user.position.z)})
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Annotations */}
          <div className="annotations-section">
            <h3>Annotations ({annotations.length})</h3>
            <div className="annotations-list">
              {annotations.slice(-5).map(annotation => {
                const user = users.find(u => u.id === annotation.userId);
                return (
                  <div key={annotation.id} className="annotation-item">
                    <div className="annotation-header">
                      <span className="annotation-user">{user?.name || 'Unknown'}</span>
                      <span className="annotation-time">
                        {new Date(annotation.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <div className="annotation-message">{annotation.message}</div>
                    <div className="annotation-position">
                      Position: ({Math.round(annotation.position.x)}, {Math.round(annotation.position.y)})
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Chat */}
          <div className="chat-section">
            <h3>Chat</h3>
            <div className="chat-messages">
              {chatMessages.slice(-10).map(message => {
                const user = users.find(u => u.id === message.userId);
                return (
                  <div key={message.id} className={`chat-message ${message.type}`}>
                    <div className="chat-header">
                      <span className="chat-user">{user?.name || 'Unknown'}</span>
                      <span className="chat-time">
                        {new Date(message.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <div className="chat-content">{message.message}</div>
                  </div>
                );
              })}
            </div>
            <div className="chat-input">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => this.setState({ newMessage: e.target.value })}
                placeholder="Type a message..."
                onKeyPress={(e) => {
                  if (e.key === 'Enter') this.handleSendMessage();
                }}
              />
              <button onClick={this.handleSendMessage}>Send</button>
            </div>
          </div>

          {/* Actions */}
          <div className="collaboration-actions">
            <button
              className="action-button primary"
              onClick={this.handleShareAnnotation}
            >
              📍 Share Annotation
            </button>
            <button
              className="action-button secondary"
              onClick={() => {
                // Invite user action
              }}
            >
              📤 Invite User
            </button>
          </div>
        </div>
      </div>
    );
  }

  private removeUserListener: (() => void) | null = null;
  private removeAnnotationListener: (() => void) | null = null;
  private removeChatListener: (() => void) | null = null;
}