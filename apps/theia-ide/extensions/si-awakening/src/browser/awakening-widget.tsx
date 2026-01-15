/**
 * Awakening Widget - Main UI component for Creative Awakening System
 *
 * Provides:
 * - First Wonder experience for new users
 * - Celebration system for achievements
 * - Progressive discovery panel
 * - Inspiration showcase
 * - Confidence tracking
 */

import React, { useState, useEffect } from 'react';
import { inject, injectable } from 'inversify';
import { ReactWidget, Widget } from '@theia/core/lib/browser/widgets/react-widget';
import { FrontendApplicationContribution, FrontendApplicationStateService } from '@theia/core/lib/browser/frontend-application';
import { CommandContribution, CommandRegistry, MenuContribution, MenuModelRegistry, KeybindingContribution, KeybindingRegistry } from '@theia/core/lib/common';
import { MessageService } from '@theia/core/lib/common/message-service';
import {
  FirstWonder,
  useFirstWonder,
  Celebration,
  useCelebration,
  ProgressiveDiscovery,
  useProgressiveDiscovery,
  type AwakeningExperience,
  type AwakeningState,
  type CreatorPersona,
  type DiscoveryPath,
} from '@superinstance/awakening';
import { Sparkles, Trophy, Lightbulb, GraduationCap, BookOpen, Target, Flame } from 'lucide-react';

// ============================================================================
// AWAKENING WIDGET
// ============================================================================

export const AwakeningWidget = ReactWidget.create(() => <AwakeningWidgetContent />);
export const AwakeningWidgetFactory = Widget.Factory.ID;

AwakeningWidget.ID = 'awakening-widget';

interface AwakeningWidgetContentProps {
  // Props can be added here for Theia integration
}

const AwakeningWidgetContent: React.FC<AwakeningWidgetContentProps> = () => {
  const firstWonder = useFirstWonder();
  const celebration = useCelebration();
  const discovery = useProgressiveDiscovery();

  const [awakeningState, setAwakeningState] = useState<AwakeningState | null>(null);
  const [showFirstWonder, setShowFirstWonder] = useState(false);

  useEffect(() => {
    // Check if user needs First Wonder experience
    if (awakeningState && awakeningState.currentStage === 'wonder' && !awakeningState.metrics.firstCreationAt) {
      setShowFirstWonder(true);
    }
  }, [awakeningState]);

  const handleFirstWonderComplete = (data: any) => {
    setShowFirstWonder(false);
    // Track event
    celebration.activeExperience = {
      id: 'first_creation',
      type: 'first_creation' as any,
      title: 'Your First Creation!',
      description: `You created "${data.description}" in ${Math.round(data.timeSpent)} seconds!`,
      triggerConditions: [],
      celebrationType: 'confetti',
      celebrationIntensity: 5,
      learningMessage: 'Every great creator started with a single creation. This is just the beginning.',
      nextStepHint: 'Try modifying your creation or create something new',
      confidenceBoost: 25,
      experiencedAt: new Date().toISOString(),
    };
  };

  return (
    <div className="awakening-widget">
      {showFirstWonder && (
        <FirstWonder
          onComplete={handleFirstWonderComplete}
        />
      )}

      {celebration.activeExperience && (
        <Celebration
          experience={celebration.activeExperience}
          onComplete={() => celebration.clear()}
        />
      )}

      {discovery.isOpen && (
        <ProgressiveDiscovery
          currentPersona={awakeningState?.currentPersona || 'novice'}
          activePaths={awakeningState?.activePaths || []}
          availablePaths={[]}
          onStartPath={(pathId) => console.log('Start path:', pathId)}
          onCompleteStage={(pathId, stageId) => console.log('Complete stage:', pathId, stageId)}
          onDismiss={() => discovery.close()}
        />
      )}

      {/* Confidence Tracker Widget */}
      {awakeningState && (
        <ConfidenceTracker state={awakeningState} />
      )}
    </div>
  );
};

// ============================================================================
// CONFIDENCE TRACKER
// ============================================================================

interface ConfidenceTrackerProps {
  state: AwakeningState;
}

const ConfidenceTracker: React.FC<ConfidenceTrackerProps> = ({ state }) => {
  const { metrics } = state;

  return (
    <div className="confidence-tracker p-4 bg-white rounded-lg shadow-md">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-gray-900">Your Creative Journey</h3>
        <div className="flex items-center gap-2">
          <Flame className="w-5 h-5 text-orange-500" />
          <span className="font-bold text-orange-600">{metrics.currentStreak} day streak</span>
        </div>
      </div>

      {/* Confidence Bars */}
      <div className="space-y-3 mb-4">
        <div>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-gray-600">Creative Confidence</span>
            <span className="font-semibold text-indigo-600">{metrics.creativeConfidence}%</span>
          </div>
          <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all"
              style={{ width: `${metrics.creativeConfidence}%` }}
            />
          </div>
        </div>

        <div>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-gray-600">Technical Confidence</span>
            <span className="font-semibold text-blue-600">{metrics.technicalConfidence}%</span>
          </div>
          <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-cyan-500 transition-all"
              style={{ width: `${metrics.technicalConfidence}%` }}
            />
          </div>
        </div>

        <div>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-gray-600">Social Confidence</span>
            <span className="font-semibold text-green-600">{metrics.socialConfidence}%</span>
          </div>
          <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-green-500 to-emerald-500 transition-all"
              style={{ width: `${metrics.socialConfidence}%` }}
            />
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="p-2 bg-indigo-50 rounded-lg">
          <div className="text-2xl font-bold text-indigo-600">{metrics.totalCreations}</div>
          <div className="text-xs text-gray-600">Creations</div>
        </div>
        <div className="p-2 bg-purple-50 rounded-lg">
          <div className="text-2xl font-bold text-purple-600">{metrics.featuresMastered}</div>
          <div className="text-xs text-gray-600">Mastered</div>
        </div>
        <div className="p-2 bg-pink-50 rounded-lg">
          <div className="text-2xl font-bold text-pink-600">{metrics.inspiredOthers}</div>
          <div className="text-xs text-gray-600">Inspired</div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// AWAKENING CONTRIBUTION (Theia Integration)
// ============================================================================

export const AwakeningCommands = {
  OPEN_FIRST_WONDER: 'awakening.openFirstWonder',
  OPEN_DISCOVERY: 'awakening.openDiscovery',
  OPEN_INSPIRATION: 'awakening.openInspiration',
  VIEW_CONFIDENCE: 'awakening.viewConfidence',
};

export const AwakeningMenus = {
  AWAKENING: [...CommandMenuRegistry.MAIN_MENU_AREA, 'awakening'],
};

@injectable()
export class AwakeningContribution implements FrontendApplicationContribution, CommandContribution, MenuContribution, KeybindingContribution {

  @inject(MessageService)
  protected readonly messageService: MessageService;

  @inject(FrontendApplicationStateService)
  protected readonly stateService: FrontendApplicationStateService;

  async onStart(): Promise<void> {
    // Check if user is new and trigger First Wonder
    // This would integrate with the awakening backend
    console.log('Awakening System starting...');
  }

  registerCommands(registry: CommandRegistry): void {
    registry.registerCommand({
      id: AwakeningCommands.OPEN_FIRST_WONDER,
      label: 'Start First Wonder Experience',
      iconClass: 'fa fa-magic',
    }, {
      execute: () => {
        this.messageService.info('Starting First Wonder experience...');
        // Trigger First Wonder
      }
    });

    registry.registerCommand({
      id: AwakeningCommands.OPEN_DISCOVERY,
      label: 'Open Discovery Paths',
      iconClass: 'fa fa-road',
    }, {
      execute: () => {
        this.messageService.info('Opening discovery paths...');
        // Open Discovery Panel
      }
    });

    registry.registerCommand({
      id: AwakeningCommands.OPEN_INSPIRATION,
      label: 'View Inspiration Gallery',
      iconClass: 'fa fa-lightbulb-o',
    }, {
      execute: () => {
        this.messageService.info('Opening inspiration gallery...');
        // Open Inspiration Gallery
      }
    });

    registry.registerCommand({
      id: AwakeningCommands.VIEW_CONFIDENCE,
      label: 'View Creative Confidence',
      iconClass: 'fa fa-chart-line',
    }, {
      execute: () => {
        this.messageService.info('Opening confidence tracker...');
        // Show Confidence Tracker
      }
    });
  }

  registerMenus(menus: MenuModelRegistry): void {
    menus.registerMenuAction(AwakeningMenus.AWAKENING, {
      commandId: AwakeningCommands.OPEN_FIRST_WONDER,
      label: 'Start First Wonder',
    });

    menus.registerMenuAction(AwakeningMenus.AWAKENING, {
      commandId: AwakeningCommands.OPEN_DISCOVERY,
      label: 'Discovery Paths',
    });

    menus.registerMenuAction(AwakeningMenus.AWAKENING, {
      commandId: AwakeningCommands.OPEN_INSPIRATION,
      label: 'Inspiration Gallery',
    });

    menus.registerMenuAction(AwakeningMenus.AWAKENING, {
      commandId: AwakeningCommands.VIEW_CONFIDENCE,
      label: 'Creative Confidence',
    });
  }

  registerKeybindings(keybindings: KeybindingRegistry): void {
    keybindings.registerKeybinding({
      command: AwakeningCommands.OPEN_DISCOVERY,
      keybinding: 'ctrlcmd+shift+d',
    });

    keybindings.registerKeybinding({
      command: AwakeningCommands.OPEN_INSPIRATION,
      keybinding: 'ctrlcmd+shift+i',
    });
  }
}
