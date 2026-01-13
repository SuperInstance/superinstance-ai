/**
 * Vibe Coder Browser Module Exports
 *
 * Main entry point for the Vibe Coder extension frontend.
 * Exports all widgets, components, and utilities for streaming diff-first vibe coding.
 */

// Main Widget and Contributions
export { VibeCoderWidget } from './VibeCoderWidget';
export { VibeCoderFrontendModule } from './VibeCoderFrontendModule';
export { VibeCoderContribution } from './VibeCoderContribution';
export { VibeCoderCommandContribution } from './VibeCoderCommandContribution';
export { VibeCoderMenuContribution } from './VibeCoderMenuContribution';
export { VibeCoderToolbarContribution } from './VibeCoderToolbarContribution';

// Streaming Components - World-class diff-first vibe coding
export {
  StreamingCodeEditor,
  useStreamingContent,
  useTokenStream,
  type StreamingCodeEditorProps,
  type StreamingState,
} from './components/StreamingCodeEditor';

export {
  DiffPreviewPanel,
  UnifiedDiffView,
  SplitDiffView,
  DiffCard,
  type DiffPreviewPanelProps,
  type FileDiff,
  type DiffHunk,
  type DiffLine,
} from './components/DiffPreviewPanel';

export {
  EditController,
  EditKeyboardHandler,
  type EditSnapshot,
  type EditHistory,
  type EditState,
  type EditHunk,
  type EditLine as ControllerEditLine,
  type EditControllerOptions,
} from './components/EditController';

export {
  ConfuciusContextManager,
  useConfuciusContext,
  type ConfuciusContextManagerOptions,
  type TaskContext,
  type ExecutionAction,
  type ConfuciusInsight,
  type PersistentNote,
  type WorkspaceSnapshot,
} from './components/ConfuciusContextManager';

// Legacy exports (to be removed)
export { CommandPaletteWidget } from './command-palette';
export { CommandPaletteContribution } from './CommandPaletteContribution';
