#!/usr/bin/env ts-node
/**
 * Round 4 Implementation Validator
 *
 * Validates all implementations from B22-B25
 * Checks file structure, TypeScript compilation, and integration
 */

import * as fs from 'fs';
import * as path from 'path';
import { spawnSync } from 'child_process';

interface ValidationResult {
    category: string;
    test: string;
    status: 'passed' | 'failed' | 'skipped';
    message: string;
    duration: number;
}

class ImplementationValidator {
    private results: ValidationResult[] = [];
    private projectRoot = '/home/eileen/projects/cognitivemill';

    /**
     * Run all validation checks
     */
    async validate(): Promise<void> {
        console.log('==========================================');
        console.log('Round 4 Implementation Validator');
        console.log('==========================================\n');

        const startTime = Date.now();

        await this.validateFileStructure();
        await this.validateTypeScriptCompilation();
        await this.validateImports();
        await this.validateCodeQuality();
        await this.validateDocumentation();
        await this.validateIntegration();

        const duration = Date.now() - startTime;

        this.printSummary(duration);
        this.generateReport();
    }

    /**
     * Validate file structure
     */
    private async validateFileStructure(): Promise<void> {
        console.log('Phase 1: File Structure Validation');
        console.log('-----------------------------------\n');

        const requiredFiles = [
            // MiniMax Integration
            'packages/@superinstance/ai-router/src/integrations/minimax/MiniMaxClient.ts',
            'packages/@superinstance/ai-router/src/integrations/minimax/MiniMaxRateLimiter.ts',
            'packages/@superinstance/ai-router/src/integrations/minimax/minimax-types.ts',
            'packages/@superinstance/ai-router/src/integrations/minimax/index.ts',

            // Semantic Cache
            'packages/@superinstance/semantic-cache/src/SemanticCache.ts',
            'packages/@superinstance/semantic-cache/src/strategies/LRUEvictionStrategy.ts',
            'packages/@superinstance/semantic-cache/src/metrics/CacheMetrics.ts',
            'packages/@superinstance/semantic-cache/src/index.ts',

            // Error Handling
            'packages/@superinstance/ai-router/src/errors/AIRouterError.ts',
            'packages/@superinstance/ai-router/src/errors/RateLimitError.ts',
            'packages/@superinstance/ai-router/src/errors/StreamError.ts',
            'packages/@superinstance/ai-router/src/errors/index.ts',

            // Streaming
            'packages/@superinstance/ai-router/src/streaming/StreamProcessor.ts',
            'packages/@superinstance/ai-router/src/streaming/TokenAccumulator.ts',
            'packages/@superinstance/ai-router/src/streaming/index.ts',

            // Documentation
            'packages/@superinstance/ai-router/README.md',
            'packages/@superinstance/semantic-cache/README.md',
        ];

        for (const file of requiredFiles) {
            const fullPath = path.join(this.projectRoot, file);
            const exists = fs.existsSync(fullPath);
            const status = exists ? 'passed' : 'failed';
            const message = exists ? 'File exists' : 'File missing';

            this.addResult('File Structure', file, status, message, 0);
            console.log(`${exists ? '✓' : '✗'} ${file}`);
        }

        console.log('');
    }

    /**
     * Validate TypeScript compilation
     */
    private async validateTypeScriptCompilation(): Promise<void> {
        console.log('Phase 2: TypeScript Compilation');
        console.log('-----------------------------------\n');

        const packagesToCheck = [
            'packages/@superinstance/ai-router',
            'packages/@superinstance/semantic-cache',
        ];

        for (const pkg of packagesToCheck) {
            const pkgPath = path.join(this.projectRoot, pkg);

            if (!fs.existsSync(pkgPath)) {
                this.addResult('Compilation', pkg, 'skipped', 'Package not found', 0);
                console.log(`⊘ ${pkg} - Package not found`);
                continue;
            }

            const hasTsConfig = fs.existsSync(path.join(pkgPath, 'tsconfig.json'));

            if (!hasTsConfig) {
                this.addResult('Compilation', pkg, 'skipped', 'No tsconfig.json', 0);
                console.log(`⊘ ${pkg} - No tsconfig.json`);
                continue;
            }

            try {
                const start = Date.now();
                const result = spawnSync('npx', ['tsc', '--noEmit'], {
                    cwd: pkgPath,
                    stdio: 'pipe'
                });

                const duration = Date.now() - start;

                if (result.status === 0) {
                    this.addResult('Compilation', pkg, 'passed', 'Compiled successfully', duration);
                    console.log(`✓ ${pkg} - Compiled successfully (${duration}ms)`);
                } else {
                    this.addResult('Compilation', pkg, 'failed', 'Compilation failed', 0);
                    console.log(`✗ ${pkg} - Compilation failed`);
                }
            } catch (error: any) {
                this.addResult('Compilation', pkg, 'failed', error.message, 0);
                console.log(`✗ ${pkg} - Compilation failed`);
            }
        }

        console.log('');
    }

    /**
     * Validate imports and exports
     */
    private async validateImports(): Promise<void> {
        console.log('Phase 3: Import/Export Validation');
        console.log('-----------------------------------\n');

        const checks = [
            {
                file: 'packages/@superinstance/ai-router/src/integrations/minimax/index.ts',
                export: 'MiniMaxClient',
                description: 'MiniMaxClient export'
            },
            {
                file: 'packages/@superinstance/semantic-cache/src/index.ts',
                export: 'SemanticCache',
                description: 'SemanticCache export'
            },
            {
                file: 'packages/@superinstance/ai-router/src/errors/index.ts',
                export: 'AIRouterError',
                description: 'AIRouterError export'
            },
            {
                file: 'packages/@superinstance/ai-router/src/streaming/index.ts',
                export: 'StreamProcessor',
                description: 'StreamProcessor export'
            }
        ];

        for (const check of checks) {
            const fullPath = path.join(this.projectRoot, check.file);

            if (!fs.existsSync(fullPath)) {
                this.addResult('Imports', check.description, 'failed', 'File not found', 0);
                console.log(`✗ ${check.description} - File not found`);
                continue;
            }

            const content = fs.readFileSync(fullPath, 'utf-8');
            const hasExport = content.includes(check.export);

            if (hasExport) {
                this.addResult('Imports', check.description, 'passed', 'Export found', 0);
                console.log(`✓ ${check.description}`);
            } else {
                this.addResult('Imports', check.description, 'failed', 'Export missing', 0);
                console.log(`✗ ${check.description} - Export missing`);
            }
        }

        console.log('');
    }

    /**
     * Validate code quality
     */
    private async validateCodeQuality(): Promise<void> {
        console.log('Phase 4: Code Quality Checks');
        console.log('-----------------------------------\n');

        const qualityChecks = [
            {
                name: 'No console.log in production',
                check: () => {
                    const files = [
                        'packages/@superinstance/ai-router/src/integrations/minimax',
                        'packages/@superinstance/semantic-cache/src'
                    ];

                    for (const file of files) {
                        const dir = path.join(this.projectRoot, file);
                        if (!fs.existsSync(dir)) continue;

                        const content = this.readDirRecursive(dir);
                        if (content.includes('console.log')) {
                            return false;
                        }
                    }
                    return true;
                }
            },
            {
                name: 'Error handling implemented',
                check: () => {
                    const errorDir = path.join(this.projectRoot, 'packages/@superinstance/ai-router/src/errors');
                    if (!fs.existsSync(errorDir)) return false;

                    const files = fs.readdirSync(errorDir);
                    return files.length >= 3;
                }
            },
            {
                name: 'Type definitions present',
                check: () => {
                    const typesFile = path.join(
                        this.projectRoot,
                        'packages/@superinstance/ai-router/src/integrations/minimax/minimax-types.ts'
                    );
                    return fs.existsSync(typesFile);
                }
            },
            {
                name: 'Metrics implementation',
                check: () => {
                    const metricsFile = path.join(
                        this.projectRoot,
                        'packages/@superinstance/semantic-cache/src/metrics/CacheMetrics.ts'
                    );
                    return fs.existsSync(metricsFile);
                }
            }
        ];

        for (const check of qualityChecks) {
            try {
                const result = check.check();
                const status = result ? 'passed' : 'failed';
                const message = result ? 'Check passed' : 'Check failed';

                this.addResult('Code Quality', check.name, status, message, 0);
                console.log(`${result ? '✓' : '✗'} ${check.name}`);
            } catch (error: any) {
                this.addResult('Code Quality', check.name, 'failed', error.message, 0);
                console.log(`✗ ${check.name} - ${error.message}`);
            }
        }

        console.log('');
    }

    /**
     * Validate documentation
     */
    private async validateDocumentation(): Promise<void> {
        console.log('Phase 5: Documentation Validation');
        console.log('-----------------------------------\n');

        const docChecks = [
            {
                name: 'MiniMax Client JSDoc',
                file: 'packages/@superinstance/ai-router/src/integrations/minimax/MiniMaxClient.ts'
            },
            {
                name: 'Semantic Cache JSDoc',
                file: 'packages/@superinstance/semantic-cache/src/SemanticCache.ts'
            },
            {
                name: 'Error classes JSDoc',
                file: 'packages/@superinstance/ai-router/src/errors/AIRouterError.ts'
            },
            {
                name: 'Stream Processor JSDoc',
                file: 'packages/@superinstance/ai-router/src/streaming/StreamProcessor.ts'
            }
        ];

        for (const check of docChecks) {
            const fullPath = path.join(this.projectRoot, check.file);

            if (!fs.existsSync(fullPath)) {
                this.addResult('Documentation', check.name, 'failed', 'File not found', 0);
                console.log(`✗ ${check.name} - File not found`);
                continue;
            }

            const content = fs.readFileSync(fullPath, 'utf-8');
            const hasJSDoc = content.includes('/**');

            if (hasJSDoc) {
                this.addResult('Documentation', check.name, 'passed', 'JSDoc present', 0);
                console.log(`✓ ${check.name}`);
            } else {
                this.addResult('Documentation', check.name, 'failed', 'JSDoc missing', 0);
                console.log(`✗ ${check.name} - JSDoc missing`);
            }
        }

        console.log('');
    }

    /**
     * Validate integration
     */
    private async validateIntegration(): Promise<void> {
        console.log('Phase 6: Integration Validation');
        console.log('-----------------------------------\n');

        const integrationChecks = [
            {
                name: 'MiniMax client interface',
                check: () => {
                    const clientFile = path.join(
                        this.projectRoot,
                        'packages/@superinstance/ai-router/src/integrations/minimax/MiniMaxClient.ts'
                    );
                    if (!fs.existsSync(clientFile)) return false;

                    const content = fs.readFileSync(clientFile, 'utf-8');
                    return content.includes('class MiniMaxClient') &&
                           content.includes('chat(') &&
                           content.includes('stream(');
                }
            },
            {
                name: 'Semantic cache interface',
                check: () => {
                    const cacheFile = path.join(
                        this.projectRoot,
                        'packages/@superinstance/semantic-cache/src/SemanticCache.ts'
                    );
                    if (!fs.existsSync(cacheFile)) return false;

                    const content = fs.readFileSync(cacheFile, 'utf-8');
                    return content.includes('class SemanticCache') &&
                           content.includes('get(') &&
                           content.includes('set(');
                }
            },
            {
                name: 'Error hierarchy',
                check: () => {
                    const errorFile = path.join(
                        this.projectRoot,
                        'packages/@superinstance/ai-router/src/errors/AIRouterError.ts'
                    );
                    if (!fs.existsSync(errorFile)) return false;

                    const content = fs.readFileSync(errorFile, 'utf-8');
                    return content.includes('extends Error');
                }
            },
            {
                name: 'Streaming support',
                check: () => {
                    const streamFile = path.join(
                        this.projectRoot,
                        'packages/@superinstance/ai-router/src/streaming/StreamProcessor.ts'
                    );
                    if (!fs.existsSync(streamFile)) return false;

                    const content = fs.readFileSync(streamFile, 'utf-8');
                    return content.includes('AsyncGenerator') ||
                           content.includes('ReadableStream');
                }
            }
        ];

        for (const check of integrationChecks) {
            try {
                const result = check.check();
                const status = result ? 'passed' : 'failed';
                const message = result ? 'Integration OK' : 'Integration issue';

                this.addResult('Integration', check.name, status, message, 0);
                console.log(`${result ? '✓' : '✗'} ${check.name}`);
            } catch (error: any) {
                this.addResult('Integration', check.name, 'failed', error.message, 0);
                console.log(`✗ ${check.name} - ${error.message}`);
            }
        }

        console.log('');
    }

    /**
     * Add validation result
     */
    private addResult(
        category: string,
        test: string,
        status: 'passed' | 'failed' | 'skipped',
        message: string,
        duration: number
    ): void {
        this.results.push({
            category,
            test,
            status,
            message,
            duration
        });
    }

    /**
     * Read directory recursively
     */
    private readDirRecursive(dir: string): string {
        let content = '';

        const files = fs.readdirSync(dir);
        for (const file of files) {
            const fullPath = path.join(dir, file);
            const stat = fs.statSync(fullPath);

            if (stat.isDirectory()) {
                content += this.readDirRecursive(fullPath);
            } else if (file.endsWith('.ts')) {
                content += fs.readFileSync(fullPath, 'utf-8');
            }
        }

        return content;
    }

    /**
     * Print summary
     */
    private printSummary(totalDuration: number): void {
        console.log('==========================================');
        console.log('Validation Summary');
        console.log('==========================================\n');

        const passed = this.results.filter(r => r.status === 'passed').length;
        const failed = this.results.filter(r => r.status === 'failed').length;
        const skipped = this.results.filter(r => r.status === 'skipped').length;
        const total = this.results.length;

        console.log(`Total Checks:   ${total}`);
        console.log(`Passed:         ${passed}`);
        console.log(`Failed:         ${failed}`);
        console.log(`Skipped:        ${skipped}`);
        console.log(`Duration:       ${totalDuration}ms`);
        console.log(`Success Rate:   ${((passed / total) * 100).toFixed(1)}%`);
        console.log('');

        if (failed === 0) {
            console.log('✓ All validations passed!');
        } else {
            console.log('✗ Some validations failed');
        }
    }

    /**
     * Generate validation report
     */
    private generateReport(): void {
        const reportPath = path.join(this.projectRoot, 'docs/ROUND4_VALIDATION_REPORT.md');

        const passed = this.results.filter(r => r.status === 'passed').length;
        const failed = this.results.filter(r => r.status === 'failed').length;
        const skipped = this.results.filter(r => r.status === 'skipped').length;
        const total = this.results.length;

        let report = '# Round 4 Validation Report\n\n';
        report += '**Generated**: ' + new Date().toISOString() + '\n\n';
        report += '## Summary\n\n';
        report += `- **Total Checks**: ${total}\n`;
        report += `- **Passed**: ${passed}\n`;
        report += `- **Failed**: ${failed}\n`;
        report += `- **Skipped**: ${skipped}\n`;
        report += `- **Success Rate**: ${((passed / total) * 100).toFixed(1)}%\n\n`;

        report += '## Detailed Results\n\n';

        const categories = [...new Set(this.results.map(r => r.category))];

        for (const category of categories) {
            report += `### ${category}\n\n`;
            report += '| Test | Status | Message |\n';
            report += '|------|--------|----------|\n';

            const categoryResults = this.results.filter(r => r.category === category);
            for (const result of categoryResults) {
                const icon = result.status === 'passed' ? '✓' : result.status === 'failed' ? '✗' : '⊘';
                report += `| ${icon} ${result.test} | ${result.status} | ${result.message} |\n`;
            }

            report += '\n';
        }

        if (failed > 0) {
            report += '## Issues Found\n\n';
            const failedResults = this.results.filter(r => r.status === 'failed');

            for (const result of failedResults) {
                report += `### ${result.test}\n`;
                report += `- **Category**: ${result.category}\n`;
                report += `- **Issue**: ${result.message}\n`;
                report += `- **Recommendation**: Review and fix\n\n`;
            }
        }

        report += '## Next Steps\n\n';

        if (failed === 0) {
            report += '- ✓ All validations passed\n';
            report += '- Ready for integration testing\n';
            report += '- Proceed to performance benchmarking\n';
        } else {
            report += '- Fix failed validation checks\n';
            report += '- Re-run validation\n';
            report += '- Address any compilation errors\n';
        }

        fs.writeFileSync(reportPath, report);
        console.log(`\nReport saved to: ${reportPath}`);
    }
}

// Run validation
const validator = new ImplementationValidator();
validator.validate().catch(error => {
    console.error('Validation failed:', error);
    process.exit(1);
});
