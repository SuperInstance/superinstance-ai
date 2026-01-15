/**
 * SuperInstance.AI - DI Decorators
 *
 * Decorators for marking classes as injectable and specifying dependencies.
 * Compatible with both TypeScript's emitDecoratorMetadata and manual metadata.
 */

import type { ServiceIdentifier, InjectableMetadata, Scope, Newable } from './types.js';
import { Scope as ScopeEnum } from './types.js';

// ============================================================================
// Metadata Keys
// ============================================================================

const INJECTABLE_METADATA_KEY = Symbol('injectable');
const INJECT_METADATA_KEY = Symbol('inject');
const SCOPE_METADATA_KEY = Symbol('scope');

// ============================================================================
// Injectable Decorator
// ============================================================================

/**
 * Mark a class as injectable for DI container
 *
 * @param scope - Lifecycle scope for this service
 *
 * @example
 * ```typescript
 * @Injectable()
 * class MyService {
 *   constructor(@inject(IMyDependency) private dep: IMyDependency) {}
 * }
 * ```
 */
export function Injectable(scope?: Scope): ClassDecorator {
  return function <T extends Newable<unknown>>(target: T) {
    const metadata: InjectableMetadata = {
      scope: scope ?? ScopeEnum.Singleton,
    };

    // Store metadata on the constructor
    (target as unknown as Record<typeof INJECTABLE_METADATA_KEY, InjectableMetadata>)[INJECTABLE_METADATA_KEY] = metadata;

    // Also store on prototype for easier access
    (target.prototype as unknown as Record<typeof INJECTABLE_METADATA_KEY, InjectableMetadata>)[INJECTABLE_METADATA_KEY] = metadata;
  };
}

/**
 * Get injectable metadata from a class
 */
export function getInjectableMetadata(target: Newable<unknown>): InjectableMetadata | undefined {
  return (target as unknown as Record<typeof INJECTABLE_METADATA_KEY, InjectableMetadata | undefined>)[INJECTABLE_METADATA_KEY];
}

/**
 * Check if a class is marked as injectable
 */
export function isInjectable(target: Newable<unknown>): boolean {
  return getInjectableMetadata(target) !== undefined;
}

// ============================================================================
// Inject Decorator
// ============================================================================

/**
 * Specify which service to inject for a constructor parameter
 *
 * @param identifier - Service identifier to inject
 *
 * @example
 * ```typescript
 * class MyService {
 *   constructor(
 *     @inject('ILogger') private logger: ILogger,
 *     @inject('IConfig') private config: IConfig
 *   ) {}
 * }
 * ```
 */
export function inject(identifier: ServiceIdentifier<unknown>): ParameterDecorator {
  return function (
    target: object,
    propertyKey: string | symbol | undefined,
    parameterIndex: number
  ) {
    const injectMetadata = getInjectMetadata(target);

    injectMetadata[parameterIndex] = identifier;

    setInjectMetadata(target, injectMetadata);
  };
}

/**
 * Get injection metadata for a class
 */
export function getInjectMetadata(target: object): Record<number, ServiceIdentifier<unknown>> {
  const prototype = target as unknown as Record<typeof INJECT_METADATA_KEY, Record<number, ServiceIdentifier<unknown>> | undefined>;

  return prototype[INJECT_METADATA_KEY] ?? {};
}

/**
 * Set injection metadata for a class
 */
export function setInjectMetadata(target: object, metadata: Record<number, ServiceIdentifier<unknown>>): void {
  (target as unknown as Record<typeof INJECT_METADATA_KEY, Record<number, ServiceIdentifier<unknown>>>)[INJECT_METADATA_KEY] = metadata;
}

/**
 * Get the service identifier for a specific constructor parameter
 */
export function getInjectIdentifier(
  target: object,
  parameterIndex: number
): ServiceIdentifier<unknown> | undefined {
  const metadata = getInjectMetadata(target);
  return metadata[parameterIndex];
}

// ============================================================================
// Scope Decorator
// ============================================================================

/**
 * Set the lifecycle scope for an injectable class
 *
 * @param scope - The scope to apply
 *
 * @example
 * ```typescript
 * @Scope(Scope.Transient)
 * class MyTransientService {
 *   // New instance created for each injection
 * }
 * ```
 */
export function ScopeDecorator(scope: Scope): ClassDecorator {
  return function <T extends Newable<unknown>>(target: T) {
    (target as unknown as Record<typeof SCOPE_METADATA_KEY, Scope>)[SCOPE_METADATA_KEY] = scope;
  };
}

/**
 * Get the scope for an injectable class
 */
export function getScope(target: Newable<unknown>): Scope | undefined {
  return (target as unknown as Record<typeof SCOPE_METADATA_KEY, Scope | undefined>)[SCOPE_METADATA_KEY];
}

// ============================================================================
// Named Decorator (Alternative to string inject)
// ============================================================================

/**
 * Create a named service identifier
 *
 * @param name - The unique name for this service
 *
 * @example
 * ```typescript
 * const ILogger = named('ILogger');
 *
 * container.register(ILogger, () => new ConsoleLogger());
 *
 * class MyService {
 *   constructor(@inject(ILogger) private logger: ILogger) {}
 * }
 * ```
 */
export function named(name: string): ServiceIdentifier<unknown> {
  return `service:${name}`;
}

// ============================================================================
// Type Guard Utilities
// ============================================================================

/**
 * Check if a value is a service identifier
 */
export function isServiceIdentifier(value: unknown): value is ServiceIdentifier<unknown> {
  return typeof value === 'string' || typeof value === 'symbol';
}

/**
 * Check if a value is a newable constructor
 */
export function isNewable(value: unknown): value is Newable<unknown> {
  return (
    typeof value === 'function' &&
    'prototype' in value &&
    value.prototype.constructor === value
  );
}

// ============================================================================
// Reflection Utilities (for constructor parameters)
// ============================================================================

/**
 * Get constructor parameters with their types
 * Uses emitDecoratorMetadata if available
 */
export function getConstructorParams<T>(constructor: Newable<T>): Array<{
  index: number;
  type?: Newable<unknown> | ServiceIdentifier<unknown>;
  inject?: ServiceIdentifier<unknown>;
}> {
  // Get injected identifiers
  const injectMetadata = getInjectMetadata(constructor);

  // Get type metadata from emitDecoratorMetadata
  const typeMetadata = (constructor as unknown as {
    design:paramtypes?: Newable<unknown>[];
  })?.design?.paramtypes ?? [];

  // Combine both sources
  const params: Array<{
    index: number;
    type?: Newable<unknown> | ServiceIdentifier<unknown>;
    inject?: ServiceIdentifier<unknown>;
  }> = [];

  for (let i = 0; i < typeMetadata.length; i++) {
    params.push({
      index: i,
      type: typeMetadata[i],
      inject: injectMetadata[i],
    });
  }

  return params;
}

/**
 * Resolve constructor parameter by index
 * Returns the explicit @inject() identifier if present, otherwise uses type metadata
 */
export function resolveConstructorParam<T>(
  constructor: Newable<T>,
  index: number
): ServiceIdentifier<unknown> | undefined {
  const params = getConstructorParams(constructor);
  const param = params[index];

  if (!param) {
    return undefined;
  }

  // Explicit injection identifier takes precedence
  if (param.inject) {
    return param.inject;
  }

  // Fall back to type metadata
  return param.type;
}

// ============================================================================
// Auto-Registration Utilities
// ============================================================================

/**
 * Auto-register all injectable classes from an object/array
 *
 * @param container - The DI container
 * @param classes - Classes or objects to register
 * @param prefix - Optional prefix for string identifiers
 *
 * @example
 * ```typescript
 * import * as services from './services';
 *
 * autoRegister(container, services, 'Service');
 * // Registers: MyService as 'IMyService' or 'MyService'
 * ```
 */
export function autoRegister(
  container: {
    registerClass<T>(id: ServiceIdentifier<T>, ctor: Newable<T>, scope?: Scope): void;
  },
  classes: Record<string, Newable<unknown>>,
  prefix?: string
): void {
  for (const [name, constructor] of Object.entries(classes)) {
    if (isInjectable(constructor)) {
      const metadata = getInjectableMetadata(constructor);
      const identifier = prefix ? `${prefix}${name}` : name;

      container.registerClass(identifier, constructor, metadata?.scope);
    }
  }
}
