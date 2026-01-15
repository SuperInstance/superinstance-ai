/**
 * Agent Interface Panel - Spatial AI agent interaction
 *
 * Provides interface for interacting with AI agents in the spatial computing environment.
 * Agents exist as 3D avatars and can be engaged through natural conversation.
 *
 * @module AgentInterfacePanel
 */

import * as React from 'react';
import { SpatialComputingAPI, AgentAvatar } from '../../common';

interface AgentInterfacePanelProps {
  spatialAPI: SpatialComputingAPI;
  eventEmitter: any;
}

interface AgentInterfacePanelState {
  agents: AgentAvatar[];
  activeAgent: string | null;
  conversation: Array<{
    id: string;
    agentId: string;
    agentName: string;
    message: string;
    timestamp: number;
    type: 'user' | 'agent';
    avatar?: string;
  }>;
  userInput: string;
  isListening: boolean;
  taskStatus: Array<{
    agentId: string;
    taskId: string;
    type: 'coding' | 'debugging' | 'optimizing';
    progress: number;
    status: 'pending' | 'running' | 'completed' | 'failed';
  }>;
}

export class AgentInterfacePanel extends React.Component<AgentInterfacePanelProps, AgentInterfacePanelState> {
  private conversationEnd: HTMLDivElement | null = null;
  private recognition: any = null;

  constructor(props: AgentInterfacePanelProps) {
    super(props);
    this.state = {
      agents: [],
      activeAgent: null,
      conversation: [],
      userInput: '',
      isListening: false,
      taskStatus: []
    };

    this.setupVoiceRecognition();
    this.setupEventListeners();
  }

  componentDidMount() {
    this.fetchAgents();
    this.scrollToBottom();
  }

  componentWillUnmount() {
    this.cleanupVoiceRecognition();
  }

  /**
   * Setup voice recognition
   */
  private setupVoiceRecognition = (): void => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || (window as any).webkitSpeechRecognition;
      this.recognition = new SpeechRecognition();

      this.recognition.continuous = false;
      this.recognition.interimResults = true;
      this.recognition.lang = 'en-US';

      this.recognition.onresult = (event: any) => {
        const transcript = Array.from(event.results)
          .map((result: any) => result[0])
          .map(result => result.transcript)
          .join('');

        this.setState({ userInput: transcript });
      };

      this.recognition.onend = () => {
        this.setState({ isListening: false });
      };
    }
  };

  /**
   * Cleanup voice recognition
   */
  private cleanupVoiceRecognition = (): void => {
    if (this.recognition) {
      this.recognition.stop();
    }
  };

  /**
   * Setup event listeners
   */
  private setupEventListeners = (): void => {
    const { eventEmitter } = this.props;

    // Listen to agent updates
    this.removeAgentListener = eventEmitter.on('agentUpdated', (agent: AgentAvatar) => {
      this.updateAgent(agent);
    });

    // Listen to agent messages
    this.removeMessageListener = eventEmitter.on('agentMessage', (message: any) => {
      this.addAgentMessage(message);
    });

    // Listen to task updates
    this.removeTaskListener = eventEmitter.on('taskUpdate', (task: any) => {
      this.updateTask(task);
    });
  };

  /**
   * Scroll conversation to bottom
   */
  private scrollToBottom = (): void => {
    setTimeout(() => {
      if (this.conversationEnd) {
        this.conversationEnd.scrollIntoView({ behavior: 'smooth' });
      }
    }, 100);
  };

  /**
   * Fetch agents from backend
   */
  private fetchAgents = async (): Promise<void> => {
    try {
      // Mock agent data - in real implementation, this would fetch from backend
      const mockAgents: AgentAvatar[] = [
        {
          id: 'lambda-ai',
          agentType: 'lambda',
          position: { x: 5, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
          scale: { x: 1, y: 1, z: 1 },
          animations: {
            idle: 'idle',
            active: 'active',
            working: 'working',
            error: 'error'
          },
          interactions: []
        },
        {
          id: 'xi-debugger',
          agentType: 'xi',
          position: { x: -5, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
          scale: { x: 1, y: 1, z: 1 },
          animations: {
            idle: 'idle',
            active: 'active',
            working: 'debugging',
            error: 'error'
          },
          interactions: []
        }
      ];

      this.setState({ agents: mockAgents });
    } catch (error) {
      console.error('Failed to fetch agents:', error);
    }
  };

  /**
   * Update agent in state
   */
  private updateAgent = (agent: AgentAvatar): void => {
    this.setState(prevState => ({
      agents: prevState.agents.map(a =>
        a.id === agent.id ? agent : a
      )
    }));
  };

  /**
   * Add agent message to conversation
   */
  private addAgentMessage = (message: any): void => {
    this.setState(prevState => ({
      conversation: [
        ...prevState.conversation,
        {
          id: `msg_${Date.now()}`,
          agentId: message.agentId,
          agentName: message.agentName,
          message: message.content,
          timestamp: Date.now(),
          type: 'agent',
          avatar: this.getAgentAvatar(message.agentId)
        }
      ]
    }));
  };

  /**
   * Update task status
   */
  private updateTask = (task: any): void => {
    this.setState(prevState => ({
      taskStatus: prevState.taskStatus.map(t =>
        t.taskId === task.taskId ? task : t
      )
    }));
  };

  /**
   * Get agent avatar emoji
   */
  private getAgentAvatar = (agentId: string): string => {
    const agent = this.state.agents.find(a => a.id === agentId);
    if (!agent) return '🤖';

    switch (agent.agentType) {
      case 'lambda':
        return '⚡';
      case 'xi':
        return '🧠';
      case 'mu':
        return '✨';
      case 'pi':
        return '🌐';
      case 'tau':
        return '🎯';
      case 'kappa':
        return '🔧';
      default:
        return '🤖';
    }
  };

  /**
   * Handle agent selection
   */
  private handleAgentSelect = (agentId: string): void => {
    this.setState({ activeAgent: agentId });
  };

  /**
   * Handle sending a message
   */
  private handleSendMessage = async (): Promise<void> => {
    const { userInput, activeAgent } = this.state;

    if (!userInput.trim() || !activeAgent) return;

    try {
      // Add user message to conversation
      this.setState(prevState => ({
        conversation: [
          ...prevState.conversation,
          {
            id: `msg_${Date.now()}`,
            agentId: 'user',
            agentName: 'You',
            message: userInput,
            timestamp: Date.now(),
            type: 'user'
          }
        ],
        userInput: ''
      }));

      // Send message to agent
      await this.props.spatialAPI.sendMessageToAgent(activeAgent, userInput);

      // Clear input
      this.setState({ userInput: '' });
      this.scrollToBottom();
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  };

  /**
   * Handle voice input toggle
   */
  private handleVoiceToggle = (): void => {
    if (!this.recognition) return;

    if (this.state.isListening) {
      this.recognition.stop();
    } else {
      this.recognition.start();
      this.setState({ isListening: true });
    }
  };

  /**
   * Handle clear conversation
   */
  private handleClearConversation = (): void => {
    this.setState({ conversation: [] });
  };

  /**
   * Handle request agent task
   */
  private handleRequestTask = async (taskType: 'coding' | 'debugging' | 'optimizing'): Promise<void> => {
    const { activeAgent } = this.state;

    if (!activeAgent) return;

    try {
      const taskId = `task_${Date.now()}`;

      // Add task to status
      this.setState(prevState => ({
        taskStatus: [
          ...prevState.taskStatus,
          {
            agentId: activeAgent,
            taskId,
            type: taskType,
            progress: 0,
            status: 'pending'
          }
        ]
      }));

      // Request task from agent
      await this.props.spatialAPI.requestAgentTask(activeAgent, taskType);

      this.showNotification(`Task requested: ${taskType}`, 'success');
    } catch (error) {
      console.error('Failed to request task:', error);
      this.showNotification('Failed to request task', 'error');
    }
  };

  /**
   * Show notification
   */
  private showNotification = (message: string, type: 'success' | 'error' | 'info'): void => {
    const notification = document.createElement('div');
    notification.className = `agent-interface-notification ${type}`;
    notification.textContent = message;

    document.body.appendChild(notification);

    setTimeout(() => {
      notification.remove();
    }, 3000);
  };

  render() {
    const {
      agents,
      activeAgent,
      conversation,
      userInput,
      isListening,
      taskStatus
    } = this.state;

    const activeAgentData = agents.find(a => a.id === activeAgent);
    const activeTasks = taskStatus.filter(t => t.agentId === activeAgent);

    return (
      <div className="agent-interface-panel">
        {/* Agent selection */}
        <div className="agent-selection">
          <h3>🤖 Agents</h3>
          <div className="agents-list">
            {agents.map(agent => (
              <div
                key={agent.id}
                className={`agent-item ${activeAgent === agent.id ? 'active' : ''}`}
                onClick={() => this.handleAgentSelect(agent.id)}
              >
                <div className="agent-avatar">
                  {this.getAgentAvatar(agent.id)}
                </div>
                <div className="agent-info">
                  <div className="agent-name">{agent.id}</div>
                  <div className="agent-type">
                    {agent.agentType.toUpperCase()}
                  </div>
                </div>
                <div className="agent-status">
                  {agent.interactions.length > 0 ? '🟢 Active' : '⚪ Idle'}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Active agent info */}
        {activeAgentData && (
          <div className="active-agent-info">
            <div className="agent-header">
              <div className="agent-avatar-large">
                {this.getAgentAvatar(activeAgentData.id)}
              </div>
              <div className="agent-details">
                <h4>{activeAgentData.id}</h4>
                <p>Type: {activeAgentData.agentType}</p>
                <div className="agent-actions">
                  <button
                    onClick={() => this.handleRequestTask('coding')}
                    title="Request coding task"
                  >
                    💻 Code
                  </button>
                  <button
                    onClick={() => this.handleRequestTask('debugging')}
                    title="Request debugging task"
                  >
                    🐛 Debug
                  </button>
                  <button
                    onClick={() => this.handleRequestTask('optimizing')}
                    title="Request optimization task"
                  >
                    ⚡ Optimize
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Task status */}
        {activeTasks.length > 0 && (
          <div className="task-status">
            <h4>Active Tasks</h4>
            {activeTasks.map(task => (
              <div key={task.taskId} className="task-item">
                <div className="task-type">
                  {task.type === 'coding' ? '💻' :
                   task.type === 'debugging' ? '🐛' : '⚡'}
                  {task.type}
                </div>
                <div className="task-progress">
                  <div
                    className="progress-bar"
                    style={{ width: `${task.progress}%` }}
                  ></div>
                  <span>{task.progress}%</span>
                </div>
                <div className="task-status">
                  {task.status === 'pending' ? '⏳' :
                   task.status === 'running' ? '🔄' :
                   task.status === 'completed' ? '✅' : '❌'}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Conversation */}
        <div className="conversation-area">
          <div className="conversation-header">
            <h3>💬 Conversation</h3>
            <button
              className="clear-button"
              onClick={this.handleClearConversation}
            >
              Clear
            </button>
          </div>

          <div className="conversation-messages">
            {conversation.map(message => (
              <div
                key={message.id}
                className={`message-item ${message.type}`}
              >
                <div className="message-avatar">
                  {message.avatar || (message.type === 'user' ? '👤' : '🤖')}
                </div>
                <div className="message-content">
                  <div className="message-header">
                    <span className="message-sender">{message.agentName}</span>
                    <span className="message-time">
                      {new Date(message.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <div className="message-text">{message.message}</div>
                </div>
              </div>
            ))}
            <div ref={el => this.conversationEnd = el} />
          </div>

          {/* Input area */}
          <div className="message-input">
            <input
              type="text"
              value={userInput}
              onChange={(e) => this.setState({ userInput: e.target.value })}
              placeholder={activeAgent ? `Message ${activeAgentData?.id}...` : 'Select an agent to chat'}
              disabled={!activeAgent}
              onKeyPress={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  this.handleSendMessage();
                }
              }}
            />
            <div className="input-actions">
              <button
                className={`voice-button ${isListening ? 'listening' : ''}`}
                onClick={this.handleVoiceToggle}
                disabled={!activeAgent}
                title="Voice input"
              >
                🎤
              </button>
              <button
                className="send-button"
                onClick={this.handleSendMessage}
                disabled={!activeAgent || !userInput.trim()}
                title="Send message"
              >
                ➤
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  private removeAgentListener: (() => void) | null = null;
  private removeMessageListener: (() => void) | null = null;
  private removeTaskListener: (() => void) | null = null;
}