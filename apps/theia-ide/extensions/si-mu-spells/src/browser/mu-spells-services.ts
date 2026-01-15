/**
 * SuperInstance.AI - Mu Spell Services Registry
 *
 * Central registry for all Mu spell-coding services that provides
 * unified access to the spell system components.
 */

import { injectable, inject } from '@theia/core';

import {
  LambdaComponentRegistry,
  SpellCast,
  ComponentWeave,
  ArchitectureHologram,
  EnchantedDebugMessage,
  XiPatternRecognition
} from '../common';

import { SpellCasterService } from './spell-caster-service';
import { ComponentWeavingService } from './component-weaving-service';
import { ArchitectureVisualizationService } from './architecture-visualization-service';
import { EnchantedDebuggingService } from './enchanted-debugging-service';
import { SpellTestingService } from './spell-testing-service';
import { ConcentrationService } from './concentration-service';
import { CollaborationService } from './collaboration-service';
import { MagicalMarketplaceService } from './magical-marketplace-service';
import { LambdaComponentRegistryService } from './lambda-component-registry-service';
import { XiPatternRecognitionService } from './xi-pattern-recognition-service';

/**
 * System status types
 */
export type SystemStatus = 'active' | 'inactive' | 'error' | 'maintenance';

/**
 * Service configuration interface
 */
export interface ServiceConfiguration {
  enabled: boolean;
  autoStart: boolean;
  maxConcurrentSpells: number;
  manaRegenerationRate: number;
  debugLevel: 'none' | 'minimal' | 'verbose';
}

@injectable()
export class MuSpellsServices {

  // Main services
  @inject(SpellCasterService) public readonly spellCaster: SpellCasterService;
  @inject(ComponentWeavingService) public readonly componentWeaving: ComponentWeavingService;
  @inject(ArchitectureVisualizationService) public readonly archViz: ArchitectureVisualizationService;
  @inject(EnchantedDebuggingService) public readonly debugService: EnchantedDebuggingService;
  @inject(SpellTestingService) public readonly testingService: SpellTestingService;
  @inject(ConcentrationService) public readonly concentrationService: ConcentrationService;
  @inject(CollaborationService) public readonly collaborationService: CollaborationService;
  @inject(MagicalMarketplaceService) public readonly marketplaceService: MagicalMarketplaceService;

  // Integration services
  @inject(LambdaComponentRegistryService) public readonly lambdaRegistry: LambdaComponentRegistryService;
  @inject(XiPatternRecognitionService) public readonly xiPatterns: XiPatternRecognitionService;

  // Service configuration
  private configuration: ServiceConfiguration = {
    enabled: true,
    autoStart: true,
    maxConcurrentSpells: 10,
    manaRegenerationRate: 1,
    debugLevel: 'minimal'
  };

  // System state
  private systemStatus: SystemStatus = 'active';
  private serviceHealth: Map<string, boolean> = new Map();

  constructor() {
    this.initializeServices();
  }

  /**
   * Initialize all services
   */
  private initializeServices(): void {
    // Mark all services as healthy
    this.serviceHealth.set('spellCaster', true);
    this.serviceHealth.set('componentWeaving', true);
    this.serviceHealth.set('archViz', true);
    this.serviceHealth.set('debugService', true);
    this.serviceHealth.set('testingService', true);
    this.serviceHealth.set('concentrationService', true);
    this.serviceHealth.set('collaborationService', true);
    this.serviceHealth.set('marketplaceService', true);
    this.serviceHealth.set('lambdaRegistry', true);
    this.serviceHealth.set('xiPatterns', true);
  }

  /**
   * Get system status
   */
  getSystemStatus(): SystemStatus {
    return this.systemStatus;
  }

  /**
   * Set system status
   */
  setSystemStatus(status: SystemStatus): void {
    this.systemStatus = status;
  }

  /**
   * Get service health status
   */
  getServiceHealth(): Map<string, boolean> {
    return new Map(this.serviceHealth);
  }

  /**
   * Check if a service is healthy
   */
  isServiceHealthy(serviceName: string): boolean {
    return this.serviceHealth.get(serviceName) || false;
  }

  /**
   * Mark service as healthy or unhealthy
   */
  setServiceHealth(serviceName: string, healthy: boolean): void {
    this.serviceHealth.set(serviceName, healthy);
  }

  /**
   * Get service configuration
   */
  getConfiguration(): ServiceConfiguration {
    return { ...this.configuration };
  }

  /**
   * Update service configuration
   */
  updateConfiguration(newConfig: Partial<ServiceConfiguration>): void {
    this.configuration = { ...this.configuration, ...newConfig };
  }

  /**
   * Check if the spell system is enabled
   */
  isEnabled(): boolean {
    return this.configuration.enabled;
  }

  /**
   * Enable or disable the spell system
   */
  setEnabled(enabled: boolean): void {
    this.configuration.enabled = enabled;
    this.systemStatus = enabled ? 'active' : 'inactive';
  }

  /**
   * Get Lambda component registry
   */
  getLambdaRegistry(): LambdaComponentRegistry | null {
    try {
      return this.lambdaRegistry.getRegistry();
    } catch (error) {
      this.setServiceHealth('lambdaRegistry', false);
      return null;
    }
  }

  /**
   * Get Xi pattern recognition data
   */
  getXiPatterns(): XiPatternRecognition | null {
    try {
      return this.xiPatterns.getPatterns();
    } catch (error) {
      this.setServiceHealth('xiPatterns', false);
      return null;
    }
  }

  /**
   * Cast a spell through the central service
   */
  async castSpell(spellId: string, casterId: string = 'user', targetId: string = 'system'): Promise<SpellCast> {
    if (!this.configuration.enabled) {
      throw new Error('Spell system is disabled');
    }

    const activeSpells = this.spellCaster.getActiveSpells();
    if (activeSpells.length >= this.configuration.maxConcurrentSpells) {
      throw new Error(`Maximum concurrent spells (${this.configuration.maxConcurrentSpells}) reached`);
    }

    try {
      return await this.spellCaster.castSpell(spellId, casterId, targetId);
    } catch (error) {
      this.setServiceHealth('spellCaster', false);
      throw error;
    }
  }

  /**
   * Create a component weave
   */
  async createComponentWeave(sourceComponent: string, targetComponent: string, weaveType: 'hotswap' | 'merge' | 'replace' | 'enhance'): Promise<ComponentWeave> {
    if (!this.configuration.enabled) {
      throw new Error('Spell system is disabled');
    }

    try {
      return await this.componentWeaving.createWeave(sourceComponent, targetComponent, weaveType);
    } catch (error) {
      this.setServiceHealth('componentWeaving', false);
      throw error;
    }
  }

  /**
   * Update architecture hologram
   */
  async updateArchitectureHologram(): Promise<ArchitectureHologram | null> {
    if (!this.configuration.enabled) {
      return null;
    }

    try {
      return await this.archViz.updateHologram();
    } catch (error) {
      this.setServiceHealth('archViz', false);
      throw error;
    }
  }

  /**
   * Add enchanted debug message
   */
  async addDebugMessage(message: EnchantedDebugMessage): Promise<void> {
    if (!this.configuration.enabled) {
      return;
    }

    try {
      await this.debugService.addDebugMessage(message);
    } catch (error) {
      this.setServiceHealth('debugService', false);
      throw error;
    }
  }

  /**
   * Get spell suggestions based on context
   */
  async getSuggestSpells(context: { components: string[], errors: string[], performance: number }): Promise<any[]> {
    if (!this.configuration.enabled) {
      return [];
    }

    try {
      return await this.spellCaster.suggestSpells(context);
    } catch (error) {
      this.setServiceHealth('spellCaster', false);
      return [];
    }
  }

  /**
   * Get system statistics
   */
  getSystemStats(): {
    status: SystemStatus;
    enabled: boolean;
    healthyServices: number;
    totalServices: number;
    activeSpells: number;
    manaRegenerationRate: number;
    maxConcurrentSpells: number;
    debugLevel: string;
  } {
    const healthyServices = Array.from(this.serviceHealth.values()).filter(healthy => healthy).length;
    const totalServices = this.serviceHealth.size;

    return {
      status: this.systemStatus,
      enabled: this.configuration.enabled,
      healthyServices,
      totalServices,
      activeSpells: this.spellCaster.getActiveSpells().length,
      manaRegenerationRate: this.configuration.manaRegenerationRate,
      maxConcurrentSpells: this.configuration.maxConcurrentSpells,
      debugLevel: this.configuration.debugLevel
    };
  }

  /**
   * Perform health check on all services
   */
  async performHealthCheck(): Promise<boolean> {
    let allHealthy = true;

    try {
      // Test Lambda registry
      const registry = this.lambdaRegistry.getRegistry();
      if (!registry) {
        allHealthy = false;
        this.setServiceHealth('lambdaRegistry', false);
      }

      // Test Xi patterns
      const patterns = this.xiPatterns.getPatterns();
      if (!patterns) {
        allHealthy = false;
        this.setServiceHealth('xiPatterns', false);
      }

      // Test spell caster
      const spells = await this.spellCaster.getAvailableSpells();
      if (spells.length === 0) {
        allHealthy = false;
        this.setServiceHealth('spellCaster', false);
      }

      // Update system status
      this.systemStatus = allHealthy ? 'active' : 'error';

    } catch (error) {
      allHealthy = false;
      this.systemStatus = 'error';
      console.error('Health check failed:', error);
    }

    return allHealthy;
  }

  /**
   * Start all services
   */
  async startAllServices(): Promise<void> {
    if (this.configuration.autoStart) {
      this.systemStatus = 'active';

      // Start periodic health checks
      setInterval(() => {
        this.performHealthCheck();
      }, 30000); // Check every 30 seconds
    }
  }

  /**
   * Stop all services
   */
  async stopAllServices(): Promise<void> {
    this.systemStatus = 'inactive';

    // Clear active spells
    const activeSpells = this.spellCaster.getActiveSpells();
    for (const spell of activeSpells) {
      await this.spellCaster.castSpell(spell.spell.id, 'system', 'cleanup');
    }

    // Reset service health
    for (const serviceName of this.serviceHealth.keys()) {
      this.serviceHealth.set(serviceName, false);
    }
  }

  /**
   * Restart all services
   */
  async restartAllServices(): Promise<void> {
    await this.stopAllServices();
    await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second
    await this.startAllServices();
  }

  /**
   * Get service dependencies
   */
  getServiceDependencies(): { [serviceName: string]: string[] } {
    return {
      spellCaster: ['lambdaRegistry', 'xiPatterns'],
      componentWeaving: ['lambdaRegistry'],
      archViz: ['lambdaRegistry', 'xiPatterns'],
      debugService: [],
      testingService: ['spellCaster'],
      concentrationService: [],
      collaborationService: ['spellCaster'],
      marketplaceService: [],
      lambdaRegistry: [],
      xiPatterns: []
    };
  }

  /**
   * Export system configuration
   */
  exportSystem(): string {
    return JSON.stringify({
      configuration: this.configuration,
      systemStatus: this.systemStatus,
      serviceHealth: Array.from(this.serviceHealth.entries()),
      exportTime: Date.now()
    }, null, 2);
  }

  /**
   * Import system configuration
   */
  importSystem(data: string): void {
    try {
      const parsed = JSON.parse(data);
      if (parsed.configuration) {
        this.configuration = parsed.configuration;
        this.systemStatus = parsed.systemStatus || 'active';

        if (parsed.serviceHealth) {
          this.serviceHealth = new Map(parsed.serviceHealth);
        }

        console.log('Imported Mu Spells system configuration');
      }
    } catch (error) {
      console.error('Failed to import system configuration:', error);
      throw new Error('Invalid system configuration data');
    }
  }

  /**
   * Cleanup resources
   */
  async dispose(): Promise<void> {
    // Stop all services
    await this.stopAllServices();

    // Dispose individual services
    this.spellCaster.dispose();
    this.componentWeaving.dispose();
    this.archViz.dispose();
    this.debugService.dispose();
    this.testingService?.dispose();
    this.concentrationService?.dispose();
    this.collaborationService?.dispose();
    this.marketplaceService?.dispose();
    this.lambdaRegistry.dispose();
    this.xiPatterns.dispose();

    // Clear service health
    this.serviceHealth.clear();
  }
}