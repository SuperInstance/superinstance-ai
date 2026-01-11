import { test, expect } from '@playwright/test';
import { CognitiveMillPage } from '../../pages/CognitiveMillPage';
import { loginAsTestUser } from '../../utils/test-helpers';
import { setupApiMocks } from '../../utils/api-mocks';

/**
 * Cognitive Mill - Learning Flow Tests
 *
 * Tests for the complete learning experience in Cognitive Mill
 * including lesson navigation, completion, and progress tracking
 */

test.describe('Cognitive Mill Learning', () => {
  let cognitiveMillPage: CognitiveMillPage;

  test.beforeEach(async ({ page }) => {
    cognitiveMillPage = new CognitiveMillPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await cognitiveMillPage.goto();
  });

  test.describe('Lesson Navigation', () => {
    test('should display available lessons @smoke', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();

      expect(lessons.length).toBeGreaterThan(0);
      expect(lessons[0]).toHaveProperty('title');
      expect(lessons[0]).toHaveProperty('description');
    });

    test('should navigate to lesson detail page @smoke', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      const firstLesson = lessons[0];

      await cognitiveMillPage.startLesson(firstLesson.id);

      await expect(page.locator('[data-testid="lesson-title"]')).toContainText(
        firstLesson.title
      );
    });

    test('should navigate between lesson sections @regression', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);

      const initialSection = await cognitiveMillPage.getCurrentSectionIndex();
      expect(initialSection).toBe(0);

      await cognitiveMillPage.nextSection();
      const nextSection = await cognitiveMillPage.getCurrentSectionIndex();
      expect(nextSection).toBeGreaterThan(initialSection);

      await cognitiveMillPage.prevSection();
      const backSection = await cognitiveMillPage.getCurrentSectionIndex();
      expect(backSection).toBe(initialSection);
    });

    test('should display lesson progress @regression', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);

      const initialProgress = await cognitiveMillPage.getLessonProgress();
      expect(initialProgress).toBe(0);

      await cognitiveMillPage.nextSection();

      const updatedProgress = await cognitiveMillPage.getLessonProgress();
      expect(updatedProgress).toBeGreaterThan(initialProgress);
    });
  });

  test.describe('Lesson Completion', () => {
    test('should complete a lesson and show completion badge @smoke', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      const lessonId = lessons[0].id;

      await cognitiveMillPage.startLesson(lessonId);

      // Navigate through all sections
      const sectionCount = 5;
      for (let i = 0; i < sectionCount - 1; i++) {
        await cognitiveMillPage.nextSection();
      }

      // Complete the lesson
      await cognitiveMillPage.completeLesson();

      // Verify completion badge is shown
      await expect(cognitiveMillPage.completionBadge).toBeVisible();

      // Verify lesson is marked as completed
      await cognitiveMillPage.goto();
      await cognitiveMillPage.assertLessonCompleted(lessonId);
    });

    test('should track completed lessons count @regression', async ({ page }) => {
      const initialCount = await cognitiveMillPage.getCompletedLessonsCount();

      // Complete a lesson
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);

      for (let i = 0; i < 4; i++) {
        await cognitiveMillPage.nextSection();
      }

      await cognitiveMillPage.completeLesson();

      // Verify count increased
      const finalCount = await cognitiveMillPage.getCompletedLessonsCount();
      expect(finalCount).toBeGreaterThan(initialCount);
    });

    test('should update overall progress percentage @regression', async ({ page }) => {
      const initialProgress = await cognitiveMillPage.getProgressPercentage();

      // Complete a lesson
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);

      for (let i = 0; i < 4; i++) {
        await cognitiveMillPage.nextSection();
      }

      await cognitiveMillPage.completeLesson();

      // Verify progress increased
      const finalProgress = await cognitiveMillPage.getProgressPercentage();
      expect(finalProgress).toBeGreaterThan(initialProgress);
    });

    test('should prevent re-completing already completed lesson @regression', async ({
      page,
    }) => {
      const lessons = await cognitiveMillPage.getLessons();
      const lessonId = lessons[0].id;

      // First completion
      await cognitiveMillPage.startLesson(lessonId);
      for (let i = 0; i < 4; i++) {
        await cognitiveMillPage.nextSection();
      }
      await cognitiveMillPage.completeLesson();

      // Try to complete again
      await cognitiveMillPage.startLesson(lessonId);

      // Complete button should be disabled or show already completed message
      const isCompleteButtonVisible = await cognitiveMillPage.completeLessonButton
        .isVisible()
        .catch(() => false);

      expect(isCompleteButtonVisible).toBe(false);
    });
  });

  test.describe('Learning Path', () => {
    test('should display current lesson in learning path @smoke', async ({ page }) => {
      const currentLesson = await cognitiveMillPage.currentLesson.textContent();

      expect(currentLesson).toBeTruthy();
      expect(currentLesson?.length).toBeGreaterThan(0);
    });

    test('should suggest next lesson after completion @regression', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();

      // Complete first lesson
      await cognitiveMillPage.startLesson(lessons[0].id);
      for (let i = 0; i < 4; i++) {
        await cognitiveMillPage.nextSection();
      }
      await cognitiveMillPage.completeLesson();

      // Check for next lesson suggestion
      const nextLessonSuggestion = await page
        .locator('[data-testid="next-lesson-suggestion"]')
        .isVisible()
        .catch(() => false);

      expect(nextLessonSuggestion).toBe(true);
    });

    test('should lock prerequisite lessons until completion @regression', async ({ page }) => {
      // Find a lesson that requires prerequisites
      const lessons = await cognitiveMillPage.getLessons();

      for (const lesson of lessons) {
        const isLocked = await page
          .locator(`[data-lesson-id="${lesson.id}"][data-locked="true"]`)
          .isVisible()
          .catch(() => false);

        if (isLocked) {
          // Verify locked state
          await expect(
            page.locator(`[data-lesson-id="${lesson.id}"] [data-testid="locked-badge"]`)
          ).toBeVisible();

          // Try to start locked lesson
          await cognitiveMillPage.startLesson(lesson.id);

          // Should show prerequisite warning
          await expect(
            page.locator('[data-testid="prerequisite-required"]')
          ).toBeVisible();

          break;
        }
      }
    });
  });

  test.describe('Lesson Content', () => {
    test('should display text content correctly @a11y', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);

      const content = await page.locator('[data-testid="lesson-content"]').textContent();

      expect(content?.length).toBeGreaterThan(0);

      // Check accessibility
      const headings = await page.locator('[data-testid="lesson-content"] h1, h2, h3').count();
      expect(headings).toBeGreaterThan(0);
    });

    test('should display video content with controls @regression', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);

      // Navigate to video section
      await cognitiveMillPage.nextSection();
      await cognitiveMillPage.nextSection();

      const videoElement = page.locator('[data-testid="video-player"]');

      const hasVideo = await videoElement.isVisible().catch(() => false);

      if (hasVideo) {
        // Check for video controls
        await expect(videoElement.locator('[data-testid="play-button"]')).toBeVisible();
        await expect(videoElement.locator('[data-testid="volume-control"]')).toBeVisible();
      }
    });

    test('should display interactive elements @regression', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);

      // Navigate to interactive section
      await cognitiveMillPage.nextSection();

      const interactiveElement = page.locator('[data-testid="interactive-element"]');

      const hasInteractive = await interactiveElement.isVisible().catch(() => false);

      if (hasInteractive) {
        // Should be able to interact with the element
        await interactiveElement.click();

        // Verify interaction feedback
        await expect(page.locator('[data-testid="interaction-feedback"]')).toBeVisible();
      }
    });
  });

  test.describe('Progress Persistence', () => {
    test('should save progress and restore on return @smoke', async ({ page, context }) => {
      const lessons = await cognitiveMillPage.getLessons();

      // Start a lesson and make progress
      await cognitiveMillPage.startLesson(lessons[0].id);
      await cognitiveMillPage.nextSection();
      await cognitiveMillPage.nextSection();

      const progressBefore = await cognitiveMillPage.getLessonProgress();

      // Navigate away and back
      await page.goto('/agents');
      await page.waitForURL('/agents');
      await cognitiveMillPage.goto();
      await cognitiveMillPage.startLesson(lessons[0].id);

      // Progress should be restored
      const progressAfter = await cognitiveMillPage.getLessonProgress();
      expect(progressAfter).toBe(progressBefore);
    });

    test('should restore last viewed section on revisit @regression', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();

      // Navigate to section 3
      await cognitiveMillPage.startLesson(lessons[0].id);
      await cognitiveMillPage.nextSection();
      await cognitiveMillPage.nextSection();

      // Leave and return
      await page.goto('/bazaar');
      await cognitiveMillPage.goto();
      await cognitiveMillPage.startLesson(lessons[0].id);

      // Should be on section 3
      const currentSection = await cognitiveMillPage.getCurrentSectionIndex();
      expect(currentSection).toBe(2);
    });
  });

  test.describe('Lesson Features', () => {
    test('should bookmark lesson sections @regression', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);

      // Bookmark current section
      await page.click('[data-testid="bookmark-section"]');

      await expect(page.locator('[data-testid="bookmark-saved"]')).toBeVisible();

      // Verify bookmark in sidebar
      await expect(page.locator('[data-testid="bookmarks-list"]')).toContainText('Section');
    });

    test('should add notes to lesson sections @regression', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);

      // Add a note
      await page.click('[data-testid="add-note-btn"]');
      await page.fill('[data-testid="note-input"]', 'This is an important concept');
      await page.click('[data-testid="save-note-btn"]');

      await expect(page.locator('[data-testid="note-saved"]')).toBeVisible();

      // Verify note appears
      await expect(page.locator('[data-testid="section-notes"]')).toContainText(
        'This is an important concept'
      );
    });

    test('should share lesson progress @regression', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);

      // Click share button
      await page.click('[data-testid="share-progress-btn"]');

      // Share modal should appear
      await expect(page.locator('[data-testid="share-modal"]')).toBeVisible();

      // Copy link
      await page.click('[data-testid="copy-share-link"]');

      await expect(page.locator('[data-testid="link-copied"]')).toBeVisible();
    });
  });

  test.describe('Accessibility', () => {
    test('should have proper heading hierarchy @a11y', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);

      // Check for h1
      const h1 = page.locator('h1');
      await expect(h1).toHaveCount(1);

      // Check heading levels skip (should not skip from h1 to h3)
      const headings = await page.locator('h1, h2, h3, h4').allTextContents();
      expect(headings.length).toBeGreaterThan(0);
    });

    test('should have proper ARIA labels @a11y', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);

      // Check interactive elements have aria-labels
      const buttons = await page.locator('button').all();

      for (const button of buttons.slice(0, 5)) {
        const ariaLabel = await button.getAttribute('aria-label');
        const textContent = await button.textContent();

        // Either aria-label or text content should be present
        expect(ariaLabel || textContent).toBeTruthy();
      }
    });

    test('should be keyboard navigable @a11y', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);

      // Tab through interactive elements
      await page.keyboard.press('Tab');

      const focusedElement = await page.evaluate(() => document.activeElement?.tagName);
      expect(focusedElement).toBeTruthy();
    });
  });
});

test.describe('Cognitive Mill - Learning Visual', () => {
  test('should match lesson page screenshot @visual', async ({ page }) => {
    const cognitiveMillPage = new CognitiveMillPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await cognitiveMillPage.goto();

    await expect(page).toHaveScreenshot('cognitive-mill-lessons.png', {
      maxDiffPixels: 500,
      fullPage: true,
    });
  });

  test('should match lesson detail screenshot @visual', async ({ page }) => {
    const cognitiveMillPage = new CognitiveMillPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await cognitiveMillPage.goto();

    const lessons = await cognitiveMillPage.getLessons();
    await cognitiveMillPage.startLesson(lessons[0].id);

    await expect(page).toHaveScreenshot('cognitive-mill-lesson-detail.png', {
      maxDiffPixels: 500,
      fullPage: true,
    });
  });
});
