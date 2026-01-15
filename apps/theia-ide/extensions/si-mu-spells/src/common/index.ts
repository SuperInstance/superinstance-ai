/**
 * SuperInstance.AI - Mu Spell-Coding System Common Module
 *
 * Common interfaces and types for the spell-coding system
 */

export * from './protocol';

// Re-export convenience types
export type {
  Spell,
  SpellEffect,
  SpellAction,
  SpellRequirement,
  SpellCast,
  SpellResult,
  ComponentWeave,
  MagicalProperty,
  VisualEffect,
  ArchitectureHologram,
  ComponentNode,
  ConnectionNode,
  Vector3D,
  Viewpoint,
  ViewFilter,
  MagicalAura,
  MagicalFlow,
  ParticleEffect,
  SpellCategory,
  SpellType,
  SpellLevel,
  SpellSchool,
  ConcentrationSpell,
  ConcentrationEffect,
  ConcentrationRequirement,
  ConcentrationBreak,
  CollaborationCharm,
  CharmSynchronization,
  SharedResource,
  EnchantedDebugMessage,
  MagicalContext,
  SpellRemediation,
  SpellIngredient,
  DebugVisualization,
  LambdaComponentRegistry,
  LambdaComponent,
  LambdaSpellBinding,
  ComponentState,
  XiPatternRecognition,
  MagicalPattern,
  XiSuggestion,
  PatternLearning,
  EnchantedMarketplaceListing,
  MarketplacePreview,
  MarketplaceTransaction,
  TransactionEnchantment
} from './protocol';

// Version information
export const SPELL_SYSTEM_VERSION = '1.0.0';
export const SPELL_SYSTEM_NAME = 'Mu Spell-Coding System';

// Constants
export const SPELL_SCHOOLS = [
  'Weaving',
  'Enchantment',
  'Divination',
  'Conjuration',
  'Evocation',
  'Abjuration'
] as const;

export const SPELL_ELEMENTS = [
  'light',
  'dark',
  'earth',
  'air',
  'fire',
  'water',
  'spirit'
] as const;

export const SPELL_CATEGORIES = [
  'manipulation',
  'enhancement',
  'debugging',
  'collaboration',
  'performance'
] as const;

export const SPELL_LEVELS = [
  'apprentice',
  'adept',
  'expert',
  'master',
  'archmage'
] as const;

// Utility functions
export function createSpellId(name: string): string {
  return `spell_${name.toLowerCase().replace(/\s+/g, '_')}_${Date.now()}`;
}

export function createComponentId(name: string): string {
  return `component_${name.toLowerCase().replace(/\s+/g, '_')}_${Date.now()}`;
}

export function calculateManaCost(spell: Spell): number {
  let baseCost = spell.mana;

  // Add complexity multiplier
  baseCost *= (1 + spell.effects.length * 0.1);

  // Add level multiplier
  switch (spell.level.tier) {
    case 1: baseCost *= 1.0; break;
    case 2: baseCost *= 1.2; break;
    case 3: baseCost *= 1.5; break;
    case 4: baseCost *= 2.0; break;
    case 5: baseCost *= 3.0; break;
  }

  return Math.round(baseCost);
}

export function validateSpell(spell: Spell): boolean {
  return (
    spell.id &&
    spell.name &&
    spell.category &&
    spell.type &&
    spell.incantation &&
    spell.mana >= 0 &&
    spell.cooldown >= 0 &&
    spell.effects.length > 0 &&
    spell.description &&
    spell.icon &&
    spell.level &&
    spell.school
  );
}

export function formatSpellIncantation(incantation: string): string {
  return incantation
    .toLowerCase()
    .replace(/\b\w/g, l => l.toUpperCase())
    .replace(/\s+/g, ' ');
}

export function getSpellColor(spell: Spell): string {
  switch (spell.school.element) {
    case 'light': return '#FFD700';
    case 'dark': return '#8B008B';
    case 'earth': return '#8B4513';
    case 'air': return '#87CEEB';
    case 'fire': return '#FF4500';
    case 'water': return '#1E90FF';
    case 'spirit': return '#9370DB';
    default: return '#808080';
  }
}

export interface SpellSystemEvents {
  onSpellCast: SpellCast;
  onSpellEffect: SpellResult;
  onComponentWeave: ComponentWeave;
  onArchitectureUpdate: ArchitectureHologram;
  onConcentrationStart: ConcentrationSpell;
  onConcentrationEnd: ConcentrationSpell;
  onCollaborationStart: CollaborationCharm;
  onCollaborationEnd: CollaborationCharm;
  onDebugMessage: EnchantedDebugMessage;
}

// Event dispatcher interface
export interface SpellEventDispatcher {
  dispatch<T extends keyof SpellSystemEvents>(event: T, data: SpellSystemEvents[T]): void;
  subscribe<T extends keyof SpellSystemEvents>(event: T, handler: (data: SpellSystemEvents[T]) => void): void;
  unsubscribe<T extends keyof SpellSystemEvents>(event: T, handler: (data: SpellSystemEvents[T]) => void): void;
}