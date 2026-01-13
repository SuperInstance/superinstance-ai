/**
 * Reputation Service - User reputation and credits system
 */

import type { User, ReputationEvents, CreditsTransaction } from '../types';

export class ReputationService {
  constructor(private db: D1Database) {}

  /**
   * Get user reputation score and level
   */
  async getUserReputation(userId: string): Promise<{ score: number; level: number; nextLevel: { level: number; scoreNeeded: number } }> {
    const user = await this.db
      .prepare('SELECT reputation_score, reputation_level FROM users WHERE id = ?')
      .bind(userId)
      .first<{ reputation_score: number; reputation_level: number }>();

    if (!user) {
      return { score: 0, level: 1, nextLevel: { level: 2, scoreNeeded: 100 } };
    }

    const score = user.reputation_score;
    const level = user.reputation_level;
    const nextLevelScore = this.getScoreForLevel(level + 1);

    return {
      score,
      level,
      nextLevel: {
        level: level + 1,
        scoreNeeded: nextLevelScore - score,
      },
    };
  }

  /**
   * Add reputation points to user
   */
  async addReputation(
    userId: string,
    amount: number,
    type: string,
    description: string,
    sourceType?: string,
    sourceId?: string
  ): Promise<void> {
    const now = Date.now();

    // Add reputation event
    const eventId = crypto.randomUUID();
    await this.db
      .prepare(
        'INSERT INTO reputation_events (id, user_id, type, amount, description, source_type, source_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .bind(eventId, userId, type, amount, description, sourceType, sourceId, now)
      .run();

    // Update user reputation
    const newScore = await this.calculateNewScore(userId, amount);
    const newLevel = this.calculateLevelFromScore(newScore);

    await this.db
      .prepare('UPDATE users SET reputation_score = ?, reputation_level = ?, updated_at = ? WHERE id = ?')
      .bind(newScore, newLevel, now, userId)
      .run();

    // Check for level up achievement
    if (newLevel > (await this.getUserCurrentLevel(userId))) {
      await this.grantLevelUpAchievement(userId, newLevel);
    }
  }

  /**
   * Add credits to user balance
   */
  async addCredits(
    userId: string,
    amount: number,
    type: string,
    description: string,
    sourceType?: string,
    sourceId?: string
  ): Promise<void> {
    const now = Date.now();

    // Get current balance
    const user = await this.db
      .prepare('SELECT credits_balance, credits_earned FROM users WHERE id = ?')
      .bind(userId)
      .first<{ credits_balance: number; credits_earned: number }>();

    if (!user) return;

    const newBalance = user.credits_balance + amount;
    const newEarned = amount > 0 ? user.credits_earned + amount : user.credits_earned;

    // Add transaction
    const txId = crypto.randomUUID();
    await this.db
      .prepare(
        'INSERT INTO credits_transactions (id, user_id, amount, type, description, source_type, source_id, balance_after, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .bind(txId, userId, amount, type, description, sourceType, sourceId, newBalance, now)
      .run();

    // Update user balance
    await this.db
      .prepare('UPDATE users SET credits_balance = ?, credits_earned = ?, updated_at = ? WHERE id = ?')
      .bind(newBalance, newEarned, now, userId)
      .run();
  }

  /**
   * Spend credits
   */
  async spendCredits(userId: string, amount: number, type: string, description: string, sourceType?: string, sourceId?: string): Promise<boolean> {
    const user = await this.db
      .prepare('SELECT credits_balance, credits_spent FROM users WHERE id = ?')
      .bind(userId)
      .first<{ credits_balance: number; credits_spent: number }>();

    if (!user || user.credits_balance < amount) {
      return false;
    }

    const now = Date.now();
    const newBalance = user.credits_balance - amount;
    const newSpent = user.credits_spent + amount;

    // Add transaction
    const txId = crypto.randomUUID();
    await this.db
      .prepare(
        'INSERT INTO credits_transactions (id, user_id, amount, type, description, source_type, source_id, balance_after, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .bind(txId, userId, -amount, type, description, sourceType, sourceId, newBalance, now)
      .run();

    // Update user balance
    await this.db
      .prepare('UPDATE users SET credits_balance = ?, credits_spent = ?, updated_at = ? WHERE id = ?')
      .bind(newBalance, newSpent, now, userId)
      .run();

    return true;
  }

  /**
   * Get user credits balance
   */
  async getCreditsBalance(userId: string): Promise<{ balance: number; earned: number; spent: number; transactions: CreditsTransaction[] }> {
    const user = await this.db
      .prepare('SELECT credits_balance, credits_earned, credits_spent FROM users WHERE id = ?')
      .bind(userId)
      .first<{ credits_balance: number; credits_earned: number; credits_spent: number }>();

    const transactions = await this.db
      .prepare('SELECT * FROM credits_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
      .bind(userId)
      .all();

    return {
      balance: user?.credits_balance || 0,
      earned: user?.credits_earned || 0,
      spent: user?.credits_spent || 0,
      transactions: transactions.results || [],
    };
  }

  /**
   * Get reputation events for user
   */
  async getReputationEvents(userId: string, limit = 50): Promise<ReputationEvents[]> {
    const result = await this.db
      .prepare('SELECT * FROM reputation_events WHERE user_id = ? ORDER BY created_at DESC LIMIT ?')
      .bind(userId, limit)
      .all();

    return result.results || [];
  }

  /**
   * Calculate reputation score for level
   */
  private getScoreForLevel(level: number): number {
    // Exponential curve: 100, 250, 500, 900, 1500, etc.
    return Math.floor(100 * Math.pow(1.5, level - 1));
  }

  /**
   * Calculate level from score
   */
  private calculateLevelFromScore(score: number): number {
    let level = 1;
    while (score >= this.getScoreForLevel(level + 1)) {
      level++;
    }
    return level;
  }

  /**
   * Calculate new score
   */
  private async calculateNewScore(userId: string, addition: number): Promise<number> {
    const user = await this.db
      .prepare('SELECT reputation_score FROM users WHERE id = ?')
      .bind(userId)
      .first<{ reputation_score: number }>();

    return (user?.reputation_score || 0) + addition;
  }

  /**
   * Get user's current level
   */
  private async getUserCurrentLevel(userId: string): Promise<number> {
    const user = await this.db
      .prepare('SELECT reputation_level FROM users WHERE id = ?')
      .bind(userId)
      .first<{ reputation_level: number }>();

    return user?.reputation_level || 1;
  }

  /**
   * Grant level up achievement
   */
  private async grantLevelUpAchievement(userId: string, level: number): Promise<void> {
    // Check if achievement exists
    const achievementId = `level_${level}`;

    const existing = await this.db
      .prepare('SELECT * FROM user_achievements WHERE achievement_id = ? AND user_id = ?')
      .bind(achievementId, userId)
      .first();

    if (!existing) {
      const now = Date.now();
      await this.db
        .prepare(
          'INSERT INTO user_achievements (achievement_id, user_id, progress, completed, completed_at) VALUES (?, ?, ?, ?, ?)'
        )
        .bind(achievementId, userId, 100, true, now)
        .run();
    }
  }

  /**
   * Process review helpful vote
   */
  async processHelpfulVote(reviewId: string, voterId: string, helpful: boolean): Promise<void> {
    // Check if already voted
    const existing = await this.db
      .prepare('SELECT * FROM review_votes WHERE review_id = ? AND voter_id = ?')
      .bind(reviewId, voterId)
      .first();

    if (existing) {
      return; // Already voted
    }

    const now = Date.now();

    // Get review details
    const review = await this.db
      .prepare('SELECT user_id, helpful, not_helpful FROM reviews WHERE id = ?')
      .bind(reviewId)
      .first<{ user_id: string; helpful: number; not_helpful: number }>();

    if (!review) return;

    // Record vote
    const voteId = crypto.randomUUID();
    await this.db
      .prepare('INSERT INTO review_votes (id, review_id, voter_id, helpful, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(voteId, reviewId, voterId, helpful, now)
      .run();

    // Update review stats
    if (helpful) {
      await this.db
        .prepare('UPDATE reviews SET helpful = helpful + 1 WHERE id = ?')
        .bind(reviewId)
        .run();

      // Award reputation if review gets 5+ helpful votes
      if ((review.helpful + 1) % 5 === 0) {
        await this.addReputation(review.user_id, 10, 'helpful_votes', 'Your review received helpful votes', 'review', reviewId);
      }
    } else {
      await this.db
        .prepare('UPDATE reviews SET not_helpful = not_helpful + 1 WHERE id = ?')
        .bind(reviewId)
        .run();
    }
  }
}
