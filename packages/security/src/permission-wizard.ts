/**
 * Smart Permission System - User-Friendly Permission Management
 * Converts complex security concepts into simple, understandable choices
 *
 * Agent Epsilon - Security & Compliance
 * Permissions that guide, don't restrict
 */

import { TrustBuilder, TrustSignals } from './trust-builder';

// Permission types with human-friendly descriptions
export type PermissionType =
  | 'share_work'
  | 'export_game'
  | 'modify_settings'
  | 'invite_collaborator'
  | 'use_ai_tools'
  | 'access_marketplace'
  | 'download_assets';

// Permission context with user-friendly options
export interface PermissionContext {
  type: PermissionType;
  resource: {
    name: string;
    type: 'game' | 'asset' | 'character' | 'level' | 'setting';
    sensitivity: 'low' | 'medium' | 'high';
  };
  user: {
    experience: 'beginner' | 'intermediate' | 'advanced';
    ageGroup?: 'child' | 'teen' | 'adult';
    hasParentalConsent?: boolean;
  };
  scenario: {
    location: 'studio' | 'community' | 'marketplace';
    audience: 'private' | 'friends' | 'public' | 'collaborators';
  };
}

// Permission recommendation
export interface PermissionRecommendation {
  recommendedAction: 'allow' | 'restrict' | 'supervise' | 'educate';
  reason: string;
  confidence: number; // 0-1
  alternatives?: {
    text: string;
    description: string;
  }[];
  educationalContent?: {
    title: string;
    description: string;
    icon: string;
  };
}

// Permission wizard UI state
export interface PermissionWizardState {
  currentStep: number;
  steps: PermissionWizardStep[];
  canProceed: boolean;
  selectedOption?: string;
}

export interface PermissionWizardStep {
  id: string;
  title: string;
  description: string;
  type: 'explanation' | 'choice' | 'confirmation';
  options?: {
    id: string;
    text: string;
    description: string;
    icon: string;
    consequence: string;
  }[];
  content?: {
    title: string;
    text: string;
    visual?: {
      type: 'image' | 'icon' | 'animation';
      content: string;
    };
  };
}

/**
 * Permission Wizard - Guides users through permission decisions
 */
export class PermissionWizard {
  private trustBuilder = TrustBuilder.getInstance();

  /**
   * Create a permission wizard for a specific action
   */
  async createWizard(
    context: PermissionContext,
    userId: string
  ): Promise<{
    wizard: PermissionWizardState;
    recommendation: PermissionRecommendation;
    trustSignals: TrustSignals;
  }> {
    // Get initial recommendation
    const recommendation = await this.getRecommendation(context, userId);

    // Build wizard steps based on context
    const steps = this.buildWizardSteps(context, recommendation);

    // Create wizard state
    const wizard: PermissionWizardState = {
      currentStep: 0,
      steps,
      canProceed: true,
    };

    // Get current trust signals
    const trustContext = await this.trustBuilder.createTrustSecurityContext(userId);
    const trustSignals = trustContext.signals;

    return { wizard, recommendation, trustSignals };
  }

  /**
   * Process user choice in the wizard
   */
  async processChoice(
    wizardState: PermissionWizardState,
    selectedOption: string,
    userId: string
  ): Promise<{
    nextStep?: PermissionWizardStep;
    finalDecision?: {
      action: 'allowed' | 'denied' | 'requires_supervision';
      explanation: string;
      nextSteps: string[];
    };
    updateTrust?: {
      message: string;
      impact: 'positive' | 'neutral' | 'negative';
    };
  }> {
    const currentStep = wizardState.steps[wizardState.currentStep];
    const stepIndex = wizardState.currentStep;

    // Handle choice based on step type
    if (currentStep.type === 'choice') {
      // Update wizard state
      wizardState.selectedOption = selectedOption;
      wizardState.currentStep++;

      if (wizardState.currentStep < wizardState.steps.length) {
        // Move to next step
        return {
          nextStep: wizardState.steps[wizardState.currentStep],
        };
      } else {
        // Final decision
        return await this.makeFinalDecision(wizardState, userId);
      }
    }

    return { nextStep: currentStep };
  }

  /**
   * Get permission recommendation with confidence
   */
  private async getRecommendation(
    context: PermissionContext,
    userId: string
  ): Promise<PermissionRecommendation> {
    // Base recommendation on security rules and user context
    const securityFactors = this.analyzeSecurityFactors(context);
    const userFactors = this.analyzeUserFactors(context);
    const resourceFactors = this.analyzeResourceFactors(context);

    // Calculate recommendation
    let action: PermissionRecommendation['recommendedAction'] = 'allow';
    let confidence = 0.8;
    let reason = 'This action appears safe and appropriate';

    // Adjust based on factors
    if (context.resource.sensitivity === 'high' && context.user.experience === 'beginner') {
      action = 'educate';
      confidence = 0.6;
      reason = 'Let\'s learn about protecting high-sensitivity work first';
    } else if (context.scenario.audience === 'public' && context.resource.sensitivity === 'high') {
      action = 'supervise';
      confidence = 0.7;
      reason = 'This requires supervision to ensure proper protection';
    } else if (securityFactors.riskScore > 0.7) {
      action = 'restrict';
      confidence = 0.9;
      reason = 'This action presents security risks that should be limited';
    }

    return {
      recommendedAction: action,
      reason,
      confidence,
      alternatives: this.generateAlternatives(context),
      educationalContent: this.generateEducationalContent(context, action),
    };
  }

  /**
   * Build wizard steps
   */
  private buildWizardSteps(
    context: PermissionContext,
    recommendation: PermissionRecommendation
  ): PermissionWizardStep[] {
    const steps: PermissionWizardStep[] = [];

    // Step 1: Explanation
    steps.push({
      id: 'explanation',
      title: `About ${this.getActionDescription(context.type)}`,
      description: 'Let\'s understand what this action means',
      type: 'explanation',
      content: {
        title: this.getActionTitle(context.type),
        text: this.getActionExplanation(context.type),
        visual: {
          type: 'icon',
          content: this.getActionIcon(context.type),
        },
      },
    });

    // Step 2: Context awareness
    steps.push({
      id: 'context',
      title: 'Understanding your choice',
      description: 'Here\'s how this affects your work',
      type: 'explanation',
      content: {
        title: 'What this means for you',
        text: this.getContextExplanation(context),
      },
    });

    // Step 3: Options (if choice needed)
    if (context.scenario.audience === 'public' || context.resource.sensitivity === 'high') {
      steps.push({
        id: 'options',
        title: 'Choose your level of sharing',
        description: 'How visible should this be?',
        type: 'choice',
        options: [
          {
            id: 'private',
            text: 'Keep it private',
            description: 'Only you can see this',
            icon: '🔒',
            consequence: 'Maximum protection, only you can access',
          },
          {
            id: 'collaborators',
            text: 'Share with collaborators',
            description: 'People you\'re working with',
            icon: '👥',
            consequence: 'Controlled sharing with trusted partners',
          },
          {
            id: 'public',
            text: 'Share with everyone',
            description: 'Anyone can see this',
            icon: '🌐',
            consequence: 'Maximum visibility, ensure you\'re ready to share',
          },
        ],
      });
    }

    // Step 4: Confirmation
    steps.push({
      id: 'confirmation',
      title: 'Ready to proceed?',
      description: 'Let\'s review your choice',
      type: 'confirmation',
      content: {
        title: 'Security Summary',
        text: this.generateConfirmationMessage(context),
      },
    });

    return steps;
  }

  /**
   * Analyze security factors
   */
  private analyzeSecurityFactors(context: PermissionContext): any {
    let riskScore = 0;

    // Audience risk
    if (context.scenario.audience === 'public') riskScore += 0.3;
    if (context.scenario.audience === 'collaborators') riskScore += 0.1;

    // Resource sensitivity
    if (context.resource.sensitivity === 'high') riskScore += 0.4;
    if (context.resource.sensitivity === 'medium') riskScore += 0.2;

    // Location
    if (context.scenario.location === 'marketplace') riskScore += 0.2;

    return { riskScore };
  }

  /**
   * Analyze user factors
   */
  private analyzeUserFactors(context: PermissionContext): any {
    let trustScore = 0;

    // Experience level
    if (context.user.experience === 'advanced') trustScore += 0.3;
    if (context.user.experience === 'intermediate') trustScore += 0.2;
    if (context.user.experience === 'beginner') trustScore += 0.1;

    // Age group with consent
    if (context.user.ageGroup === 'adult') trustScore += 0.2;
    if (context.user.ageGroup === 'teen' && context.user.hasParentalConsent) trustScore += 0.15;
    if (context.user.ageGroup === 'child' && context.user.hasParentalConsent) trustScore += 0.1;

    return { trustScore };
  }

  /**
   * Analyze resource factors
   */
  private analyzeResourceFactors(context: PermissionContext): any {
    let sensitivityScore = 0;

    switch (context.resource.sensitivity) {
      case 'high':
        sensitivityScore = 0.8;
        break;
      case 'medium':
        sensitivityScore = 0.5;
        break;
      case 'low':
        sensitivityScore = 0.2;
        break;
    }

    return { sensitivityScore };
  }

  /**
   * Generate alternatives to restricted actions
   */
  private generateAlternatives(context: PermissionContext): any[] {
    const alternatives = [];

    if (context.resource.sensitivity === 'high' && context.scenario.audience === 'public') {
      alternatives.push({
        text: 'Create a preview version',
        description: 'Share a simplified version first',
      });
    }

    if (context.user.experience === 'beginner') {
      alternatives.push({
        text: 'Try in safe mode',
        description: 'Practice with protection enabled',
      });
    }

    return alternatives;
  }

  /**
   * Generate educational content
   */
  private generateEducationalContent(context: PermissionContext, action: string): any {
    if (action === 'educate') {
      return {
        title: 'Understanding Protection',
        description: 'Let\'s learn about keeping your work safe',
        icon: '📚',
      };
    }

    return null;
  }

  /**
   * Make final decision based on wizard choices
   */
  private async makeFinalDecision(
    wizardState: PermissionWizardState,
    userId: string
  ): Promise<{
    finalDecision: {
      action: 'allowed' | 'denied' | 'requires_supervision';
      explanation: string;
      nextSteps: string[];
    };
    updateTrust?: {
      message: string;
      impact: 'positive' | 'neutral' | 'negative';
    };
  }> {
    const selectedOption = wizardState.selectedOption;

    let action: 'allowed' | 'denied' | 'requires_supervision';
    let explanation = '';
    let nextSteps: string[] = [];

    if (selectedOption === 'private') {
      action = 'allowed';
      explanation = 'Your work will remain private and secure';
      nextSteps = ['Enjoy creating in private!', 'Your work is automatically backed up'];
    } else if (selectedOption === 'collaborators') {
      action = 'allowed';
      explanation = 'You can share with trusted collaborators';
      nextSteps = ['Invite people you trust', 'Set up sharing permissions'];
    } else if (selectedOption === 'public') {
      action = 'requires_supervision';
      explanation = 'Public sharing requires extra care';
      nextSteps = ['Review your content', 'Consider audience impact'];
    } else {
      action = 'allowed';
      explanation = 'Action completed successfully';
      nextSteps = ['Continue creating!', 'Your work is protected'];
    }

    // Update trust based on responsible choices
    const updateTrust = {
      message: 'Great choice! Making informed security decisions builds trust',
      impact: 'positive' as const,
    };

    return {
      finalDecision: { action, explanation, nextSteps },
      updateTrust,
    };
  }

  // Helper methods for user-friendly descriptions
  private getActionDescription(type: PermissionType): string {
    const descriptions = {
      share_work: 'sharing your work',
      export_game: 'exporting your game',
      modify_settings: 'changing settings',
      invite_collaborator: 'inviting collaborators',
      use_ai_tools: 'using AI tools',
      access_marketplace: 'accessing marketplace',
      download_assets: 'downloading assets',
    };
    return descriptions[type] || 'this action';
  }

  private getActionTitle(type: PermissionType): string {
    const titles = {
      share_work: 'Share Your Creation',
      export_game: 'Export Your Game',
      modify_settings: 'Modify Settings',
      invite_collaborator: 'Invite Collaborators',
      use_ai_tools: 'Use AI Tools',
      access_marketplace: 'Access Marketplace',
      download_assets: 'Download Assets',
    };
    return titles[type] || 'Action';
  }

  private getActionExplanation(type: PermissionType): string {
    const explanations = {
      share_work: 'Sharing lets others see and learn from your work. You can control who sees it and how they can interact with it.',
      export_game: 'Exporting creates a standalone version of your game that others can play. This is great for sharing your creation.',
      modify_settings: 'Settings control how your work environment behaves. Changing them can improve your experience.',
      invite_collaborator: 'Collaborators can help you create. They can see your work and contribute ideas while respecting your vision.',
      use_ai_tools: 'AI tools help you create faster and explore new ideas. They can assist with design, coding, and more.',
      access_marketplace: 'The marketplace has assets and tools created by the community. You can find resources to enhance your work.',
      download_assets: 'Downloading assets gives you building blocks for your creations. Make sure to respect the creator\'s terms.',
    };
    return explanations[type] || 'This action allows you to interact with the platform in a specific way.';
  }

  private getActionIcon(type: PermissionType): string {
    const icons = {
      share_work: '📤',
      export_game: '📦',
      modify_settings: '⚙️',
      invite_collaborator: '👥',
      use_ai_tools: '🤖',
      access_marketplace: '🛒',
      download_assets: '📥',
    };
    return icons[type] || '🔧';
  }

  private getContextExplanation(context: PermissionContext): string {
    return `You're working on a ${context.resource.type} with ${context.resource.sensitivity} sensitivity.
    In this ${context.scenario.location} with ${context.scenario.audience} audience,
    we want to make sure your choices keep you safe and happy.`;
  }

  private generateConfirmationMessage(context: PermissionContext): string {
    return `You're about to ${this.getActionDescription(context.type)}.
    Your work will be ${context.scenario.audience === 'private' ? 'kept private' : 'shared appropriately'}.
    Remember, you can always change these settings later.`;
  }
}

export default PermissionWizard;