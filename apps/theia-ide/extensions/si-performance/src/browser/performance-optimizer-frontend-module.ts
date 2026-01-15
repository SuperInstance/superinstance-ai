import { ContainerModule } from '@theia/core/lib/common/container';
import { Widget } from '@theia/core/lib/browser/widgets/widget';
import { bindContributionProvider } from '@theia/core/lib/common/contribution';
import { FrontendApplicationContribution } from '@theia/core/lib/browser';
import { PerformanceOptimizer } from './performance-optimizer';

export default new ContainerModule((bind, unbind, isBound, rebind) => {
    bind(PerformanceOptimizer).toSelf().inSingletonScope();
    bind(FrontendApplicationContribution).toService(PerformanceOptimizer);
});