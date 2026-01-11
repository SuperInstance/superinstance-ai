/**
 * Reward Issuer System
 *
 * Manages reward definitions, issuance, and redemption.
 * Supports multiple currencies (Grains, Copper) and reward types.
 */

import type {
  Reward,
  RewardBalance,
  RewardType,
  RewardRarity,
  RewardIssuance,
  RewardRedemption,
  UserGamificationProfile,
} from './types';

// ============================================================================
// REWARD DEFINITIONS
// ============================================================================

export const REWARD_DEFINITIONS: Record<string, Reward> = {
  // ===== TITLE REWARDS =====
  'title-expert': {
    id: 'title-expert',
    name: 'Expert',
    description: 'Display the "Expert" title on your profile',
    type: 'title',
    rarity: 'rare',
    cost: 500,
    costCurrency: 'copper',
    icon: 'fa-tag',
  },
  'title-master': {
    id: 'title-master',
    name: 'Master',
    description: 'Display the "Master" title on your profile',
    type: 'title',
    rarity: 'epic',
    cost: 1000,
    costCurrency: 'copper',
    icon: 'fa-tag',
  },
  'title-legend': {
    id: 'title-legend',
    name: 'Legend',
    description: 'Display the "Legend" title on your profile',
    type: 'title',
    rarity: 'legendary',
    cost: 5000,
    costCurrency: 'copper',
    icon: 'fa-crown',
  },
  'title-custom': {
    id: 'title-custom',
    name: 'Custom Title',
    description: 'Create your own custom title',
    type: 'title',
    rarity: 'legendary',
    cost: 100,
    costCurrency: 'grains',
    icon: 'fa-pen-fancy',
  },

  // ===== THEME REWARDS =====
  'theme-dark-plus': {
    id: 'theme-dark-plus',
    name: 'Dark Plus Theme',
    description: 'Premium dark theme with custom accents',
    type: 'theme',
    rarity: 'rare',
    cost: 750,
    costCurrency: 'copper',
    icon: 'fa-palette',
  },
  'theme-neon': {
    id: 'theme-neon',
    name: 'Ne Nights Theme',
    description: 'Cyberpunk-inspired neon theme',
    type: 'theme',
    rarity: 'epic',
    cost: 1500,
    costCurrency: 'copper',
    icon: 'fa-lightbulb',
  },
  'theme-golden': {
    id: 'theme-golden',
    name: 'Golden Age Theme',
    description: 'Luxurious gold-themed interface',
    type: 'theme',
    rarity: 'legendary',
    cost: 5000,
    costCurrency: 'copper',
    icon: 'fa-coins',
  },

  // ===== AVATAR REWARDS =====
  'avatar-frame-silver': {
    id: 'avatar-frame-silver',
    name: 'Silver Avatar Frame',
    description: 'Elegant silver frame around your avatar',
    type: 'avatar',
    rarity: 'rare',
    cost: 1000,
    costCurrency: 'copper',
    icon: 'fa-border-style',
  },
  'avatar-frame-gold': {
    id: 'avatar-frame-gold',
    name: 'Gold Avatar Frame',
    description: 'Prestigious gold frame around your avatar',
    type: 'avatar',
    rarity: 'epic',
    cost: 2500,
    costCurrency: 'copper',
    icon: 'fa-border-style',
  },
  'avatar-frame-animated': {
    id: 'avatar-frame-animated',
    name: 'Animated Avatar Frame',
    description: 'Animated particle effects around your avatar',
    type: 'avatar',
    rarity: 'legendary',
    cost: 50,
    costCurrency: 'grains',
    icon: 'fa-sparkles',
  },
  'avatar-custom': {
    id: 'avatar-custom',
    name: 'Custom Avatar Upload',
    description: 'Upload your own custom avatar',
    type: 'avatar',
    rarity: 'rare',
    cost: 1500,
    costCurrency: 'copper',
    icon: 'fa-image',
  },

  // ===== BADGE REWARDS =====
  'badge-supporter': {
    id: 'badge-supporter',
    name: 'Supporter Badge',
    description: 'Show your support with this special badge',
    type: 'badge',
    rarity: 'rare',
    cost: 25,
    costCurrency: 'grains',
    icon: 'fa-heart',
  },
  'badge-patron': {
    id: 'badge-patron',
    name: 'Patron Badge',
    description: 'Exclusive badge for patrons',
    type: 'badge',
    rarity: 'legendary',
    cost: 100,
    costCurrency: 'grains',
    icon: 'fa-gem',
  },

  // ===== BOOST REWARDS =====
  'boost-xp-1h': {
    id: 'boost-xp-1h',
    name: '1 Hour XP Boost',
    description: 'Double XP for 1 hour',
    type: 'boost',
    rarity: 'rare',
    cost: 200,
    costCurrency: 'copper',
    icon: 'fa-bolt',
    metadata: { duration: 3600, multiplier: 2 },
  },
  'boost-xp-24h': {
    id: 'boost-xp-24h',
    name: '24 Hour XP Boost',
    description: 'Double XP for 24 hours',
    type: 'boost',
    rarity: 'epic',
    cost: 1000,
    costCurrency: 'copper',
    icon: 'fa-bolt',
    metadata: { duration: 86400, multiplier: 2 },
  },
  'boost-streak-freeze': {
    id: 'boost-streak-freeze',
    name: 'Streak Freeze',
    description: 'Protect your streak for 1 day of inactivity',
    type: 'boost',
    rarity: 'rare',
    cost: 15,
    costCurrency: 'grains',
    icon: 'fa-snowflake',
    metadata: { freezeDays: 1 },
  },
  'boost-instant-complete': {
    id: 'boost-instant-complete',
    name: 'Instant Challenge Complete',
    description: 'Instantly complete one daily challenge',
    type: 'boost',
    rarity: 'epic',
    cost: 30,
    costCurrency: 'grains',
    icon: 'fa-check-double',
  },

  // ===== UNLOCK REWARDS =====
  'unlock-premium-tutorials': {
    id: 'unlock-premium-tutorials',
    name: 'Premium Tutorials',
    description: 'Unlock access to premium tutorial content',
    type: 'unlock',
    rarity: 'epic',
    cost: 2000,
    costCurrency: 'copper',
    icon: 'fa-lock-open',
  },
  'unlock-simulator-advanced': {
    id: 'unlock-simulator-advanced',
    name: 'Advanced Simulator',
    description: 'Unlock advanced simulation features',
    type: 'unlock',
    rarity: 'legendary',
    cost: 75,
    costCurrency: 'grains',
    icon: 'fa-cogs',
  },
  'unlock-badge-slots': {
    id: 'unlock-badge-slots',
    name: 'Extra Badge Slots',
    description: '+5 badge showcase slots',
    type: 'unlock',
    rarity: 'rare',
    cost: 1500,
    costCurrency: 'copper',
    icon: 'fa-th-large',
  },
  'unlock-analytics': {
    id: 'unlock-analytics',
    name: 'Advanced Analytics',
    description: 'Unlock detailed learning analytics',
    type: 'unlock',
    rarity: 'epic',
    cost: 2500,
    costCurrency: 'copper',
    icon: 'fa-chart-line',
  },

  // ===== CURRENCY PACKS =====
  'pack-copper-small': {
    id: 'pack-copper-small',
    name: 'Small Copper Pack',
    description: '500 Copper coins',
    type: 'currency',
    rarity: 'common',
    cost: 5,
    costCurrency: 'grains',
    icon: 'fa-coins',
    metadata: { amount: 500, currency: 'copper' },
  },
  'pack-copper-medium': {
    id: 'pack-copper-medium',
    name: 'Medium Copper Pack',
    description: '1500 Copper coins (+20% bonus!)',
    type: 'currency',
    rarity: 'rare',
    cost: 12,
    costCurrency: 'grains',
    icon: 'fa-coins',
    metadata: { amount: 1500, currency: 'copper' },
  },
  'pack-copper-large': {
    id: 'pack-copper-large',
    name: 'Large Copper Pack',
    description: '5000 Copper coins (+50% bonus!)',
    type: 'currency',
    rarity: 'epic',
    cost: 30,
    costCurrency: 'grains',
    icon: 'fa-coins',
    metadata: { amount: 5000, currency: 'copper' },
  },
};

// ============================================================================
// REWARD SHOP CATEGORIES
// ============================================================================

export const REWARD_CATEGORIES = {
  titles: {
    name: 'Titles',
    description: 'Custom titles for your profile',
    icon: 'fa-tag',
    rewards: ['title-expert', 'title-master', 'title-legend', 'title-custom'],
  },
  themes: {
    name: 'Themes',
    description: 'Customize your interface',
    icon: 'fa-palette',
    rewards: ['theme-dark-plus', 'theme-neon', 'theme-golden'],
  },
  avatars: {
    name: 'Avatars',
    description: 'Avatar frames and custom avatars',
    icon: 'fa-user-circle',
    rewards: ['avatar-frame-silver', 'avatar-frame-gold', 'avatar-frame-animated', 'avatar-custom'],
  },
  badges: {
    name: 'Badges',
    description: 'Exclusive badges',
    icon: 'fa-award',
    rewards: ['badge-supporter', 'badge-patron'],
  },
  boosts: {
    name: 'Boosts',
    description: 'Temporary power-ups',
    icon: 'fa-bolt',
    rewards: ['boost-xp-1h', 'boost-xp-24h', 'boost-streak-freeze', 'boost-instant-complete'],
  },
  unlocks: {
    name: 'Unlocks',
    description: 'Unlock premium features',
    icon: 'fa-lock-open',
    rewards: ['unlock-premium-tutorials', 'unlock-simulator-advanced', 'unlock-badge-slots', 'unlock-analytics'],
  },
  currency: {
    name: 'Currency',
    description: 'Coin packs',
    icon: 'fa-coins',
    rewards: ['pack-copper-small', 'pack-copper-medium', 'pack-copper-large'],
  },
};

// ============================================================================
// REWARD ISSUER CLASS
// ============================================================================

export class RewardIssuer {
  private rewards: Map<string, Reward>;
  private userBalances: Map<string, RewardBalance>;
  private pendingIssuances: Map<string, RewardIssuance[]>;
  private redemptionHistory: Map<string, RewardRedemption[]>;

  constructor() {
    this.rewards = new Map(Object.entries(REWARD_DEFINITIONS));
    this.userBalances = new Map();
    this.pendingIssuances = new Map();
    this.redemptionHistory = new Map();
  }

  /**
   * Get all available rewards
   */
  getAllRewards(): Reward[] {
    return Array.from(this.rewards.values()).filter(r => r.available !== false);
  }

  /**
   * Get rewards by category
   */
  getRewardsByCategory(categoryName: string): Reward[] {
    const category = Object.values(REWARD_CATEGORIES).find(c => c.name === categoryName);
    if (!category) return [];

    return category.rewards
      .map(id => this.rewards.get(id))
      .filter((r): r is Reward => r !== undefined && r.available !== false);
  }

  /**
   * Get rewards by type
   */
  getRewardsByType(type: RewardType): Reward[] {
    return Array.from(this.rewards.values()).filter(
      r => r.type === type && r.available !== false
    );
  }

  /**
   * Get a specific reward
   */
  getReward(id: string): Reward | undefined {
    return this.rewards.get(id);
  }

  /**
   * Get user's balance
   */
  getBalance(userId: string): RewardBalance {
    if (!this.userBalances.has(userId)) {
      this.userBalances.set(userId, {
        grains: 0,
        copper: 0,
        tokens: {},
      });
    }
    return this.userBalances.get(userId)!;
  }

  /**
   * Add currency to user's balance
   */
  addCurrency(
    userId: string,
    currency: 'grains' | 'copper',
    amount: number,
    source: string
  ): RewardBalance {
    const balance = this.getBalance(userId);
    balance[currency] += amount;

    return balance;
  }

  /**
   * Add tokens to user's balance
   */
  addTokens(
    userId: string,
    tokenType: string,
    amount: number,
    source: string
  ): RewardBalance {
    const balance = this.getBalance(userId);
    balance.tokens[tokenType] = (balance.tokens[tokenType] || 0) + amount;

    return balance;
  }

  /**
   * Deduct currency from user's balance
   */
  deductCurrency(
    userId: string,
    currency: 'grains' | 'copper',
    amount: number
  ): boolean {
    const balance = this.getBalance(userId);

    if (balance[currency] < amount) {
      return false;
    }

    balance[currency] -= amount;
    return true;
  }

  /**
   * Issue a reward to a user
   */
  issueReward(
    userId: string,
    rewardId: string,
    reason: string,
    source: string
  ): RewardIssuance | null {
    const reward = this.rewards.get(rewardId);
    if (!reward) return null;

    const issuance: RewardIssuance = {
      id: this.generateIssuanceId(),
      userId,
      rewardId,
      type: reward.type,
      amount: reward.metadata?.amount as number | undefined,
      reason,
      source,
      issuedAt: new Date().toISOString(),
      expiresAt: reward.expiresAt,
      claimed: false,
    };

    if (!this.pendingIssuances.has(userId)) {
      this.pendingIssuances.set(userId, []);
    }

    this.pendingIssuances.get(userId)!.push(issuance);

    return issuance;
  }

  /**
   * Claim a pending reward
   */
  claimReward(userId: string, issuanceId: string): {
    success: boolean;
    reward?: Reward;
    error?: string;
  } {
    const pending = this.pendingIssuances.get(userId);
    if (!pending) return { success: false, error: 'No pending rewards' };

    const issuance = pending.find(i => i.id === issuanceId);
    if (!issuance) return { success: false, error: 'Reward not found' };
    if (issuance.claimed) return { success: false, error: 'Already claimed' };

    const reward = this.rewards.get(issuance.rewardId);
    if (!reward) return { success: false, error: 'Reward not available' };

    // Process the reward based on type
    switch (reward.type) {
      case 'currency':
        const currency = reward.metadata?.currency as 'grains' | 'copper' | undefined;
        const amount = reward.metadata?.amount as number | undefined;
        if (currency && amount) {
          this.addCurrency(userId, currency, amount, issuance.source);
        }
        break;
      case 'title':
      case 'theme':
      case 'avatar':
      case 'badge':
      case 'unlock':
        // These are handled by the respective systems
        // Just mark as claimed
        break;
      case 'boost':
        // Boosts are activated immediately or added to inventory
        break;
    }

    issuance.claimed = true;
    issuance.claimedAt = new Date().toISOString();

    return { success: true, reward };
  }

  /**
   * Redeem a reward from the shop
   */
  redeemReward(
    userId: string,
    rewardId: string
  ): {
    success: boolean;
    reward?: Reward;
    newBalance?: RewardBalance;
    error?: string;
  } {
    const reward = this.rewards.get(rewardId);
    if (!reward) return { success: false, error: 'Reward not found' };
    if (reward.available === false) return { success: false, error: 'Reward not available' };

    const balance = this.getBalance(userId);

    // Check if user can afford
    const cost = reward.cost || 0;
    const costCurrency = reward.costCurrency || 'copper';

    if (costCurrency === 'token' && reward.tokenType) {
      const tokenBalance = balance.tokens[reward.tokenType] || 0;
      if (tokenBalance < cost) {
        return { success: false, error: 'Insufficient token balance' };
      }
      balance.tokens[reward.tokenType] -= cost;
    } else {
      if (balance[costCurrency] < cost) {
        return { success: false, error: `Insufficient ${costCurrency} balance` };
      }
      balance[costCurrency] -= cost;
    }

    // Record redemption
    const redemption: RewardRedemption = {
      id: this.generateRedemptionId(),
      userId,
      rewardId,
      redeemedAt: new Date().toISOString(),
      cost,
      costCurrency,
    };

    if (!this.redemptionHistory.has(userId)) {
      this.redemptionHistory.set(userId, []);
    }
    this.redemptionHistory.get(userId)!.push(redemption);

    // For currency packs, add the currency immediately
    if (reward.type === 'currency') {
      const currency = reward.metadata?.currency as 'grains' | 'copper' | undefined;
      const amount = reward.metadata?.amount as number | undefined;
      if (currency && amount) {
        this.addCurrency(userId, currency, amount, 'shop-purchase');
      }
    }

    return {
      success: true,
      reward,
      newBalance: balance,
    };
  }

  /**
   * Get pending rewards for a user
   */
  getPendingRewards(userId: string): RewardIssuance[] {
    const pending = this.pendingIssuances.get(userId);
    if (!pending) return [];

    // Return unclaimed rewards that haven't expired
    const now = new Date();
    return pending.filter(
      r => !r.claimed && (!r.expiresAt || new Date(r.expiresAt) > now)
    );
  }

  /**
   * Get redemption history for a user
   */
  getRedemptionHistory(userId: string, limit = 50): RewardRedemption[] {
    const history = this.redemptionHistory.get(userId);
    if (!history) return [];

    return history.slice(-limit).reverse();
  }

  /**
   * Get shop items organized by category
   */
  getShopItems(): Array<{
    category: string;
    description: string;
    icon: string;
    rewards: Reward[];
  }> {
    return Object.values(REWARD_CATEGORIES).map(cat => ({
      category: cat.name,
      description: cat.description,
      icon: cat.icon,
      rewards: cat.rewards
        .map(id => this.rewards.get(id))
        .filter((r): r is Reward => r !== undefined && r.available !== false),
    }));
  }

  /**
   * Issue level-up rewards
   */
  issueLevelRewards(
    userId: string,
    level: number
  ): RewardIssuance[] {
    // Import level rewards dynamically to avoid circular dependency
    const LEVEL_REWARDS: Record<number, Array<{ type: string; amount?: number; id?: string; name: string }>> = {
      1: [
        { type: 'currency', amount: 50, name: 'Welcome Gift' },
      ],
      5: [
        { type: 'currency', amount: 100, name: 'Level 5 Bonus' },
      ],
      10: [
        { type: 'currency', amount: 150, name: 'Level 10 Bonus' },
      ],
    };

    const rewards = LEVEL_REWARDS[level] || [];
    const issuances: RewardIssuance[] = [];

    for (const reward of rewards) {
      // Create a temporary reward for issuance
      const tempRewardId = `level-${level}-${reward.type}`;
      const issuance = this.issueReward(userId, tempRewardId, `Level ${level} reward`, 'level-up');

      if (issuance) {
        if (reward.type === 'currency' && reward.amount) {
          this.addCurrency(userId, 'copper', reward.amount, 'level-up');
        }
        issuances.push(issuance);
      }
    }

    return issuances;
  }

  /**
   * Issue streak milestone rewards
   */
  issueStreakReward(
    userId: string,
    streakDays: number,
    bonusXP: number
  ): RewardIssuance | null {
    // Every 7 days, grant a small bonus
    if (streakDays % 7 === 0) {
      const copperBonus = streakDays * 10;
      this.addCurrency(userId, 'copper', copperBonus, 'streak-milestone');

      return this.issueReward(
        userId,
        `streak-${streakDays}`,
        `${streakDays} day streak bonus`,
        'streak'
      );
    }

    return null;
  }

  /**
   * Issue challenge completion rewards
   */
  issueChallengeReward(
    userId: string,
    challengeId: string,
    difficulty: string
  ): RewardIssuance | null {
    const difficultyBonus = {
      easy: 50,
      medium: 100,
      hard: 200,
      extreme: 400,
    }[difficulty] || 50;

    this.addCurrency(userId, 'copper', difficultyBonus, 'challenge-complete');

    return this.issueReward(
      userId,
      `challenge-${challengeId}`,
      `Completed ${difficulty} challenge`,
      'challenge'
    );
  }

  /**
   * Check if user can afford a reward
   */
  canAfford(userId: string, rewardId: string): boolean {
    const reward = this.rewards.get(rewardId);
    if (!reward || !reward.cost) return false;

    const balance = this.getBalance(userId);

    if (reward.costCurrency === 'token' && reward.tokenType) {
      return (balance.tokens[reward.tokenType] || 0) >= reward.cost;
    }

    return balance[reward.costCurrency] >= reward.cost;
  }

  /**
   * Transfer currency between users
   */
  transferCurrency(
    fromUserId: string,
    toUserId: string,
    currency: 'grains' | 'copper',
    amount: number
  ): {
    success: boolean;
    error?: string;
  } {
    if (amount <= 0) {
      return { success: false, error: 'Invalid amount' };
    }

    if (!this.deductCurrency(fromUserId, currency, amount)) {
      return { success: false, error: 'Insufficient balance' };
    }

    this.addCurrency(toUserId, currency, amount, 'transfer');

    return { success: true };
  }

  /**
   * Generate unique issuance ID
   */
  private generateIssuanceId(): string {
    return `issuance-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Generate unique redemption ID
   */
  private generateRedemptionId(): string {
    return `redemption-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get reward rarity info
   */
  getRarityColor(rarity: RewardRarity): string {
    const colors = {
      common: '#9CA3AF',
      rare: '#3B82F6',
      epic: '#8B5CF6',
      legendary: '#F59E0B',
    };
    return colors[rarity];
  }

  /**
   * Export user balance
   */
  exportBalance(userId: string): string {
    const balance = this.getBalance(userId);
    return JSON.stringify(balance, null, 2);
  }

  /**
   * Reset user data (for testing)
   */
  resetUser(userId: string): void {
    this.userBalances.delete(userId);
    this.pendingIssuances.delete(userId);
    this.redemptionHistory.delete(userId);
  }
}

// ============================================================================
// CURRENCY CONVERSION RATES
// ============================================================================

export const CURRENCY_RATES = {
  grainsToCopper: 100, // 1 Grain = 100 Copper
  copperToGrains: 0.01, // 100 Copper = 1 Grain
} as const;

/**
 * Convert between currencies
 */
export function convertCurrency(
  amount: number,
  from: 'grains' | 'copper',
  to: 'grains' | 'copper'
): number {
  if (from === to) return amount;

  if (from === 'grains' && to === 'copper') {
    return amount * CURRENCY_RATES.grainsToCopper;
  }

  // from === 'copper' && to === 'grains'
  return Math.floor(amount * CURRENCY_RATES.copperToGrains);
}

// ============================================================================
// DAILY REWARDS
// ============================================================================

export interface DailyReward {
  day: number;
  copper: number;
  grains?: number;
  bonus?: string;
}

export const DAILY_REWARDS: DailyReward[] = [
  { day: 1, copper: 50 },
  { day: 2, copper: 75 },
  { day: 3, copper: 100 },
  { day: 4, copper: 125 },
  { day: 5, copper: 150, bonus: 'streak-freeze' },
  { day: 6, copper: 200 },
  { day: 7, copper: 300, grains: 1 },
  { day: 8, copper: 150 },
  { day: 9, copper: 175 },
  { day: 10, copper: 200, bonus: 'xp-boost-1h' },
  { day: 11, copper: 225 },
  { day: 12, copper: 250 },
  { day: 13, copper: 275 },
  { day: 14, copper: 400, grains: 2, bonus: 'streak-freeze' },
  // Cycle repeats with increased rewards every 7 days
];

/**
 * Get daily login reward
 */
export function getDailyReward(loginDay: number): DailyReward {
  const cycleDay = ((loginDay - 1) % 14) + 1;
  const cycleBonus = Math.floor((loginDay - 1) / 14);

  const baseReward = DAILY_REWARDS[cycleDay - 1];

  return {
    ...baseReward,
    copper: baseReward.copper + (cycleBonus * 50),
    grains: baseReward.grains ? baseReward.grains + cycleBonus : undefined,
  };
}
