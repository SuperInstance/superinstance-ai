/**
 * SuperInstance.AI - Enchanted Debugging Service
 *
 * Service that provides magical debugging capabilities with enchanted
 * error messages and spell-based debugging tools.
 */

import { injectable, inject } from '@theia/core';
import { ILogger } from '@theia/core/lib/common/logger';
import { Event, Emitter } from '@theia/core/lib/common/event';

import {
  EnchantedDebugMessage,
  MagicalContext,
  SpellRemediation,
  SpellIngredient,
  DebugVisualization
} from '../common';

@injectable()
export class EnchantedDebuggingService {

  private readonly logger: ILogger;

  // Debug message management
  private debugMessages: Map<string, EnchantedDebugMessage> = new Map();
  private messageHistory: EnchantedDebugMessage[] = [];

  // Event handlers
  private messageHandlers: ((message: EnchantedDebugMessage) => void)[] = [];

  constructor(@inject(ILogger) logger: ILogger) {
    this.logger = logger;
  }

  /**
   * Add a debug message to the enchanted debugger
   */
  async addDebugMessage(message: EnchantedDebugMessage): Promise<void> {
    const debugMessage: EnchantedDebugMessage = {
      ...message,
      spellId: message.spellId || `debug_${Date.now()}`,
      timestamp: Date.now()
    };

    this.debugMessages.set(debugMessage.spellId, debugMessage);
    this.messageHistory.push(debugMessage);

    // Emit message event
    this.emitDebugMessage(debugMessage);

    this.logger.debug(`Added debug message: ${debugMessage.spellId}`);
  }

  /**
   * Create an enchanted error message
   */
  createEnchantedError(
    error: Error,
    context: {
      component?: string;
      spell?: string;
      file?: string;
      line?: number;
      stack?: string;
    }
  ): EnchantedDebugMessage {
    return {
      spellId: `error_${Date.now()}`,
      type: 'error',
      severity: this.determineErrorSeverity(error),
      magicalContext: {
        component: context.component || 'unknown',
        spell: context.spell || 'unknown',
        manaLevel: 100,
        environmentalFactors: this.getEnvironmentalFactors(),
        recentCasts: []
      },
      remediation: this.generateErrorRemediation(error, context),
      visualPresentation: {
        type: 'crystal',
        color: '#FF4500',
        animation: 'shake',
        interactive: true
      }
    };
  }

  /**
   * Determine error severity
   */
  private determineErrorSeverity(error: Error): 'minor' | 'moderate' | 'major' | 'critical' {
    const message = error.message.toLowerCase();

    if (message.includes('critical') || message.includes('fatal')) {
      return 'critical';
    } else if (message.includes('major') || message.includes('severe')) {
      return 'major';
    } else if (message.includes('minor') || message.includes('warning')) {
      return 'minor';
    } else {
      return 'moderate';
    }
  }

  /**
   * Generate environmental factors
   */
  private getEnvironmentalFactors(): string[] {
    const factors: string[] = [];

    // Add current time factor
    const hour = new Date().getHours();
    if (hour < 6 || hour > 22) {
      factors.push('night-time-debugging');
    }

    // Add system load factors
    if (Math.random() > 0.7) {
      factors.push('high-system-load');
    }

    // Add magical interference
    if (Math.random() > 0.8) {
      factors.push('magical-interference');
    }

    return factors;
  }

  /**
   * Generate remediation for error
   */
  private generateErrorRemediation(error: Error, context: any): SpellRemediation {
    const errorText = error.message.toLowerCase();
    const ingredients: SpellIngredient[] = [];

    // Generate ingredients based on error type
    if (errorText.includes('null') || errorText.includes('undefined')) {
      ingredients.push({
        name: 'Null Elixir',
        quantity: 1,
        description: 'Cures null reference errors'
      });
    }

    if (errorText.includes('type') || errorText.includes('cast')) {
      ingredients.push({
        name: 'Type Crystal',
        quantity: 1,
        description: 'Resolves type mismatch issues'
      });
    }

    if (errorText.includes('memory') || errorText.includes('heap')) {
      ingredients.push({
        name: 'Memory Potion',
        quantity: 1,
        description: 'Clears memory leaks'
      });
    }

    // Generate suggested spell
    let suggestedSpell: any;
    if (errorText.includes('null') || errorText.includes('undefined')) {
      suggestedSpell = {
        id: 'mend-null-reference',
        name: 'Mend Null Reference',
        incantation: 'By the crystal of existence, mend this null reference'
      };
    } else if (errorText.includes('type') || errorText.includes('cast')) {
      suggestedSpell = {
        id: 'type-harmony',
        name: 'Type Harmony',
        incantation: 'By the balance of types, restore harmony to this code'
      };
    } else if (errorText.includes('memory') || errorText.includes('heap')) {
      suggestedSpell = {
        id: 'memory-cleanse',
        name: 'Memory Cleanse',
        incantation: 'By the river of memory, cleanse this blockage'
      };
    } else {
      suggestedSpell = {
        id: 'general-debug',
        name: 'General Debug',
        incantation: 'By the light of truth, reveal the error'
      };
    }

    return {
      suggestedSpell,
      ingredients,
      incantation: suggestedSpell.incantation,
      expectedOutcome: 'Error will be resolved and component will be restored'
    };
  }

  /**
   * Create a magical warning message
   */
  createMagicalWarning(
    warning: string,
    context: {
      component?: string;
      spell?: string;
      severity?: 'low' | 'medium' | 'high';
    }
  ): EnchantedDebugMessage {
    return {
      spellId: `warning_${Date.now()}`,
      type: 'warning',
      severity: context.severity === 'high' ? 'major' : context.severity === 'medium' ? 'moderate' : 'minor',
      magicalContext: {
        component: context.component || 'unknown',
        spell: context.spell || 'unknown',
        manaLevel: 80,
        environmentalFactors: [],
        recentCasts: []
      },
      remediation: {
        suggestedSpell: {
          id: 'ward-warning',
          name: 'Warning Ward',
          incantation: 'By the shield of caution, protect against this warning'
        },
        ingredients: [],
        incantation: 'By the shield of caution, protect against this warning',
        expectedOutcome: 'Warning will be acknowledged and component will be protected'
      },
      visualPresentation: {
        type: 'hologram',
        color: '#FFA500',
        animation: 'pulse',
        interactive: true
      }
    };
  }

  /**
   * Create an informational debug message
   */
  createInfoMessage(
    info: string,
    context: {
      component?: string;
      spell?: string;
    }
  ): EnchantedDebugMessage {
    return {
      spellId: `info_${Date.now()}`,
      type: 'info',
      severity: 'minor',
      magicalContext: {
        component: context.component || 'system',
        spell: context.spell || 'debug',
        manaLevel: 100,
        environmentalFactors: [],
        recentCasts: []
      },
      remediation: {
        suggestedSpell: {
          id: 'info-clarity',
          name: 'Clarity Vision',
          incantation: 'By the crystal of clarity, reveal this information'
        },
        ingredients: [],
        incantation: 'By the crystal of clarity, reveal this information',
        expectedOutcome: 'Information will be clearly displayed'
      },
      visualPresentation: {
        type: 'runes',
        color: '#87CEEB',
        animation: 'glow',
        interactive: false
      }
    };
  }

  /**
   * Create a success message
   */
  createSuccessMessage(
    success: string,
    context: {
      component?: string;
      spell?: string;
    }
  ): EnchantedDebugMessage {
    return {
      spellId: `success_${Date.now()}`,
      type: 'success',
      severity: 'minor',
      magicalContext: {
        component: context.component || 'system',
        spell: context.spell || 'spell',
        manaLevel: 100,
        environmentalFactors: [],
        recentCasts: []
      },
      remediation: {
        suggestedSpell: {
          id: 'success-celebration',
          name: 'Celebration Charm',
          incantation: 'By the joy of success, celebrate this achievement'
        },
        ingredients: [],
        incantation: 'By the joy of success, celebrate this achievement',
        expectedOutcome: 'Success will be celebrated'
      },
      visualPresentation: {
        type: 'particle',
        color: '#32CD32',
        animation: 'sparkle',
        interactive: true
      }
    };
  }

  /**
   * Get debug message by ID
   */
  getDebugMessage(messageId: string): EnchantedDebugMessage | undefined {
    return this.debugMessages.get(messageId);
  }

  /**
   * Get all debug messages
   */
  getAllDebugMessages(): EnchantedDebugMessage[] {
    return Array.from(this.debugMessages.values());
  }

  /**
   * Get debug message history
   */
  getMessageHistory(): EnchantedDebugMessage[] {
    return [...this.messageHistory];
  }

  /**
   * Clear debug messages
   */
  clearMessages(): void {
    this.debugMessages.clear();
    this.logger.info('Cleared all debug messages');
  }

  /**
   * Remove a specific debug message
   */
  removeMessage(messageId: string): boolean {
    const removed = this.debugMessages.delete(messageId);
    if (removed) {
      this.messageHistory = this.messageHistory.filter(msg => msg.spellId !== messageId);
      this.logger.debug(`Removed debug message: ${messageId}`);
    }
    return removed;
  }

  /**
   * Execute remediation for a debug message
   */
  async executeRemediation(messageId: string): Promise<boolean> {
    const message = this.debugMessages.get(messageId);
    if (!message) {
      return false;
    }

    try {
      this.logger.info(`Executing remediation for message: ${messageId}`);

      // Simulate remediation execution
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Remove message after successful remediation
      this.removeMessage(messageId);

      return true;
    } catch (error) {
      this.logger.error(`Failed to execute remediation for message ${messageId}:`, error);
      return false;
    }
  }

  /**
   * Subscribe to debug message events
   */
  onDebugMessage(handler: (message: EnchantedDebugMessage) => void): void {
    this.messageHandlers.push(handler);
  }

  /**
   * Emit debug message event
   */
  private emitDebugMessage(message: EnchantedDebugMessage): void {
    this.messageHandlers.forEach(handler => {
      try {
        handler(message);
      } catch (error) {
        this.logger.error('Error in debug message handler:', error);
      }
    });
  }

  /**
   * Get debug statistics
   */
  getDebugStats(): {
    totalMessages: number;
    errorMessages: number;
    warningMessages: number;
    infoMessages: number;
    successMessages: number;
  } {
    const messages = Array.from(this.debugMessages.values());

    return {
      totalMessages: messages.length,
      errorMessages: messages.filter(m => m.type === 'error').length,
      warningMessages: messages.filter(m => m.type === 'warning').length,
      infoMessages: messages.filter(m => m.type === 'info').length,
      successMessages: messages.filter(m => m.type === 'success').length
    };
  }

  /**
   * Export debug messages
   */
  exportMessages(): string {
    return JSON.stringify({
      messages: Array.from(this.debugMessages.values()),
      history: this.messageHistory,
      exportTime: Date.now()
    }, null, 2);
  }

  /**
   * Import debug messages
   */
  importMessages(data: string): void {
    try {
      const parsed = JSON.parse(data);
      if (parsed.messages) {
        this.debugMessages.clear();
        parsed.messages.forEach((message: EnchantedDebugMessage) => {
          this.debugMessages.set(message.spellId, message);
        });

        if (parsed.history) {
          this.messageHistory = parsed.history;
        }

        this.logger.info(`Imported ${parsed.messages.length} debug messages`);
      }
    } catch (error) {
      this.logger.error('Failed to import debug messages:', error);
      throw new Error('Invalid debug message data');
    }
  }

  /**
   * Cleanup resources
   */
  dispose(): void {
    // Clear debug messages
    this.debugMessages.clear();

    // Clear message history
    this.messageHistory.length = 0;

    // Clear event handlers
    this.messageHandlers.length = 0;
  }
}