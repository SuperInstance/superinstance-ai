/**
 * Command Palette AI Component
 *
 * Natural language command interface for the IDE.
 * Like Cline's CMD+K experience - any IDE action accessible through natural language.
 *
 * Features:
 * - Ctrl+Shift+P / Cmd+Shift+P to open
 * - Natural language parsing
 * - Fuzzy search for commands
 * - Command history and favorites
 * - Real-time suggestions
 *
 * @module CommandPalette
 */

import * as React from 'react';
import { injectable, inject, postConstruct } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { MessageService } from '@theia/core';
import { CommandRegistry as TheiaCommandRegistry } from '@theia/core/lib/common/command';

import { commandRegistry, CommandSuggestion, ParsedCommand } from '../common/command-registry';
import { parseCommand, FuzzyMatch, CommandHistory, getCommandHistory, saveCommandHistory } from './command-parser';

// ============================================================================
// Styles
// ============================================================================

import './command-palette.css';

// ============================================================================
// Types
// ============================================================================

export interface CommandPaletteProps {
  messageService: MessageService;
  theiaCommandRegistry: TheiaCommandRegistry;
  onClose: () => void;
}

interface CommandPaletteState {
  input: string;
  suggestions: FuzzyMatch[];
  selectedIndex: number;
  history: CommandHistory;
  showHistory: boolean;
  category: 'all' | 'files' | 'edit' | 'ai' | 'game' | 'git' | 'view';
}

// ============================================================================
// Command Palette Widget
// ============================================================================

@injectable()
export class CommandPaletteWidget extends ReactWidget {
  static readonly ID = 'si-command-palette:widget';
  static readonly LABEL = 'Command Palette';

  @inject(MessageService)
  protected readonly messageService!: MessageService;

  @inject(TheiaCommandRegistry)
  protected readonly theiaCommandRegistry!: TheiaCommandRegistry;

  protected isOpen = false;

  @postConstruct()
  protected init(): void {
    this.id = CommandPaletteWidget.ID;
    this.title.label = CommandPaletteWidget.LABEL;
    this.addClass('si-command-palette');
  }

  open(): void {
    this.isOpen = true;
    this.update();
  }

  close(): void {
    this.isOpen = false;
    this.update();
  }

  toggle(): void {
    if (this.isOpen) {
      this.close();
    } else {
      this.open();
    }
  }

  protected render(): React.ReactNode {
    if (!this.isOpen) return null;

    return (
      <CommandPaletteComponent
        messageService={this.messageService}
        theiaCommandRegistry={this.theiaCommandRegistry}
        onClose={() => this.close()}
      />
    );
  }
}

// ============================================================================
// Command Palette React Component
// ============================================================================

const CommandPaletteComponent: React.FC<CommandPaletteProps> = ({
  messageService,
  theiaCommandRegistry,
  onClose,
}) => {
  const [state, setState] = React.useState<CommandPaletteState>({
    input: '',
    suggestions: [],
    selectedIndex: 0,
    history: getCommandHistory(),
    showHistory: false,
    category: 'all',
  });

  const inputRef = React.useRef<HTMLInputElement>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);

  // Focus input on mount
  React.useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Handle click outside to close
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  // Handle keyboard shortcuts
  const handleKeyDown = (e: React.KeyboardEvent) => {
    switch (e.key) {
      case 'Escape':
        e.preventDefault();
        onClose();
        break;
      case 'ArrowDown':
        e.preventDefault();
        navigateSuggestion(1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        navigateSuggestion(-1);
        break;
      case 'Enter':
        e.preventDefault();
        executeSelected();
        break;
      case 'Tab':
        e.preventDefault();
        // Auto-complete with first suggestion
        if (state.suggestions.length > 0) {
          setState(prev => ({ ...prev, input: state.suggestions[0].item.label }));
        }
        break;
    }
  };

  const navigateSuggestion = (direction: number): void => {
    setState(prev => {
      const newIndex = Math.max(0, Math.min(prev.suggestions.length - 1, prev.selectedIndex + direction));
      return { ...prev, selectedIndex: newIndex };
    });
  };

  const executeSelected = (): void => {
    if (state.suggestions.length === 0) return;
    const selected = state.suggestions[state.selectedIndex];
    executeCommand(selected.item);
  };

  const executeCommand = async (suggestion: FuzzyMatch['item']): Promise<void> => {
    const { command, parsed, type } = suggestion;

    // Save to history
    saveCommandHistory({
      command: state.input,
      commandId: command.id,
      timestamp: Date.now(),
      result: 'success',
    });

    try {
      if (type === 'theia') {
        // Execute Theia command
        if (command.theiaCommand) {
          await theiaCommandRegistry.executeCommand(command.theiaCommand);
        }
      } else if (type === 'ai') {
        // Open vibe coder with the command
        await theiaCommandRegistry.executeCommand('vibeCoder:open');
        messageService.info(`AI Command: ${command.label}`);
      } else if (type === 'custom') {
        // Handle custom commands
        messageService.info(`Executing: ${command.label}`);
      }
    } catch (error) {
      messageService.error(`Failed to execute command: ${error}`);
    }

    onClose();
  };

  const handleInputChange = (value: string): void => {
    setState(prev => ({ ...prev, input: value, selectedIndex: 0 }));

    if (value.trim() === '') {
      setState(prev => ({
        ...prev,
        suggestions: [],
        showHistory: true,
      }));
      return;
    }

    const parsed = parseCommand(value);
    const suggestions = commandRegistry.getSuggestions(value, 8);

    setState(prev => ({
      ...prev,
      suggestions: suggestions.map((s, idx) => ({
        item: {
          command: commandRegistry.getCommand(s.commandId)!,
          parsed,
          type: 'theia',
        },
        score: s.score,
        matchHighlights: getMatchHighlights(s.label, value),
      })),
      showHistory: false,
    }));
  };

  const getMatchHighlights = (text: string, query: string): number[] => {
    const highlights: number[] = [];
    const lowerText = text.toLowerCase();
    const lowerQuery = query.toLowerCase();

    let idx = 0;
    for (let i = 0; i < lowerQuery.length && idx < lowerText.length; i++) {
      if (lowerQuery[i] === lowerText[idx]) {
        highlights.push(idx);
        idx++;
      }
    }
    return highlights;
  };

  const renderHighlight = (text: string, highlights: number[]): React.ReactNode => {
    if (highlights.length === 0) return text;

    const result: React.ReactNode[] = [];
    const highlightSet = new Set(highlights);

    for (let i = 0; i < text.length; i++) {
      if (highlightSet.has(i)) {
        result.push(<mark key={i}>{text[i]}</mark>);
      } else {
        result.push(text[i]);
      }
    }

    return <>{result}</>;
  };

  const recentCommands = state.history.slice(0, 5);

  return (
    <div className="si-command-palette-overlay" ref={containerRef}>
      <div className="si-command-palette-dialog">
        {/* Header */}
        <div className="si-palette-header">
          <div className="si-palette-icon">
            <i className="fa fa-search" />
          </div>
          <input
            ref={inputRef}
            type="text"
            className="si-palette-input"
            placeholder="Type a command or describe what you want to do..."
            value={state.input}
            onChange={(e) => handleInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            autoFocus
          />
          <button className="si-palette-close" onClick={onClose}>
            <i className="fa fa-times" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="si-palette-categories">
          <button
            className={`si-category-tab ${state.category === 'all' ? 'active' : ''}`}
            onClick={() => setState(prev => ({ ...prev, category: 'all' }))}
          >
            All
          </button>
          <button
            className={`si-category-tab ${state.category === 'files' ? 'active' : ''}`}
            onClick={() => setState(prev => ({ ...prev, category: 'files' }))}
          >
            <i className="fa fa-file" /> Files
          </button>
          <button
            className={`si-category-tab ${state.category === 'edit' ? 'active' : ''}`}
            onClick={() => setState(prev => ({ ...prev, category: 'edit' }))}
          >
            <i className="fa fa-edit" /> Edit
          </button>
          <button
            className={`si-category-tab ${state.category === 'ai' ? 'active' : ''}`}
            onClick={() => setState(prev => ({ ...prev, category: 'ai' }))}
          >
            <i className="fa fa-robot" /> AI
          </button>
          <button
            className={`si-category-tab ${state.category === 'game' ? 'active' : ''}`}
            onClick={() => setState(prev => ({ ...prev, category: 'game' }))}
          >
            <i className="fa fa-gamepad" /> Game
          </button>
          <button
            className={`si-category-tab ${state.category === 'git' ? 'active' : ''}`}
            onClick={() => setState(prev => ({ ...prev, category: 'git' }))}
          >
            <i className="fa fa-code-branch" /> Git
          </button>
        </div>

        {/* Suggestions List */}
        <div className="si-palette-suggestions">
          {state.showHistory && recentCommands.length > 0 ? (
            <>
              <div className="si-palette-section">
                <div className="si-palette-section-title">Recent Commands</div>
                {recentCommands.map((item, idx) => (
                  <div
                    key={idx}
                    className={`si-palette-item ${idx === state.selectedIndex ? 'selected' : ''}`}
                    onClick={() => handleInputChange(item.command)}
                  >
                    <i className="fa fa-history" />
                    <span>{item.command}</span>
                    <span className="si-palette-shortcut">
                      {new Date(item.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : state.suggestions.length > 0 ? (
            <>
              <div className="si-palette-section">
                <div className="si-palette-section-title">
                  {state.input ? 'Suggestions' : 'All Commands'}
                </div>
                {state.suggestions.map((suggestion, idx) => (
                  <div
                    key={suggestion.command.id}
                    className={`si-palette-item ${idx === state.selectedIndex ? 'selected' : ''}`}
                    onClick={() => executeCommand(suggestion.item)}
                    onMouseEnter={() => setState(prev => ({ ...prev, selectedIndex: idx }))}
                  >
                    <div className="si-palette-item-icon">
                      <i className={`fa ${getCommandIcon(suggestion.command.intent)}`} />
                    </div>
                    <div className="si-palette-item-content">
                      <div className="si-palette-item-label">
                        {renderHighlight(suggestion.command.label, suggestion.matchHighlights)}
                      </div>
                      <div className="si-palette-item-description">
                        {suggestion.command.description}
                      </div>
                    </div>
                    {suggestion.parsed.confidence > 0.7 && (
                      <div className="si-palette-confidence">
                        {(suggestion.parsed.confidence * 100).toFixed(0)}%
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          ) : state.input ? (
            <div className="si-palette-empty">
              <i className="fa fa-search fa-2x" />
              <p>No commands found</p>
              <p className="si-palette-hint">
                Try describing what you want to do in natural language
              </p>
            </div>
          ) : (
            <DefaultSuggestions
              onSelect={(suggestion) => handleInputChange(suggestion)}
            />
          )}
        </div>

        {/* Footer */}
        <div className="si-palette-footer">
          <div className="si-palette-shortcuts">
            <span><kbd>Enter</kbd> Execute</span>
            <span><kbd>Arrow</kbd> Navigate</span>
            <span><kbd>Esc</kbd> Close</span>
            <span><kbd>Tab</kbd> Auto-complete</span>
          </div>
          <div className="si-palette-status">
            AI-powered natural language processing enabled
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Default Suggestions Component
// ============================================================================

interface DefaultSuggestionsProps {
  onSelect: (suggestion: string) => void;
}

const DEFAULT_SUGGESTIONS = [
  { icon: 'fa-plus', label: 'Create a new file...', phrase: 'create new file' },
  { icon: 'fa-search', label: 'Search in files...', phrase: 'search files' },
  { icon: 'fa-robot', label: 'Ask AI to help...', phrase: 'ask ai' },
  { icon: 'fa-code-branch', label: 'Git commit changes...', phrase: 'commit changes' },
  { icon: 'fa-terminal', label: 'Toggle terminal...', phrase: 'toggle terminal' },
  { icon: 'fa-gamepad', label: 'Create a game character...', phrase: 'create character' },
  { icon: 'fa-image', label: 'Generate assets...', phrase: 'generate assets' },
  { icon: 'fa-cog', label: 'Open settings...', phrase: 'open settings' },
];

const DefaultSuggestions: React.FC<DefaultSuggestionsProps> = ({ onSelect }) => {
  return (
    <>
      <div className="si-palette-section">
        <div className="si-palette-section-title">Quick Actions</div>
        {DEFAULT_SUGGESTIONS.map((suggestion) => (
          <div
            key={suggestion.label}
            className="si-palette-item"
            onClick={() => onSelect(suggestion.phrase)}
          >
            <div className="si-palette-item-icon">
              <i className={`fa ${suggestion.icon}`} />
            </div>
            <div className="si-palette-item-content">
              <div className="si-palette-item-label">{suggestion.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="si-palette-section">
        <div className="si-palette-section-title">Example Commands</div>
        <div className="si-palette-examples">
          {[
            '"Create a new character named Wizard"',
            '"Add a forest scene to the game"',
            '"Refactor the calculateDamage function"',
            '"Generate 2D sprites for player character"',
            '"Show me the git diff for src/"',
            '"Toggle the terminal panel"',
          ].map((example, idx) => (
            <div
              key={idx}
              className="si-palette-example"
              onClick={() => onSelect(example.replace(/"/g, ''))}
            >
              <i className="fa fa-lightbulb" />
              <span>{example}</span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
};

// ============================================================================
// Utilities
// ============================================================================

function getCommandIcon(intent: string): string {
  const iconMap: Record<string, string> = {
    open_file: 'fa-file-alt',
    create_file: 'fa-file-plus',
    save_file: 'fa-save',
    delete_file: 'fa-trash',
    rename_file: 'fa-pen',
    search_files: 'fa-search',
    edit_file: 'fa-edit',
    refactor: 'fa-code',
    format_code: 'fa-align-left',
    find_replace: 'fa-exchange-alt',
    build_project: 'fa-hammer',
    run_tests: 'fa-vial',
    debug_project: 'fa-bug',
    deploy_project: 'fa-rocket',
    install_dependencies: 'fa-download',
    git_commit: 'fa-check',
    git_push: 'fa-upload',
    git_pull: 'fa-download',
    git_status: 'fa-info-circle',
    git_branch: 'fa-code-branch',
    git_merge: 'fa-compress-alt',
    go_to_line: 'fa-arrow-right',
    go_to_symbol: 'fa-cube',
    go_to_definition: 'fa-arrow-down',
    find_references: 'fa-search-plus',
    ask_ai: 'fa-robot',
    generate_code: 'fa-magic',
    explain_code: 'fa-question-circle',
    fix_error: 'fa-wrench',
    optimize_code: 'fa-tachometer-alt',
    toggle_terminal: 'fa-terminal',
    toggle_sidebar: 'fa-columns',
    change_theme: 'fa-palette',
    open_settings: 'fa-cog',
    create_character: 'fa-user-plus',
    create_scene: 'fa-image',
    generate_assets: 'fa-shapes',
    hot_reload: 'fa-sync',
  };
  return iconMap[intent] || 'fa-circle';
}
