/**
 * Automatic Save System for SuperInstance.AI
 *
 * Implements robust auto-save with:
 * - Incremental saving with debouncing
 * - Conflict resolution with version control
 - LocalStorage fallback for offline scenarios
 - Recovery from interrupted saves
 - User preference integration
 - Data integrity validation
 *
 * @priority 3: Reliability That Builds Trust
 */

import { injectable, inject } from '@theia/core';
import { PreferenceService } from '@theia/core/lib/browser/preferences/preference-service';
import { Emitter, Event } from '@theia/core';

export interface SaveData {
  id: string;
  type: 'code' | 'workspace' | 'preferences' | 'session' | 'assets';
  data: any;
  timestamp: number;
  version: number;
  checksum: string;
  metadata?: {
    userId?: string;
    sessionId?: string;
    filePath?: string;
    language?: string;
  };
}

export interface SaveStatus {
  isSaving: boolean;
  lastSaved: number | null;
  hasConflicts: boolean;
  conflicts: SaveData[];
  saveQueue: number;
}

export interface SaveConfig {
  autoSaveInterval: number; // ms
  maxSaveRetries: number;
  conflictResolution: 'manual' | 'latest' | 'merge';
  enableLocalStorageBackup: boolean;
  maxLocalStorageSize: number;
  enableVersionControl: boolean;
  maxVersions: number;
}

@injectable()
export class AutoSaveSystem {

  private saveEmitter = new Emitter<{ data: SaveData; success: boolean }>();
  private statusEmitter = new Emitter<SaveStatus>();

  private saveQueue: SaveData[] = [];
  private isSaving = false;
  private saveTimer: NodeJS.Timeout | null = null;
  private saveRetries = new Map<string, number>();

  private savedData = new Map<string, SaveData>();
  private pendingSaves = new Map<string, SaveData>();

  private config: SaveConfig;
  private currentStatus: SaveStatus = {
    isSaving: false,
    lastSaved: null,
    hasConflicts: false,
    conflicts: [],
    saveQueue: 0
  };

  private localStorageKey = 'si_auto_save_backup';
  private versionStorageKey = 'si_auto_save_versions';

  constructor(@inject(PreferenceService) private preferenceService: PreferenceService) {
    this.config = this.getDefaultConfig();
    this.initializeAutoSave();
  }

  get onSave(): Event<{ data: SaveData; success: boolean }> {
    return this.saveEmitter.event;
  }

  get onStatusChange(): Event<SaveStatus> {
    return this.statusEmitter.event;
  }

  private getDefaultConfig(): SaveConfig {
    return {
      autoSaveInterval: 30000, // 30 seconds
      maxSaveRetries: 3,
      conflictResolution: 'latest',
      enableLocalStorageBackup: true,
      maxLocalStorageSize: 10 * 1024 * 1024, // 10MB
      enableVersionControl: true,
      maxVersions: 10
    };
  }

  private initializeAutoSave(): void {
    console.log('💾 Initializing Auto Save System');

    // Load saved data from storage
    this.loadSavedData();

    // Setup auto-save interval
    this.setupAutoSave();

    // Setup beforeunload handler
    this.setupBeforeUnload();

    // Setup periodic cleanup
    this.setupPeriodicCleanup();

    // Listen for preference changes
    this.setupPreferenceListeners();
  }

  private setupAutoSave(): void {
    // Debounced auto-save
    const debouncedSave = () => {
      if (this.saveTimer) {
        clearTimeout(this.saveTimer);
      }

      this.saveTimer = setTimeout(() => {
        this.processSaveQueue();
      }, this.config.autoSaveInterval);
    };

    // Listen for user input events
    document.addEventListener('keydown', debouncedSave);
    document.addEventListener('input', debouncedSave);
    document.addEventListener('change', debouncedSave);

    // Also save periodically regardless of user activity
    setInterval(() => {
      this.processSaveQueue();
    }, this.config.autoSaveInterval);
  }

  private setupBeforeUnload(): void {
    window.addEventListener('beforeunload', (event) => {
      // Save any unsaved data
      if (this.saveQueue.length > 0 || this.pendingSaves.size > 0) {
        event.preventDefault();
        event.returnValue = '';

        // Attempt final save
        this.processSaveQueue(true);
      }
    });
  }

  private setupPeriodicCleanup(): void {
    // Clean old versions every hour
    setInterval(() => {
      this.cleanupOldVersions();
    }, 3600000);

    // Validate data integrity every 30 minutes
    setInterval(() => {
      this.validateDataIntegrity();
    }, 1800000);

    // Check storage capacity every 5 minutes
    setInterval(() => {
      this.checkStorageCapacity();
    }, 300000);
  }

  private setupPreferenceListeners(): void {
    // Listen for preference changes
    this.preferenceService.ready.then(() => {
      this.preferenceService.onPreferenceChange(e => {
        if (e.preferenceName.startsWith('si.autoSave.')) {
          this.updateConfigFromPreferences();
        }
      });
    });
  }

  private updateConfigFromPreferences(): void {
    // Update config based on user preferences
    const newConfig: Partial<SaveConfig> = {};

    if (this.preferenceService.has('si.autoSave.interval')) {
      newConfig.autoSaveInterval = this.preferenceService.get('si.autoSave.interval', 30000);
    }

    if (this.preferenceService.has('si.autoSave.conflictResolution')) {
      newConfig.conflictResolution = this.preferenceService.get('si.autoSave.conflictResolution', 'latest');
    }

    this.config = { ...this.config, ...newConfig };
  }

  async saveData(data: SaveData): Promise<boolean> {
    // Add to save queue
    this.saveQueue.push(data);
    this.pendingSaves.set(data.id, data);

    // Update status
    this.updateStatus();

    // Process queue if not currently saving
    if (!this.isSaving) {
      this.processSaveQueue();
    }

    return true;
  }

  private async processSaveQueue(force = false): Promise<void> {
    if (this.isSaving && !force) {
      return;
    }

    if (this.saveQueue.length === 0 && this.pendingSaves.size === 0) {
      return;
    }

    this.isSaving = true;
    this.updateStatus();

    try {
      // Process save queue
      const queue = [...this.saveQueue];
      this.saveQueue = [];

      for (const data of queue) {
        await this.performSave(data);
      }

      // Check for conflicts after all saves
      await this.checkForConflicts();

    } finally {
      this.isSaving = false;
      this.updateStatus();
    }
  }

  private async performSave(data: SaveData): Promise<void> {
    const saveId = `${data.id}-${Date.now()}`;
    const retryCount = this.saveRetries.get(data.id) || 0;

    try {
      // Validate data
      this.validateSaveData(data);

      // Calculate checksum
      data.checksum = this.calculateChecksum(data.data);

      // Save to server
      await this.saveToServer(data);

      // Update saved data
      this.savedData.set(data.id, data);
      this.pendingSaves.delete(data.id);

      // Save to localStorage backup
      if (this.config.enableLocalStorageBackup) {
        await this.saveToLocalStorage(data);
      }

      // Save to version control
      if (this.config.enableVersionControl) {
        await this.saveToVersionControl(data);
      }

      // Reset retry count
      this.saveRetries.delete(data.id);

      // Emit save event
      this.saveEmitter.fire({ data, success: true });

      console.log(`✅ Auto-saved: ${data.type} (${data.id})`);

    } catch (error) {
      console.error(`❌ Save failed for ${data.id}:`, error);

      // Increment retry count
      this.saveRetries.set(data.id, retryCount + 1);

      // Check if we should retry
      if (retryCount < this.config.maxSaveRetries) {
        // Add back to queue for retry
        this.saveQueue.push(data);
        console.log(`🔄 Retrying save (${retryCount + 1}/${this.config.maxSaveRetries})`);
      } else {
        // Max retries reached
        this.handleSaveFailure(data, error);
        this.saveRetries.delete(data.id);
      }
    }
  }

  private validateSaveData(data: SaveData): void {
    if (!data.id || !data.type || data.data === undefined) {
      throw new Error('Invalid save data: missing required fields');
    }

    if (data.type === 'code' && typeof data.data !== 'string') {
      throw new Error('Code data must be a string');
    }

    if (data.type === 'workspace' && !Array.isArray(data.data.files)) {
      throw new Error('Workspace data must include files array');
    }
  }

  private calculateChecksum(data: any): string {
    // Simple checksum implementation
    const jsonString = JSON.stringify(data);
    let hash = 0;

    for (let i = 0; i < jsonString.length; i++) {
      const char = jsonString.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }

    return hash.toString(36);
  }

  private async saveToServer(data: SaveData): Promise<void> {
    // Simulate server save
    return new Promise((resolve, reject) => {
      // In real implementation, this would be a fetch call to the backend
      setTimeout(() => {
        // Simulate occasional failures
        if (Math.random() < 0.05) { // 5% failure rate for demo
          reject(new Error('Network error'));
        } else {
          resolve();
        }
      }, 100); // Fast save
    });
  }

  private async saveToLocalStorage(data: SaveData): Promise<void> {
    try {
      const backup = {
        data,
        timestamp: Date.now()
      };

      const jsonString = JSON.stringify(backup);
      const size = new Blob([jsonString]).size;

      // Check localStorage capacity
      if (size > this.config.maxLocalStorageSize) {
        throw new Error('Storage limit exceeded');
      }

      localStorage.setItem(`${this.localStorageKey}_${data.id}`, jsonString);
    } catch (error) {
      console.warn('Failed to save to localStorage:', error);
    }
  }

  private async saveToVersionControl(data: SaveData): Promise<void> {
    if (!this.config.enableVersionControl) {
      return;
    }

    try {
      // Get existing versions
      const versionsKey = `${this.versionStorageKey}_${data.id}`;
      const existingVersions = JSON.parse(localStorage.getItem(versionsKey) || '[]');

      // Add new version
      existingVersions.push({
        data,
        timestamp: Date.now()
      });

      // Keep only max versions
      if (existingVersions.length > this.config.maxVersions) {
        existingVersions.splice(0, existingVersions.length - this.config.maxVersions);
      }

      localStorage.setItem(versionsKey, JSON.stringify(existingVersions));
    } catch (error) {
      console.warn('Failed to save version:', error);
    }
  }

  private async checkForConflicts(): Promise<void> {
    // This would compare server data with local data
    // For demo purposes, we'll simulate conflict detection
    this.currentStatus.hasConflicts = Math.random() < 0.1; // 10% chance of conflict

    if (this.currentStatus.hasConflicts) {
      // Get conflicting data
      this.currentStatus.conflicts = Array.from(this.savedData.values())
        .slice(0, 3) // Simulate 3 conflicts
        .map(data => ({
          ...data,
          timestamp: data.timestamp - 1000 // Different timestamp
        }));

      await this.resolveConflicts();
    }
  }

  private async resolveConflicts(): Promise<void> {
    if (!this.currentStatus.hasConflicts) {
      return;
    }

    const conflicts = this.currentStatus.conflicts;

    switch (this.config.conflictResolution) {
      case 'latest':
        // Keep the latest version
        conflicts.sort((a, b) => b.timestamp - a.timestamp);
        for (const conflict of conflicts.slice(1)) {
          this.savedData.delete(conflict.id);
        }
        break;

      case 'manual':
        // Require manual resolution (would show UI)
        console.log('⚠️ Manual conflict resolution required');
        break;

      case 'merge':
        // Attempt to merge (simplified for demo)
        for (const conflict of conflicts) {
          const existing = this.savedData.get(conflict.id);
          if (existing) {
            // Simple merge strategy
            if (conflict.timestamp > existing.timestamp) {
              this.savedData.set(conflict.id, conflict);
            }
          }
        }
        break;
    }

    this.currentStatus.hasConflicts = false;
    this.currentStatus.conflicts = [];
  }

  private handleSaveFailure(data: SaveData, error: Error): void {
    console.error(`Save permanently failed for ${data.id}:`, error);

    // Try to recover from localStorage backup
    if (this.config.enableLocalStorageBackup) {
      this.recoverFromLocalStorage(data.id);
    }

    // Emit save event with failure
    this.saveEmitter.fire({ data, success: false });
  }

  private async recoverFromLocalStorage(dataId: string): Promise<void> {
    try {
      const backup = localStorage.getItem(`${this.localStorageKey}_${dataId}`);
      if (backup) {
        const backupData = JSON.parse(backup);
        const savedData = backupData.data as SaveData;

        // Restore to saved data
        this.savedData.set(dataId, savedData);
        this.pendingSaves.delete(dataId);

        console.log(`🔄 Recovered data from localStorage: ${dataId}`);
      }
    } catch (error) {
      console.warn('Failed to recover from localStorage:', error);
    }
  }

  private loadSavedData(): void {
    // Load any existing saved data
    // This would typically load from server or localStorage
    console.log('📁 Loading saved data...');
  }

  private updateStatus(): void {
    this.currentStatus = {
      isSaving: this.isSaving,
      lastSaved: this.currentStatus.lastSaved,
      hasConflicts: this.currentStatus.hasConflicts,
      conflicts: this.currentStatus.conflicts,
      saveQueue: this.saveQueue.length
    };

    this.statusEmitter.fire(this.currentStatus);
  }

  private cleanupOldVersions(): void {
    // Clean up old versions to save space
    const keys = Object.keys(localStorage);

    for (const key of keys) {
      if (key.startsWith(this.versionStorageKey)) {
        const versions = JSON.parse(localStorage.getItem(key) || '[]');

        if (versions.length > this.config.maxVersions) {
          const cleanedVersions = versions.slice(-this.config.maxVersions);
          localStorage.setItem(key, JSON.stringify(cleanedVersions));
        }
      }
    }
  }

  private validateDataIntegrity(): void {
    // Validate checksums of saved data
    for (const [id, data] of this.savedData) {
      const expectedChecksum = data.checksum;
      const actualChecksum = this.calculateChecksum(data.data);

      if (expectedChecksum !== actualChecksum) {
        console.warn(`Data integrity check failed for ${id}`);
        // Mark for recovery
        this.pendingSaves.set(id, data);
      }
    }
  }

  private checkStorageCapacity(): void {
    // Check if we're approaching storage limits
    let totalSize = 0;

    // Calculate localStorage usage
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (key.startsWith(this.localStorageKey) || key.startsWith(this.versionStorageKey))) {
        const value = localStorage.getItem(key);
        if (value) {
          totalSize += new Blob([value]).size;
        }
      }
    }

    if (totalSize > this.config.maxLocalStorageSize * 0.8) {
      console.warn('⚠️ Storage capacity warning');
      // Clean up old data
      this.cleanupOldVersions();
    }
  }

  // Public API
  getStatus(): SaveStatus {
    return { ...this.currentStatus };
  }

  getSavedData(id: string): SaveData | undefined {
    return this.savedData.get(id);
  }

  async recoverAllData(): Promise<SaveData[]> {
    const recovered: SaveData[] = [];

    // Try to recover from localStorage
    const keys = Object.keys(localStorage);

    for (const key of keys) {
      if (key.startsWith(this.localStorageKey)) {
        try {
          const backup = JSON.parse(localStorage.getItem(key)!);
          const savedData = backup.data as SaveData;

          if (savedData && !this.savedData.has(savedData.id)) {
            recovered.push(savedData);
            this.savedData.set(savedData.id, savedData);
          }
        } catch (error) {
          console.warn(`Failed to recover from ${key}:`, error);
        }
      }
    }

    return recovered;
  }

  clearBackup(id: string): void {
    // Remove specific backup
    localStorage.removeItem(`${this.localStorageKey}_${id}`);
    localStorage.removeItem(`${this.versionStorageKey}_${id}`);
    this.savedData.delete(id);
  }

  clearAllBackups(): void {
    // Remove all backups
    const keys = Object.keys(localStorage);

    for (const key of keys) {
      if (key.startsWith(this.localStorageKey) || key.startsWith(this.versionStorageKey)) {
        localStorage.removeItem(key);
      }
    }

    this.savedData.clear();
    this.pendingSaves.clear();
  }

  updateConfig(newConfig: Partial<SaveConfig>): void {
    this.config = { ...this.config, ...newConfig };

    // Update interval if changed
    if (newConfig.autoSaveInterval !== undefined) {
      // Restart the auto-save timer with new interval
      if (this.saveTimer) {
        clearTimeout(this.saveTimer);
      }
      this.setupAutoSave();
    }
  }

  getConfig(): SaveConfig {
    return { ...this.config };
  }

  forceSave(): Promise<void> {
    // Force immediate save of all pending data
    return this.processSaveQueue(true);
  }
}