import { Page, Locator, expect } from '@playwright/test';

/**
 * Cognitive Mill Page Object Model
 *
 * Encapsulates interactions with the Cognitive Mill learning interface
 */
export class CognitiveMillPage {
  readonly page: Page;

  // Locators
  readonly pageContainer: Locator;
  readonly navigation: Locator;

  // Lesson locators
  readonly lessonsList: Locator;
  readonly lessonCard: (lessonId: string) => Locator;
  readonly lessonTitle: Locator;
  readonly lessonDescription: Locator;
  readonly startLessonButton: Locator;
  readonly nextSectionButton: Locator;
  readonly prevSectionButton: Locator;
  readonly completeLessonButton: Locator;
  readonly lessonProgress: Locator;
  readonly lessonSection: (index: number) => Locator;

  // Visualization locators
  readonly tokenFlowButton: Locator;
  readonly tokenFlowCanvas: Locator;
  readonly tokenElements: Locator;
  readonly attentionHeatmapButton: Locator;
  readonly attentionHeatmap: Locator;
  readonly neuralNetworkView: Locator;
  readonly zoomInButton: Locator;
  readonly zoomOutButton: Locator;
  readonly resetViewButton: Locator;

  // Quiz locators
  readonly quizButton: Locator;
  readonly quizContainer: Locator;
  readonly quizQuestion: Locator;
  readonly quizOptions: Locator;
  readonly quizNextButton: Locator;
  readonly quizPreviousButton: Locator;
  readonly quizSubmitButton: Locator;
  readonly quizResults: Locator;
  readonly quizScore: Locator;
  readonly quizFeedback: Locator;

  // Progress locators
  readonly progressBar: Locator;
  readonly progressPercentage: Locator;
  readonly completedLessons: Locator;
  readonly currentLesson: Locator;
  readonly achievementsBadge: Locator;
  readonly completionBadge: Locator;

  // Navigation locators
  readonly homeButton: Locator;
  readonly myAgentsButton: Locator;
  readonly bazaarButton: Locator;
  readonly settingsButton: Locator;
  readonly profileButton: Locator;

  constructor(page: Page) {
    this.page = page;

    // Page containers
    this.pageContainer = page.locator('[data-testid="cognitive-mill-page"]');
    this.navigation = page.locator('[data-testid="cognitive-mill-nav"]');

    // Lesson elements
    this.lessonsList = page.locator('[data-testid="lessons-list"]');
    this.lessonCard = (lessonId: string) =>
      page.locator(`[data-testid="lesson-card-${lessonId}"]`);
    this.lessonTitle = page.locator('[data-testid="lesson-title"]');
    this.lessonDescription = page.locator('[data-testid="lesson-description"]');
    this.startLessonButton = page.locator('[data-testid="start-lesson-btn"]');
    this.nextSectionButton = page.locator('[data-testid="lesson-next-btn"]');
    this.prevSectionButton = page.locator('[data-testid="lesson-prev-btn"]');
    this.completeLessonButton = page.locator('[data-testid="complete-lesson-btn"]');
    this.lessonProgress = page.locator('[data-testid="lesson-progress"]');
    this.lessonSection = (index: number) =>
      page.locator(`[data-testid="lesson-section-${index}"]`);

    // Visualization elements
    this.tokenFlowButton = page.locator('[data-testid="token-flow-btn"]');
    this.tokenFlowCanvas = page.locator('[data-testid="token-flow-canvas"]');
    this.tokenElements = page.locator('.token');
    this.attentionHeatmapButton = page.locator('[data-testid="attention-heatmap-btn"]');
    this.attentionHeatmap = page.locator('[data-testid="attention-heatmap"]');
    this.neuralNetworkView = page.locator('[data-testid="neural-network-view"]');
    this.zoomInButton = page.locator('[data-testid="zoom-in-btn"]');
    this.zoomOutButton = page.locator('[data-testid="zoom-out-btn"]');
    this.resetViewButton = page.locator('[data-testid="reset-view-btn"]');

    // Quiz elements
    this.quizButton = page.locator('[data-testid="start-quiz-btn"]');
    this.quizContainer = page.locator('[data-testid="quiz-active"]');
    this.quizQuestion = page.locator('[data-testid="quiz-question"]');
    this.quizOptions = page.locator('[data-testid="quiz-options"]');
    this.quizNextButton = page.locator('[data-testid="quiz-next"]');
    this.quizPreviousButton = page.locator('[data-testid="quiz-prev"]');
    this.quizSubmitButton = page.locator('[data-testid="quiz-submit"]');
    this.quizResults = page.locator('[data-testid="quiz-results"]');
    this.quizScore = page.locator('[data-testid="quiz-score"]');
    this.quizFeedback = page.locator('[data-testid="quiz-feedback"]');

    // Progress elements
    this.progressBar = page.locator('[data-testid="progress-bar"]');
    this.progressPercentage = page.locator('[data-testid="progress-percentage"]');
    this.completedLessons = page.locator('[data-testid="completed-lessons"]');
    this.currentLesson = page.locator('[data-testid="current-lesson"]');
    this.achievementsBadge = page.locator('[data-testid="achievements-badge"]');
    this.completionBadge = page.locator('[data-testid="completion-badge"]');

    // Navigation elements
    this.homeButton = page.locator('[data-testid="nav-home"]');
    this.myAgentsButton = page.locator('[data-testid="nav-agents"]');
    this.bazaarButton = page.locator('[data-testid="nav-bazaar"]');
    this.settingsButton = page.locator('[data-testid="nav-settings"]');
    this.profileButton = page.locator('[data-testid="nav-profile"]');
  }

  // ============================================================================
  // Navigation
  // ============================================================================

  /**
   * Navigate to Cognitive Mill
   */
  async goto(): Promise<void> {
    await this.page.goto('/learn/cognitive-mill');
    await this.waitForPageLoad();
  }

  /**
   * Wait for page to load
   */
  async waitForPageLoad(): Promise<void> {
    await expect(this.pageContainer).toBeVisible({ timeout: 10000 });
  }

  // ============================================================================
  // Lessons
  // ============================================================================

  /**
   * Get list of available lessons
   */
  async getLessons(): Promise<Array<{ id: string; title: string; description: string }>> {
    const cards = await this.lessonsList.all();
    const lessons: Array<{ id: string; title: string; description: string }> = [];

    for (const card of cards) {
      const id = await card.getAttribute('data-lesson-id');
      const title = await card.locator('[data-testid="lesson-title"]').textContent();
      const description = await card
        .locator('[data-testid="lesson-description"]')
        .textContent();

      if (id && title && description) {
        lessons.push({ id, title, description });
      }
    }

    return lessons;
  }

  /**
   * Start a lesson by ID
   */
  async startLesson(lessonId: string): Promise<void> {
    await this.lessonCard(lessonId).click();
    await expect(this.lessonTitle).toBeVisible();
  }

  /**
   * Navigate to next lesson section
   */
  async nextSection(): Promise<void> {
    await this.nextSectionButton.click();
  }

  /**
   * Navigate to previous lesson section
   */
  async prevSection(): Promise<void> {
    await this.prevSectionButton.click();
  }

  /**
   * Complete current lesson
   */
  async completeLesson(): Promise<void> {
    await this.completeLessonButton.click();
    await expect(this.completionBadge).toBeVisible();
  }

  /**
   * Get current lesson progress
   */
  async getLessonProgress(): Promise<number> {
    const progressText = await this.lessonProgress.textContent();
    const match = progressText?.match(/(\d+)%/);
    return match ? parseInt(match[1], 10) : 0;
  }

  /**
   * Get current section index
   */
  async getCurrentSectionIndex(): Promise<number> {
    for (let i = 0; i < 20; i++) {
      const section = this.lessonSection(i);
      if (await section.isVisible()) {
        const isActive = await section.getAttribute('data-active');
        if (isActive === 'true') {
          return i;
        }
      }
    }
    return -1;
  }

  // ============================================================================
  // Visualization
  // ============================================================================

  /**
   * Open token flow visualization
   */
  async openTokenFlow(): Promise<void> {
    await this.tokenFlowButton.click();
    await expect(this.tokenFlowCanvas).toBeVisible();
  }

  /**
   * Get token count in visualization
   */
  async getTokenCount(): Promise<number> {
    return await this.tokenElements.count();
  }

  /**
   * Zoom in on visualization
   */
  async zoomIn(): Promise<void> {
    await this.zoomInButton.click();
  }

  /**
   * Zoom out on visualization
   */
  async zoomOut(): Promise<void> {
    await this.zoomOutButton.click();
  }

  /**
   * Reset visualization view
   */
  async resetView(): Promise<void> {
    await this.resetViewButton.click();
  }

  /**
   * Open attention heatmap
   */
  async openAttentionHeatmap(): Promise<void> {
    await this.attentionHeatmapButton.click();
    await expect(this.attentionHeatmap).toBeVisible();
  }

  /**
   * Get heatmap layer count
   */
  async getHeatmapLayerCount(): Promise<number> {
    return await this.page.locator('.heatmap-layer').count();
  }

  /**
   * Open neural network view
   */
  async openNeuralNetworkView(): Promise<void> {
    await this.page.click('[data-testid="neural-network-btn"]');
    await expect(this.neuralNetworkView).toBeVisible();
  }

  // ============================================================================
  // Quiz
  // ============================================================================

  /**
   * Start quiz for current lesson
   */
  async startQuiz(): Promise<void> {
    await this.quizButton.click();
    await expect(this.quizContainer).toBeVisible();
  }

  /**
   * Get current quiz question
   */
  async getQuizQuestion(): Promise<string> {
    return (await this.quizQuestion.textContent()) || '';
  }

  /**
   * Select quiz answer by index
   */
  async selectAnswer(answerIndex: number): Promise<void> {
    await this.page.click(`[data-testid="answer-option-${answerIndex}"]`);
  }

  /**
   * Go to next quiz question
   */
  async nextQuestion(): Promise<void> {
    await this.quizNextButton.click();
  }

  /**
   * Go to previous quiz question
   */
  async prevQuestion(): Promise<void> {
    await this.quizPreviousButton.click();
  }

  /**
   * Submit quiz
   */
  async submitQuiz(): Promise<void> {
    await this.quizSubmitButton.click();
    await expect(this.quizResults).toBeVisible();
  }

  /**
   * Get quiz score
   */
  async getQuizScore(): Promise<number> {
    const scoreText = await this.quizScore.textContent();
    const match = scoreText?.match(/(\d+)/);
    return match ? parseInt(match[1], 10) : 0;
  }

  /**
   * Check if quiz was passed
   */
  async isQuizPassed(): Promise<boolean> {
    const feedback = await this.quizFeedback.textContent();
    return feedback?.toLowerCase().includes('passed') || false;
  }

  // ============================================================================
  // Progress
  // ============================================================================

  /**
   * Get overall progress percentage
   */
  async getProgressPercentage(): Promise<number> {
    const text = await this.progressPercentage.textContent();
    const match = text?.match(/(\d+)%/);
    return match ? parseInt(match[1], 10) : 0;
  }

  /**
   * Get completed lessons count
   */
  async getCompletedLessonsCount(): Promise<number> {
    const text = await this.completedLessons.textContent();
    const match = text?.match(/(\d+)/);
    return match ? parseInt(match[1], 10) : 0;
  }

  /**
   * Check if completion badge is visible
   */
  async isCompletionBadgeVisible(): Promise<boolean> {
    return await this.completionBadge.isVisible().catch(() => false);
  }

  // ============================================================================
  // Navigation
  // ============================================================================

  /**
   * Navigate to Agents
   */
  async goToAgents(): Promise<void> {
    await this.myAgentsButton.click();
  }

  /**
   * Navigate to Bazaar
   */
  async goToBazaar(): Promise<void> {
    await this.bazaarButton.click();
  }

  /**
   * Navigate to Settings
   */
  async goToSettings(): Promise<void> {
    await this.settingsButton.click();
  }

  /**
   * Open profile menu
   */
  async openProfile(): Promise<void> {
    await this.profileButton.click();
  }

  // ============================================================================
  // Assertions
  // ============================================================================

  /**
   * Assert page is loaded
   */
  async assertPageLoaded(): Promise<void> {
    await expect(this.pageContainer).toBeVisible();
  }

  /**
   * Assert lesson is completed
   */
  async assertLessonCompleted(lessonId: string): Promise<void> {
    await expect(this.lessonCard(lessonId)).toContainAttribute('data-completed', 'true');
  }

  /**
   * Assert quiz score
   */
  async assertQuizScore(expectedScore: number): Promise<void> {
    await expect(this.quizScore).toContainText(expectedScore.toString());
  }
}
