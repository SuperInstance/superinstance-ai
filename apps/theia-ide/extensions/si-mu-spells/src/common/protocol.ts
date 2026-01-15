/**
 * SuperInstance.AI - Mu Spell-Coding System Protocol
 *
 * Defines the magical interfaces for spell-based development experiences
 * that weave Lambda's self-evolution framework with Mu's spell-coding system.
 */

export interface Spell {
  id: string;
  name: string;
  category: SpellCategory;
  type: SpellType;
  incantation: string;
  mana: number;
  cooldown: number;
  effects: SpellEffect[];
  requirements?: SpellRequirement[];
  description: string;
  icon: string;
  level: SpellLevel;
  school: SpellSchool;
}

export interface SpellEffect {
  type: 'component' | 'code' | 'debug' | 'visualization' | 'collaboration' | 'performance';
  target: string;
  action: SpellAction;
  parameters?: Record<string, any>;
}

export interface SpellAction {
  verb: 'weave' | 'swap' | 'summon' | 'enchant' | 'fortify' | 'purify' | 'reveal' | 'mend' | 'protect' | 'accelerate' | 'optimize' | 'stabilize' | 'share' | 'combine' | 'synchronize' | 'focus';
  object: string;
  modifiers?: string[];
}

export interface SpellRequirement {
  type: 'component' | 'spell' | 'resource' | 'level';
  value: string | number;
  description: string;
}

export interface SpellCast {
  spell: Spell;
  caster: string;
  target: string;
  timestamp: number;
  manaCost: number;
  success: boolean;
  results?: SpellResult[];
}

export interface SpellResult {
  action: string;
  success: boolean;
  data?: any;
  message: string;
  duration?: number;
}

export interface ComponentWeave {
  id: string;
  sourceComponent: string;
  targetComponent: string;
  weaveType: 'hotswap' | 'merge' | 'replace' | 'enhance';
  magicalProperties: MagicalProperty[];
  visualEffects: VisualEffect[];
}

export interface MagicalProperty {
  name: string;
  value: any;
  type: 'color' | 'size' | 'behavior' | 'state' | 'connection';
  description: string;
}

export interface VisualEffect {
  type: 'hologram' | 'particle' | 'glow' | 'ripple' | 'sparkle';
  duration: number;
  intensity: number;
  color?: string;
  pattern?: string;
}

export interface ArchitectureHologram {
  id: string;
  components: ComponentNode[];
  connections: ConnectionNode[];
  viewpoint: Viewpoint;
  magicalAuras: MagicalAura[];
  spellEffects: SpellEffect[];
}

export interface ComponentNode {
  id: string;
  name: string;
  type: 'lambda' | 'mu' | 'xi' | 'nu' | 'rho' | 'pi';
  position: Vector3D;
  rotation: Vector3D;
  scale: Vector3D;
  state: ComponentState;
  magicalProperties: MagicalProperty[];
}

export interface ConnectionNode {
  id: string;
  source: string;
  target: string;
  type: 'data' | 'spell' | 'collaboration' | 'performance';
  strength: number;
  magicalFlow: MagicalFlow;
}

export interface Vector3D {
  x: number;
  y: number;
  z: number;
}

export interface Viewpoint {
  position: Vector3D;
  rotation: Vector3D;
  zoom: number;
  filters: ViewFilter[];
}

export interface ViewFilter {
  type: 'component' | 'connection' | 'spell' | 'performance';
  enabled: boolean;
  properties?: Record<string, any>;
}

export interface MagicalAura {
  type: 'wisdom' | 'power' | 'creativity' | 'focus' | 'collaboration';
  intensity: number;
  color: string;
  radius: number;
  effect: string;
}

export interface MagicalFlow {
  direction: 'incoming' | 'outgoing' | 'bidirectional';
  speed: number;
  particles: ParticleEffect[];
}

export interface ParticleEffect {
  position: Vector3D;
  velocity: Vector3D;
  color: string;
  size: number;
  lifetime: number;
}

export interface SpellCategory {
  primary: 'manipulation' | 'enhancement' | 'debugging' | 'collaboration' | 'performance';
  secondary?: string;
}

export interface SpellType {
  base: 'component' | 'code' | 'system' | 'team';
  variant: string;
}

export interface SpellLevel {
  tier: 1 | 2 | 3 | 4 | 5;
  mastery: 'apprentice' | 'adept' | 'expert' | 'master' | 'archmage';
}

export interface SpellSchool {
  name: 'Weaving' | 'Enchantment' | 'Divination' | 'Conjuration' | 'Evocation' | 'Abjuration';
  element: 'light' | 'dark' | 'earth' | 'air' | 'fire' | 'water' | 'spirit';
}

export interface ConcentrationSpell {
  id: string;
  name: string;
  duration: number;
  effects: ConcentrationEffect[];
  requirements: ConcentrationRequirement[];
  breaks: ConcentrationBreak[];
}

export interface ConcentrationEffect {
  type: 'focus' | 'creativity' | 'speed' | 'accuracy';
  multiplier: number;
  description: string;
}

export interface ConcentrationRequirement {
  type: 'silence' | 'stable' | 'no_interruptions';
  duration: number;
  description: string;
}

export interface ConcentrationBreak {
  cause: 'sound' | 'movement' | 'notification' | 'error';
  threshold: number;
  effect: 'reduce' | 'break';
}

export interface CollaborationCharm {
  id: string;
  name: string;
  participants: string[];
  spell: Spell;
  synchronization: CharmSynchronization;
  sharedResources: SharedResource[];
}

export interface CharmSynchronization {
  type: 'realtime' | 'turnbased' | 'asynchronous';
  frequency: number;
  conflictResolution: 'merge' | 'prioritize' | 'queue';
}

export interface SharedResource {
  id: string;
  type: 'spell' | 'component' | 'mana' | 'knowledge';
  access: 'read' | 'write' | 'admin';
  manaCost: number;
}

export interface EnchantedDebugMessage {
  spellId: string;
  type: 'error' | 'warning' | 'info' | 'success';
  severity: 'minor' | 'moderate' | 'major' | 'critical';
  magicalContext: MagicalContext;
  remediation: SpellRemediation;
  visualPresentation: DebugVisualization;
}

export interface MagicalContext {
  component: string;
  spell: string;
  manaLevel: number;
  environmentalFactors: string[];
  recentCasts: SpellCast[];
}

export interface SpellRemediation {
  suggestedSpell: Spell;
  ingredients: SpellIngredient[];
  incantation: string;
  expectedOutcome: string;
}

export interface SpellIngredient {
  name: string;
  quantity: number;
  description: string;
}

export interface DebugVisualization {
  type: 'hologram' | 'potion' | 'runes' | 'crystal';
  color: string;
  animation: string;
  interactive: boolean;
}

// Lambda Component Integration
export interface LambdaComponentRegistry {
  components: LambdaComponent[];
  spells: LambdaSpellBinding[];
  hotswapEnabled: boolean;
  version: string;
}

export interface LambdaComponent {
  id: string;
  name: string;
  type: 'service' | 'module' | 'extension' | 'plugin';
  version: string;
  dependencies: string[];
  magicalAffinity: number;
  state: ComponentState;
}

export interface LambdaSpellBinding {
  spellId: string;
  componentId: string;
  bindingType: 'woven' | 'enchanted' | 'summoned' | 'bound';
  strength: number;
  lastCast: number;
}

export interface ComponentState {
  status: 'active' | 'inactive' | 'error' | 'transitioning';
  health: number;
  mana: number;
  connections: string[];
  activeSpells: string[];
}

// Xi AI Integration
export interface XiPatternRecognition {
  patterns: MagicalPattern[];
  confidence: number;
  suggestions: XiSuggestion[];
  learning: PatternLearning;
}

export interface MagicalPattern {
  id: string;
  name: string;
  pattern: string;
  frequency: number;
  context: string[];
  effectiveness: number;
}

export interface XiSuggestion {
  type: 'spell' | 'component' | 'weave' | 'collaboration';
  confidence: number;
  spell?: Spell;
  component?: LambdaComponent;
  description: string;
  expectedBenefit: string;
}

export interface PatternLearning {
  adaptationRate: number;
  memoryDepth: number;
  improvement: number;
}

// Nu Marketplace Integration
export interface EnchantedMarketplaceListing {
  id: string;
  spell: Spell;
  creator: string;
  rating: number;
  downloads: number;
  price: number;
  tags: string[];
  magicalProperties: MagicalProperty[];
  preview: MarketplacePreview;
}

export interface MarketplacePreview {
  hologram: string;
  demonstration: string;
  requirements: string[];
  testimonials: string[];
}

export interface MarketplaceTransaction {
  id: string;
  spellId: string;
  buyer: string;
  seller: string;
  price: number;
  timestamp: number;
  enchantment: TransactionEnchantment;
}

export interface TransactionEnchantment {
  type: 'blessing' | 'curse' | 'ward' | 'empowerment';
  strength: number;
  duration: number;
  effects: string[];
}

// Export all types for easy importing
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
};