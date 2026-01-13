/**
 * Workflow Editor Frontend Contribution
 *
 * Theia extension contribution that registers the workflow editor widget.
 */

import { ContainerModule } from 'inversify';
import { WidgetFactory } from '@theia/core/lib/browser/widget-manager';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application';
import { bindViewContribution } from '@theia/core/lib/browser/widget-contribution';
import { bindWidgetFactory } from '../../si-agent-director/src/browser/browser-widget-factory';

// Import the React component (this would be properly bundled in production)
// For now, we'll create a stub that references the widget

/**
 * Workflow Editor Widget Identifier
 */
export const WORKFLOW_EDITOR_WIDGET_ID = 'si-workflow-editor';
export const WORKFLOW_EDITOR_WIDGET_LABEL = 'Workflow Editor';
export const WORKFLOW_EDITOR_WIDGET_ICON_CLASS = 'fa fa-project-diagram';

// ============================================================================
// Workflow Editor Container Module
// ============================================================================

export default new ContainerModule((bind, unbind, isBound, rebind) => {
  // Bind the workflow editor widget factory
  bind(WorkflowEditorWidgetFactory).toSelf().inSingletonScope();

  // Bind as a widget factory
  bind(WidgetFactory)({
    service: [WorkflowEditorWidgetFactory, WorkflowEditorWidgetFactory.ID],
  });

  // Contribute to the frontend application (menu, etc.)
  // This would typically include menu items, keybindings, etc.
  // For now, we provide a basic registration
});

// ============================================================================
// Workflow Editor Widget Factory
// ============================================================================

import {
  BaseWidget,
  Message,
  Widget,
} from '@theia/core/lib/browser/widgets';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { inject, injectable, postConstruct } from 'inversify';
import { MessageService } from '@theia/core/lib/common/message-service';

/**
 * Workflow Editor Widget Factory
 */
@injectable()
export class WorkflowEditorWidgetFactory extends WidgetFactory {
  static readonly ID = WORKFLOW_EDITOR_WIDGET_ID;

  constructor() {
    super(WORKFLOW_EDITOR_WIDGET_ID);
  }

  createWidget(): WorkflowEditorWidget {
    return new WorkflowEditorWidget();
  }
}

/**
 * Workflow Editor Widget
 *
 * Theia widget wrapper around the React workflow editor component.
 */
@injectable()
export class WorkflowEditorWidget extends ReactWidget {
  static readonly ID = WORKFLOW_EDITOR_WIDGET_ID;

  @inject(MessageService)
  protected readonly messageService: MessageService;

  private workflowId?: string;

  constructor() {
    super();
    this.id = WorkflowEditorWidget.ID;
    this.title.label = WORKFLOW_EDITOR_WIDGET_LABEL;
    this.title.iconClass = WORKFLOW_EDITOR_WIDGET_ICON_CLASS;
    this.title.closable = true;
  }

  @postConstruct()
  protected init(): void {
    // Initialize the widget
    this.update();
  }

  protected render(): React.ReactNode {
    // In a real implementation, this would render the React component
    // For now, we return a placeholder
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <h2>Workflow Editor</h2>
        <p>Visual workflow editor for LangGraph orchestration</p>
        <p style={{ fontSize: '12px', color: '#666' }}>
          This widget requires the React component to be properly bundled.
        </p>
      </div>
    );
  }

  /**
   * Load a workflow for editing
   */
  async loadWorkflow(workflowId: string): Promise<void> {
    this.workflowId = workflowId;
    this.title.label = `${WORKFLOW_EDITOR_WIDGET_LABEL}: ${workflowId}`;
    this.update();
  }

  /**
   * Clear the current workflow
   */
  clearWorkflow(): void {
    this.workflowId = undefined;
    this.title.label = WORKFLOW_EDITOR_WIDGET_LABEL;
    this.update();
  }

  protected onUpdateRequest(msg: Message): void {
    super.onUpdateRequest(msg);
    // Trigger React re-render when needed
  }
}

// Export for React rendering (would use the actual component in production)
export { WorkflowEditorWidget as WorkflowEditor };
