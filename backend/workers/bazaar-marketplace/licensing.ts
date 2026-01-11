/**
 * Bazaar Marketplace - License Management
 *
 * Handles asset licensing, attribution tracking, and license compliance.
 */

import {
  LicenseType,
  LicenseTerms,
  MarketplaceResponse,
  DEFAULT_MARKETPLACE_CONFIG
} from './types.js';

// ============================================================================
// License Definitions
// ============================================================================

const LICENSE_INFO: Record<LicenseType, {
  name: string;
  url: string;
  allowCommercialUse: boolean;
  allowModification: boolean;
  requireAttribution: boolean;
  shareAlike: boolean;
  description: string;
}> = {
  [LicenseType.CC0]: {
    name: 'CC0 1.0 Universal',
    url: 'https://creativecommons.org/publicdomain/zero/1.0/',
    allowCommercialUse: true,
    allowModification: true,
    requireAttribution: false,
    shareAlike: false,
    description: 'No copyright. The user has waived all copyright and related rights.'
  },
  [LicenseType.CC_BY]: {
    name: 'Creative Commons Attribution 4.0',
    url: 'https://creativecommons.org/licenses/by/4.0/',
    allowCommercialUse: true,
    allowModification: true,
    requireAttribution: true,
    shareAlike: false,
    description: 'You can use, modify, and distribute for any purpose if you credit the creator.'
  },
  [LicenseType.CC_BY_SA]: {
    name: 'Creative Commons Attribution-ShareAlike 4.0',
    url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    allowCommercialUse: true,
    allowModification: true,
    requireAttribution: true,
    shareAlike: true,
    description: 'You can use and modify for any purpose if you credit the creator and share under the same license.'
  },
  [LicenseType.CC_BY_NC]: {
    name: 'Creative Commons Attribution-NonCommercial 4.0',
    url: 'https://creativecommons.org/licenses/by-nc/4.0/',
    allowCommercialUse: false,
    allowModification: true,
    requireAttribution: true,
    shareAlike: false,
    description: 'You can use and modify for non-commercial purposes if you credit the creator.'
  },
  [LicenseType.CC_BY_NC_SA]: {
    name: 'Creative Commons Attribution-NonCommercial-ShareAlike 4.0',
    url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
    allowCommercialUse: false,
    allowModification: true,
    requireAttribution: true,
    shareAlike: true,
    description: 'You can use and modify for non-commercial purposes if you credit the creator and share under the same license.'
  },
  [LicenseType.CC_BY_ND]: {
    name: 'Creative Commons Attribution-NoDerivatives 4.0',
    url: 'https://creativecommons.org/licenses/by-nd/4.0/',
    allowCommercialUse: true,
    allowModification: false,
    requireAttribution: true,
    shareAlike: false,
    description: 'You can use and distribute for any purpose if you credit the creator, but you cannot modify.'
  },
  [LicenseType.CC_BY_NC_ND]: {
    name: 'Creative Commons Attribution-NonCommercial-NoDerivatives 4.0',
    url: 'https://creativecommons.org/licenses/by-nc-nd/4.0/',
    allowCommercialUse: false,
    allowModification: false,
    requireAttribution: true,
    shareAlike: false,
    description: 'You can download and share for non-commercial purposes if you credit the creator, but you cannot modify.'
  },
  [LicenseType.PROPRIETARY]: {
    name: 'All Rights Reserved',
    url: '',
    allowCommercialUse: false,
    allowModification: false,
    requireAttribution: true,
    shareAlike: false,
    description: 'The creator retains all rights. You may not use, modify, or distribute without permission.'
  },
  [LicenseType.COMMERCIAL]: {
    name: 'Commercial License',
    url: '',
    allowCommercialUse: true,
    allowModification: false,
    requireAttribution: true,
    shareAlike: false,
    description: 'You may use for commercial purposes after purchase, but cannot redistribute or modify.'
  },
  [LicenseType.EDUCATIONAL]: {
    name: 'Educational Use License',
    url: '',
    allowCommercialUse: false,
    allowModification: false,
    requireAttribution: true,
    shareAlike: false,
    description: 'Free for educational and non-profit use only. Commercial use requires separate license.'
  },
  [LicenseType.REVIEW_ONLY]: {
    name: 'Review License',
    url: '',
    allowCommercialUse: false,
    allowModification: false,
    requireAttribution: true,
    shareAlike: false,
    description: 'For evaluation and review purposes only. Cannot be used in projects or redistributed.'
  }
};

// ============================================================================
// Attribution Tracking
// ============================================================================

interface AttributionRecord {
  assetId: string;
  assetName: string;
  creatorId: string;
  creatorName: string;
  license: LicenseType;
  usedBy: string;
  usedInAsset?: string;
  usedAt: Date;
  complianceStatus: 'compliant' | 'pending' | 'non_compliant';
  lastChecked: Date;
}

interface LicenseViolation {
  id: string;
  reportedBy: string;
  violatorAssetId: string;
  violatorUserId: string;
  originalAssetId: string;
  originalLicense: LicenseType;
  violationType: 'missing_attribution' | 'commercial_use' | 'modification' | 'redistribution';
  description: string;
  status: 'pending' | 'investigating' | 'resolved' | 'dismissed';
  reportedAt: Date;
  resolvedAt?: Date;
}

// ============================================================================
// License Storage
// ============================================================================

class LicenseStorage {
  private attributions: Map<string, AttributionRecord[]> = new Map(); // assetId -> attributions
  private violations: Map<string, LicenseViolation> = new Map();
  private assetLicenses: Map<string, LicenseType> = new Map(); // assetId -> license

  async setAssetLicense(assetId: string, license: LicenseType): Promise<void> {
    this.assetLicenses.set(assetId, license);
  }

  async getAssetLicense(assetId: string): Promise<LicenseType | null> {
    return this.assetLicenses.get(assetId) || null;
  }

  async addAttribution(attribution: AttributionRecord): Promise<void> {
    const list = this.attributions.get(attribution.assetId) || [];
    list.push(attribution);
    this.attributions.set(attribution.assetId, list);
  }

  async getAttributions(assetId: string): Promise<AttributionRecord[]> {
    return this.attributions.get(assetId) || [];
  }

  async getUsageByUser(userId: string): Promise<AttributionRecord[]> {
    const all: AttributionRecord[] = [];
    for (const list of this.attributions.values()) {
      all.push(...list.filter(a => a.usedBy === userId));
    }
    return all;
  }

  async createViolation(violation: LicenseViolation): Promise<void> {
    this.violations.set(violation.id, violation);
  }

  async getViolation(id: string): Promise<LicenseViolation | null> {
    return this.violations.get(id) || null;
  }

  async updateViolation(
    id: string,
    updates: Partial<LicenseViolation>
  ): Promise<boolean> {
    const existing = this.violations.get(id);
    if (!existing) return false;

    this.violations.set(id, { ...existing, ...updates });
    return true;
  }

  async getViolationsByStatus(status: LicenseViolation['status']): Promise<LicenseViolation[]> {
    return Array.from(this.violations.values()).filter(v => v.status === status);
  }

  async getViolationsByAsset(assetId: string): Promise<LicenseViolation[]> {
    return Array.from(this.violations.values()).filter(v => v.violatorAssetId === assetId);
  }
}

// ============================================================================
// License Manager
// ============================================================================

export class LicenseManager {
  private storage: LicenseStorage;

  constructor() {
    this.storage = new LicenseStorage();
  }

  // ========================================================================
  // License Information
  // ========================================================================

  /**
   * Get all available license types
   */
  async getAvailableLicenses(): Promise<MarketplaceResponse<Array<{
    type: LicenseType;
    info: typeof LICENSE_INFO[LicenseType];
  }>>> {
    try {
      const licenses = Object.entries(LICENSE_INFO).map(([type, info]) => ({
        type: type as LicenseType,
        info
      }));

      return {
        success: true,
        data: licenses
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
   * Get license details
   */
  async getLicenseDetails(type: LicenseType): Promise<MarketplaceResponse<typeof LICENSE_INFO[LicenseType]>> {
    try {
      const info = LICENSE_INFO[type];

      if (!info) {
        return {
          success: false,
          error: {
            code: 'INVALID_LICENSE',
            message: 'Unknown license type'
          }
        };
      }

      return {
        success: true,
        data: info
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
   * Create license terms from license type
   */
  async createLicenseTerms(
    type: LicenseType,
    customTerms?: string
  ): Promise<MarketplaceResponse<LicenseTerms>> {
    try {
      const info = LICENSE_INFO[type];

      if (!info) {
        return {
          success: false,
          error: {
            code: 'INVALID_LICENSE',
            message: 'Unknown license type'
          }
        };
      }

      const terms: LicenseTerms = {
        type,
        allowCommercialUse: info.allowCommercialUse,
        allowModification: info.allowModification,
        requireAttribution: info.requireAttribution,
        shareAlike: info.shareAlike,
        allowRemixing: info.allowModification,
        customTerms
      };

      return {
        success: true,
        data: terms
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
   * Validate license terms
   */
  async validateLicenseTerms(terms: LicenseTerms): Promise<MarketplaceResponse<boolean>> {
    try {
      const info = LICENSE_INFO[terms.type];

      if (!info) {
        return {
          success: false,
          error: {
            code: 'INVALID_LICENSE',
            message: 'Unknown license type'
          }
        };
      }

      // Check if custom terms override the base license inappropriately
      if (terms.customTerms) {
        // In production, this would parse and validate custom terms
      }

      return {
        success: true,
        data: true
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
  // Asset License Management
  // ========================================================================

  /**
   * Set license for an asset
   */
  async setAssetLicense(
    assetId: string,
    licenseType: LicenseType
  ): Promise<MarketplaceResponse<void>> {
    try {
      await this.storage.setAssetLicense(assetId, licenseType);

      return {
        success: true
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
   * Get asset's license
   */
  async getAssetLicense(assetId: string): Promise<MarketplaceResponse<LicenseType>> {
    try {
      const license = await this.storage.getAssetLicense(assetId);

      if (!license) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Asset license not found'
          }
        };
      }

      return {
        success: true,
        data: license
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
  // Attribution Tracking
  // ========================================================================

  /**
   * Record attribution when asset is used
   */
  async recordAttribution(params: {
    originalAssetId: string;
    originalAssetName: string;
    creatorId: string;
    creatorName: string;
    license: LicenseType;
    usedBy: string;
    usedInAsset?: string;
  }): Promise<MarketplaceResponse<AttributionRecord>> {
    try {
      const record: AttributionRecord = {
        assetId: params.originalAssetId,
        assetName: params.originalAssetName,
        creatorId: params.creatorId,
        creatorName: params.creatorName,
        license: params.license,
        usedBy: params.usedBy,
        usedInAsset: params.usedInAsset,
        usedAt: new Date(),
        complianceStatus: 'compliant',
        lastChecked: new Date()
      };

      await this.storage.addAttribution(record);

      return {
        success: true,
        data: record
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
   * Get attribution requirements for an asset
   */
  async getAttributionRequirements(
    assetId: string
  ): Promise<MarketplaceResponse<{
    required: boolean;
    format: string;
    licenseUrl?: string;
  }>> {
    try {
      const license = await this.storage.getAssetLicense(assetId);

      if (!license) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Asset license not found'
          }
        };
      }

      const info = LICENSE_INFO[license];

      return {
        success: true,
        data: {
          required: info.requireAttribution,
          format: this.generateAttributionFormat(license),
          licenseUrl: info.url || undefined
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
   * Generate attribution text for an asset
   */
  async generateAttribution(params: {
    assetName: string;
    creatorName: string;
    license: LicenseType;
    url?: string;
  }): Promise<MarketplaceResponse<{ text: string; html: string }>> {
    try {
      const info = LICENSE_INFO[params.license];

      let text = `"${params.assetName}" by ${params.creatorName}`;
      if (params.url) {
        text += ` (${params.url})`;
      }
      text += ` is licensed under ${info.name}`;
      if (info.url) {
        text += ` - ${info.url}`;
      }

      const html = `<p>
        "${params.assetName}" by <strong>${params.creatorName}</strong>
        ${params.url ? `(<a href="${params.url}">${params.url}</a>)` : ''}
        is licensed under <a href="${info.url || '#'}">${info.name}</a>.
      </p>`;

      return {
        success: true,
        data: { text, html }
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
   * Get usage statistics for an asset
   */
  async getAssetUsage(assetId: string): Promise<MarketplaceResponse<{
    totalUses: number;
    uniqueUsers: number;
    derivativeWorks: number;
    commercialUses: number;
    attributions: AttributionRecord[];
  }>> {
    try {
      const attributions = await this.storage.getAttributions(assetId);

      const uniqueUsers = new Set(attributions.map(a => a.usedBy)).size;
      const derivativeWorks = attributions.filter(a => a.usedInAsset).length;

      // Count commercial uses (would need to check derivative assets' licenses)
      const commercialUses = 0; // In production, check derived assets

      return {
        success: true,
        data: {
          totalUses: attributions.length,
          uniqueUsers,
          derivativeWorks,
          commercialUses,
          attributions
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

  // ========================================================================
  // License Compliance
  // ========================================================================

  /**
   * Check if usage complies with license
   */
  async checkCompliance(params: {
    originalAssetId: string;
    usingAssetId: string;
    usingUserId: string;
    useType: 'commercial' | 'non_commercial' | 'educational';
    modified: boolean;
    redistributed: boolean;
  }): Promise<MarketplaceResponse<{
    compliant: boolean;
    issues: string[];
    requirements: string[];
  }>> {
    try {
      const license = await this.storage.getAssetLicense(params.originalAssetId);

      if (!license) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Original asset license not found'
          }
        };
      }

      const info = LICENSE_INFO[license];
      const issues: string[] = [];
      const requirements: string[] = [];

      // Check commercial use
      if (params.useType === 'commercial' && !info.allowCommercialUse) {
        issues.push('Commercial use is not allowed under this license');
      }

      // Check modification
      if (params.modified && !info.allowModification) {
        issues.push('Modification is not allowed under this license');
      }

      // Check redistribution
      if (params.redistributed && license === LicenseType.PROPRIETARY) {
        issues.push('Redistribution is not allowed under this license');
      }

      // Check share-alike
      if (info.shareAlike && params.modified) {
        requirements.push('You must license your derivative work under the same license');
      }

      // Check attribution
      if (info.requireAttribution) {
        requirements.push('You must provide attribution to the original creator');
      }

      return {
        success: true,
        data: {
          compliant: issues.length === 0,
          issues,
          requirements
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
   * Report a license violation
   */
  async reportViolation(params: {
    reporterId: string;
    violatorAssetId: string;
    violatorUserId: string;
    originalAssetId: string;
    violationType: 'missing_attribution' | 'commercial_use' | 'modification' | 'redistribution';
    description: string;
  }): Promise<MarketplaceResponse<LicenseViolation>> {
    try {
      const originalLicense = await this.storage.getAssetLicense(params.originalAssetId);

      if (!originalLicense) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Original asset not found'
          }
        };
      }

      const violation: LicenseViolation = {
        id: this.generateId('vio'),
        reporterId: params.reporterId,
        violatorAssetId: params.violatorAssetId,
        violatorUserId: params.violatorUserId,
        originalAssetId: params.originalAssetId,
        originalLicense,
        violationType: params.violationType,
        description: params.description,
        status: 'pending',
        reportedAt: new Date()
      };

      await this.storage.createViolation(violation);

      return {
        success: true,
        data: violation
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
   * Get pending violations
   */
  async getPendingViolations(): Promise<MarketplaceResponse<LicenseViolation[]>> {
    try {
      const violations = await this.storage.getViolationsByStatus('pending');

      return {
        success: true,
        data: violations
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
   * Update violation status
   */
  async updateViolationStatus(
    violationId: string,
    status: LicenseViolation['status'],
    resolverId: string
  ): Promise<MarketplaceResponse<LicenseViolation>> {
    try {
      const success = await this.storage.updateViolation(violationId, {
        status,
        resolvedAt: status === 'resolved' || status === 'dismissed' ? new Date() : undefined
      });

      if (!success) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Violation not found'
          }
        };
      }

      const updated = await this.storage.getViolation(violationId);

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
  // Helper Methods
  // ========================================================================

  private generateAttributionFormat(license: LicenseType): string {
    const info = LICENSE_INFO[license];

    if (!info.requireAttribution) {
      return 'No attribution required.';
    }

    return `[Asset Name] by [Creator Name] is licensed under ${info.name} - ${info.url}`;
  }

  private generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }
}

export default LicenseManager;
