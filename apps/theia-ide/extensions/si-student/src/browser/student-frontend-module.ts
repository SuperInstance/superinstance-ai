/**
 * Student Experience Frontend Module
 *
 * Provides engaging, confidence-building interface for student creators
 * with onboarding, achievements, celebrations, and function-first learning.
 */

import { ContainerModule, interfaces } from 'inversify';
import { WidgetFactory } from '@theia/core/lib/browser/widget_factory';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application';
import { bindView } from './student-view-contribution';
import { StudentWidget } from './student-widget';
import { StudentViewContribution } from './student-view-contribution';
import { AchievementWidget } from './achievement-widget';
import { CelebrationWidget } from './celebration-widget';
import { OnboardingManager } from './onboarding-manager';
import { StudentStore } from './student-store';

export default new ContainerModule((bind: interfaces.Bind) => {
  // Core widgets
  bind(StudentWidget).toSelf();
  bindView(bind, StudentWidget, StudentViewContribution);

  bind(AchievementWidget).toSelf();
  bindView(bind, AchievementWidget, StudentViewContribution);

  bind(CelebrationWidget).toSelf();
  bindView(bind, CelebrationWidget, StudentViewContribution);

  // Services
  bind(OnboardingManager).toSelf().inSingletonScope();
  bind(StudentStore).toSelf().inSingletonScope();

  // Frontend contributions
  bind(StudentViewContribution).toSelf().inSingletonScope();
  bind(FrontendApplicationContribution).toService(StudentViewContribution);

  // Widget factory
  bind(WidgetFactory).toDynamicValue((ctx) => ({
    id: StudentViewContribution.ID,
    createWidget: () => ctx.container.get<StudentWidget>(StudentWidget),
  })).inSingletonScope();
});
