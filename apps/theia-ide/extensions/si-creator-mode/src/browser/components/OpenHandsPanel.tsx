/**
 * si-creator-mode - OpenHands Panel Component
 *
 * Left column panel containing:
 * - AI Chat interface for agentic coding
 * - Integrated terminal
 * - File browser
 */

import * as React from 'react';
import { ChatMessage } from '../../common';

// ============================================================================
// Types
// ============================================================================

interface OpenHandsPanelProps {
  visible: boolean;
  activeTab: 'chat' | 'terminal' | 'files';
  terminalVisible: boolean;
  onTabChange: (tab: 'chat' | 'terminal' | 'files') => void;
  onToggleTerminal: () => void;
}

// ============================================================================
// OpenHands Panel Component
// ============================================================================

export const OpenHandsPanel: React.FC<OpenHandsPanelProps> = ({
  visible,
  activeTab,
  terminalVisible,
  onTabChange,
  onToggleTerminal,
}) => {
  // Chat state
  const [messages, setMessages] = React.useState<ChatMessage[]>([
    {
      id: '1',
      role: 'assistant',
      content: 'Hello! I\'m your AI coding assistant. I can help you create game assets, write code, and design characters. What would you like to work on today?',
      timestamp: Date.now(),
    },
  ]);
  const [inputValue, setInputValue] = React.useState('');
  const [isProcessing, setIsProcessing] = React.useState(false);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  // Terminal state
  const [terminalHistory, setTerminalHistory] = React.useState<string[]>([
    'Welcome to SuperInstance.AI Terminal',
    'Type "help" for available commands',
    '',
  ]);
  const [terminalInput, setTerminalInput] = React.useState('');

  // Files state
  const [expandedFolders, setExpandedFolders] = React.useState<Set<string>>(new Set(['/', '/assets', '/src']));

  // Auto-scroll to bottom of messages
  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // ============================================================================
  // Chat Handlers
  // ============================================================================

  const handleSendMessage = () => {
    if (!inputValue.trim()) return;

    const userMessage: ChatMessage = {
      id: `msg_${Date.now()}`,
      role: 'user',
      content: inputValue,
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue('');
    setIsProcessing(true);

    // Simulate AI response
    setTimeout(() => {
      const aiResponse: ChatMessage = {
        id: `msg_${Date.now() + 1}`,
        role: 'assistant',
        content: generateMockResponse(inputValue),
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, aiResponse]);
      setIsProcessing(false);
    }, 1500);
  };

  const generateMockResponse = (input: string): string => {
    const lowerInput = input.toLowerCase();

    if (lowerInput.includes('character') || lowerInput.includes('npc')) {
      return 'I can help you create a character! Let me open the Character Sheet editor in the center panel. You can define attributes, skills, and backstory. What kind of character are you creating?';
    } else if (lowerInput.includes('asset') || lowerInput.includes('model') || lowerInput.includes('texture')) {
      return 'Great! I\'ll switch the center panel to Asset Generator mode. You can specify parameters like poly count, style, and format. What type of asset do you need?';
    } else if (lowerInput.includes('code') || lowerInput.includes('script')) {
      return 'I can help write GDScript, TypeScript, or Python code for your project. Please describe the functionality you need, and I\'ll generate the code with proper documentation.';
    } else if (lowerInput.includes('scene') || lowerInput.includes('level')) {
      return 'I can help you design a scene! I can generate a 3D environment layout in the Godot panel. What setting are you building - a dungeon, forest, city, or something else?';
    } else {
      return 'I understand you want help with "' + input + '". Let me assist you with this. I can coordinate across multiple AI agents to help you achieve your goal. What specific aspect would you like to focus on first?';
    }
  };

  // ============================================================================
  // Terminal Handlers
  // ============================================================================

  const handleTerminalCommand = () => {
    if (!terminalInput.trim()) return;

    setTerminalHistory((prev) => [...prev, `$ ${terminalInput}']);
    const command = terminalInput.trim().toLowerCase();
    setTerminalInput('');

    // Simulate command execution
    setTimeout(() => {
      let output = '';
      if (command === 'help') {
        output = 'Available commands:\n  - status: Show project status\n  - build: Build project\n  - deploy: Deploy to cloud\n  - test: Run tests\n  - godot: Launch Godot editor\n  - clear: Clear terminal';
      } else if (command === 'status') {
        output = 'Project: StudyLoG.AI\nBranch: main\nCommit: 3a7f9c2 (Add Creator Mode)\nStatus: Ready';
      } else if (command === 'clear') {
        setTerminalHistory(['Terminal cleared', '']);
        return;
      } else if (command === 'godot') {
        output = 'Launching Godot Editor...';
      } else {
        output = `Command not found: ${command}`;
      }
      setTerminalHistory((prev) => [...prev, output, '']);
    }, 300);
  };

  // ============================================================================
  // File Tree Handlers
  // ============================================================================

  const toggleFolder = (path: string) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  };

  // ============================================================================
  // File Tree Structure
  // ============================================================================

  const fileTree = [
    {
      name: 'src',
      path: '/src',
      type: 'folder',
      children: [
        { name: 'main.ts', path: '/src/main.ts', type: 'file' },
        { name: 'character.ts', path: '/src/character.ts', type: 'file' },
        { name: 'utils.ts', path: '/src/utils.ts', type: 'file' },
      ],
    },
    {
      name: 'assets',
      path: '/assets',
      type: 'folder',
      characters: [
        { name: 'models', path: '/assets/models', type: 'folder', children: [
          { name: 'hero.gltf', path: '/assets/models/hero.gltf', type: 'file' },
          { name: 'enemy.gltf', path: '/assets/models/enemy.gltf', type: 'file' },
        ]},
        { name: 'textures', path: '/assets/textures', type: 'folder', children: [
          { name: 'grass.png', path: '/assets/textures/grass.png', type: 'file' },
          { name: 'stone.png', path: '/assets/textures/stone.png', type: 'file' },
        ]},
      ],
    },
    {
      name: 'scenes',
      path: '/scenes',
      type: 'folder',
      children: [
        { name: 'main.tscn', path: '/scenes/main.tscn', type: 'file' },
        { name: 'ui.tscn', path: '/scenes/ui.tscn', type: 'file' },
      ],
    },
  ];

  // ============================================================================
  // Render
  // ============================================================================

  if (!visible) return null;

  return (
    <div className="si-openhands-panel">
      {/* Panel Tabs */}
      <div className="si-panel-tabs">
        <button
          className={`si-tab-btn ${activeTab === 'chat' ? 'active' : ''}`}
          onClick={() => onTabChange('chat')}
        >
          <i className="fa fa-comments" />
          <span>AI Chat</span>
        </button>
        <button
          className={`si-tab-btn ${activeTab === 'terminal' ? 'active' : ''}`}
          onClick={() => onTabChange('terminal')}
        >
          <i className="fa fa-terminal" />
          <span>Terminal</span>
        </button>
        <button
          className={`si-tab-btn ${activeTab === 'files' ? 'active' : ''}`}
          onClick={() => onTabChange('files')}
        >
          <i className="fa fa-folder-tree" />
          <span>Files</span>
        </button>
      </div>

      {/* Panel Content */}
      <div className="si-panel-content">
        {/* Chat Tab */}
        {activeTab === 'chat' && (
          <div className="si-chat-container">
            <div className="si-chat-messages">
              {messages.map((msg) => (
                <div key={msg.id} className={`si-chat-message si-chat-${msg.role}`}>
                  <div className="si-chat-avatar">
                    {msg.role === 'user' ? (
                      <i className="fa fa-user" />
                    ) : (
                      <i className="fa fa-robot" />
                    )}
                  </div>
                  <div className="si-chat-content">
                    <div className="si-chat-text">{msg.content}</div>
                    <div className="si-chat-time">
                      {new Date(msg.timestamp).toLocaleTimeString()}
                    </div>
                  </div>
                </div>
              ))}
              {isProcessing && (
                <div className="si-chat-message si-chat-assistant">
                  <div className="si-chat-avatar">
                    <i className="fa fa-robot" />
                  </div>
                  <div className="si-chat-content">
                    <div className="si-chat-typing">
                      <span></span>
                      <span></span>
                      <span></span>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
            <div className="si-chat-input">
              <input
                type="text"
                placeholder="Ask AI to help with code, assets, or design..."
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
              />
              <button
                className="si-send-btn"
                onClick={handleSendMessage}
                disabled={!inputValue.trim() || isProcessing}
              >
                <i className="fa fa-paper-plane" />
              </button>
            </div>
          </div>
        )}

        {/* Terminal Tab */}
        {activeTab === 'terminal' && (
          <div className="si-terminal-container">
            <div className="si-terminal-output">
              {terminalHistory.map((line, i) => (
                <div key={i} className="si-terminal-line">
                  {line}
                </div>
              ))}
            </div>
            <div className="si-terminal-input">
              <span className="si-terminal-prompt">$</span>
              <input
                type="text"
                value={terminalInput}
                onChange={(e) => setTerminalInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleTerminalCommand()}
                autoFocus
              />
            </div>
          </div>
        )}

        {/* Files Tab */}
        {activeTab === 'files' && (
          <div className="si-files-container">
            <div className="si-files-toolbar">
              <button className="si-files-action" title="New File">
                <i className="fa fa-file-plus" />
              </button>
              <button className="si-files-action" title="New Folder">
                <i className="fa fa-folder-plus" />
              </button>
              <button className="si-files-action" title="Refresh">
                <i className="fa fa-sync-alt" />
              </button>
            </div>
            <div className="si-file-tree">
              {fileTree.map((item) => (
                <FileTreeNode
                  key={item.path}
                  item={item}
                  expanded={expandedFolders.has(item.path)}
                  onToggle={toggleFolder}
                  level={0}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// File Tree Node Component
// ============================================================================

interface FileTreeNodeProps {
  item: {
    name: string;
    path: string;
    type: 'folder' | 'file';
    children?: typeof fileTree;
  };
  expanded: boolean;
  onToggle: (path: string) => void;
  level: number;
}

const FileTreeNode: React.FC<FileTreeNodeProps> = ({ item, expanded, onToggle, level }) => {
  const indent = level * 16;

  if (item.type === 'folder') {
    return (
      <div>
        <div
          className="si-file-node si-file-folder"
          style={{ paddingLeft: `${indent + 8}px` }}
          onClick={() => onToggle(item.path)}
        >
          <i className={`fa ${expanded ? 'fa-folder-open' : 'fa-folder'}`} />
          <span>{item.name}</span>
        </div>
        {expanded && item.children && (
          <div>
            {item.children.map((child) => (
              <FileTreeNode
                key={child.path}
                item={child}
                expanded={false}
                onToggle={onToggle}
                level={level + 1}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="si-file-node si-file-file"
      style={{ paddingLeft: `${indent + 8}px` }}
    >
      <i className="fa fa-file-code" />
      <span>{item.name}</span>
    </div>
  );
};
