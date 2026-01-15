/**
 * Codex CLI Panel Widget
 *
 * Main UI component for Codex CLI integration in Theia
 * Provides interface for UI generation, refinement, and preview
 */

import * as React from 'react';
import { injectable, inject, postConstruct } from 'inversify';
import { Widget } from '@theia/core/lib/browser/widgets/widget';
import { MessageService } from '@theia/core/lib/common/message-service';
import { CommandService } from '@theia/core/lib/common/command';

import { CodexCLIBackendServicePath } from '../../node/CodexCLIBackendService';
import type { CodexCLIBackendService } from '../../node/CodexCLIBackendService';
import type { CodexResponse, CodexOptions, GeneratedFile } from '../../common/types';

import './CodexPanelWidget.css';

// ============================================================================
// Codex Panel Widget Component
// ============================================================================

export interface CodexPanelProps {
  backendService: CodexCLIBackendService;
  messageService: MessageService;
  commandService: CommandService;
}

export const CodexPanelWidget: React.FC<CodexPanelProps> = ({
  backendService,
  messageService,
  commandService,
}) => {
  // State
  const [prompt, setPrompt] = React.useState('');
  const [response, setResponse] = React.useState<CodexResponse | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<'generate' | 'preview' | 'files'>('generate');
  const [options, setOptions] = React.useState<CodexOptions>({
    language: 'typescript',
    framework: 'react',
    styling: 'tailwind',
    accessibility: 'aa',
    responsiveness: 'all',
  });

  // Refs
  const previewRef = React.useRef<HTMLIFrameElement>(null);

  // Handlers
  const handleGenerate = async () => {
    if (!prompt.trim()) {
      messageService.warn('Please enter a prompt');
      return;
    }

    setIsLoading(true);
    setResponse(null);

    try {
      const result = await backendService.generateUI(prompt, options);
      setResponse(result);

      if (result.success) {
        messageService.info('UI generated successfully!');
        setActiveTab('preview');
      } else {
        messageService.error(result.errors?.join(', ') || 'Generation failed');
      }
    } catch (error) {
      messageService.error(error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefine = async () => {
    if (!response?.code) {
      messageService.warn('No code to refine');
      return;
    }

    const feedback = prompt('Enter your feedback for refinement:');
    if (!feedback) return;

    setIsLoading(true);

    try {
      const result = await backendService.refineUI(response.code, feedback, options);
      setResponse(result);

      if (result.success) {
        messageService.info('UI refined successfully!');
      }
    } catch (error) {
      messageService.error(error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveFile = async (file: GeneratedFile) => {
    try {
      // Trigger save dialog
      commandService.execute('file.save', {
        content: file.content,
        name: file.path,
      });
      messageService.info(`File saved: ${file.path}`);
    } catch (error) {
      messageService.error(error instanceof Error ? error.message : 'Failed to save file');
    }
  };

  const handleSaveAll = async () => {
    if (!response?.files || response.files.length === 0) {
      messageService.warn('No files to save');
      return;
    }

    try {
      for (const file of response.files) {
        await handleSaveFile(file);
      }
      messageService.info(`Saved ${response.files.length} file(s)`);
    } catch (error) {
      messageService.error(error instanceof Error ? error.message : 'Failed to save files');
    }
  };

  // Update preview when code changes
  React.useEffect(() => {
    if (response?.code && previewRef.current && activeTab === 'preview') {
      const updatePreview = async () => {
        const html = await backendService.previewCode(response.code, options.language || 'typescript');
        previewRef.current?.contentWindow?.document.write(html);
        previewRef.current?.contentWindow?.document.close();
      };
      updatePreview();
    }
  }, [response?.code, activeTab, options.language, backendService]);

  // Render
  return (
    <div className="codex-panel">
      {/* Header */}
      <div className="codex-panel-header">
        <h2>Codex CLI</h2>
        <div className="codex-panel-actions">
          <button
            className="codex-button codex-button-secondary"
            onClick={handleRefine}
            disabled={!response?.code || isLoading}
          >
            Refine
          </button>
          <button
            className="codex-button codex-button-primary"
            onClick={handleGenerate}
            disabled={isLoading}
          >
            {isLoading ? 'Generating...' : 'Generate'}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="codex-tabs">
        <button
          className={`codex-tab ${activeTab === 'generate' ? 'active' : ''}`}
          onClick={() => setActiveTab('generate')}
        >
          Generate
        </button>
        <button
          className={`codex-tab ${activeTab === 'preview' ? 'active' : ''}`}
          onClick={() => setActiveTab('preview')}
          disabled={!response?.code}
        >
          Preview
        </button>
        <button
          className={`codex-tab ${activeTab === 'files' ? 'active' : ''}`}
          onClick={() => setActiveTab('files')}
          disabled={!response?.files || response.files.length === 0}
        >
          Files ({response?.files.length || 0})
        </button>
      </div>

      {/* Content */}
      <div className="codex-panel-content">
        {activeTab === 'generate' && (
          <div className="codex-generate-tab">
            {/* Prompt Input */}
            <div className="codex-input-group">
              <label htmlFor="prompt-input">Describe your UI</label>
              <textarea
                id="prompt-input"
                className="codex-textarea"
                placeholder="e.g., Create a login form with email and password fields, including validation and a 'forgot password' link..."
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={4}
                disabled={isLoading}
              />
            </div>

            {/* Options */}
            <div className="codex-options">
              <div className="codex-option-row">
                <label>Framework</label>
                <select
                  value={options.framework}
                  onChange={(e) => setOptions({ ...options, framework: e.target.value as any })}
                  disabled={isLoading}
                >
                  <option value="react">React</option>
                  <option value="vue">Vue</option>
                  <option value="svelte">Svelte</option>
                  <option value="godot">Godot</option>
                </select>
              </div>

              <div className="codex-option-row">
                <label>Language</label>
                <select
                  value={options.language}
                  onChange={(e) => setOptions({ ...options, language: e.target.value as any })}
                  disabled={isLoading}
                >
                  <option value="typescript">TypeScript</option>
                  <option value="javascript">JavaScript</option>
                  <option value="gdscript">GDScript</option>
                  <option value="html">HTML</option>
                </select>
              </div>

              <div className="codex-option-row">
                <label>Styling</label>
                <select
                  value={options.styling}
                  onChange={(e) => setOptions({ ...options, styling: e.target.value as any })}
                  disabled={isLoading}
                >
                  <option value="tailwind">Tailwind CSS</option>
                  <option value="css">CSS</option>
                  <option value="styled-components">Styled Components</option>
                </select>
              </div>

              <div className="codex-option-row">
                <label>Accessibility</label>
                <select
                  value={options.accessibility}
                  onChange={(e) => setOptions({ ...options, accessibility: e.target.value as any })}
                  disabled={isLoading}
                >
                  <option value="none">None</option>
                  <option value="basic">Basic</option>
                  <option value="aa">WCAG AA</option>
                  <option value="aaa">WCAG AAA</option>
                </select>
              </div>

              <div className="codex-option-row">
                <label>Responsive</label>
                <select
                  value={options.responsiveness}
                  onChange={(e) => setOptions({ ...options, responsiveness: e.target.value as any })}
                  disabled={isLoading}
                >
                  <option value="none">None</option>
                  <option value="mobile">Mobile</option>
                  <option value="tablet">Tablet</option>
                  <option value="desktop">Desktop</option>
                  <option value="all">All</option>
                </select>
              </div>
            </div>

            {/* Example Prompts */}
            <div className="codex-examples">
              <h4>Example Prompts</h4>
              <div className="codex-example-buttons">
                <button onClick={() => setPrompt('Create a responsive navigation bar with logo, menu items, and a search button')}>
                  Navigation Bar
                </button>
                <button onClick={() => setPrompt('Build a product card with image, title, description, price, and add to cart button')}>
                  Product Card
                </button>
                <button onClick={() => setPrompt('Design a login form with email, password fields, remember me checkbox, and submit button')}>
                  Login Form
                </button>
                <button onClick={() => setPrompt('Create a modal dialog with title, content, close button, and action buttons')}>
                  Modal Dialog
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'preview' && response?.code && (
          <div className="codex-preview-tab">
            <iframe
              ref={previewRef}
              className="codex-preview-frame"
              sandbox="allow-scripts"
              title="UI Preview"
            />
          </div>
        )}

        {activeTab === 'files' && response?.files && (
          <div className="codex-files-tab">
            <div className="codex-files-header">
              <h3>Generated Files</h3>
              <button
                className="codex-button codex-button-primary"
                onClick={handleSaveAll}
              >
                Save All
              </button>
            </div>
            <div className="codex-files-list">
              {response.files.map((file, index) => (
                <div key={index} className="codex-file-item">
                  <div className="codex-file-info">
                    <span className="codex-file-name">{file.path}</span>
                    <span className="codex-file-type">{file.type}</span>
                  </div>
                  <button
                    className="codex-button codex-button-small"
                    onClick={() => handleSaveFile(file)}
                  >
                    Save
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {isLoading && (
          <div className="codex-loading">
            <div className="codex-spinner"></div>
            <p>Generating your UI...</p>
          </div>
        )}
      </div>

      {/* Metadata */}
      {response?.metadata && (
        <div className="codex-metadata">
          <span>Generated in {response.metadata.duration}ms</span>
          <span>Confidence: {(response.metadata.confidence * 100).toFixed(0)}%</span>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Theia Widget Wrapper
// ============================================================================

@injectable()
export class CodexPanelWidgetWrapper extends Widget {
  static readonly ID = 'codex-cli:panel';
  static readonly LABEL = 'Codex CLI';

  @inject(MessageService)
  protected readonly messageService: MessageService;

  @inject(CommandService)
  protected readonly commandService: CommandService;

  @inject(CodexCLIBackendServicePath)
  protected readonly backendService: CodexCLIBackendService;

  protected readonly ReactComponent = CodexPanelWidget;

  @postConstruct()
  protected init(): void {
    this.id = CodexPanelWidgetWrapper.ID;
    this.title.label = CodexPanelWidgetWrapper.LABEL;
    this.title.iconClass = 'fa fa-magic';
    this.title.closable = true;
  }

  protected render(): React.ReactElement {
    return React.createElement(this.ReactComponent, {
      backendService: this.backendService,
      messageService: this.messageService,
      commandService: this.commandService,
    });
  }
}
