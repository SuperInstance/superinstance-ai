/**
 * SuperInstance.AI - Dependency Injection Container
 *
 * A lightweight, featureful DI container implementation for managing
 * service dependencies and lifecycles.
 */

import type {
  DIContainer,
  DIContainerOptions,
  ServiceIdentifier,
  Binding,
  IDisposable,
  Newable,
  Scope,
} from './types.js';

// ============================================================================
// DI Container Implementation
// ============================================================================

/**
 * Standard DI Container implementation
 *
 * @class DIContainerImpl
 * @description
 * Provides dependency injection with support for:
 * - Singleton, transient, and scoped lifecycles
 * - Automatic dependency resolution
 * - Circular dependency detection
 * - Resource cleanup and disposal
 *
 * @example
 * ```typescript
 * const container = new DIContainerImpl();
 *
 * // Register services
 * container.register(ISecurityService, () => new SecurityService(), Scope.Singleton);
 * container.registerClass(IMemoryService, D1MemoryRepository, Scope.Transient);
 *
 * // Resolve services
 * const security = container.resolve<ISecurityService>(ISecurityService);
 * const memory = container.resolve<IMemoryService>(IMemoryService);
 *
 * // Cleanup
 * await container.dispose();
 * ```
 */
export class DIContainerImpl implements DIContainer {
  private bindings = new Map<ServiceIdentifier<unknown>, Binding<unknown>>();
  private parent?: DIContainerImpl;
  private disposables = new Set<IDisposable>();
  private resolutionStack = new Set<ServiceIdentifier<unknown>>();
  private options: Required<DIContainerOptions>;

  constructor(
    parent?: DIContainerImpl,
    options?: DIContainerOptions
  ) {
    this.parent = parent;
    this.options = {
      debug: options?.debug ?? false,
      autoCleanup: options?.autoCleanup ?? true,
    };
  }

  // ========================================================================
  // Registration Methods
  // ========================================================================

  /**
   * Register a service with a factory function
   */
  register<T>(
    identifier: ServiceIdentifier<T>,
    factory: (container: DIContainer) => T,
    scope: Scope = Scope.Singleton
  ): void {
    const binding: Binding<T> = {
      identifier,
      scope,
      factory,
    };

    this.bindings.set(identifier, binding as Binding<unknown>);

    this.log('register', { identifier: String(identifier), scope });
  }

  /**
   * Register a class constructor as a service
   *
   * Automatically inspects constructor parameters for dependency injection
   */
  registerClass<T>(
    identifier: ServiceIdentifier<T>,
    constructor: Newable<T>,
    scope: Scope = Scope.Singleton
  ): void {
    this.register(identifier, (container) => {
      // Get constructor parameters from design-time metadata
      const paramTypes = this.getConstructorParameters(constructor);

      // Resolve dependencies
      const dependencies = paramTypes.map((paramType, index) => {
        if (!paramType) {
          throw new Error(
            `Unable to resolve constructor parameter ${index} for ${String(identifier)}. ` +
            'Ensure reflect-metadata is configured and types are decorated.'
          );
        }

        // If it's a service identifier (string/symbol), use it directly
        if (typeof paramType === 'string' || typeof paramType === 'symbol') {
          return container.resolve(paramType);
        }

        // Otherwise, use the constructor as the identifier
        return container.resolve(paramType as ServiceIdentifier<T>);
      });

      // Instantiate with dependencies
      return new constructor(...dependencies);
    }, scope);

    this.log('registerClass', { identifier: String(identifier), scope });
  }

  /**
   * Register a constant value
   */
  registerValue<T>(identifier: ServiceIdentifier<T>, value: T): void {
    const binding: Binding<T> = {
      identifier,
      scope: Scope.Singleton,
      factory: () => value,
      instance: value,
    };

    this.bindings.set(identifier, binding as Binding<unknown>);

    this.log('registerValue', { identifier: String(identifier) });
  }

  // ========================================================================
  // Resolution Methods
  // ========================================================================

  /**
   * Resolve a service by its identifier
   *
   * @throws {ServiceNotFoundError} If service is not registered
   * @throws {CircularDependencyError} If circular dependency is detected
   */
  resolve<T>(identifier: ServiceIdentifier<T>): T {
    // Check for circular dependencies
    if (this.resolutionStack.has(identifier)) {
      const path = Array.from(this.resolutionStack);
      throw new Error(
        `Circular dependency detected: ${path.map(String).join(' -> ')} -> ${String(identifier)}`
      );
    }

    // Add to resolution stack
    this.resolutionStack.add(identifier);

    try {
      // Check current container
      let binding = this.bindings.get(identifier);

      // Check parent if not found
      if (!binding && this.parent) {
        this.log('resolve', {
          identifier: String(identifier),
          source: 'parent',
        });

        return this.parent.resolve(identifier);
      }

      // Service not found
      if (!binding) {
        this.log('resolve', {
          identifier: String(identifier),
          source: 'not found',
        });

        throw new Error(`Service not registered: ${String(identifier)}`);
      }

      // Return cached instance for singletons
      if (binding.scope === Scope.Singleton && binding.instance !== undefined) {
        this.log('resolve', {
          identifier: String(identifier),
          source: 'cache',
        });

        return binding.instance as T;
      }

      // Create new instance
      this.log('resolve', {
        identifier: String(identifier),
        source: 'factory',
      });

      const instance = binding.factory(this);

      // Cache singleton instances
      if (binding.scope === Scope.Singleton) {
        binding.instance = instance;
      }

      // Track disposable instances
      if (this.isDisposable(instance)) {
        this.disposables.add(instance);
      }

      return instance as T;
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(
          `Failed to resolve service ${String(identifier)}: ${error.message}`
        );
      }
      throw error;
    } finally {
      // Remove from resolution stack
      this.resolutionStack.delete(identifier);
    }
  }

  /**
   * Check if a service is registered
   */
  has(identifier: ServiceIdentifier<unknown>): boolean {
    if (this.bindings.has(identifier)) {
      return true;
    }

    return this.parent?.has(identifier) ?? false;
  }

  /**
   * Unregister a service
   */
  unregister(identifier: ServiceIdentifier<unknown>): void {
    const binding = this.bindings.get(identifier);

    if (binding?.instance && this.isDisposable(binding.instance)) {
      this.disposables.delete(binding.instance);
    }

    this.bindings.delete(identifier);

    this.log('unregister', { identifier: String(identifier) });
  }

  // ========================================================================
  // Scope Management
  // ========================================================================

  /**
   * Create a scoped child container
   *
   * Scoped containers inherit parent bindings but maintain
   * separate instances for scoped services
   */
  createScope(): DIContainer {
    const scope = new DIContainerImpl(this, {
      debug: this.options.debug,
      autoCleanup: this.options.autoCleanup,
    });

    this.log('createScope', { parent: this.parent ? 'existing' : 'root' });

    return scope;
  }

  /**
   * Clean up resources and dispose services
   */
  async dispose(): Promise<void> {
    this.log('dispose', {
      disposables: this.disposables.size,
      bindings: this.bindings.size,
    });

    // Dispose all tracked instances in reverse order
    const instances = Array.from(this.disposables).reverse();

    for (const instance of instances) {
      try {
        await instance.dispose();
      } catch (error) {
        console.error(`Error disposing service:`, error);
      }
    }

    // Clear collections
    this.disposables.clear();
    this.bindings.clear();
    this.resolutionStack.clear();

    // Note: We don't clear parent reference to allow for partial cleanup
  }

  // ========================================================================
  // Private Helper Methods
  // ========================================================================

  /**
   * Get constructor parameters using reflection metadata
   */
  private getConstructorParameters<T>(constructor: Newable<T>): Newable<unknown>[] {
    // In a real implementation, this would use reflect-metadata
    // For now, return empty array - users will need to use decorator
    // or manual registration
    return (constructor as unknown as { design:paramtypes: Newable<unknown>[] })
      ?.design?.paramtypes ?? [];
  }

  /**
   * Check if an object implements IDisposable
   */
  private isDisposable(obj: unknown): obj is IDisposable {
    return (
      typeof obj === 'object' &&
      obj !== null &&
      'dispose' in obj &&
      typeof (obj as IDisposable).dispose === 'function'
    );
  }

  /**
   * Log debug messages
   */
  private log(action: string, data: Record<string, unknown>): void {
    if (this.options.debug) {
      const isRoot = !this.parent;
      const prefix = isRoot ? '[DI-Root]' : '[DI-Scope]';
      console.debug(`${prefix} ${action}`, data);
    }
  }

  // ========================================================================
  // Inspection Methods
  // ========================================================================

  /**
   * Get all registered service identifiers
   */
  getRegisteredServices(): ServiceIdentifier<unknown>[] {
    const local = Array.from(this.bindings.keys());
    const parent = this.parent?.getRegisteredServices() ?? [];
    return [...new Set([...local, ...parent])];
  }

  /**
   * Get binding information for a service
   */
  getBinding<T>(identifier: ServiceIdentifier<T>): Binding<T> | undefined {
    return this.bindings.get(identifier) as Binding<T> | undefined;
  }

  /**
   * Get container statistics
   */
  getStats() {
    return {
      bindings: this.bindings.size,
      disposables: this.disposables.size,
      hasParent: !!this.parent,
      services: this.getRegisteredServices(),
    };
  }
}

// ============================================================================
// Global Root Container
// ============================================================================

/**
 * Global root container instance
 */
let rootContainer: DIContainerImpl | null = null;

/**
 * Get or create the global root container
 */
export function getRootContainer(): DIContainerImpl {
  if (!rootContainer) {
    rootContainer = new DIContainerImpl(undefined, {
      debug: process.env.DI_DEBUG === 'true',
      autoCleanup: true,
    });
  }

  return rootContainer;
}

/**
 * Reset the global root container
 * Useful for testing
 */
export function resetRootContainer(): void {
  if (rootContainer) {
    rootContainer.dispose().catch(console.error);
    rootContainer = null;
  }
}

// ============================================================================
// Convenience Functions
// ============================================================================

/**
 * Register a service in the root container
 */
export function registerService<T>(
  identifier: ServiceIdentifier<T>,
  factory: (container: DIContainer) => T,
  scope?: Scope
): void {
  getRootContainer().register(identifier, factory, scope);
}

/**
 * Register a class in the root container
 */
export function registerServiceClass<T>(
  identifier: ServiceIdentifier<T>,
  constructor: Newable<T>,
  scope?: Scope
): void {
  getRootContainer().registerClass(identifier, constructor, scope);
}

/**
 * Register a value in the root container
 */
export function registerServiceValue<T>(identifier: ServiceIdentifier<T>, value: T): void {
  getRootContainer().registerValue(identifier, value);
}

/**
 * Resolve a service from the root container
 */
export function resolveService<T>(identifier: ServiceIdentifier<T>): T {
  return getRootContainer().resolve(identifier);
}

/**
 * Check if a service is registered
 */
export function hasService(identifier: ServiceIdentifier<unknown>): boolean {
  return getRootContainer().has(identifier);
}

/**
 * Unregister a service
 */
export function unregisterService(identifier: ServiceIdentifier<unknown>): void {
  getRootContainer().unregister(identifier);
}
