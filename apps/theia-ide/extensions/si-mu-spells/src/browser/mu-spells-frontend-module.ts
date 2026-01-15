/**
 * SuperInstance.AI - Mu Spell-Coding System Frontend Module
 *
 * Frontend module for the spell-coding system that provides magical UI components
 * and integration with Theia IDE for spell-based development experiences.
 */

import { ContainerModule, interfaces } from '@theia/core/shared/inversify';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application';
import { Widget } from '@theia/core/lib/browser/widgets/widget';
import { CommandContribution, CommandRegistry } from '@theia/core/lib/common/command';
import { MenuContribution, MenuModelRegistry } from '@theia/core/lib/common/menu';
import { TabBarToolbarContribution } from '@theia/core/lib/browser/tab-bar-toolbar';
import { KeybindingContribution } from '@theia/core/lib/browser/keybinding';

import { MuSpellsWidget } from './mu-spells-widget';
import { SpellBookWidget } from './spell-book-widget';
import { ComponentWeavingWidget } from './component-weaving-widget';
import { ArchitectureVisualizationWidget } from './architecture-visualization-widget';
import { EnchantedDebuggerWidget } from './enchanted-debugger-widget';
import { SpellTestingWidget } from './spell-testing-widget';
import { ConcentrationWidget } from './concentration-widget';
import { CollaborationWidget } from './collaboration-widget';
import { MagicalMarketplaceWidget } from './magical-marketplace-widget';

import { MuSpellsServices } from './mu-spells-services';
import { SpellCasterService } from './spell-caster-service';
import { ComponentWeavingService } from './component-weaving-service';
import { ArchitectureVisualizationService } from './architecture-visualization-service';
import { EnchantedDebuggingService } from './enchanted-debugging-service';
import { SpellTestingService } from './spell-testing-service';
import { ConcentrationService } from './concentration-service';
import { CollaborationService } from './collaboration-service';
import { MagicalMarketplaceService } from './magical-marketplace-service';

// Commands
import { COMMAND_CATEGORY, SPELL_CAST_COMMAND, SPELL_BOOK_COMMAND, COMPONENT_WEAVING_COMMAND, ARCHITECTURE_VIZ_COMMAND, ENCHANTED_DEBUG_COMMAND, SPELL_TESTING_COMMAND, CONCENTRATION_COMMAND, COLLABORATION_COMMAND, MARKETPLACE_COMMAND } from './mu-spells-commands';

// Widgets
import { MuSpellsRenderer } from './mu-spells-renderer';

export class MuSpellsFrontendModule extends ContainerModule {

  constructor() {
    super();
    this.bindAndConfigureServices();
    this.bindAndConfigureWidgets();
    this.bindAndConfigureCommands();
    this.bindAndConfigureMenus();
  }

  private bindAndConfigureServices(): void {
    // Main services
    this.bind(MuSpellsServices).toSelf().inSingletonScope();
    this.bind(SpellCasterService).toSelf().inSingletonScope();
    this.bind(ComponentWeavingService).toSelf().inSingletonScope();
    this.bind(ArchitectureVisualizationService).toSelf().inSingletonScope();
    this.bind(EnchantedDebuggingService).toSelf().inSingletonScope();
    this.bind(SpellTestingService).toSelf().inSingletonScope();
    this.bind(ConcentrationService).toSelf().inSingletonScope();
    this.bind(CollaborationService).toSelf().inSingletonScope();
    this.bind(MagicalMarketplaceService).toSelf().inSingletonScope();

    // Renderer
    this.bind(MuSpellsRenderer).toSelf().inSingletonScope();
  }

  private bindAndConfigureWidgets(): void {
    // Main spell-coding widget
    this.bind(MuSpellsWidget).toSelf().inSingletonScope();
    this.bind(MuSpellsServices).toConstantValue(MuSpellsWidget);
    this.bind(FrontendApplicationContribution).toService(MuSpellsWidget);

    // Specialized widgets
    this.bind(SpellBookWidget).toSelf().inSingletonScope();
    this.bind(ComponentWeavingWidget).toSelf().inSingletonScope();
    this.bind(ArchitectureVisualizationWidget).toSelf().inSingletonScope();
    this.bind(EnchantedDebuggerWidget).toSelf().inSingletonScope();
    this.bind(SpellTestingWidget).toSelf().inSingletonScope();
    this.bind(ConcentrationWidget).toSelf().inSingletonScope();
    this.bind(CollaborationWidget).toSelf().inSingletonScope();
    this.bind(MagicalMarketplaceWidget).toSelf().inSingletonScope();
  }

  private bindAndConfigureCommands(): void {
    this.bind(CommandContribution).toSelf();
    this.bind(SPELL_CAST_COMMAND).toSelf();
    this.bind(SPELL_BOOK_COMMAND).toSelf();
    this.bind(COMPONENT_WEAVING_COMMAND).toSelf();
    this.bind(ARCHITECTURE_VIZ_COMMAND).toSelf();
    this.bind(ENCHANTED_DEBUG_COMMAND).toSelf();
    this.bind(SPELL_TESTING_COMMAND).toSelf();
    this.bind(CONCENTRATION_COMMAND).toSelf();
    this.bind(COLLABORATION_COMMAND).toSelf();
    this.bind(MARKETPLACE_COMMAND).toSelf();
  }

  private bindAndConfigureMenus(): void {
    this.bind(MenuContribution).toSelf();
  }
}

// Command constants
export const COMMAND_CATEGORY = {
  value: 'mu-spells',
  label: 'Spell Coding'
};

export const SPELL_CAST_COMMAND = {
  id: 'mu-spells:cast',
  label: 'Cast Spell...',
  category: COMMAND_CATEGORY
};

export const SPELL_BOOK_COMMAND = {
  id: 'mu-spells:spell-book',
  label: 'Spell Book',
  category: COMMAND_CATEGORY
};

export const COMPONENT_WEAVING_COMMAND = {
  id: 'mu-spells:component-weaving',
  label: 'Component Weaving',
  category: COMMAND_CATEGORY
};

export const ARCHITECTURE_VIZ_COMMAND = {
  id: 'mu-spells:architecture-viz',
  label: 'Architecture Visualization',
  category: COMMAND_CATEGORY
};

export const ENCHANTED_DEBUG_COMMAND = {
  id: 'mu-spells:enchanted-debug',
  label: 'Enchanted Debugger',
  category: COMMAND_CATEGORY
};

export const SPELL_TESTING_COMMAND = {
  id: 'mu-spells:spell-testing',
  label: 'Spell Testing',
  category: COMMAND_CATEGORY
};

export const CONCENTRATION_COMMAND = {
  id: 'mu-spells:concentration',
  label: 'Concentration Mode',
  category: COMMAND_CATEGORY
};

export const COLLABORATION_COMMAND = {
  id: 'mu-spells:collaboration',
  label: 'Collaboration Charms',
  category: COMMAND_CATEGORY
};

export const MARKETPLACE_COMMAND = {
  id: 'mu-spells:marketplace',
  label: 'Magical Marketplace',
  category: COMMAND_CATEGORY
};