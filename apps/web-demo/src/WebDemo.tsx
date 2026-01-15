/**
 * SuperInstance.AI Web Demo
 *
 * Interactive WebGL-based demo showcasing the magic of in-game vibe-coding
 * without requiring signup or installation.
 *
 * Architecture:
 * - WebGL Godot bridge for real-time rendering
 * - Simplified STT interface for voice commands
 * - Pre-loaded asset library for instant responses
 * - Social sharing integration
 *
 * Created by: Agent Alpha - UX Architect
 * Date: 2026-01-14
 * Status: Phase 3 Implementation
 */

import React, { useState, useEffect, useRef } from 'react';
import { VoiceCommandProcessor } from './voice/VoiceCommandProcessor';
import { AssetGenerationCache } from './cache/AssetGenerationCache';
import { WebGLGodotBridge } from './godot/WebGLGodotBridge';
import { CelebrationSystem } from './effects/CelebrationSystem';
import { SocialSharingHook } from './social/SocialSharingHook';

interface DemoState {
  currentScene: 'forest' | 'castle' | 'space' | 'underwater';
  voiceCommand: string;
  isProcessing: boolean;
  commandHistory: Array<{
    command: string;
    timestamp: number;
    result: 'success' | 'partial' | 'error';
  }>;
  assetsLoaded: number;
  totalAssets: number;
  userProgress: {
    voiceCommands: number;
    creations: number;
    discoveries: number;
  };
}

interface DemoConfiguration {
  firstInteraction: number; // Target: <3s
  voiceResponse: number;   // Target: <500ms
  assetGeneration: number; // Target: <2s
  maxConcurrentAssets: number;
  supportedScenes: string[];
}

export class WebDemo {
  private state: DemoState;
  private config: DemoConfiguration;
  private voiceProcessor: VoiceCommandProcessor;
  private assetCache: AssetGenerationCache;
  private godotBridge: WebGLGodotBridge;
  private celebrationSystem: CelebrationSystem;
  private socialSharing: SocialSharingHook;

  constructor() {
    this.state = {
      currentScene: 'forest',
      voiceCommand: '',
      isProcessing: false,
      commandHistory: [],
      assetsLoaded: 0,
      totalAssets: 100,
      userProgress: {
        voiceCommands: 0,
        creations: 0,
        discoveries: 0
      }
    };

    this.config = {
      firstInteraction: 3000, // 3 seconds
      voiceResponse: 500,   // 500ms
      assetGeneration: 2000, // 2 seconds
      maxConcurrentAssets: 10,
      supportedScenes: ['forest', 'castle', 'space', 'underwater']
    };

    this.initializeComponents();
  }

  /**
   * Initialize all demo components
   */
  private async initializeComponents(): Promise<void> {
    try {
      // Initialize WebGL Godot bridge
      this.godotBridge = new WebGLGodotBridge({
        canvasId: 'demo-canvas',
        scene: this.state.currentScene,
        autoLoad: true
      });

      // Initialize voice command processor
      this.voiceProcessor = new VoiceCommandProcessor({
        language: 'en-US',
        continuous: false,
        interimResults: true,
        maxAlternatives: 3
      });

      // Initialize asset generation cache
      this.assetCache = new AssetGenerationCache({
        preload: [
          'forest-trees',
          'forest-rocks',
          'forest-animals',
          'castle-walls',
          'castle-towers',
          'castle-characters'
        ],
        maxConcurrent: this.config.maxConcurrentAssets
      });

      // Initialize celebration system
      this.celebrationSystem = new CelebrationSystem({
        canvas: document.getElementById('demo-canvas') as HTMLCanvasElement
      });

      // Initialize social sharing
      this.socialSharing = new SocialSharingHook({
        platforms: ['twitter', 'discord', 'reddit'],
        tracking: true
      });

      // Setup event listeners
      this.setupEventListeners();

      // Pre-load assets
      await this.preloadAssets();

      // Start demo
      await this.startDemo();

    } catch (error) {
      console.error('Failed to initialize web demo:', error);
      this.handleError(error);
    }
  }

  /**
   * Setup event listeners for demo interactions
   */
  private setupEventListeners(): void {
    // Voice command button
    const voiceButton = document.getElementById('voice-button');
    voiceButton?.addEventListener('click', () => this.toggleVoiceListening());

    // Scene selection buttons
    this.config.supportedScenes.forEach(scene => {
      const button = document.getElementById(`scene-${scene}`);
      button?.addEventListener('click', () => this.switchScene(scene));
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (event) => {
      if (event.code === 'Space') {
        event.preventDefault();
        this.toggleVoiceListening();
      }
    });

    // Visibility change - pause/resume demo
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.pauseDemo();
      } else {
        this.resumeDemo();
      }
    });
  }

  /**
   * Pre-load demo assets
   */
  private async preloadAssets(): Promise<void> {
    const startTime = performance.now();

    try {
      const preloadPromises = this.config.supportedScenes.map(scene =>
        this.assetCache.preloadScene(scene)
      );

      await Promise.all(preloadPromises);

      this.state.assetsLoaded = this.config.supportedScenes.length * 20;

      const preloadTime = performance.now() - startTime;
      console.log(`Assets preloaded in ${preloadTime.toFixed(0)}ms`);

      // Show progress to user
      this.showProgress(`Loaded ${this.state.assetsLoaded}/${this.state.totalAssets} assets`);

    } catch (error) {
      console.warn('Asset preloading failed:', error);
      // Continue with partial assets
    }
  }

  /**
   * Start the demo experience
   */
  private async startDemo(): Promise<void> {
    console.log('🎬 Starting SuperInstance.AI Web Demo');

    // Show welcome message
    this.showWelcome();

    // Start voice processor
    await this.voiceProcessor.start();

    // Start celebration system
    this.celebrationSystem.start();

    // Track first interaction
    this.trackFirstInteraction();
  }

  /**
   * Show welcome message to user
   */
  private showWelcome(): void {
    const welcomeMessage = document.getElementById('welcome-message');
    if (welcomeMessage) {
      welcomeMessage.innerHTML = `
        <h1>Welcome to SuperInstance.AI! ✨</h1>
        <p>Speak your vision and watch it come to life.</p>
        <p>Try: "Add some trees to the forest" or "Build a castle"</p>
      `;

      // Animate welcome
      welcomeMessage.style.opacity = '0';
      setTimeout(() => {
        welcomeMessage.style.transition = 'opacity 1s';
        welcomeMessage.style.opacity = '1';
      }, 100);
    }
  }

  /**
   * Toggle voice listening mode
   */
  private async toggleVoiceListening(): Promise<void> {
    const voiceButton = document.getElementById('voice-button');

    if (this.voiceProcessor.isListening()) {
      // Stop listening
      await this.voiceProcessor.stop();
      voiceButton?.classList.remove('listening');
      this.state.isProcessing = false;
    } else {
      // Start listening
      voiceButton?.classList.add('listening');
      this.state.isProcessing = true;

      // Process voice command
      await this.processVoiceCommand();
    }
  }

  /**
   * Process voice command and execute in demo
   */
  private async processVoiceCommand(): Promise<void> {
    const startTime = performance.now();

    try {
      // Get voice command
      const command = await this.voiceProcessor.getCommand();

      // Add to history
      this.addToHistory(command, 'partial');

      // Process command
      await this.executeCommand(command);

      // Record success
      this.addToHistory(command, 'success');
      this.state.userProgress.voiceCommands++;

      // Calculate response time
      const responseTime = performance.now() - startTime;
      console.log(`Voice command processed in ${responseTime.toFixed(0)}ms`);

      // Check if response time target met
      if (responseTime > this.config.voiceResponse) {
        console.warn(`Voice response time exceeded target: ${responseTime}ms > ${this.config.voiceResponse}ms`);
      }

    } catch (error) {
      this.addToHistory('error', 'error');
      console.error('Voice command processing failed:', error);
    } finally {
      this.state.isProcessing = false;
    }
  }

  /**
   * Execute user command in the demo
   */
  private async executeCommand(command: string): Promise<void> {
    const normalizedCommand = command.toLowerCase();

    console.log(`🎤 Executing command: "${command}"`);

    // Show processing feedback
    this.showProcessing();

    // Command parsing and execution
    if (normalizedCommand.includes('tree') || normalizedCommand.includes('forest')) {
      await this.addTrees();
    } else if (normalizedCommand.includes('castle') || normalizedCommand.includes('build')) {
      await this.buildCastle();
    } else if (normalizedCommand.includes('animal') || normalizedCommand.includes('creature')) {
      await this.addAnimals();
    } else if (normalizedCommand.includes('clear') || normalizedCommand.includes('reset')) {
      await this.clearScene();
    } else {
      // Default response - add something magical
      await this.addMagicalElement();
    }

    // Trigger celebration
    this.celebrateSuccess();

    // Update user progress
    this.state.userProgress.creations++;

    // Show result feedback
    this.showResult(`Created something amazing! ✨`);

    // Check for achievements
    this.checkAchievements();
  }

  /**
   * Add trees to the scene
   */
  private async addTrees(): Promise<void> {
    const treeCount = Math.floor(Math.random() * 5) + 3; // 3-7 trees

    for (let i = 0; i < treeCount; i++) {
      const treeAsset = await this.assetCache.getAsset('forest-trees');
      if (treeAsset) {
        const position = this.getRandomPosition();
        await this.godotBridge.addAsset('tree', treeAsset, position);

        // Small delay between additions for effect
        await this.delay(200);
      }
    }

    console.log(`🌳 Added ${treeCount} trees to the scene`);
  }

  /**
   * Build a castle
   */
  private async buildCastle(): Promise<void> {
    const castleParts = ['walls', 'towers', 'characters'];

    for (const part of castleParts) {
      const asset = await this.assetCache.getAsset(`castle-${part}`);
      if (asset) {
        const position = this.getCastlePosition(part);
        await this.godotBridge.addAsset(`castle-${part}`, asset, position);
        await this.delay(500); // Longer delay for castle parts
      }
    }

    console.log(`🏰 Built a magnificent castle`);
  }

  /**
   * Add animals to the scene
   */
  private async addAnimals(): Promise<void> {
    const animalCount = Math.floor(Math.random() * 3) + 2; // 2-4 animals

    for (let i = 0; i < animalCount; i++) {
      const animalAsset = await this.assetCache.getAsset('forest-animals');
      if (animalAsset) {
        const position = this.getRandomPosition();
        await this.godotBridge.addAsset(`animal-${i}`, animalAsset, position);
        await this.delay(300);
      }
    }

    console.log(`🐾 Added ${animalCount} animals to the forest`);
  }

  /**
   * Clear the current scene
   */
  private async clearScene(): Promise<void> {
    await this.godotBridge.clearScene();
    this.showResult('Scene cleared. Ready for new creations! 🧹');
  }

  /**
   * Add a magical element (default response)
   */
  private async addMagicalElement(): Promise<void> {
    const magicalElements = [
      'sparkling-particles',
      'floating-islands',
      'rainbow-bridge',
      'magical-portal'
    ];

    const element = magicalElements[Math.floor(Math.random() * magicalElements.length)];

    try {
      const asset = await this.assetCache.getAsset(element);
      if (asset) {
        const position = this.getRandomPosition();
        await this.godotBridge.addAsset(element, asset, position);
        console.log(`✨ Added magical ${element} to the scene`);
      }
    } catch (error) {
      console.warn('Could not add magical element:', error);
      // Fallback to adding trees
      await this.addTrees();
    }
  }

  /**
   * Switch demo scene
   */
  private async switchScene(scene: string): Promise<void> {
    if (!this.config.supportedScenes.includes(scene)) {
      console.warn(`Scene ${scene} not supported`);
      return;
    }

    // Save current scene state
    await this.godotBridge.saveCurrentState();

    // Switch scene
    this.state.currentScene = scene as DemoState['currentScene'];
    await this.godotBridge.switchScene(scene);

    // Show scene change feedback
    this.showResult(`Welcome to the ${scene}! 🌟`);

    // Track discovery
    this.state.userProgress.discoveries++;

    console.log(`🎭 Switched to scene: ${scene}`);
  }

  /**
   * Trigger success celebration
   */
  private celebrateSuccess(): void {
    // Trigger visual effects
    this.celebrationSystem.celebrate('success');

    // Play sound effect
    this.playSoundEffect('success');

    // Show achievement if earned
    if (this.state.userProgress.creations === 1) {
      this.showAchievement('First Creation! 🎉');
    }
  }

  /**
   * Show processing feedback to user
   */
  private showProcessing(): void {
    const feedback = document.getElementById('command-feedback');
    if (feedback) {
      feedback.innerHTML = `
        <div class="processing">
          <div class="spinner"></div>
          <p>Creating your vision...</p>
        </div>
      `;
    }
  }

  /**
   * Show result feedback to user
   */
  private showResult(message: string): void {
    const feedback = document.getElementById('command-feedback');
    if (feedback) {
      feedback.innerHTML = `
        <div class="result">
          <p>${message}</p>
        </div>
      `;

      // Auto-hide after 3 seconds
      setTimeout(() => {
        feedback.innerHTML = '';
      }, 3000);
    }
  }

  /**
   * Add command to history
   */
  private addToHistory(command: string, result: 'success' | 'partial' | 'error'): void {
    this.state.commandHistory.unshift({
      command,
      timestamp: Date.now(),
      result
    });

    // Keep only last 10 commands
    if (this.state.commandHistory.length > 10) {
      this.state.commandHistory.pop();
    }

    this.updateHistoryDisplay();
  }

  /**
   * Update command history display
   */
  private updateHistoryDisplay(): void {
    const historyElement = document.getElementById('command-history');
    if (historyElement) {
      historyElement.innerHTML = this.state.commandHistory.map(item => `
        <div class="history-item ${item.result}">
          <span class="command">${item.command}</span>
          <span class="timestamp">${new Date(item.timestamp).toLocaleTimeString()}</span>
          <span class="result">${item.result}</span>
        </div>
      `).join('');
    }
  }

  /**
   * Show progress to user
   */
  private showProgress(message: string): void {
    const progressElement = document.getElementById('demo-progress');
    if (progressElement) {
      progressElement.innerHTML = `
        <div class="progress">${message}</div>
      `;

      // Auto-hide after 2 seconds
      setTimeout(() => {
        progressElement.innerHTML = '';
      }, 2000);
    }
  }

  /**
   * Show achievement notification
   */
  private showAchievement(achievement: string): void {
    const achievementElement = document.getElementById('achievement');
    if (achievementElement) {
      achievementElement.innerHTML = `
        <div class="achievement popup">
          <h3>🏆 Achievement Unlocked!</h3>
          <p>${achievement}</p>
        </div>
      `;

      // Auto-hide after 5 seconds
      setTimeout(() => {
        achievementElement.innerHTML = '';
      }, 5000);
    }
  }

  /**
   * Check for user achievements
   */
  private checkAchievements(): void {
    const { voiceCommands, creations, discoveries } = this.state.userProgress;

    if (voiceCommands === 5) {
      this.showAchievement('Voice Master! 🎤');
    }

    if (creations === 10) {
      this.showAchievement('Creative Genius! 🎨');
    }

    if (discoveries === 4) {
      this.showAchievement('World Explorer! 🌍');
    }

    if (voiceCommands === 1 && creations === 1 && discoveries === 1) {
      this.showAchievement('First Steps! 🚶');
    }
  }

  /**
   * Track first interaction time
   */
  private trackFirstInteraction(): void {
    const startTime = performance.now();

    // Listen for any user interaction
    const checkInteraction = () => {
      const interactionTime = performance.now() - startTime;

      if (interactionTime <= this.config.firstInteraction) {
        console.log(`✅ First interaction: ${interactionTime.toFixed(0)}ms (target: <${this.config.firstInteraction}ms)`);
      } else {
        console.warn(`⚠️ First interaction slow: ${interactionTime.toFixed(0)}ms > ${this.config.firstInteraction}ms`);
      }

      document.removeEventListener('click', checkInteraction);
      document.removeEventListener('keydown', checkInteraction);
    };

    document.addEventListener('click', checkInteraction);
    document.addEventListener('keydown', checkInteraction);
  }

  /**
   * Handle errors gracefully
   */
  private handleError(error: any): void {
    console.error('Demo error:', error);

    // Show error to user
    this.showResult('Something went wrong. Please try again! 🔄');

    // Log for debugging
    if (typeof error === 'object' && error !== null) {
      console.error('Error details:', {
        message: error.message,
        stack: error.stack,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Pause demo when tab is not visible
   */
  private pauseDemo(): void {
    console.log('⏸️ Pausing demo');
    this.voiceProcessor.stop();
    this.godotBridge.pause();
  }

  /**
   * Resume demo when tab becomes visible
   */
  private resumeDemo(): Promise<void> {
    console.log('▶️ Resuming demo');
    this.godotBridge.resume();
    return this.voiceProcessor.start();
  }

  /**
   * Get random position in scene
   */
  private getRandomPosition(): { x: number; y: number; z: number } {
    return {
      x: (Math.random() - 0.5) * 20,
      y: 0,
      z: (Math.random() - 0.5) * 20
    };
  }

  /**
   * Get castle position based on part
   */
  private getCastlePosition(part: string): { x: number; y: number; z: number } {
    switch (part) {
      case 'walls':
        return { x: 0, y: 0, z: 0 };
      case 'towers':
        return { x: 5, y: 0, z: 5 };
      default:
        return this.getRandomPosition();
    }
  }

  /**
   * Delay execution
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Play sound effect
   */
  private playSoundEffect(type: string): void {
    // Implementation would use Web Audio API
    console.log(`🔊 Playing sound effect: ${type}`);
  }

  /**
   * Get demo statistics
   */
  getStats(): {
    uptime: number;
    commandsProcessed: number;
    assetsLoaded: number;
    currentScene: string;
    userProgress: DemoState['userProgress'];
  } {
    return {
      uptime: performance.now(),
      commandsProcessed: this.state.commandHistory.length,
      assetsLoaded: this.state.assetsLoaded,
      currentScene: this.state.currentScene,
      userProgress: this.state.userProgress
    };
  }
}

// Export for use in React components
export default WebDemo;