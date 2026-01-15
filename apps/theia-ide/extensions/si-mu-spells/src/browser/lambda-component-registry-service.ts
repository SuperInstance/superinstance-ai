/**
 * SuperInstance.AI - Lambda Component Registry Service
 *
 * Service that interfaces with Lambda's component registry for
 * magical component management and spell integration.
 */

import { injectable, inject } from '@theia/core';
import { ILogger } from '@theia/core/lib/common/logger';

import { LambdaComponentRegistry, LambdaComponent, ComponentState } from '../common';

@injectable()
export class LambdaComponentRegistryService {

  private readonly logger: ILogger;

  // Registry state
  private registry: LambdaComponentRegistry = {
    components: [],
    spells: [],
    hotswapEnabled: true,
    version: '1.0.0'
  };

  constructor(@inject(ILogger) logger: ILogger) {
    this.logger = logger;
    this.initializeRegistry();
  }

  /**
   * Initialize the component registry
   */
  private initializeRegistry(): void {
    // Add default Lambda components
    this.addComponent({
      id: 'lambda-core',
      name: 'Lambda Core',
      type: 'service',
      version: '1.0.0',
      dependencies: [],
      magicalAffinity: 0.8,
      state: {
        status: 'active',
        health: 100,
        mana: 100,
        connections: [],
        activeSpells: []
      }
    });

    this.addComponent({
      id: 'lambda-router',
      name: 'Lambda Router',
      type: 'module',
      version: '1.0.0',
      dependencies: ['lambda-core'],
      magicalAffinity: 0.7,
      state: {
        status: 'active',
        health: 95,
        mana: 100,
        connections: ['lambda-core'],
        activeSpells: []
      }
    });

    this.addComponent({
      id: 'lambda-registry',
      name: 'Lambda Registry',
      type: 'extension',
      version: '1.0.0',
      dependencies: ['lambda-core', 'lambda-router'],
      magicalAffinity: 0.9,
      state: {
        status: 'active',
        health: 100,
        mana: 100,
        connections: ['lambda-core', 'lambda-router'],
        activeSpells: []
      }
    });

    this.logger.info(`Initialized Lambda component registry with ${this.registry.components.length} components`);
  }

  /**
   * Get the component registry
   */
  getRegistry(): LambdaComponentRegistry {
    return { ...this.registry };
  }

  /**
   * Add a component to the registry
   */
  addComponent(component: LambdaComponent): void {
    // Check if component already exists
    const existing = this.registry.components.find(c => c.id === component.id);
    if (existing) {
      // Update existing component
      Object.assign(existing, component);
      this.logger.info(`Updated component: ${component.id}`);
    } else {
      // Add new component
      this.registry.components.push(component);
      this.logger.info(`Added component: ${component.id}`);
    }

    // Update registry
    this.updateRegistryVersion();
  }

  /**
   * Remove a component from the registry
   */
  removeComponent(componentId: string): boolean {
    const index = this.registry.components.findIndex(c => c.id === componentId);
    if (index !== -1) {
      this.registry.components.splice(index, 1);

      // Clean up dependencies
      this.registry.components.forEach(component => {
        component.dependencies = component.dependencies.filter(dep => dep !== componentId);
      });

      this.updateRegistryVersion();
      this.logger.info(`Removed component: ${componentId}`);
      return true;
    }
    return false;
  }

  /**
   * Get a component by ID
   */
  getComponent(componentId: string): LambdaComponent | undefined {
    return this.registry.components.find(c => c.id === componentId);
  }

  /**
   * Get all components of a specific type
   */
  getComponentsByType(type: string): LambdaComponent[] {
    return this.registry.components.filter(c => c.type === type);
  }

  /**
   * Get components that depend on a specific component
   */
  getDependents(componentId: string): LambdaComponent[] {
    return this.registry.components.filter(c =>
      c.dependencies.includes(componentId)
    );
  }

  /**
   * Update component state
   */
  updateComponentState(componentId: string, state: Partial<ComponentState>): void {
    const component = this.getComponent(componentId);
    if (component) {
      component.state = { ...component.state, ...state };
      this.logger.info(`Updated state for component: ${componentId}`);
    }
  }

  /**
   * Check if hotswap is enabled
   */
  isHotswapEnabled(): boolean {
    return this.registry.hotswapEnabled;
  }

  /**
   * Enable or disable hotswap
   */
  setHotswapEnabled(enabled: boolean): void {
    this.registry.hotswapEnabled = enabled;
    this.logger.info(`Hotswap ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Get registry version
   */
  getVersion(): string {
    return this.registry.version;
  }

  /**
   * Update registry version
   */
  private updateRegistryVersion(): void {
    const version = this.registry.version.split('.');
    const patch = parseInt(version[2] || '0') + 1;
    this.registry.version = `${version[0]}.${version[1]}.${patch}`;
  }

  /**
   * Validate component dependencies
   */
  validateDependencies(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    for (const component of this.registry.components) {
      for (const dep of component.dependencies) {
        if (!this.getComponent(dep)) {
          errors.push(`Component ${component.id} depends on non-existent component ${dep}`);
        }
      }
    }

    // Check for circular dependencies
    const cycles = this.findCircularDependencies();
    cycles.forEach(cycle => {
      errors.push(`Circular dependency detected: ${cycle.join(' → ')}`);
    });

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Find circular dependencies
   */
  private findCircularDependencies(): string[][] {
    const cycles: string[][] = [];
    const visited = new Set<string>();
    const recursionStack = new Set<string>();

    const dfs = (componentId: string, path: string[] = []): void => {
      if (recursionStack.has(componentId)) {
        // Found a cycle
        const cycleStart = path.indexOf(componentId);
        const cycle = path.slice(cycleStart).concat(componentId);
        cycles.push(cycle);
        return;
      }

      if (visited.has(componentId)) {
        return;
      }

      visited.add(componentId);
      recursionStack.add(componentId);

      const component = this.getComponent(componentId);
      if (component) {
        for (const dep of component.dependencies) {
          dfs(dep, [...path, componentId]);
        }
      }

      recursionStack.delete(componentId);
    };

    for (const component of this.registry.components) {
      dfs(component.id);
    }

    return cycles;
  }

  /**
   * Get magical affinity score for the system
   */
  getSystemMagicalAffinity(): number {
    if (this.registry.components.length === 0) {
      return 0;
    }

    const totalAffinity = this.registry.components.reduce(
      (sum, component) => sum + component.magicalAffinity,
      0
    );

    return totalAffinity / this.registry.components.length;
  }

  /**
   * Export registry data
   */
  exportRegistry(): string {
    return JSON.stringify({
      registry: this.registry,
      exportTime: Date.now()
    }, null, 2);
  }

  /**
   * Import registry data
   */
  importRegistry(data: string): void {
    try {
      const parsed = JSON.parse(data);
      if (parsed.registry) {
        this.registry = parsed.registry;
        this.logger.info(`Imported registry with ${this.registry.components.length} components`);
      }
    } catch (error) {
      this.logger.error('Failed to import registry:', error);
      throw new Error('Invalid registry data');
    }
  }

  /**
   * Cleanup resources
   */
  dispose(): void {
    // Clear registry
    this.registry.components = [];
    this.registry.spells = [];
  }
}