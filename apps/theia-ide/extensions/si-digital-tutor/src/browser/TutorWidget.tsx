/**
 * StudyLoG.AI - Digital Tutor Widget
 *
 * Main tutor widget component that displays the AI tutor interface
 * with context-aware help, explanations, and interactive learning.
 */

import * as React from 'react';
import { injectable, postConstruct, inject } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { MessageService } from '@theia/core';
import { EditorManager } from '@theia/editor/lib/browser/editor-manager';
import { MonacoEditor } from '@theia/monaco/lib/browser/monaco-editor';
import { Diagnostic } from '@theia/core/lib/common/diagnostic';
import {
  TutorWidgetState,
  TutorViewMode,
  Explanation,
  Quiz,
  Tutorial,
  Concept,
  TutorSettings,
  CodeLanguage,
} from '../../common/TutorTypes';
import { DigitalTutorFrontendService } from './digital-tutor-frontend-service';
import '../../browser/style/tutor.css';
import { WelcomePanel } from './WelcomePanel';
import { CodeExplainer } from './CodeExplainer';
import { QuizPanel } from './QuizPanel';
import { TutorialView } from './TutorialView';
import { ConceptViewer } from './ConceptViewer';
import { LearningPath } from './LearningPath';
import { TutorSettings as TutorSettingsPanel } from './TutorSettings';
import { ProgressView } from './ProgressView';

// ============================================================================
// Avatar Components
// ============================================================================

interface TutorAvatarProps {
  type: TutorSettings['avatar'];
  customUrl?: string;
  mood?: 'happy' | 'thinking' | 'excited' | 'encouraging';
  animate?: boolean;
}

const TutorAvatar: React.FC<TutorAvatarProps> = ({ type, customUrl, mood = 'happy', animate = false }) => {
  if (type === 'none') {
    return null;
  }

  if (type === 'custom' && customUrl) {
    return (
      <div className={`tutor-avatar ${animate ? 'animate' : ''}`}>
        <img src={customUrl} alt="Tutor" className="custom-avatar" />
      </div>
    );
  }

  const avatarIcons: Record<TutorSettings['avatar'], string> = {
    robot: 'fa-robot',
    owl: 'fa-crow',
    cat: 'fa-cat',
    fox: 'fa-dog',
    none: '',
    custom: '',
  };

  const icon = avatarIcons[type] || 'fa-robot';

  return (
    <div className={`tutor-avatar avatar-${type} mood-${mood} ${animate ? 'animate' : ''}`}>
      <i className={`fas ${icon}`} />
    </div>
  );
};

// ============================================================================
// Navigation Component
// ============================================================================

interface TutorNavProps {
  currentMode: TutorViewMode;
  onNavigate: (mode: TutorViewMode) => void;
  notifications?: number;
}

const TutorNav: React.FC<TutorNavProps> = ({ currentMode, onNavigate, notifications }) => {
  const navItems: Array<{ id: TutorViewMode; icon: string; label: string; badge?: number }> = [
    { id: 'welcome', icon: 'fa-home', label: 'Home' },
    { id: 'explainer', icon: 'fa-code', label: 'Explain' },
    { id: 'quiz', icon: 'fa-question-circle', label: 'Quiz' },
    { id: 'tutorial', icon: 'fa-book', label: 'Learn' },
    { id: 'concepts', icon: 'fa-lightbulb', label: 'Concepts' },
    { id: 'learning-path', icon: 'fa-road', label: 'Path' },
    { id: 'progress', icon: 'fa-chart-line', label: 'Progress', badge: notifications },
    { id: 'settings', icon: 'fa-cog', label: 'Settings' },
  ];

  return (
    <nav className="tutor-nav">
      {navItems.map((item) => (
        <button
          key={item.id}
          className={`tutor-nav-item ${currentMode === item.id ? 'active' : ''}`}
          onClick={() => onNavigate(item.id)}
          title={item.label}
        >
          <i className={`fas ${item.icon}`} />
          {item.badge && item.badge > 0 && <span className="nav-badge">{item.badge}</span>}
        </button>
      ))}
    </nav>
  );
};

// ============================================================================
// Header Component
// ============================================================================

interface TutorHeaderProps {
  title: string;
  subtitle?: string;
  avatarType: TutorSettings['avatar'];
  customAvatar?: string;
  avatarMood?: 'happy' | 'thinking' | 'excited' | 'encouraging';
  showBack?: boolean;
  onBack?: () => void;
}

const TutorHeader: React.FC<TutorHeaderProps> = ({
  title,
  subtitle,
  avatarType,
  customAvatar,
  avatarMood = 'happy',
  showBack,
  onBack,
}) => {
  return (
    <header className="tutor-header">
      <div className="header-left">
        {showBack && (
          <button className="back-btn" onClick={onBack}>
            <i className="fas fa-arrow-left" />
          </button>
        )}
        <TutorAvatar type={avatarType} customUrl={customAvatar} mood={avatarMood} />
        <div className="header-text">
          <h2 className="header-title">{title}</h2>
          {subtitle && <p className="header-subtitle">{subtitle}</p>}
        </div>
      </div>
      <div className="header-actions">
        <button className="header-action-btn" title="Get help">
          <i className="fas fa-question-circle" />
        </button>
      </div>
    </header>
  );
};

// ============================================================================
// Main Widget Component Content
// ============================================================================

interface TutorWidgetContentProps {
  state: TutorWidgetState;
  service: DigitalTutorFrontendService;
  setState: (update: Partial<TutorWidgetState>) => void;
  onNavigate: (mode: TutorViewMode) => void;
  onGoBack: () => void;
}

const TutorWidgetContent: React.FC<TutorWidgetContentProps> = ({
  state,
  service,
  setState,
  onNavigate,
  onGoBack,
}) => {
  // Get current view title and subtitle
  const getViewInfo = (): { title: string; subtitle?: string } => {
    switch (state.viewMode) {
      case 'welcome':
        return { title: 'Digital Tutor', subtitle: 'Your AI learning companion' };
      case 'explainer':
        return { title: 'Code Explainer', subtitle: 'Get explanations for your code' };
      case 'quiz':
        return { title: 'Quiz', subtitle: 'Test your knowledge' };
      case 'tutorial':
        return { title: 'Tutorials', subtitle: 'Step-by-step lessons' };
      case 'concepts':
        return { title: 'Concepts', subtitle: 'Browse programming concepts' };
      case 'learning-path':
        return { title: 'Learning Path', subtitle: 'Your personalized learning journey' };
      case 'settings':
        return { title: 'Settings', subtitle: 'Customize your tutor' };
      case 'progress':
        return { title: 'Your Progress', subtitle: 'Track your learning journey' };
      default:
        return { title: 'Digital Tutor' };
    }
  };

  const viewInfo = getViewInfo();
  const mood = state.isProcessing ? 'thinking' : 'happy';

  // Render appropriate view
  const renderView = () => {
    switch (state.viewMode) {
      case 'welcome':
        return (
          <WelcomePanel
            service={service}
            state={state}
            setState={setState}
            onNavigate={onNavigate}
          />
        );

      case 'explainer':
        return (
          <CodeExplainer
            service={service}
            state={state}
            setState={setState}
          />
        );

      case 'quiz':
        return (
          <QuizPanel
            service={service}
            state={state}
            setState={setState}
          />
        );

      case 'tutorial':
        return (
          <TutorialView
            service={service}
            state={state}
            setState={setState}
          />
        );

      case 'concepts':
        return (
          <ConceptViewer
            service={service}
            state={state}
            setState={setState}
          />
        );

      case 'learning-path':
        return (
          <LearningPath
            service={service}
            state={state}
            setState={setState}
          />
        );

      case 'settings':
        return (
          <TutorSettingsPanel
            service={service}
            state={state}
            setState={setState}
          />
        );

      case 'progress':
        return (
          <ProgressView
            service={service}
            state={state}
            setState={setState}
          />
        );

      default:
        return (
          <div className="tutor-error">
            <p>Unknown view mode</p>
            <button onClick={() => onNavigate('welcome')}>Go Home</button>
          </div>
        );
    }
  };

  return (
    <div className="tutor-widget">
      <TutorHeader
        title={viewInfo.title}
        subtitle={viewInfo.subtitle}
        avatarType={state.settings?.avatar || 'owl'}
        customAvatar={state.settings?.customAvatar}
        avatarMood={mood}
      />

      <div className="tutor-content">
        {renderView()}
      </div>

      <TutorNav
        currentMode={state.viewMode}
        onNavigate={onNavigate}
        notifications={state.progress?.badges.length || 0}
      />

      {state.isProcessing && (
        <div className="tutor-processing">
          <div className="processing-spinner">
            <i className="fas fa-circle-notch fa-spin" />
          </div>
          <p>Thinking...</p>
        </div>
      )}

      {state.error && (
        <div className="tutor-error-toast">
          <i className="fas fa-exclamation-circle" />
          <span>{state.error}</span>
          <button onClick={() => setState({ error: null })}>
            <i className="fas fa-times" />
          </button>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Main Widget Class
// ============================================================================

@injectable()
export class TutorWidget extends ReactWidget {
  static readonly ID = 'si-digital-tutor:widget';
  static readonly LABEL = 'Digital Tutor';

  @inject(MessageService)
  protected readonly messageService!: MessageService;

  @inject(EditorManager)
  protected readonly editorManager!: EditorManager;

  @inject(DigitalTutorFrontendService)
  protected readonly service!: DigitalTutorFrontendService;

  // Widget state
  protected state: TutorWidgetState = {
    viewMode: 'welcome',
    userId: 'default',
    progress: null,
    settings: null,
    quizAttempt: null,
    tutorialState: null,
    currentExplanation: null,
    conceptSearch: '',
    isProcessing: false,
    error: null,
  };

  @postConstruct()
  protected async init(): Promise<void> {
    this.id = TutorWidget.ID;
    this.title.label = TutorWidget.LABEL;
    this.title.caption = 'AI-powered learning companion';
    this.title.closable = true;
    this.title.iconClass = 'fa fa-graduation-cap';
    this.addClass('si-digital-tutor-widget');
    this.update();

    // Load initial data
    await this.loadInitialData();
  }

  protected async loadInitialData(): Promise<void> {
    try {
      // Load user settings
      const settings = await this.service.getSettings(this.state.userId);
      this.state.settings = settings;

      // Load user progress
      const progress = await this.service.getProgress(this.state.userId);
      this.state.progress = progress;

      this.update();
    } catch (error) {
      console.error('[TutorWidget] Error loading initial data:', error);
      this.state.error = 'Failed to load tutor data. Please try again.';
      this.update();
    }
  }

  protected render(): React.ReactNode {
    return (
      <TutorWidgetContent
        state={this.state}
        service={this.service}
        setState={this.setState.bind(this)}
        onNavigate={this.navigate.bind(this)}
        onGoBack={this.goBack.bind(this)}
      />
    );
  }

  /**
   * Update widget state and trigger re-render
   */
  protected setState(update: Partial<TutorWidgetState>): void {
    this.state = { ...this.state, ...update };
    this.update();
  }

  /**
   * Navigate to a different view
   */
  protected navigate(mode: TutorViewMode): void {
    this.state.viewMode = mode;
    this.update();
  }

  /**
   * Go back to the previous view (home)
   */
  protected goBack(): void {
    this.navigate('welcome');
  }

  /**
   * Get code from the current editor
   */
  async getCurrentEditorCode(): Promise<{ code: string; language: CodeLanguage; selection?: string } | null> {
    const editor = this.editorManager.currentEditor;
    if (!editor) {
      return null;
    }

    const monacoEditor = (editor as MonacoEditor).getControl();
    if (!monacoEditor) {
      return null;
    }

    const model = monacoEditor.getModel();
    if (!model) {
      return null;
    }

    const code = model.getValue();
    const selection = monacoEditor.getSelection();
    const selectedText = selection ? model.getValueInRange(selection) : undefined;

    // Map Monaco language ID to our CodeLanguage type
    const languageMap: Record<string, CodeLanguage> = {
      javascript: 'javascript',
      typescript: 'typescript',
      python: 'python',
      java: 'java',
      csharp: 'csharp',
      cpp: 'cpp',
      go: 'go',
      rust: 'rust',
    };

    const languageId = model.getLanguageId();
    const language = languageMap[languageId] || 'other';

    return {
      code,
      language,
      selection: selectedText,
    };
  }

  /**
   * Get diagnostics from the current editor
   */
  async getCurrentEditorDiagnostics(): Promise<Diagnostic[]> {
    const editor = this.editorManager.currentEditor;
    if (!editor) {
      return [];
    }

    const uri = editor.editor.uri;
    // Diagnostics would typically be obtained from the DiagnosticCollectionService
    // For now, return empty array
    return [];
  }

  dispose(): void {
    super.dispose();
  }
}
