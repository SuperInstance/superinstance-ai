/**
 * si-creator-mode - Creator Layout Service
 *
 * Service that manages the 3-column Creator Mode layout.
 * Handles panel sizing, visibility, and progressive disclosure modes.
 */

import { injectable, inject } from '@theia/core/shared/inversify';
import { EventEmitter } from '@theia/core/lib/common/event';
import { StorageService } from '@theia/core/lib/browser/storage-service';
import { PreferenceService } from '@theia/core/lib/browser/preferences';
import {
  CreatorLayoutMode,
  CreatorLayoutState,
  PanelArea,
  EditorMode,
  LayoutChangeEvent,
  PanelResizeEvent,
  EditorModeChangeEvent,
  CreatorModePreferences,
  DEFAULT_PREFERENCES,
  DEFAULT_LAYOUTS,
  createDefaultLayoutState,
} from '../common';

// ============================================================================
// Constants
// ============================================================================

const STORAGE_KEY = 'si-creator-mode:layout-state';
const PREFS_KEY = 'si-creator-mode.preferences';

// ============================================================================
// Creator Layout Service
// ============================================================================

@injectable()
export class CreatorLayoutService {
  @inject(StorageService)
  protected readonly storageService!: StorageService;

  @inject(PreferenceService)
  protected readonly preferenceService!: PreferenceService;

  // Current layout state
  private state: CreatorLayoutState = createDefaultLayoutState();

  // User preferences
  private preferences: CreatorModePreferences = { ...DEFAULT_PREFERENCES };

  // Event emitters
  private readonly onLayoutModeDidChange = new EventEmitter<LayoutChangeEvent>();
  private readonly onPanelDidResize = new EventEmitter<PanelResizeEvent>();
  private readonly onEditorModeDidChange = new EventEmitter<EditorModeChangeEvent>();
  private readonly onPanelVisibilityDidChange = new EventEmitter<{ panel: PanelArea; visible: boolean }>();

  /**
   * Event fired when layout mode changes
   */
  readonly onLayoutModeChange = this.onLayoutModeDidChange.event;

  /**
   * Event fired when a panel is resized
   */
  readonly onPanelResize = this.onPanelDidResize.event;

  /**
   * Event fired when editor mode changes
   */
  readonly onEditorModeChange = this.onEditorModeDidChange.event;

  /**
   * Event fired when panel visibility changes
   */
  readonly onPanelVisibilityChange = this.onPanelVisibilityDidChange.event;

  constructor() {
    this.loadState();
    this.loadPreferences();
  }

  // ============================================================================
  // State Accessors
  // ============================================================================

  /**
   * Get current layout state
   */
  getState(): CreatorLayoutState {
    return { ...this.state };
  }

  /**
   * Get current layout mode
   */
  getLayoutMode(): CreatorLayoutMode {
    return this.state.mode;
  }

  /**
   * Get current editor mode
   */
  getEditorMode(): EditorMode {
    return this.state.editorMode;
  }

  /**
   * Check if a panel is visible
   */
  isPanelVisible(panel: PanelArea): boolean {
    return this.state.panelVisibility[panel];
  }

  /**
   * Get panel size
   */
  getPanelSize(panel: PanelArea): string {
    return this.state.panelSizes[panel].width;
  }

  /**
   * Get user preferences
   */
  getPreferences(): CreatorModePreferences {
    return { ...this.preferences };
  }

  // ============================================================================
  // Layout Mode Management
  // ============================================================================

  /**
   * Set layout mode (handles progressive disclosure)
   */
  async setLayoutMode(mode: CreatorLayoutMode): Promise<void> {
    if (mode === this.state.mode) {
      return;
    }

    const previousMode = this.state.mode;
    const newState = DEFAULT_LAYOUTS[mode];

    // Update state with new layout
    this.state.mode = mode;
    this.state.panelSizes = { ...newState.panelSizes! };
    this.state.panelVisibility = { ...newState.panelVisibility! };
    this.state.godotPanel = { ...newState.godotPanel! };
    this.state.openHandsPanel = { ...newState.openHandsPanel! };

    // For advanced mode, ensure center panel is visible
    if (mode === CreatorLayoutMode.ADVANCED) {
      this.state.panelVisibility.center = true;
    }

    await this.saveState();

    // Fire event
    this.onLayoutModeDidChange.fire({
      previousMode,
      newMode: mode,
      timestamp: Date.now(),
    });
  }

  /**
   * Cycle to next layout mode
   */
  async cycleLayoutMode(): Promise<void> {
    const modes = [CreatorLayoutMode.BEGINNER, CreatorLayoutMode.INTERMEDIATE, CreatorLayoutMode.ADVANCED];
    const currentIndex = modes.indexOf(this.state.mode);
    const nextIndex = (currentIndex + 1) % modes.length;
    await this.setLayoutMode(modes[nextIndex]);
  }

  /**
   * Toggle Creator Mode (switch between ADVANCED and previous mode)
   */
  async toggleCreatorMode(): Promise<void> {
    if (this.state.mode === CreatorLayoutMode.ADVANCED) {
      // Revert to intermediate
      await this.setLayoutMode(CreatorLayoutMode.INTERMEDIATE);
    } else {
      // Enable Creator Mode
      await this.setLayoutMode(CreatorLayoutMode.ADVANCED);
    }
  }

  // ============================================================================
  // Panel Management
  // ============================================================================

  /**
   * Set panel size
   */
  async setPanelSize(panel: PanelArea, size: string): Promise<void> {
    const oldSize = this.state.panelSizes[panel].width;
    this.state.panelSizes[panel].width = size;
    await this.saveState();

    this.onPanelDidResize.fire({
      panel,
      oldSize,
      newSize: size,
      timestamp: Date.now(),
    });
  }

  /**
   * Set panel visibility
   */
  async setPanelVisibility(panel: PanelArea, visible: boolean): Promise<void> {
    if (this.state.panelVisibility[panel] === visible) {
      return;
    }

    this.state.panelVisibility[panel] = visible;
    await this.saveState();

    this.onPanelVisibilityDidChange.fire({ panel, visible });
  }

  /**
   * Toggle panel visibility
   */
  async togglePanel(panel: PanelArea): Promise<void> {
    await this.setPanelVisibility(panel, !this.state.panelVisibility[panel]);
  }

  // ============================================================================
  // Editor Mode Management
  // ============================================================================

  /**
   * Set editor mode for center panel
   */
  async setEditorMode(mode: EditorMode): Promise<void> {
    if (mode === this.state.editorMode) {
      return;
    }

    const previousMode = this.state.editorMode;
    this.state.editorMode = mode;
    await this.saveState();

    this.onEditorModeDidChange.fire({
      previousMode,
      newMode: mode,
      timestamp: Date.now(),
    });
  }

  /**
   * Cycle to next editor mode
   */
  async cycleEditorMode(): Promise<void> {
    const modes = [EditorMode.MARKDOWN, EditorMode.ASSET_GENERATOR, EditorMode.NODE_GRAPH];
    const currentIndex = modes.indexOf(this.state.editorMode);
    const nextIndex = (currentIndex + 1) % modes.length;
    await this.setEditorMode(modes[nextIndex]);
  }

  // ============================================================================
  // Godot Panel Management
  // ============================================================================

  /**
   * Toggle Godot viewport expansion (2/3 screen)
   */
  async toggleGodotViewport(): Promise<void> {
    const isExpanded = this.state.godotPanel.viewportExpanded;
    this.state.godotPanel.viewportExpanded = !isExpanded;

    if (!isExpanded) {
      // Expand viewport - hide scene tree and inspector, increase panel size
      this.state.godotPanel.sceneTreeVisible = false;
      this.state.godotPanel.inspectorVisible = false;
      this.state.panelSizes.right.width = '66.67%';
    } else {
      // Restore normal viewport
      this.state.godotPanel.sceneTreeVisible = true;
      this.state.godotPanel.inspectorVisible = true;
      this.state.panelSizes.right.width = DEFAULT_LAYOUTS[this.state.mode].panelSizes!.right.width;
    }

    await this.saveState();
  }

  /**
   * Toggle scene tree visibility
   */
  async toggleSceneTree(): Promise<void> {
    this.state.godotPanel.sceneTreeVisible = !this.state.godotPanel.sceneTreeVisible;
    await this.saveState();
  }

  /**
   * Toggle inspector visibility
   */
  async toggleInspector(): Promise<void> {
    this.state.godotPanel.inspectorVisible = !this.state.godotPanel.inspectorVisible;
    await this.saveState();
  }

  // ============================================================================
  // OpenHands Panel Management
  // ============================================================================

  /**
   * Set active tab in OpenHands panel
   */
  async setOpenHandsActiveTab(tab: 'chat' | 'terminal' | 'files'): Promise<void> {
    this.state.openHandsPanel.activeTab = tab;
    await this.saveState();
  }

  /**
   * Toggle terminal visibility in OpenHands panel
   */
  async toggleTerminal(): Promise<void> {
    this.state.openHandsPanel.terminalVisible = !this.state.openHandsPanel.terminalVisible;
    await this.saveState();
  }

  // ============================================================================
  // Preferences Management
  // ============================================================================

  /**
   * Update preferences
   */
  async updatePreferences(updates: Partial<CreatorModePreferences>): Promise<void> {
    this.preferences = { ...this.preferences, ...updates };
    await this.savePreferences();
  }

  /**
   * Reset preferences to defaults
   */
  async resetPreferences(): Promise<void> {
    this.preferences = { ...DEFAULT_PREFERENCES };
    await this.savePreferences();
  }

  // ============================================================================
  // Storage
  // ============================================================================

  /**
   * Save current state to storage
   */
  private async saveState(): Promise<void> {
    if (this.preferences.rememberLayout) {
      await this.storageService.setData(STORAGE_KEY, this.state);
    }
  }

  /**
   * Load state from storage
   */
  private async loadState(): Promise<void> {
    try {
      const saved = await this.storageService.getData<CreatorLayoutState>(STORAGE_KEY);
      if (saved) {
        this.state = { ...this.state, ...saved };
      }
    } catch (error) {
      console.warn('[Creator Mode] Failed to load layout state:', error);
    }
  }

  /**
   * Save preferences to storage
   */
  private async savePreferences(): Promise<void> {
    await this.storageService.setData(PREFS_KEY, this.preferences);
  }

  /**
   * Load preferences from storage
   */
  private async loadPreferences(): Promise<void> {
    try {
      const saved = await this.storageService.getData<CreatorModePreferences>(PREFS_KEY);
      if (saved) {
        this.preferences = { ...this.preferences, ...saved };
      }
    } catch (error) {
      console.warn('[Creator Mode] Failed to load preferences:', error);
    }
  }

  // ============================================================================
  // Utility Methods
  // ============================================================================

  /**
   * Reset layout to default for current mode
   */
  async resetLayout(): Promise<void> {
    const defaultState = DEFAULT_LAYOUTS[this.state.mode];
    this.state.panelSizes = { ...defaultState.panelSizes! };
    this.state.panelVisibility = { ...defaultState.panelVisibility! };
    this.state.godotPanel = { ...defaultState.godotPanel! };
    await this.saveState();
  }

  /**
   * Check if Creator Mode is active
   */
  isCreatorModeActive(): boolean {
    return this.state.mode === CreatorLayoutMode.ADVANCED;
  }

  /**
   * Get layout description for current mode
   */
  getLayoutDescription(): string {
    switch (this.state.mode) {
      case CreatorLayoutMode.BEGINNER:
        return 'Simplified view - Focus on game viewport';
      case CreatorLayoutMode.INTERMEDIATE:
        return 'AI Assistant + Game View';
      case CreatorLayoutMode.ADVANCED:
        return 'Full Creator Mode - Agentic Coding + Asset Creation + Visualization';
      default:
        return '';
    }
  }
}
