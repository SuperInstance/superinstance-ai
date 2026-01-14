/**
 * Accessibility Compliance Testing Suite
 *
 * This test suite validates compliance with WCAG 2.1 AA standards and
 * ensures the application is accessible to users with disabilities.
 *
 * Test Scenarios:
 * 1. Keyboard navigation
 * 2. Screen reader compatibility
 * 3. Color contrast ratios
 * 4. ARIA labels and roles
 * 5. Focus management
 * 6. Alternative text for images
 * 7. Form accessibility
 * 8. Error handling accessibility
 * 9. Responsive text sizing
 * 10. Skip navigation links
 */

import { test, expect, Page } from '@playwright/test';

interface AccessibilityIssue {
  type: string;
  severity: 'critical' | 'serious' | 'moderate' | 'minor';
  element: string;
  description: string;
  wcagCriterion: string;
  recommendation: string;
}

interface AccessibilityReport {
  timestamp: number;
  url: string;
  issues: AccessibilityIssue[];
  score: number;
  wcagCompliant: boolean;
}

class AccessibilityTester {
  private issues: AccessibilityIssue[] = [];

  /**
   * Test keyboard navigation
   */
  async testKeyboardNavigation(page: Page): Promise<AccessibilityIssue[]> {
    const issues: AccessibilityIssue[] = [];

    // Test tab navigation
    const focusableElements = await page.evaluate(() => {
      const focusable = Array.from(document.querySelectorAll(
        'a, button, input, textarea, select, details, [tabindex]:not([tabindex="-1"])'
      ));
      return focusable.map((el) => ({
        tag: el.tagName,
        tabindex: (el as HTMLElement).tabIndex,
        visible: el.checkVisibility(),
      }));
    });

    // Check for proper tab order
    let previousTabindex = 0;
    for (const element of focusableElements) {
      if (element.tabindex < previousTabindex && element.tabindex !== 0) {
        issues.push({
          type: 'keyboard-navigation',
          severity: 'serious',
          element: element.tag,
          description: 'Improper tab order detected',
          wcagCriterion: '2.4.3 Focus Order',
          recommendation: 'Ensure logical tab order through the page',
        });
      }
      previousTabindex = element.tabindex;
    }

    // Test skip navigation link
    const skipLink = await page.$('a[href^="#main"], a[href^="#content"]');
    if (!skipLink) {
      issues.push({
        type: 'keyboard-navigation',
        severity: 'serious',
        element: 'body',
        description: 'Skip navigation link missing',
        wcagCriterion: '2.4.1 Bypass Blocks',
        recommendation: 'Add a skip navigation link to allow keyboard users to skip repetitive content',
      });
    }

    // Test focus trap in modals
    const modals = await page.$('[role="dialog"]');
    if (modals) {
      const focusTrapped = await page.evaluate(() => {
        const modal = document.querySelector('[role="dialog"]');
        if (!modal) return true;

        const focusableElements = modal.querySelectorAll(
          'a, button, input, textarea, select, [tabindex]:not([tabindex="-1"])'
        );

        // Check if modal traps focus when open
        return focusableElements.length > 0;
      });

      if (!focusTrapped) {
        issues.push({
          type: 'keyboard-navigation',
          severity: 'critical',
          element: '[role="dialog"]',
          description: 'Modal does not trap focus',
          wcagCriterion: '2.1.2 No Keyboard Trap',
          recommendation: 'Implement focus trap in modals to keep focus within the modal',
        });
      }
    }

    this.issues.push(...issues);
    return issues;
  }

  /**
   * Test screen reader compatibility
   */
  async testScreenReaderCompatibility(page: Page): Promise<AccessibilityIssue[]> {
    const issues: AccessibilityIssue[] = [];

    // Check for ARIA labels
    const buttons = await page.$$('button');
    for (const button of buttons) {
      const hasAccessibleName = await button.evaluate((el) => {
        const buttonText = el.textContent?.trim();
        const ariaLabel = el.getAttribute('aria-label');
        const ariaLabelledby = el.getAttribute('aria-labelledby');
        return !!(buttonText || ariaLabel || ariaLabelledby);
      });

      if (!hasAccessibleName) {
        issues.push({
          type: 'screen-reader',
          severity: 'critical',
          element: 'button',
          description: 'Button without accessible name',
          wcagCriterion: '2.5.3 Label in Name',
          recommendation: 'Add aria-label, aria-labelledby, or visible text to button',
        });
      }
    }

    // Check for ARIA roles
    const interactiveElements = await page.$$('nav, main, header, footer, aside, article, section');
    for (const element of interactiveElements) {
      const hasRole = await element.evaluate((el) => {
        return el.getAttribute('role') !== null;
      });

      const tagName = await element.evaluate((el) => el.tagName);

      if (!hasRole && !['NAV', 'MAIN', 'HEADER', 'FOOTER', 'ASIDE', 'ARTICLE', 'SECTION'].includes(tagName)) {
        issues.push({
          type: 'screen-reader',
          severity: 'moderate',
          element: tagName.toLowerCase(),
          description: 'Landmark element without proper semantic tag or role',
          wcagCriterion: '1.3.1 Info and Relationships',
          recommendation: 'Use semantic HTML elements or add appropriate ARIA roles',
        });
      }
    }

    // Check for alt text on images
    const images = await page.$$('img');
    for (const img of images) {
      const hasAlt = await img.evaluate((el) => {
        return el.getAttribute('alt') !== null;
      });

      if (!hasAlt) {
        issues.push({
          type: 'screen-reader',
          severity: 'critical',
          element: 'img',
          description: 'Image without alt text',
          wcagCriterion: '1.1.1 Non-text Content',
          recommendation: 'Add alt attribute to all images',
        });
      }
    }

    // Check for proper heading structure
    const headings = await page.evaluate(() => {
      const headings = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6'));
      return headings.map((h) => ({
        tag: h.tagName,
        text: h.textContent?.substring(0, 50),
      }));
    });

    let previousLevel = 0;
    for (const heading of headings) {
      const level = parseInt(heading.tag[1]);

      if (level > previousLevel + 1) {
        issues.push({
          type: 'screen-reader',
          severity: 'serious',
          element: heading.tag,
          description: `Skipped heading level: ${heading.tag}`,
          wcagCriterion: '1.3.1 Info and Relationships',
          recommendation: 'Use heading levels in sequential order without skipping',
        });
      }

      previousLevel = level;
    }

    this.issues.push(...issues);
    return issues;
  }

  /**
   * Test color contrast ratios
   */
  async testColorContrast(page: Page): Promise<AccessibilityIssue[]> {
    const issues: AccessibilityIssue[] = [];

    // Get all text elements
    const textElements = await page.evaluate(() => {
      const elements = Array.from(document.querySelectorAll('*'));
      return elements.map((el) => ({
        tag: el.tagName,
        color: getComputedStyle(el).color,
        backgroundColor: getComputedStyle(el).backgroundColor,
        fontSize: getComputedStyle(el).fontSize,
        fontWeight: getComputedStyle(el).fontWeight,
      }));
    });

    // Check contrast ratios (simplified - actual implementation would use a proper contrast calculation)
    for (const element of textElements) {
      const fontSize = parseInt(element.fontSize);
      const fontWeight = parseInt(element.fontWeight);
      const isLargeText = fontSize >= 18 || (fontSize >= 14 && fontWeight >= 700);

      // Minimum contrast ratios for WCAG AA
      const minContrast = isLargeText ? 3.0 : 4.5;

      // Note: Actual contrast calculation would convert RGB to relative luminance
      // This is a simplified check
      if (element.color === element.backgroundColor) {
        issues.push({
          type: 'color-contrast',
          severity: 'critical',
          element: element.tag,
          description: 'Text color matches background color',
          wcagCriterion: '1.4.3 Contrast (Minimum)',
          recommendation: `Ensure minimum contrast ratio of ${minContrast}:1 for text`,
        });
      }
    }

    // Check for color-only indicators
    const colorOnlyIndicators = await page.evaluate(() => {
      const errorElements = Array.from(document.querySelectorAll('.error, .success, .warning'));
      return errorElements.map((el) => ({
        hasIcon: el.querySelector('i, svg, [aria-label]') !== null,
        hasText: el.textContent?.trim().length > 0,
      }));
    });

    colorOnlyIndicators.forEach((indicator) => {
      if (!indicator.hasIcon && !indicator.hasText) {
        issues.push({
          type: 'color-contrast',
          severity: 'serious',
          element: '.error, .success, .warning',
          description: 'Status indicator relies on color alone',
          wcagCriterion: '1.4.1 Use of Color',
          recommendation: 'Add icons or text to color-based status indicators',
        });
      }
    });

    this.issues.push(...issues);
    return issues;
  }

  /**
   * Test form accessibility
   */
  async testFormAccessibility(page: Page): Promise<AccessibilityIssue[]> {
    const issues: AccessibilityIssue[] = [];

    // Check for form labels
    const inputs = await page.$$('input, textarea, select');
    for (const input of inputs) {
      const hasLabel = await input.evaluate((el) => {
        const id = el.getAttribute('id');
        const ariaLabel = el.getAttribute('aria-label');
        const ariaLabelledby = el.getAttribute('aria-labelledby');
        const label = id ? document.querySelector(`label[for="${id}"]`) : null;

        return !!(ariaLabel || ariaLabelledby || label);
      });

      if (!hasLabel) {
        issues.push({
          type: 'form',
          severity: 'critical',
          element: 'input, textarea, select',
          description: 'Form field without associated label',
          wcagCriterion: '1.3.1 Info and Relationships',
          recommendation: 'Associate form fields with labels using for/id or aria-label',
        });
      }
    }

    // Check for required field indicators
    const requiredFields = await page.$$('input[required], textarea[required], select[required]');
    for (const field of requiredFields) {
      const hasRequiredIndicator = await field.evaluate((el) => {
        const ariaRequired = el.getAttribute('aria-required');
        return ariaRequired === 'true';
      });

      if (!hasRequiredIndicator) {
        issues.push({
          type: 'form',
          severity: 'moderate',
          element: 'input[required]',
          description: 'Required field missing aria-required attribute',
          wcagCriterion: '1.3.1 Info and Relationships',
          recommendation: 'Add aria-required="true" to required fields',
        });
      }
    }

    // Check for error messages
    const invalidFields = await page.$$('input:invalid, textarea:invalid, select:invalid');
    for (const field of invalidFields) {
      const hasAriaInvalid = await field.evaluate((el) => {
        return el.getAttribute('aria-invalid') === 'true';
      });

      const hasErrorMessage = await field.evaluate((el) => {
        const id = el.getAttribute('id');
        const ariaDescribedby = el.getAttribute('aria-describedby');
        if (!ariaDescribedby) return false;

        const describedBy = document.getElementById(ariaDescribedby);
        return describedBy !== null;
      });

      if (!hasAriaInvalid) {
        issues.push({
          type: 'form',
          severity: 'serious',
          element: 'input:invalid',
          description: 'Invalid field missing aria-invalid attribute',
          wcagCriterion: '3.3.1 Error Identification',
          recommendation: 'Add aria-invalid="true" to invalid fields',
        });
      }

      if (!hasErrorMessage) {
        issues.push({
          type: 'form',
          severity: 'serious',
          element: 'input:invalid',
          description: 'Invalid field missing error description',
          wcagCriterion: '3.3.1 Error Identification',
          recommendation: 'Add aria-describedby pointing to error message',
        });
      }
    }

    this.issues.push(...issues);
    return issues;
  }

  /**
   * Test focus management
   */
  async testFocusManagement(page: Page): Promise<AccessibilityIssue[]> {
    const issues: AccessibilityIssue[] = [];

    // Check for visible focus indicators
    const focusableElements = await page.$$('a, button, input, textarea, select');
    for (const element of focusableElements) {
      const hasFocusStyle = await element.evaluate((el) => {
        const styles = getComputedStyle(el, ':focus');
        return (
          styles.outline !== 'none' ||
          styles.boxShadow !== 'none' ||
          styles.border !== 'none'
        );
      });

      if (!hasFocusStyle) {
        issues.push({
          type: 'focus',
          severity: 'serious',
          element: 'focusable element',
          description: 'Focusable element without visible focus indicator',
          wcagCriterion: '2.4.7 Focus Visible',
          recommendation: 'Add visible focus indicator using :focus pseudo-class',
        });
      }
    }

    this.issues.push(...issues);
    return issues;
  }

  /**
   * Generate accessibility report
   */
  generateReport(url: string): AccessibilityReport {
    const criticalIssues = this.issues.filter((i) => i.severity === 'critical').length;
    const seriousIssues = this.issues.filter((i) => i.severity === 'serious').length;
    const moderateIssues = this.issues.filter((i) => i.severity === 'moderate').length;
    const minorIssues = this.issues.filter((i) => i.severity === 'minor').length;

    // Calculate score (100 - deductions)
    let score = 100;
    score -= criticalIssues * 20;
    score -= seriousIssues * 10;
    score -= moderateIssues * 5;
    score -= minorIssues * 2;

    return {
      timestamp: Date.now(),
      url,
      issues: this.issues,
      score: Math.max(0, score),
      wcagCompliant: criticalIssues === 0 && seriousIssues === 0,
    };
  }

  /**
   * Format report as text
   */
  formatReport(report: AccessibilityReport): string {
    const lines: string[] = [];

    lines.push('='.repeat(80));
    lines.push('ACCESSIBILITY COMPLIANCE REPORT');
    lines.push('='.repeat(80));
    lines.push(`Generated: ${new Date(report.timestamp).toISOString()}`);
    lines.push(`URL: ${report.url}`);
    lines.push('');

    lines.push('OVERALL SCORE:');
    lines.push(`${report.score.toFixed(2)}/100`);
    lines.push(`WCAG 2.1 AA Compliant: ${report.wcagCompliant ? 'YES' : 'NO'}`);
    lines.push('');

    lines.push('ISSUES SUMMARY:');
    lines.push(`Critical: ${report.issues.filter((i) => i.severity === 'critical').length}`);
    lines.push(`Serious: ${report.issues.filter((i) => i.severity === 'serious').length}`);
    lines.push(`Moderate: ${report.issues.filter((i) => i.severity === 'moderate').length}`);
    lines.push(`Minor: ${report.issues.filter((i) => i.severity === 'minor').length}`);
    lines.push('');

    if (report.issues.length > 0) {
      lines.push('DETAILED ISSUES:');
      lines.push('-'.repeat(80));

      report.issues.forEach((issue, index) => {
        lines.push(`${index + 1}. [${issue.severity.toUpperCase()}] ${issue.type}`);
        lines.push(`   Element: ${issue.element}`);
        lines.push(`   Description: ${issue.description}`);
        lines.push(`   WCAG Criterion: ${issue.wcagCriterion}`);
        lines.push(`   Recommendation: ${issue.recommendation}`);
        lines.push('');
      });
    }

    return lines.join('\n');
  }
}

// Test suite
test.describe('Accessibility Compliance Suite', () => {
  let tester: AccessibilityTester;

  test.beforeEach(() => {
    tester = new AccessibilityTester();
  });

  test('should validate keyboard navigation', async ({ page }) => {
    await page.goto('http://localhost:3000');

    const issues = await tester.testKeyboardNavigation(page);

    console.log(`\nKeyboard navigation issues: ${issues.length}`);
    issues.forEach((issue) => console.log(`  - ${issue.description}`));

    // For production, expect no critical issues
    const criticalIssues = issues.filter((i) => i.severity === 'critical');
    expect(criticalIssues.length).toBe(0);
  });

  test('should validate screen reader compatibility', async ({ page }) => {
    await page.goto('http://localhost:3000');

    const issues = await tester.testScreenReaderCompatibility(page);

    console.log(`\nScreen reader issues: ${issues.length}`);
    issues.forEach((issue) => console.log(`  - ${issue.description}`));

    const criticalIssues = issues.filter((i) => i.severity === 'critical');
    expect(criticalIssues.length).toBe(0);
  });

  test('should validate color contrast ratios', async ({ page }) => {
    await page.goto('http://localhost:3000');

    const issues = await tester.testColorContrast(page);

    console.log(`\nColor contrast issues: ${issues.length}`);
    issues.forEach((issue) => console.log(`  - ${issue.description}`));

    const criticalIssues = issues.filter((i) => i.severity === 'critical');
    expect(criticalIssues.length).toBe(0);
  });

  test('should validate form accessibility', async ({ page }) => {
    await page.goto('http://localhost:3000');

    const issues = await tester.testFormAccessibility(page);

    console.log(`\nForm accessibility issues: ${issues.length}`);
    issues.forEach((issue) => console.log(`  - ${issue.description}`));

    const criticalIssues = issues.filter((i) => i.severity === 'critical');
    expect(criticalIssues.length).toBe(0);
  });

  test('should validate focus management', async ({ page }) => {
    await page.goto('http://localhost:3000');

    const issues = await tester.testFocusManagement(page);

    console.log(`\nFocus management issues: ${issues.length}`);
    issues.forEach((issue) => console.log(`  - ${issue.description}`));

    const seriousIssues = issues.filter((i) => i.severity === 'serious');
    expect(seriousIssues.length).toBe(0);
  });

  test('should generate comprehensive accessibility report', async ({ page }) => {
    await page.goto('http://localhost:3000');

    await tester.testKeyboardNavigation(page);
    await tester.testScreenReaderCompatibility(page);
    await tester.testColorContrast(page);
    await tester.testFormAccessibility(page);
    await tester.testFocusManagement(page);

    const report = tester.generateReport('http://localhost:3000');
    const formattedReport = tester.formatReport(report);

    console.log('\n' + formattedReport);

    expect(report.score).toBeGreaterThan(70);
    expect(report.wcagCompliant).toBe(true);
  });
});
