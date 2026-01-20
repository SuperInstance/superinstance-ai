const { test, expect } = require('@playwright/test');

// Cloudflare AI Platform Comprehensive Testing Suite
test.describe('SuperInstance.ai Cloudflare AI Platform', () => {
  const baseUrl = 'https://superinstance-ai-complete-production.casey-digennaro.workers.dev';

  test.beforeEach(async ({ page }) => {
    // Set viewport size for responsive testing
    await page.setViewportSize({ width: 1280, height: 720 });
  });

  test('🌐 Web Interface Loading', async ({ page }) => {
    await page.goto(`${baseUrl}/test/web-interface.html`);

    // Check page loaded successfully
    await expect(page).toHaveTitle(/SuperInstance.ai/);

    // Check all major elements exist
    await expect(page.locator('h1')).toContainText('🤖 SuperInstance.ai');
    await expect(page.locator('.tabs')).toBeVisible();
    await expect(page.locator('.tab')).toHaveCount(4);
    await expect(page.locator('.feature-card')).toHaveCount(4);

    // Check navigation tabs
    const tabs = ['Game Dev', 'Image AI', 'Speech AI', 'AI Chat'];
    for (const tab of tabs) {
      await expect(page.locator(`.tab:has-text("${tab}")`)).toBeVisible();
    }
  });

  test('📱 Mobile Responsiveness', async ({ page }) => {
    const viewports = [
      { width: 320, height: 568 },   // iPhone 5/SE
      { width: 375, height: 667 },   // iPhone 6/7/8
      { width: 414, height: 736 },   // iPhone 6/7/8 Plus
      { width: 390, height: 844 },   // iPhone 12/13/14
      { width: 360, height: 640 },   // Android small
      { width: 360, height: 780 },   // Android medium
    ];

    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      await page.goto(`${baseUrl}/test/web-interface.html`);

      // Check responsive behavior
      await expect(page.locator('h1')).toBeVisible();
      await expect(page.locator('.container')).toBeVisible();

      // Check tabs are accessible on mobile
      await expect(page.locator('.tab')).toHaveCount(4);
    }
  });

  test('🎨 Image Generation Tab Functionality', async ({ page }) => {
    await page.goto(`${baseUrl}/test/web-interface.html`);
    await page.click('text=Image AI');

    // Check tab is active
    await expect(page.locator('.tab:has-text("Image AI")')).toHaveClass(/active/);

    // Check form elements
    await expect(page.locator('textarea#imagePrompt')).toBeVisible();
    await expect(page.locator('select#imageStyle')).toBeVisible();
    await expect(page.locator('button:has-text("🎨 Generate Image")')).toBeVisible();

    // Test image generation API
    const response = await page.request.post(`${baseUrl}/api/image-gen`, {
      data: {
        prompt: "futuristic robot warrior",
        style: "realistic"
      }
    });

    expect(response.status()).toBe(200);
    const responseBody = await response.json();
    expect(responseBody.success).toBe(true);
    expect(responseBody.imageUrl).toBeDefined();
    expect(responseBody.model).toBe("@cf/stabilityai/stable-diffusion-xl");
  });

  test('🎵 Speech Generation Tab Functionality', async ({ page }) => {
    await page.goto(`${baseUrl}/test/web-interface.html`);
    await page.click('text=Speech AI');

    // Check tab is active
    await expect(page.locator('.tab:has-text("Speech AI")')).toHaveClass(/active/);

    // Check form elements
    await expect(page.locator('textarea#ttsText')).toBeVisible();
    await expect(page.locator('select#ttsVoice')).toBeVisible();
    await expect(page.locator('button:has-text("🎵 Generate Speech")')).toBeVisible();

    // Test text-to-speech API
    const response = await page.request.post(`${baseUrl}/api/text-to-speech`, {
      data: {
        text: "Hello, welcome to SuperInstance AI!",
        voice: "nova"
      }
    });

    expect(response.status()).toBe(200);
    const responseBody = await response.json();
    expect(responseBody.success).toBe(true);
    expect(responseBody.audioUrl).toBeDefined();
    expect(responseBody.voice).toBe("nova");
  });

  test('🤖 AI Chat Tab Functionality', async ({ page }) => {
    await page.goto(`${baseUrl}/test/web-interface.html`);
    await page.click('text=AI Chat');

    // Check tab is active
    await expect(page.locator('.tab:has-text("AI Chat")')).toHaveClass(/active/);

    // Check form elements
    await expect(page.locator('textarea#chatMessage')).toBeVisible();
    await expect(page.locator('button:has-text("💬 Chat with AI")')).toBeVisible();

    // Test AI chat API
    const response = await page.request.post(`${baseUrl}/api/chat-ai`, {
      data: {
        message: "How do I create a platformer game?"
      }
    });

    expect(response.status()).toBe(200);
    const responseBody = await response.json();
    expect(responseBody.success).toBe(true);
    expect(responseBody.reply).toBeDefined();
    expect(responseBody.message).toBe("How do I create a platformer game?");
  });

  test('🎮 Game Development Tab Functionality', async ({ page }) => {
    await page.goto(`${baseUrl}/test/web-interface.html`);
    await page.click('text=Game Dev');

    // Check tab is active
    await expect(page.locator('.tab:has-text("Game Dev")')).toHaveClass(/active/);

    // Check form elements
    await expect(page.locator('textarea#gamePrompt')).toBeVisible();
    await expect(page.locator('button:has-text("🚀 Generate Game")')).toBeVisible();

    // Test game dev API
    const response = await page.request.post(`${baseUrl}/api/game-dev`, {
      data: {
        prompt: "Create a space shooter game"
      }
    });

    expect(response.status()).toBe(200);
    const responseBody = await response.json();
    expect(responseBody.success).toBe(true);
    expect(responseBody.gameAssets).toBeDefined();
    expect(responseBody.gameAssets.player).toBeDefined();
    expect(responseBody.gameAssets.level).toBeDefined();
  });

  test('⚡ Performance Testing', async ({ page }) => {
    await page.goto(`${baseUrl}/test/web-interface.html`);

    // Measure page load time
    const startTime = Date.now();
    await page.waitForLoadState('networkidle');
    const loadTime = Date.now() - startTime;
    console.log(`Page load time: ${loadTime}ms`);
    expect(loadTime).toBeLessThan(2000); // Should load in under 2 seconds

    // Test API response times
    const apiTests = [
      {
        name: 'Image Generation',
        url: `${baseUrl}/api/image-gen`,
        data: { prompt: "test", style: "realistic" }
      },
      {
        name: 'Text-to-Speech',
        url: `${baseUrl}/api/text-to-speech`,
        data: { text: "test", voice: "nova" }
      },
      {
        name: 'AI Chat',
        url: `${baseUrl}/api/chat-ai`,
        data: { message: "test" }
      },
      {
        name: 'Game Dev',
        url: `${baseUrl}/api/game-dev`,
        data: { prompt: "test" }
      }
    ];

    for (const apiTest of apiTests) {
      const apiStart = Date.now();
      const response = await page.request.post(apiTest.url, {
        data: apiTest.data
      });
      const apiTime = Date.now() - apiStart;

      console.log(`${apiTest.name} response time: ${apiTime}ms`);
      expect(apiTime).toBeLessThan(1000); // Should respond in under 1 second
      expect(response.status()).toBe(200);
    }
  });

  test('🔗 API Endpoints Health Check', async ({ page }) => {
    const endpoints = [
      { path: '/test/web-interface.html', type: 'html' },
      { path: '/api/image-gen', type: 'api' },
      { path: '/api/text-to-speech', type: 'api' },
      { path: '/api/chat-ai', type: 'api' },
      { path: '/api/game-dev', type: 'api' }
    ];

    for (const endpoint of endpoints) {
      const url = `${baseUrl}${endpoint.path}`;

      if (endpoint.type === 'html') {
        const response = await page.request.get(url);
        expect(response.status()).toBe(200);
        const contentType = response.headers()['content-type'];
        expect(contentType).toContain('text/html');
      } else {
        // Test API endpoints
        const response = await page.request.post(url, {
          data: { prompt: "test" }
        });
        expect(response.status()).toBe(200);
        const body = await response.json();
        expect(body.success).toBe(true);
      }
    }
  });

  test('🎯 Form Validation and Error Handling', async ({ page }) => {
    await page.goto(`${baseUrl}/test/web-interface.html`);

    // Test game dev form without required data
    await page.click('text=Game Dev');
    await page.locator('button:has-text("🚀 Generate Game")').click();

    // Test API with invalid data
    const response = await page.request.post(`${baseUrl}/api/game-dev`, {
      data: { invalid: "data" }
    });

    // Should handle errors gracefully
    expect(response.status()).toBe(500); // Internal server error for invalid data
  });

  test('🌐 Cross-Browser Compatibility', async ({ browser }) => {
    const browsers = ['chromium', 'firefox', 'webkit'];

    for (const browserName of browsers) {
      const context = await browser[browserName].newContext();
      const page = await context.newPage();

      await page.goto(`${baseUrl}/test/web-interface.html`);

      // Basic functionality tests across browsers
      await expect(page.locator('h1')).toContainText('SuperInstance.ai');
      await expect(page.locator('.tabs')).toBeVisible();

      await context.close();
    }
  });

  test('📋 Accessibility Testing', async ({ page }) => {
    await page.goto(`${baseUrl}/test/web-interface.html`);

    // Check for basic accessibility features
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('button')).toBeVisible();

    // Check tab order (basic check)
    const tabs = await page.locator('.tab').all();
    for (let i = 0; i < tabs.length; i++) {
      const tab = tabs[i];
      const isActive = await tab.getAttribute('class');
      if (i === 0) {
        expect(isActive).toContain('active');
      }
    }

    // Check that interactive elements are focusable
    await expect(page.locator('button')).toBeVisible();
    await expect(page.locator('textarea')).toBeVisible();
    await expect(page.locator('select')).toBeVisible();
  });

  test('🔄 Navigation and State Management', async ({ page }) => {
    await page.goto(`${baseUrl}/test/web-interface.html`);

    // Test tab navigation maintains state
    await page.fill('textarea#gamePrompt', 'Test prompt');
    await page.click('text=Image AI');
    await expect(page.locator('textarea#gamePrompt')).not.toBeVisible();

    // Navigate back to game dev
    await page.click('text=Game Dev');
    const gamePrompt = await page.inputValue('textarea#gamePrompt');
    expect(gamePrompt).toBe('Test prompt'); // Should maintain input value
  });

  test('🎨 UI Styling and Visual Design', async ({ page }) => {
    await page.goto(`${baseUrl}/test/web-interface.html`);

    // Check gradient backgrounds
    const headerBg = await page.locator('.header').evaluate(el => {
      return window.getComputedStyle(el).background;
    });
    expect(headerBg).toContain('linear-gradient');

    // Check button styles
    const button = await page.locator('.btn').first();
    const buttonBg = await button.evaluate(el => {
      return window.getComputedStyle(el).background;
    });
    expect(buttonBg).toContain('linear-gradient');

    // Check responsive design
    await page.setViewportSize({ width: 768, height: 1024 });
    await expect(page.locator('.container')).toBeVisible();
    await expect(page.locator('.tabs')).toBeVisible();
  });

  test('🔧 Server Headers and Security', async ({ page }) => {
    const response = await page.request.get(`${baseUrl}/test/web-interface.html`);
    const headers = response.headers();

    // Check security headers
    expect(headers['x-content-type-options']).toBeDefined();
    expect(headers['x-frame-options']).toBeDefined();

    // Check caching headers
    expect(headers['cache-control']).toBeDefined();

    // Check content type
    expect(headers['content-type']).toContain('text/html');
  });

  test('📊 API Response Format Validation', async ({ page }) => {
    const apiTests = [
      {
        name: 'Image Generation',
        url: `${baseUrl}/api/image-gen`,
        data: { prompt: "test image", style: "realistic" }
      },
      {
        name: 'Text-to-Speech',
        url: `${baseUrl}/api/text-to-speech`,
        data: { text: "hello", voice: "nova" }
      },
      {
        name: 'AI Chat',
        url: `${baseUrl}/api/chat-ai`,
        data: { message: "hello" }
      },
      {
        name: 'Game Development',
        url: `${baseUrl}/api/game-dev`,
        data: { prompt: "create a game" }
      }
    ];

    for (const test of apiTests) {
      const response = await page.request.post(test.url, {
        data: test.data
      });

      expect(response.status()).toBe(200);
      const body = await response.json();

      // Validate response structure
      expect(body).toHaveProperty('success');
      expect(body.success).toBe(true);
      expect(body).toHaveProperty('timestamp');

      // Validate specific properties based on endpoint
      switch (test.name) {
        case 'Image Generation':
          expect(body).toHaveProperty('imageUrl');
          expect(body).toHaveProperty('model');
          break;
        case 'Text-to-Speech':
          expect(body).toHaveProperty('audioUrl');
          expect(body).toHaveProperty('voice');
          break;
        case 'AI Chat':
          expect(body).toHaveProperty('reply');
          expect(body).toHaveProperty('message');
          break;
        case 'Game Development':
          expect(body).toHaveProperty('gameAssets');
          expect(body).toHaveProperty('cloudflareAI');
          break;
      }
    }
  });
});