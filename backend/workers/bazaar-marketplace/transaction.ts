/**
 * Bazaar Marketplace - Transaction & Payment System
 *
 * Handles grain token transactions for purchasing, refunds,
 * and revenue distribution between creators and the platform.
 */

import {
  Transaction,
  TransactionType,
  TransactionStatus,
  GrainBalance,
  RevenueBreakdown,
  MarketplaceConfig,
  MarketplaceResponse,
  DEFAULT_MARKETPLACE_CONFIG
} from './types.js';

// ============================================================================
// Balance Storage
// ============================================================================

interface StoredBalance {
  userId: string;
  balance: number;
  totalEarned: number;
  totalSpent: number;
  totalWithdrawn: number;
  totalDeposited: number;
  pendingBalance: number;
  lastUpdated: Date;
}

class BalanceStorage {
  private balances: Map<string, StoredBalance> = new Map();

  async getBalance(userId: string): Promise<StoredBalance | null> {
    return this.balances.get(userId) || null;
  }

  async getOrCreateBalance(userId: string): Promise<StoredBalance> {
    let balance = this.balances.get(userId);
    if (!balance) {
      balance = {
        userId,
        balance: 0,
        totalEarned: 0,
        totalSpent: 0,
        totalWithdrawn: 0,
        totalDeposited: 0,
        pendingBalance: 0,
        lastUpdated: new Date()
      };
      this.balances.set(userId, balance);
    }
    return balance;
  }

  async updateBalance(userId: string, updates: Partial<StoredBalance>): Promise<void> {
    const existing = await this.getOrCreateBalance(userId);
    const updated = { ...existing, ...updates, lastUpdated: new Date() };
    this.balances.set(userId, updated);
  }

  async addToBalance(userId: string, amount: number): Promise<void> {
    const balance = await this.getOrCreateBalance(userId);
    balance.balance += amount;
    this.balances.set(userId, balance);
  }

  async subtractFromBalance(userId: string, amount: number): Promise<boolean> {
    const balance = await this.getOrCreateBalance(userId);
    if (balance.balance < amount) {
      return false;
    }
    balance.balance -= amount;
    this.balances.set(userId, balance);
    return true;
  }

  async moveToPending(userId: string, amount: number): Promise<boolean> {
    const balance = await this.getOrCreateBalance(userId);
    if (balance.balance < amount) {
      return false;
    }
    balance.balance -= amount;
    balance.pendingBalance += amount;
    this.balances.set(userId, balance);
    return true;
  }

  async releaseFromPending(userId: string, amount: number): Promise<void> {
    const balance = await this.getOrCreateBalance(userId);
    balance.pendingBalance = Math.max(0, balance.pendingBalance - amount);
    this.balances.set(userId, balance);
  }

  async returnFromPending(userId: string, amount: number): Promise<void> {
    const balance = await this.getOrCreateBalance(userId);
    balance.pendingBalance = Math.max(0, balance.pendingBalance - amount);
    balance.balance += amount;
    this.balances.set(userId, balance);
  }

  async getAllBalances(): Promise<StoredBalance[]> {
    return Array.from(this.balances.values());
  }
}

// ============================================================================
// Transaction Storage
// ============================================================================

class TransactionStorage {
  private transactions: Map<string, Transaction> = new Map();
  private userTransactions: Map<string, Set<string>> = new Map();
  private assetTransactions: Map<string, Set<string>> = new Map();

  async createTransaction(transaction: Transaction): Promise<void> {
    this.transactions.set(transaction.id, transaction);

    // Index by user
    const userTxns = this.userTransactions.get(transaction.toUserId) || new Set();
    userTxns.add(transaction.id);
    this.userTransactions.set(transaction.toUserId, userTxns);

    if (transaction.fromUserId) {
      const fromTxns = this.userTransactions.get(transaction.fromUserId) || new Set();
      fromTxns.add(transaction.id);
      this.userTransactions.set(transaction.fromUserId, fromTxns);
    }

    // Index by asset
    if (transaction.assetId) {
      const assetTxns = this.assetTransactions.get(transaction.assetId) || new Set();
      assetTxns.add(transaction.id);
      this.assetTransactions.set(transaction.assetId, assetTxns);
    }
  }

  async getTransaction(id: string): Promise<Transaction | null> {
    return this.transactions.get(id) || null;
  }

  async updateTransaction(
    id: string,
    updates: Partial<Transaction>
  ): Promise<boolean> {
    const existing = this.transactions.get(id);
    if (!existing) return false;

    this.transactions.set(id, { ...existing, ...updates });
    return true;
  }

  async getUserTransactions(
    userId: string,
    limit: number = 50
  ): Promise<Transaction[]> {
    const txnIds = this.userTransactions.get(userId) || new Set();
    const txns = Array.from(txnIds)
      .map(id => this.transactions.get(id))
      .filter((t): t is Transaction => t !== undefined)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);

    return txns;
  }

  async getAssetTransactions(assetId: string): Promise<Transaction[]> {
    const txnIds = this.assetTransactions.get(assetId) || new Set();
    return Array.from(txnIds)
      .map(id => this.transactions.get(id))
      .filter((t): t is Transaction => t !== undefined);
  }

  async getTransactionsByStatus(status: TransactionStatus): Promise<Transaction[]> {
    return Array.from(this.transactions.values()).filter(t => t.status === status);
  }

  async getTransactionsByType(type: TransactionType): Promise<Transaction[]> {
    return Array.from(this.transactions.values()).filter(t => t.type === type);
  }
}

// ============================================================================
// Transaction Manager
// ============================================================================

export class TransactionManager {
  private balanceStorage: BalanceStorage;
  private transactionStorage: TransactionStorage;
  private config: MarketplaceConfig;
  private platformAccountId: string = 'platform';

  // Ref tracking for revenue sharing
  private userReferrers: Map<string, string> = new Map(); // userId -> referrerId

  constructor(config?: Partial<MarketplaceConfig>) {
    this.balanceStorage = new BalanceStorage();
    this.transactionStorage = new TransactionStorage();
    this.config = { ...DEFAULT_MARKETPLACE_CONFIG, ...config };
  }

  // ========================================================================
  // Balance Management
  // ========================================================================

  /**
   * Get user's grain balance
   */
  async getBalance(userId: string): Promise<MarketplaceResponse<GrainBalance>> {
    try {
      const balance = await this.balanceStorage.getOrCreateBalance(userId);

      return {
        success: true,
        data: {
          userId: balance.userId,
          balance: balance.balance,
          totalEarned: balance.totalEarned,
          totalSpent: balance.totalSpent,
          totalWithdrawn: balance.totalWithdrawn,
          totalDeposited: balance.totalDeposited,
          pendingBalance: balance.pendingBalance,
          lastUpdated: balance.lastUpdated
        }
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Deposit grain tokens (from external sources)
   */
  async deposit(
    userId: string,
    amount: number,
    description?: string
  ): Promise<MarketplaceResponse<Transaction>> {
    try {
      if (amount <= 0) {
        return {
          success: false,
          error: {
            code: 'INVALID_AMOUNT',
            message: 'Deposit amount must be positive'
          }
        };
      }

      // Update balance
      await this.balanceStorage.addToBalance(userId, amount);
      await this.balanceStorage.updateBalance(userId, {
        totalDeposited: (await this.balanceStorage.getBalance(userId))!.totalDeposited + amount
      });

      // Create transaction
      const transaction: Transaction = {
        id: this.generateId('txn'),
        type: TransactionType.DEPOSIT,
        status: TransactionStatus.COMPLETED,
        amount,
        currency: 'grain',
        toUserId: userId,
        description: description || 'Grain deposit',
        createdAt: new Date(),
        completedAt: new Date()
      };

      await this.transactionStorage.createTransaction(transaction);

      return {
        success: true,
        data: transaction
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Withdraw grain tokens
   */
  async withdraw(
    userId: string,
    amount: number,
    destination: string
  ): Promise<MarketplaceResponse<Transaction>> {
    try {
      if (amount <= 0) {
        return {
          success: false,
          error: {
            code: 'INVALID_AMOUNT',
            message: 'Withdrawal amount must be positive'
          }
        };
      }

      const balance = await this.balanceStorage.getBalance(userId);
      if (!balance || balance.balance < amount) {
        return {
          success: false,
          error: {
            code: 'INSUFFICIENT_FUNDS',
            message: 'Insufficient balance for withdrawal'
          }
        };
      }

      // Subtract from balance
      const success = await this.balanceStorage.subtractFromBalance(userId, amount);
      if (!success) {
        return {
          success: false,
          error: {
            code: 'WITHDRAWAL_FAILED',
            message: 'Failed to process withdrawal'
          }
        };
      }

      await this.balanceStorage.updateBalance(userId, {
        totalWithdrawn: balance.totalWithdrawn + amount
      });

      // Create transaction
      const transaction: Transaction = {
        id: this.generateId('txn'),
        type: TransactionType.WITHDRAWAL,
        status: TransactionStatus.PENDING,
        amount,
        currency: 'grain',
        fromUserId: userId,
        toUserId: userId, // Withdrawal to self (external)
        description: `Withdrawal to ${destination}`,
        metadata: { destination },
        createdAt: new Date()
      };

      await this.transactionStorage.createTransaction(transaction);

      // In production, this would trigger an actual withdrawal process
      // For now, auto-complete
      await this.completeTransaction(transaction.id);

      return {
        success: true,
        data: transaction
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  // ========================================================================
  // Purchases
  // ========================================================================

  /**
   * Purchase an asset with grain tokens
   */
  async purchaseAsset(params: {
    userId: string;
    userName: string;
    listingId: string;
    assetId: string;
    assetName: string;
    creatorId: string;
    price: number;
    referrerId?: string;
  }): Promise<MarketplaceResponse<{ transaction: Transaction; breakdown: RevenueBreakdown }>> {
    try {
      const { userId, userName, listingId, assetId, assetName, creatorId, price, referrerId } = params;

      // Check if user has enough balance
      const balance = await this.balanceStorage.getBalance(userId);
      if (!balance || balance.balance < price) {
        return {
          success: false,
          error: {
            code: 'INSUFFICIENT_FUNDS',
            message: `Insufficient balance. Required: ${price} grain, Available: ${balance?.balance || 0} grain`
          }
        };
      }

      // Calculate revenue breakdown
      const breakdown = this.calculateRevenueBreakdown(price, referrerId);

      // Move funds to pending (for refund window)
      const moved = await this.balanceStorage.moveToPending(userId, price);
      if (!moved) {
        return {
          success: false,
          error: {
            code: 'TRANSACTION_FAILED',
            message: 'Failed to process payment'
          }
        };
      }

      // Create purchase transaction
      const transaction: Transaction = {
        id: this.generateId('txn'),
        type: TransactionType.PURCHASE,
        status: TransactionStatus.COMPLETED,
        amount: price,
        currency: 'grain',
        fromUserId: userId,
        toUserId: creatorId,
        assetId,
        assetName,
        listingId,
        breakdown,
        referrerId,
        referrerEarnings: breakdown.referrerAmount,
        description: `Purchased ${assetName}`,
        createdAt: new Date(),
        completedAt: new Date()
      };

      await this.transactionStorage.createTransaction(transaction);

      // Schedule fund release after clearing period
      this.scheduleFundRelease(transaction.id, this.config.clearingPeriodDays);

      return {
        success: true,
        data: { transaction, breakdown }
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Request a refund
   */
  async requestRefund(
    transactionId: string,
    userId: string,
    reason: string
  ): Promise<MarketplaceResponse<Transaction>> {
    try {
      const transaction = await this.transactionStorage.getTransaction(transactionId);

      if (!transaction) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Transaction not found'
          }
        };
      }

      if (transaction.fromUserId !== userId) {
        return {
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'You can only refund your own purchases'
          }
        };
      }

      if (transaction.type !== TransactionType.PURCHASE) {
        return {
          success: false,
          error: {
            code: 'INVALID_TRANSACTION',
            message: 'Can only refund purchase transactions'
          }
        };
      }

      if (transaction.status === TransactionStatus.REFUNDED) {
        return {
          success: false,
          error: {
            code: 'ALREADY_REFUNDED',
            message: 'Transaction has already been refunded'
          }
        };
      }

      // Check refund window
      const daysSincePurchase = (Date.now() - transaction.createdAt.getTime()) / (1000 * 60 * 60 * 24);
      if (daysSincePurchase > this.config.refundWindowDays) {
        return {
          success: false,
          error: {
            code: 'REFUND_WINDOW_EXPIRED',
            message: `Refund window of ${this.config.refundWindowDays} days has expired`
          }
        };
      }

      // Return funds to buyer (from pending or released)
      const buyerBalance = await this.balanceStorage.getBalance(userId);
      const inPending = buyerBalance?.pendingBalance || 0;

      if (inPending >= transaction.amount) {
        // Still in pending, just return
        await this.balanceStorage.returnFromPending(userId, transaction.amount);
      } else {
        // Already released, need to reclaim from creator
        await this.balanceStorage.addToBalance(userId, transaction.amount);
        await this.balanceStorage.subtractFromBalance(transaction.toUserId, transaction.amount);
      }

      // Update transaction
      await this.transactionStorage.updateTransaction(transactionId, {
        status: TransactionStatus.REFUNDED,
        refundedAt: new Date()
      });

      const updated = await this.transactionStorage.getTransaction(transactionId);

      return {
        success: true,
        data: updated!
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  // ========================================================================
  // Rewards & Bonuses
  // ========================================================================

  /**
   * Award grain tokens to a user
   */
  async awardTokens(params: {
    userId: string;
    amount: number;
    reason: string;
    type: 'review' | 'helpful_vote' | 'first_sale' | 'signup' | 'milestone' | 'other';
    relatedAssetId?: string;
  }): Promise<MarketplaceResponse<Transaction>> {
    try {
      if (params.amount <= 0) {
        return {
          success: false,
          error: {
            code: 'INVALID_AMOUNT',
            message: 'Award amount must be positive'
          }
        };
      }

      // Add to user balance
      await this.balanceStorage.addToBalance(params.userId, params.amount);
      await this.balanceStorage.updateBalance(params.userId, {
        totalEarned: (await this.balanceStorage.getBalance(params.userId))!.totalEarned + params.amount
      });

      // Create reward transaction
      const transaction: Transaction = {
        id: this.generateId('txn'),
        type: TransactionType.REWARD,
        status: TransactionStatus.COMPLETED,
        amount: params.amount,
        currency: 'grain',
        toUserId: params.userId,
        assetId: params.relatedAssetId,
        description: params.reason,
        metadata: { rewardType: params.type },
        createdAt: new Date(),
        completedAt: new Date()
      };

      await this.transactionStorage.createTransaction(transaction);

      return {
        success: true,
        data: transaction
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Award first sale bonus to creator
   */
  async awardFirstSaleBonus(creatorId: string, assetId: string): Promise<void> {
    await this.awardTokens({
      userId: creatorId,
      amount: this.config.grainRewardFirstSale,
      reason: 'First sale bonus! Congratulations on your first sale.',
      type: 'first_sale',
      relatedAssetId: assetId
    });
  }

  /**
   * Award grain for writing a review
   */
  async awardReviewReward(userId: string, assetId: string): Promise<void> {
    await this.awardTokens({
      userId,
      amount: this.config.grainRewardReview,
      reason: 'Thank you for writing a review!',
      type: 'review',
      relatedAssetId: assetId
    });
  }

  /**
   * Award grain for receiving a helpful vote
   */
  async awardHelpfulVoteReward(userId: string): Promise<void> {
    await this.awardTokens({
      userId,
      amount: this.config.grainRewardHelpfulVote,
      reason: 'Your review was marked as helpful!',
      type: 'helpful_vote'
    });
  }

  // ========================================================================
  // Transfers
  // ========================================================================

  /**
   * Transfer grain between users
   */
  async transfer(params: {
    fromUserId: string;
    toUserId: string;
    amount: number;
    description?: string;
  }): Promise<MarketplaceResponse<Transaction>> {
    try {
      const { fromUserId, toUserId, amount, description } = params;

      if (fromUserId === toUserId) {
        return {
          success: false,
          error: {
            code: 'INVALID_TRANSFER',
            message: 'Cannot transfer to yourself'
          }
        };
      }

      if (amount <= 0) {
        return {
          success: false,
          error: {
            code: 'INVALID_AMOUNT',
            message: 'Transfer amount must be positive'
          }
        };
      }

      // Check sender balance
      const senderBalance = await this.balanceStorage.getBalance(fromUserId);
      if (!senderBalance || senderBalance.balance < amount) {
        return {
          success: false,
          error: {
            code: 'INSUFFICIENT_FUNDS',
            message: 'Insufficient balance for transfer'
          }
        };
      }

      // Perform transfer
      await this.balanceStorage.subtractFromBalance(fromUserId, amount);
      await this.balanceStorage.addToBalance(toUserId, amount);

      await this.balanceStorage.updateBalance(fromUserId, {
        totalSpent: senderBalance.totalSpent + amount
      });

      await this.balanceStorage.updateBalance(toUserId, {
        totalEarned: (await this.balanceStorage.getBalance(toUserId))!.totalEarned + amount
      });

      // Create transaction
      const transaction: Transaction = {
        id: this.generateId('txn'),
        type: TransactionType.TRANSFER,
        status: TransactionStatus.COMPLETED,
        amount,
        currency: 'grain',
        fromUserId,
        toUserId,
        description: description || 'Grain transfer',
        createdAt: new Date(),
        completedAt: new Date()
      };

      await this.transactionStorage.createTransaction(transaction);

      return {
        success: true,
        data: transaction
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  // ========================================================================
  // Transaction History
  // ========================================================================

  /**
   * Get user's transaction history
   */
  async getTransactionHistory(
    userId: string,
    limit: number = 50,
    offset: number = 0
  ): Promise<MarketplaceResponse<{ transactions: Transaction[]; total: number }>> {
    try {
      const transactions = await this.transactionStorage.getUserTransactions(userId);

      return {
        success: true,
        data: {
          transactions: transactions.slice(offset, offset + limit),
          total: transactions.length
        }
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Get transaction by ID
   */
  async getTransaction(transactionId: string): Promise<MarketplaceResponse<Transaction>> {
    try {
      const transaction = await this.transactionStorage.getTransaction(transactionId);

      if (!transaction) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Transaction not found'
          }
        };
      }

      return {
        success: true,
        data: transaction
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  // ========================================================================
  // Admin & Platform Functions
  // ========================================================================

  /**
   * Get platform revenue stats
   */
  async getPlatformRevenue(
    startDate: Date,
    endDate: Date
  ): Promise<MarketplaceResponse<{ total: number; byAsset: Map<string, number> }>> {
    try {
      const transactions = await this.transactionStorage.getTransactionsByType(TransactionType.PURCHASE);
      const filtered = transactions.filter(
        t => t.createdAt >= startDate && t.createdAt <= endDate &&
          t.status === TransactionStatus.COMPLETED
      );

      let total = 0;
      const byAsset = new Map<string, number>();

      for (const txn of filtered) {
        const platformAmount = txn.breakdown?.platformAmount || Math.floor(txn.amount * 0.3);
        total += platformAmount;

        if (txn.assetId) {
          byAsset.set(txn.assetId, (byAsset.get(txn.assetId) || 0) + platformAmount);
        }
      }

      return {
        success: true,
        data: { total, byAsset }
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Airdrop grain to multiple users
   */
  async airdrop(params: {
    userIds: string[];
    amount: number;
    reason: string;
  }): Promise<MarketplaceResponse<{ successful: string[]; failed: string[] }>> {
    try {
      const successful: string[] = [];
      const failed: string[] = [];

      for (const userId of params.userIds) {
        const result = await this.awardTokens({
          userId,
          amount: params.amount,
          reason: params.reason,
          type: 'airdrop'
        });

        if (result.success) {
          successful.push(userId);
        } else {
          failed.push(userId);
        }
      }

      return {
        success: true,
        data: { successful, failed }
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  // ========================================================================
  // Helper Methods
  // ========================================================================

  private calculateRevenueBreakdown(
    price: number,
    referrerId?: string
  ): RevenueBreakdown {
    let creatorPercent = 70;
    let platformPercent = 30;
    let referrerPercent = 0;

    // If there's a referrer, split platform fee
    if (referrerId) {
      platformPercent = 25;
      referrerPercent = 5;
    }

    return {
      creatorAmount: Math.floor(price * (creatorPercent / 100)),
      platformAmount: Math.floor(price * (platformPercent / 100)),
      referrerAmount: referrerId ? Math.floor(price * (referrerPercent / 100)) : undefined
    };
  }

  private scheduleFundRelease(transactionId: string, days: number): void {
    // In production, this would use a job queue or scheduled task
    setTimeout(async () => {
      await this.releaseFunds(transactionId);
    }, days * 24 * 60 * 60 * 1000);
  }

  private async releaseFunds(transactionId: string): Promise<void> {
    const transaction = await this.transactionStorage.getTransaction(transactionId);
    if (!transaction || transaction.status !== TransactionStatus.COMPLETED) {
      return;
    }

    // Check if already released
    const buyerBalance = await this.balanceStorage.getBalance(transaction.fromUserId!);
    const inPending = buyerBalance?.pendingBalance || 0;

    if (inPending >= transaction.amount) {
      // Release funds from pending to creator
      await this.balanceStorage.releaseFromPending(transaction.fromUserId!, transaction.amount);

      // Add to creator's balance
      const creatorAmount = transaction.breakdown?.creatorAmount || transaction.amount;
      await this.balanceStorage.addToBalance(transaction.toUserId, creatorAmount);

      // Platform and referrer amounts go to platform account
      const platformAmount = transaction.breakdown?.platformAmount || 0;
      if (platformAmount > 0) {
        await this.balanceStorage.addToBalance(this.platformAccountId, platformAmount);
      }

      const referrerAmount = transaction.referrerEarnings || 0;
      if (referrerAmount > 0 && transaction.referrerId) {
        await this.balanceStorage.addToBalance(transaction.referrerId, referrerAmount);
      }

      // Update creator earnings
      await this.balanceStorage.updateBalance(transaction.toUserId, {
        totalEarned: (await this.balanceStorage.getBalance(transaction.toUserId))!.totalEarned + creatorAmount
      });

      // Check for first sale bonus
      const creatorPurchases = await this.transactionStorage
        .getTransactionsByType(TransactionType.PURCHASE)
        .then(txs => txs.filter(t => t.toUserId === transaction.toUserId && t.status === TransactionStatus.COMPLETED));

      if (creatorPurchases.length === 1 && transaction.assetId) {
        await this.awardFirstSaleBonus(transaction.toUserId, transaction.assetId);
      }
    }
  }

  private async completeTransaction(transactionId: string): Promise<void> {
    await this.transactionStorage.updateTransaction(transactionId, {
      status: TransactionStatus.COMPLETED,
      completedAt: new Date()
    });
  }

  private generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }
}

export default TransactionManager;
