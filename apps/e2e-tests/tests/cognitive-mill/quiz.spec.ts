import { test, expect } from '@playwright/test';
import { CognitiveMillPage } from '../../pages/CognitiveMillPage';
import { loginAsTestUser } from '../../utils/test-helpers';
import { setupApiMocks } from '../../utils/api-mocks';

/**
 * Cognitive Mill - Quiz Tests
 *
 * Tests for quiz functionality including question navigation,
 * answer selection, scoring, and feedback
 */

test.describe('Cognitive Mill Quiz', () => {
  let cognitiveMillPage: CognitiveMillPage;

  test.beforeEach(async ({ page }) => {
    cognitiveMillPage = new CognitiveMillPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await cognitiveMillPage.goto();
  });

  test.describe('Quiz Start', () => {
    test('should start quiz from lesson @smoke', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);

      await cognitiveMillPage.startQuiz();

      await expect(cognitiveMillPage.quizContainer).toBeVisible();
    });

    test('should display quiz instructions @smoke', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);

      await cognitiveMillPage.startQuiz();

      await expect(page.locator('[data-testid="quiz-instructions"]')).toBeVisible();
      await expect(page.locator('[data-testid="question-count"]')).toBeVisible();
    });

    test('should allow starting quiz after completing lesson @regression', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);

      // Complete lesson sections
      for (let i = 0; i < 4; i++) {
        await cognitiveMillPage.nextSection();
      }

      // Quiz button should be enabled
      const isDisabled = await cognitiveMillPage.quizButton.isDisabled();
      expect(isDisabled).toBe(false);
    });
  });

  test.describe('Question Navigation', () => {
    test.beforeEach(async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);
      await cognitiveMillPage.startQuiz();
    });

    test('should display first question @smoke', async ({ page }) => {
      const question = await cognitiveMillPage.getQuizQuestion();

      expect(question.length).toBeGreaterThan(0);
    });

    test('should display answer options @smoke', async ({ page }) => {
      const options = await page.locator('[data-testid^="answer-option-"]').all();

      expect(options.length).toBeGreaterThan(1);
    });

    test('should navigate to next question after answering @regression', async ({ page }) => {
      // Answer first question
      await cognitiveMillPage.selectAnswer(0);
      await cognitiveMillPage.nextQuestion();

      // Should be on question 2
      await expect(page.locator('[data-testid="question-number"]')).toContainText('2');
    });

    test('should navigate to previous question @regression', async ({ page }) => {
      // Go to question 2
      await cognitiveMillPage.selectAnswer(0);
      await cognitiveMillPage.nextQuestion();

      // Go back
      await cognitiveMillPage.prevQuestion();

      // Should be on question 1
      await expect(page.locator('[data-testid="question-number"]')).toContainText('1');
    });

    test('should prevent next without answering @regression', async ({ page }) => {
      // Try to go next without answering
      const isDisabled = await cognitiveMillPage.quizNextButton.isDisabled();

      expect(isDisabled).toBe(true);
    });

    test('should show question progress @regression', async ({ page }) => {
      const progressText = await page.locator('[data-testid="quiz-progress"]').textContent();

      expect(progressText).toMatch(/\d+\/\d+/);
    });

    test('should allow changing answer before submitting @regression', async ({ page }) => {
      // Select first option
      await cognitiveMillPage.selectAnswer(0);

      // Change to second option
      await cognitiveMillPage.selectAnswer(1);

      // Verify selection changed
      const selectedOption = await page.locator('[data-selected="true"]').getAttribute(
        'data-answer-index'
      );

      expect(selectedOption).toBe('1');
    });
  });

  test.describe('Answer Selection', () => {
    test.beforeEach(async ({ page }) => {
      const lessons = await cognitiveMillPage.getLesons();
      await cognitiveMillPage.startLesson(lessons[0].id);
      await cognitiveMillPage.startQuiz();
    });

    test('should select single choice answer @smoke', async ({ page }) => {
      await cognitiveMillPage.selectAnswer(0);

      await expect(page.locator('[data-answer-index="0"]')).toHaveAttribute(
        'data-selected',
        'true'
      );
    });

    test('should select multiple choice answers @regression', async ({ page }) => {
      // Skip to multiple choice question if available
      await page.click('[data-testid="question-type-multiple"]');

      await cognitiveMillPage.selectAnswer(0);
      await cognitiveMillPage.selectAnswer(1);

      // Both should be selected
      await expect(page.locator('[data-answer-index="0"]')).toHaveAttribute(
        'data-selected',
        'true'
      );
      await expect(page.locator('[data-answer-index="1"]')).toHaveAttribute(
        'data-selected',
        'true'
      );
    });

    test('should deselect multiple choice answer @regression', async ({ page }) => {
      await page.click('[data-testid="question-type-multiple"]');

      await cognitiveMillPage.selectAnswer(0);
      await cognitiveMillPage.selectAnswer(0); // Deselect

      await expect(page.locator('[data-answer-index="0"]')).not.toHaveAttribute(
        'data-selected',
        'true'
      );
    });

    test('should provide immediate feedback for practice mode @regression', async ({ page }) => {
      // Enable practice mode
      await page.click('[data-testid="practice-mode-toggle"]');

      await cognitiveMillPage.selectAnswer(0);
      await cognitiveMillPage.nextQuestion();

      // Should show if answer was correct
      const feedback = await page.locator('[data-testid="answer-feedback"]').isVisible();

      expect(feedback).toBe(true);
    });
  });

  test.describe('Quiz Submission', () => {
    test.beforeEach(async ({ page }) => {
      const lessons = await cognitiveMillPage.getLesons();
      await cognitiveMillPage.startLesson(lessons[0].id);
      await cognitiveMillPage.startQuiz();
    });

    test('should submit quiz after all questions answered @smoke', async ({ page }) => {
      // Answer all questions
      for (let i = 0; i < 5; i++) {
        await cognitiveMillPage.selectAnswer(0);
        await cognitiveMillPage.nextQuestion();
      }

      // Submit
      await cognitiveMillPage.submitQuiz();

      await expect(cognitiveMillPage.quizResults).toBeVisible();
    });

    test('should display final score @smoke', async ({ page }) => {
      // Answer and submit
      for (let i = 0; i < 5; i++) {
        await cognitiveMillPage.selectAnswer(0);
        await cognitiveMillPage.nextQuestion();
      }
      await cognitiveMillPage.submitQuiz();

      const score = await cognitiveMillPage.getQuizScore();

      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
    });

    test('should show pass/fail status @smoke', async ({ page }) => {
      // Answer all correctly (assuming option 0 is correct)
      for (let i = 0; i < 5; i++) {
        await cognitiveMillPage.selectAnswer(0);
        await cognitiveMillPage.nextQuestion();
      }
      await cognitiveMillPage.submitQuiz();

      const passed = await cognitiveMillPage.isQuizPassed();

      expect(passed).toBe(true);
    });

    test('should show question review @regression', async ({ page }) => {
      // Complete quiz
      for (let i = 0; i < 5; i++) {
        await cognitiveMillPage.selectAnswer(0);
        await cognitiveMillPage.nextQuestion();
      }
      await cognitiveMillPage.submitQuiz();

      // Open review
      await page.click('[data-testid="review-answers-btn"]');

      await expect(page.locator('[data-testid="question-review"]')).toBeVisible();
    });

    test('should show correct answers in review @regression', async ({ page }) => {
      // Complete quiz
      for (let i = 0; i < 5; i++) {
        await cognitiveMillPage.selectAnswer(0);
        await cognitiveMillPage.nextQuestion();
      }
      await cognitiveMillPage.submitQuiz();

      await page.click('[data-testid="review-answers-btn"]');

      // Should show which answers were correct
      await expect(page.locator('[data-correct="true"]')).toBeVisible();
    });

    test('should show explanations for answers @regression', async ({ page }) => {
      // Complete quiz
      for (let i = 0; i < 5; i++) {
        await cognitiveMillPage.selectAnswer(0);
        await cognitiveMillPage.nextQuestion();
      }
      await cognitiveMillPage.submitQuiz();

      await page.click('[data-testid="review-answers-btn"]');

      // Should show explanations
      await expect(page.locator('[data-testid="answer-explanation"]')).toBeVisible();
    });
  });

  test.describe('Quiz Features', () => {
    test.beforeEach(async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);
      await cognitiveMillPage.startQuiz();
    });

    test('should show timer if time-limited @regression', async ({ page }) => {
      const hasTimer = await page.locator('[data-testid="quiz-timer"]').isVisible();

      if (hasTimer) {
        const timeText = await page.locator('[data-testid="quiz-timer"]').textContent();

        expect(timeText).toMatch(/\d+:\d{2}/);
      }
    });

    test('should flag questions for review @regression', async ({ page }) => {
      await page.click('[data-testid="flag-question-btn"]');

      await expect(page.locator('[data-flagged="true"]')).toBeVisible();
    });

    test('should show flagged questions summary @regression', async ({ page }) => {
      // Flag a question
      await page.click('[data-testid="flag-question-btn"]');
      await cognitiveMillPage.selectAnswer(0);
      await cognitiveMillPage.nextQuestion();

      // Check summary
      const flaggedCount = await page.locator('[data-testid="flagged-count"]').textContent();

      expect(flaggedCount).toContain('1');
    });

    test('should allow quiz restart after completion @regression', async ({ page }) => {
      // Complete quiz
      for (let i = 0; i < 5; i++) {
        await cognitiveMillPage.selectAnswer(0);
        await cognitiveMillPage.nextQuestion();
      }
      await cognitiveMillPage.submitQuiz();

      // Restart
      await page.click('[data-testid="restart-quiz-btn"]');

      await expect(cognitiveMillPage.quizContainer).toBeVisible();
      await expect(page.locator('[data-testid="question-number"]')).toContainText('1');
    });

    test('should save progress on exit @regression', async ({ page }) => {
      // Answer some questions
      await cognitiveMillPage.selectAnswer(0);
      await cognitiveMillPage.nextQuestion();
      await cognitiveMillPage.selectAnswer(0);

      // Exit quiz
      await page.click('[data-testid="exit-quiz-btn"]');
      await page.click('[data-testid="confirm-exit"]');

      // Resume quiz
      await cognitiveMillPage.startQuiz();

      // Should resume at question 3
      await expect(page.locator('[data-testid="question-number"]')).toContainText('3');
    });
  });

  test.describe('Scoring', () => {
    test('should calculate correct score @smoke', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);
      await cognitiveMillPage.startQuiz();

      // Answer all questions correctly
      for (let i = 0; i < 5; i++) {
        await cognitiveMillPage.selectAnswer(0);
        await cognitiveMillPage.nextQuestion();
      }
      await cognitiveMillPage.submitQuiz();

      const score = await cognitiveMillPage.getQuizScore();

      expect(score).toBe(100);
    });

    test('should calculate partial score @regression', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLesons();
      await cognitiveMillPage.startLesson(lessons[0].id);
      await cognitiveMillPage.startQuiz();

      // Answer some incorrectly
      await cognitiveMillPage.selectAnswer(0); // Correct
      await cognitiveMillPage.nextQuestion();
      await cognitiveMillPage.selectAnswer(1); // Incorrect
      await cognitiveMillPage.nextQuestion();
      await cognitiveMillPage.selectAnswer(0); // Correct
      await cognitiveMillPage.nextQuestion();
      await cognitiveMillPage.selectAnswer(0); // Correct
      await cognitiveMillPage.nextQuestion();
      await cognitiveMillPage.selectAnswer(0); // Correct

      await cognitiveMillPage.submitQuiz();

      const score = await cognitiveMillPage.getQuizScore();

      expect(score).toBe(80); // 4/5 correct
    });

    test('should show passing threshold @regression', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);
      await cognitiveMillPage.startQuiz();

      // Check passing threshold
      const thresholdText = await page.locator('[data-testid="passing-threshold"]').textContent();

      expect(thresholdText).toMatch(/\d+%/);
    });
  });

  test.describe('Accessibility', () => {
    test('should have accessible quiz controls @a11y', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);
      await cognitiveMillPage.startQuiz();

      // Check answer options have accessible labels
      const options = await page.locator('[data-testid^="answer-option-"]').all();

      for (const option of options.slice(0, 3)) {
        const ariaLabel = await option.getAttribute('aria-label');

        expect(ariaLabel).toBeTruthy();
      }
    });

    test('should support keyboard navigation @a11y', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);
      await cognitiveMillPage.startQuiz();

      // Navigate with keyboard
      await page.keyboard.press('Tab');
      await page.keyboard.press('Space');

      // Should select first option
      await expect(page.locator('[data-answer-index="0"]')).toHaveAttribute(
        'data-selected',
        'true'
      );
    });

    test('should announce screen reader updates @a11y', async ({ page }) => {
      const lessons = await cognitiveMillPage.getLessons();
      await cognitiveMillPage.startLesson(lessons[0].id);
      await cognitiveMillPage.startQuiz();

      // Answer question
      await cognitiveMillPage.selectAnswer(0);
      await cognitiveMillPage.nextQuestion();

      // Check for aria-live region
      const liveRegion = await page.locator('[aria-live]').count();

      expect(liveRegion).toBeGreaterThan(0);
    });
  });
});

test.describe('Cognitive Mill - Quiz Visual', () => {
  test('should match quiz interface screenshot @visual', async ({ page }) => {
    const cognitiveMillPage = new CognitiveMillPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await cognitiveMillPage.goto();

    const lessons = await cognitiveMillPage.getLessons();
    await cognitiveMillPage.startLesson(lessons[0].id);
    await cognitiveMillPage.startQuiz();

    await expect(page).toHaveScreenshot('quiz-interface.png', {
      maxDiffPixels: 500,
    });
  });

  test('should match quiz results screenshot @visual', async ({ page }) => {
    const cognitiveMillPage = new CognitiveMillPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await cognitiveMillPage.goto();

    const lessons = await cognitiveMillPage.getLessons();
    await cognitiveMillPage.startLesson(lessons[0].id);
    await cognitiveMillPage.startQuiz();

    // Complete quiz
    for (let i = 0; i < 5; i++) {
      await cognitiveMillPage.selectAnswer(0);
      await cognitiveMillPage.nextQuestion();
    }
    await cognitiveMillPage.submitQuiz();

    await expect(page).toHaveScreenshot('quiz-results.png', {
      maxDiffPixels: 500,
    });
  });
});
