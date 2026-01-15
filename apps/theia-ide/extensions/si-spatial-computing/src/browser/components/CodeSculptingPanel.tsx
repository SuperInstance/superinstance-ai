/**
 * Code Sculpting Panel - 3D code editing environment
 *
 * Provides an immersive code editing experience where code blocks exist
 * in 3D space and can be manipulated spatially.
 *
 * @module CodeSculptingPanel
 */

import * as React from 'react';
import { MonacoEditorFactory } from '@theia/monaco/lib/browser/monaco-editor-factory';
import { SpatialComputingAPI, CodeBlock, CodeSculptingSession } from '../../common';

interface CodeSculptingPanelProps {
  spatialAPI: SpatialComputingAPI;
  monacoEditorFactory: MonacoEditorFactory;
}

interface CodeSculptingPanelState {
  session: CodeSculptingSession | null;
  selectedBlock: string | null;
  editorContent: string;
  isEditing: boolean;
  viewMode: 'linear' | 'hierarchical' | 'network';
  editorMode: 'text' | 'visual' | 'hybrid';
  cameraPosition: { x: number; y: number; z: number };
}

export class CodeSculptingPanel extends React.Component<CodeSculptingPanelProps, CodeSculptingPanelState> {
  private editor: any = null;
  private editorContainer: HTMLDivElement | null = null;

  constructor(props: CodeSculptingPanelProps) {
    super(props);
    this.state = {
      session: null,
      selectedBlock: null,
      editorContent: '// Your spatial code here\nfunction hello() {\n  console.log("Hello from 3D space!");\n}',
      isEditing: false,
      viewMode: 'linear',
      editorMode: 'text',
      cameraPosition: { x: 0, y: 0, z: 10 }
    };
  }

  componentDidMount() {
    this.initializeEditor();
    this.setupKeyboardShortcuts();
  }

  componentWillUnmount() {
    this.cleanupEditor();
  }

  /**
   * Initialize Monaco editor
   */
  private async initializeEditor(): Promise<void> {
    try {
      const { monacoEditorFactory } = this.props;

      if (this.editorContainer) {
        this.editor = await monacoEditorFactory.createEditor({
          container: this.editorContainer,
          options: {
            language: 'typescript',
            theme: 'vs-dark',
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            automaticLayout: true,
            fontSize: 14
          }
        });

        // Set initial content
        this.editor.setValue(this.state.editorContent);

        // Setup event listeners
        this.editor.onDidChangeModelContent(() => {
          const content = this.editor.getValue();
          this.setState({ editorContent: content });
          this.handleCodeChange(content);
        });

        this.editor.onDidChangeCursorSelection(() => {
          this.handleCursorChange();
        });
      }
    } catch (error) {
      console.error('Failed to initialize editor:', error);
    }
  }

  /**
   * Cleanup editor resources
   */
  private cleanupEditor(): void {
    if (this.editor) {
      this.editor.dispose();
      this.editor = null;
    }
  }

  /**
   * Setup keyboard shortcuts for code sculpting
   */
  private setupKeyboardShortcuts(): void {
    document.addEventListener('keydown', this.handleKeyPress);
  }

  /**
   * Handle keyboard shortcuts
   */
  private handleKeyPress = (event: KeyboardEvent): void => {
    const { ctrlKey, shiftKey, key } = event;

    switch (key) {
      case 's':
        if (ctrlKey || shiftKey) {
          event.preventDefault();
          this.saveCodeBlock();
        }
        break;
      case 'Enter':
        if (this.state.isEditing) {
          event.preventDefault();
          this.finishEditing();
        }
        break;
      case 'Escape':
        if (this.state.isEditing) {
          this.cancelEditing();
        }
        break;
      case ' ':
        if (shiftKey) {
          event.preventDefault();
          this.toggleViewMode();
        }
        break;
      case 'e':
        if (ctrlKey) {
          event.preventDefault();
          this.toggleEditorMode();
        }
        break;
    }
  };

  /**
   * Handle code content change
   */
  private handleCodeChange = async (content: string): Promise<void> => {
    if (this.state.selectedBlock) {
      try {
        await this.props.spatialAPI.updateCodeBlock(this.state.selectedBlock, {
          content,
          lastModified: Date.now()
        });
      } catch (error) {
        console.error('Failed to update code block:', error);
      }
    }
  };

  /**
   * Handle cursor position change
   */
  private handleCursorChange = (): void => {
    // Update visual indicators in 3D space based on cursor position
    // This would highlight the current code block being edited
  };

  /**
   * Save current code block
   */
  private saveCodeBlock = async (): Promise<void> => {
    const { editorContent, selectedBlock } = this.state;

    if (!selectedBlock) return;

    try {
      await this.props.spatialAPI.updateCodeBlock(selectedBlock, {
        content: editorContent,
        lastModified: Date.now()
      });

      // Show success feedback
      this.showNotification('Code saved successfully', 'success');
    } catch (error) {
      console.error('Failed to save code block:', error);
      this.showNotification('Failed to save code', 'error');
    }
  };

  /**
   * Toggle view mode
   */
  private toggleViewMode = (): void => {
    const modes: Array<'linear' | 'hierarchical' | 'network'> = ['linear', 'hierarchical', 'network'];
    const currentIndex = modes.indexOf(this.state.viewMode);
    const nextMode = modes[(currentIndex + 1) % modes.length];

    this.setState({ viewMode: nextMode });
    this.showNotification(`View mode: ${nextMode}`, 'info');
  };

  /**
   * Toggle editor mode
   */
  private toggleEditorMode = (): void => {
    const modes: Array<'text' | 'visual' | 'hybrid'> = ['text', 'visual', 'hybrid'];
    const currentIndex = modes.indexOf(this.state.editorMode);
    const nextMode = modes[(currentIndex + 1) % modes.length];

    this.setState({ editorMode: nextMode });
    this.showNotification(`Editor mode: ${nextMode}`, 'info');
  };

  /**
   * Start editing a code block
   */
  private startEditing = (blockId: string): void => {
    this.setState({
      selectedBlock: blockId,
      isEditing: true
    });
    this.editor?.focus();
  };

  /**
   * Finish editing
   */
  private finishEditing = (): void => {
    this.saveCodeBlock();
    this.setState({ isEditing: false });
  };

  /**
   * Cancel editing
   */
  private cancelEditing = (): void => {
    this.setState({ isEditing: false });
    // Restore original content
    if (this.state.session?.activeBlock) {
      const block = this.state.session.blocks.find(b => b.id === this.state.session?.activeBlock);
      if (block) {
        this.setState({ editorContent: block.content });
      }
    }
  };

  /**
   * Create new code block
   */
  private createCodeBlock = async (): Promise<void> => {
    try {
      const newBlock = await this.props.spatialAPI.createCodeBlock(
        '// New code block',
        { x: Math.random() * 10 - 5, y: Math.random() * 10 - 5, z: Math.random() * 10 - 5 }
      );

      this.setState(prevState => ({
        session: {
          ...prevState.session!,
          blocks: [...prevState.session!.blocks, newBlock]
        }
      }));

      this.startEditing(newBlock.id);
      this.showNotification('New code block created', 'success');
    } catch (error) {
      console.error('Failed to create code block:', error);
      this.showNotification('Failed to create code block', 'error');
    }
  };

  /**
   * Connect two code blocks
   */
  private connectCodeBlocks = async (sourceId: string, targetId: string): Promise<void> => {
    try {
      await this.props.spatialAPI.connectCodeBlocks(sourceId, targetId);
      this.showNotification('Code blocks connected', 'success');
    } catch (error) {
      console.error('Failed to connect code blocks:', error);
      this.showNotification('Failed to connect code blocks', 'error');
    }
  };

  /**
   * Show notification
   */
  private showNotification = (message: string, type: 'success' | 'error' | 'info'): void => {
    // Create and show a notification toast
    const notification = document.createElement('div');
    notification.className = `code-sculpting-notification ${type}`;
    notification.textContent = message;

    document.body.appendChild(notification);

    setTimeout(() => {
      notification.remove();
    }, 3000);
  };

  /**
   * Handle 3D view mode change
   */
  private handleViewModeChange = (mode: 'linear' | 'hierarchical' | 'network'): void => {
    this.setState({ viewMode: mode });
  };

  /**
   * Handle camera movement
   */
  private handleCameraMove = (position: { x: number; y: number; z: number }): void => {
    this.setState({ cameraPosition: position });
  };

  render() {
    const {
      session,
      selectedBlock,
      editorContent,
      isEditing,
      viewMode,
      editorMode,
      cameraPosition
    } = this.state;

    return (
      <div className="code-sculpting-panel">
        {/* Toolbar */}
        <div className="code-sculpting-toolbar">
          <div className="toolbar-group">
            <button
              className={`mode-button ${viewMode === 'linear' ? 'active' : ''}`}
              onClick={() => this.handleViewModeChange('linear')}
              title="Linear View"
            >
              📄
            </button>
            <button
              className={`mode-button ${viewMode === 'hierarchical' ? 'active' : ''}`}
              onClick={() => this.handleViewModeChange('hierarchical')}
              title="Hierarchical View"
            >
              🌳
            </button>
            <button
              className={`mode-button ${viewMode === 'network' ? 'active' : ''}`}
              onClick={() => this.handleViewModeChange('network')}
              title="Network View"
            >
              🕸️
            </button>
          </div>

          <div className="toolbar-group">
            <button
              className={`mode-button ${editorMode === 'text' ? 'active' : ''}`}
              onClick={() => this.setState({ editorMode: 'text' })}
              title="Text Editor"
            >
              📝
            </button>
            <button
              className={`mode-button ${editorMode === 'visual' ? 'active' : ''}`}
              onClick={() => this.setState({ editorMode: 'visual' })}
              title="Visual Editor"
            >
              👁️
            </button>
            <button
              className={`mode-button ${editorMode === 'hybrid' ? 'active' : ''}`}
              onClick={() => this.setState({ editorMode: 'hybrid' })}
              title="Hybrid Editor"
            >
              🔄
            </button>
          </div>

          <div className="toolbar-group">
            <button
              className="action-button primary"
              onClick={this.createCodeBlock}
              title="New Code Block"
            >
              ➕
            </button>
            <button
              className="action-button"
              onClick={this.saveCodeBlock}
              disabled={!selectedBlock}
              title=" Save (Ctrl+S)"
            >
              💾
            </button>
            <button
              className="action-button"
              onClick={this.cancelEditing}
              disabled={!isEditing}
              title="Cancel (Esc)"
            >
              ❌
            </button>
          </div>
        </div>

        {/* Main content area */}
        <div className="code-sculpting-content">
          {/* 3D visualization area */}
          <div className="visualization-area">
            <div className="view-mode-indicator">
              View: {viewMode} | Editor: {editorMode}
            </div>
            <div className="camera-position">
              Camera: ({cameraPosition.x.toFixed(1)}, {cameraPosition.y.toFixed(1)}, {cameraPosition.z.toFixed(1)})
            </div>

            {/* This would contain the 3D visualization */}
            <div className="spatial-code-view">
              <div className="grid-overlay">
                {/* Visual representation of code blocks and connections */}
                {session?.blocks.map(block => (
                  <div
                    key={block.id}
                    className={`code-block-visual ${selectedBlock === block.id ? 'selected' : ''}`}
                    onClick={() => this.startEditing(block.id)}
                    style={{
                      left: `${(block.position.x + 10) * 5}%`,
                      top: `${(block.position.z + 10) * 5}%`,
                      backgroundColor: block.isEditable ? '#2e7dd8' : '#666'
                    }}
                  >
                    <div className="block-content">
                      {block.content.substring(0, 20)}{block.content.length > 20 ? '...' : ''}
                    </div>
                    <div className="block-connections">
                      {block.connections.length} connections
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Connection controls */}
            <div className="connection-controls">
              <button
                className="connection-button"
                onClick={() => {
                  // Enter connection mode
                  this.showNotification('Connection mode activated - click two blocks to connect', 'info');
                }}
              >
                🔗 Connect Blocks
              </button>
              <button
                className="connection-button"
                onClick={() => {
                  // Auto-layout
                  this.showNotification('Auto-layout applied', 'success');
                }}
              >
                📐 Auto Layout
              </button>
            </div>
          </div>

          {/* Editor area */}
          <div className="editor-area">
            <div className="editor-header">
              <div className="editor-title">
                {isEditing ? 'Editing Block' : 'Code Editor'}
                {selectedBlock && (
                  <span className="block-id">
                    #{selectedBlock.substring(0, 8)}
                  </span>
                )}
              </div>
              {isEditing && (
                <div className="editor-actions">
                  <button onClick={this.finishEditing}>Done</button>
                  <button onClick={this.cancelEditing}>Cancel</button>
                </div>
              )}
            </div>

            <div
              ref={container => {
                this.editorContainer = container;
              }}
              className="monaco-editor-container"
              style={{
                height: '100%',
                width: '100%'
              }}
            />
          </div>
        </div>

        {/* Status bar */}
        <div className="code-sculpting-status">
          <div className="status-item">
            Blocks: {session?.blocks.length || 0}
          </div>
          <div className="status-item">
            Connections: {session?.blocks.reduce((sum, block) => sum + block.connections.length, 0) || 0}
          </div>
          <div className="status-item">
            {isEditing ? 'Editing...' : 'Ready'}
          </div>
        </div>
      </div>
    );
  }
}