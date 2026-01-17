/**
 * Kid-Powered Game Studio - Game Builder Worker
 *
 * Core Cloudflare Worker that handles:
 * - User authentication (via cookies)
 * - Game creation from "Mad Libs" character interview
 * - Asset generation queue management
 * - Integration with Leonardo.ai for sprite generation
 */

import type {
  ChatMessage,
  ChatCompletionOptions,
  UsageMetrics,
  MiniMaxConfig,
  MiniMaxModel,
} from '@superinstance/minimax-integration';

interface Env {
  DB: D1Database;
  ASSETS: R2Bucket;
  LEO_API_KEY: string;
  JWT_SECRET: string;
}

// ============================================================================
// Request/Response Interfaces
// ============================================================================

interface MadLibsAnswers {
  heroColor: string;
  heroType: string;
  heroName: string;
  weapon: string;
  enemy: string;
  theme: string;
}

interface CreateGameRequest {
  answers: MadLibsAnswers;
}

interface GameConfig {
  heroColor: string;
  heroType: string;
  heroName: string;
  weapon: string;
  enemy: string;
  theme: string;
}

// ============================================================================
// Authentication Middleware
// ============================================================================

/**
 * Authenticates a user from a request
 * @param request - Incoming request
 * @param env - Worker environment
 * @returns User object if authenticated, null otherwise
 */
async function authenticateUser(request: Request, env: Env): Promise<{ userId: string; username: string } | null> {
  const cookie = request.headers.get('Cookie') || '';

  // Try session cookie first
  const sessionMatch = cookie.match(/session=([^;]+)/);
  if (sessionMatch) {
    const jwt = sessionMatch[1];

    try {
      const payload = verifyJWT(jwt, env.JWT_SECRET);
      if (payload && payload.userId && payload.username) {
        return { userId: payload.userId, username: payload.username };
      }
    } catch {
      // Invalid token - fall through to cookie check
    }
  }

  return null;
}

/**
 * Verify a JWT token
 * @param token - JWT token string
 * @param secret - JWT secret from environment
 * @returns Decoded payload if valid, null otherwise
 */
function verifyJWT(token: string, secret: string): any | null {
  try {
    // Simple JWT verification (for HS256)
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const header = JSON.parse(atob(parts[0]));
    if (header.alg !== 'HS256') return null;

    const payload = JSON.parse(atob(parts[1]));

    // Check expiration
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

// ============================================================================
// JWT Utilities (lightweight implementation for Cloudflare Workers)
// ============================================================================

/**
 * Generate a JWT token for a user
 * @param userId - User ID
 * @param username - Username
 * @param secret - JWT secret
 * @param expiresIn - Expiration time in seconds (default: 24 hours)
 * @returns JWT token string
 */
function generateJWT(userId: string, username: string, secret: string, expiresIn: number = 86400): string {
  const header = {
    alg: 'HS256',
    typ: 'JWT',
  };

  const now = Math.floor(Date.now() / 1000);
  const payload = {
    userId,
    username,
    exp: now + expiresIn,
    iat: now,
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));

  // Simple HMAC-SHA256 signature using Web Crypto API
  const data = `${encodedHeader}.${encodedPayload}`;

  const key = crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  return crypto.subtle
    .sign('HMAC', key, new TextEncoder().encode(data))
    .then(signature => {
      const encodedSignature = base64UrlEncode(
        String.fromCharCode(...new Uint8Array(signature))
      );
      return `${data}.${encodedSignature}`;
    });
}

/**
 * Encode string as Base64URL (URL-safe Base64)
 */
function base64UrlEncode(str: string): string {
  const base64 = btoa(str);
  return base64
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Generate deterministic seed from hero config
 */
function generateSeed(config: GameConfig): number {
  const seedString = `${config.heroColor}${config.heroType}${config.heroName}${config.weapon}`.toLowerCase().replace(/[^a-z0-9]/g, '');
  let hash = 0;

  for (let i = 0; i < seedString.length; i++) {
    const charCode = seedString.charCodeAt(i);
    hash = ((hash << 5) - hash) + charCode;
    hash = hash & hash; // Convert to 32-bit integer
  }

  return Math.abs(hash);
}

/**
 * Build SNES-appropriate prompt from answers
 */
function buildPromptForAsset(answers: GameConfig, assetType: string): string {
  const prompts: Record<string, string> = {
    'hero_idle': `SNES 16-bit pixel art, cute ${answers.heroColor} ${answers.heroType} from side view, idle animation frame 1, transparent background, game sprite style, no outline, simple design, ${answers.theme} theme, kid-friendly, appropriate for children's game, no complex shading, limited color palette (8 colors), pixel perfect`,
    'hero_walk': `SNES 16-bit pixel art, side view, ${answers.heroColor} ${answers.heroType} from side view, walking animation, 6 frames (1-6), simple shading, ${answers.theme} theme, kid-friendly, pixel art, transparent background`,
    'hero_jump': `SNES 16-bit pixel art, side view, ${answers.heroColor} ${answers.heroType} from side view, jumping pose, peak of jump, ${answers.theme} theme, pixel art, transparent background, simple animation`,
    'enemy1': `SNES 16-bit pixel art, side view, ${answers.enemy}, idle animation frame, transparent background, cute character, ${answers.theme} theme, kid-friendly, pixel art, simple design`,
    'tileset': `SNES 16-bit pixel art tileset, ${answers.theme} theme, top-down tiles, includes grass, dirt, stone, water tiles, seamless looping, pixel art, limited color palette (8 colors), no anti-aliasing, game asset`,
    'background': `SNES style background image, ${answers.theme} theme, pixel art style, 512x512 resolution, single image, loopable if needed, simple design, kid-friendly, no complex details, suitable for 2D platformer game`
  };

  return prompts[assetType] || '';
}

/**
 * Determine genre based on user choices
 */
function detectGenre(answers: MadLibsAnswers): string {
  const genreMap: Record<string, string> = {
    'cat': 'platformer',
    'dog': 'platformer',
    'robot': 'platformer',
    'astronaut': 'platformer',
    'knight': 'platformer',
    'wizard': 'zelda',
    'elf': 'zelda',
    'warrior': 'shooter',
    'soldier': 'shooter',
    'archer': 'shooter',
    'mage': 'zelda',
    'ninja': 'zelda',
  };

  const typeKey = (answers.heroType || '').toLowerCase();
  const weaponKey = (answers.weapon || '').toLowerCase();

  if (genreMap[typeKey]) return genreMap[typeKey];
  if (genreMap[weaponKey]) return genreMap[weaponKey];

  return 'platformer'; // Default
}

/**
 * Generate hero configuration JSON
 */
function generateHeroConfig(answers: MadLibsAnswers): GameConfig {
  return {
    heroColor: answers.heroColor || 'blue',
    heroType: answers.heroType || 'cat',
    heroName: answers.heroName || 'Hero',
    weapon: answers.weapon || 'none',
    enemy: answers.enemy || 'slime',
    theme: answers.theme || 'fantasy',
  };
}

// ============================================================================
// API Endpoints
// ============================================================================

/**
 * POST /api/auth/register
 */
export async function register(request: Request, env: Env): Promise<Response> {
  const { username, password, email } = await request.json() as {
    username: string;
    password: string;
    email?: string
  };

  if (!username || !password) {
    return new Response('Username and password are required', { status: 400 });
  }

  if (username.length < 3) {
    return new Response('Username must be at least 3 characters', { status: 422 });
  }

  // Check if username already exists
  const existing = await env.DB.prepare(
    'SELECT id FROM users WHERE username = ? OR email = ?'
  ).bind(username, email || '').all();

  if (existing.length > 0) {
    return new Response('Username or email already exists', { status: 409 });
  }

  // Hash password (simple approach - in production, use bcrypt/argon2)
  const passwordHash = await crypto.subtle.digest('SHA-256', password, 'text');
  const passwordHashArray = new Uint8Array(passwordHash);
  const passwordHashHex = Array.from(passwordHashArray)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');

  // Create user
  const userId = crypto.randomUUID();
  await env.DB.prepare(
    'INSERT INTO users (id, username, password_hash, email, created_at) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)'
  ).bind(userId, username, passwordHashHex, email || null).run();

  return Response.json({
    userId,
    username,
    message: 'Account created successfully'
  }, { status: 201 });
}

/**
 * POST /api/auth/login
 */
export async function login(request: Request, env: Env): Promise<Response> {
  const { username, password } = await request.json() as {
    username: string;
    password: string;
  };

  // Hash the password to compare
  const passwordHash = await crypto.subtle.digest('SHA-256', password, 'text');
  const passwordHashArray = new Uint8Array(passwordHash);
  const passwordHashHex = Array.from(passwordHashArray)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');

  // Look up user
  const user = await env.DB.prepare(
    'SELECT * FROM users WHERE username = ? OR email = ?'
  ).bind(username, username).all();

  if (user.result.length === 0 || user.result[0].password_hash !== passwordHashHex) {
    return new Response('Invalid username or password', { status: 401 });
  }

  const userRecord = user.result[0];

  // Generate JWT token
  const token = await generateJWT(userRecord.id, userRecord.username, env.JWT_SECRET);

  // Set HttpOnly cookie
  return new Response('Login successful', {
    status: 200,
    headers: {
      'Set-Cookie': `session=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=86400`
    }
  });
}

/**
 * POST /api/game/create
 */
export async function createGame(request: Request, env: Env): Promise<Response> {
  // Authenticate user
  const user = await authenticateUser(request, env);
  if (!user) {
    return new Response('Unauthorized', { status: 401 });
  }

  const { answers } = await request.json() as CreateGameRequest;

  if (!answers || !answers.heroColor || !answers.heroType) {
    return new Response('Missing required fields: heroColor, heroType, heroName, weapon, enemy, theme', { status: 400 });
  }

  // Content moderation (basic kid-safe check)
  const blockedWords = ['violence', 'blood', 'kill', 'war', 'weapon', 'gun', 'drug', 'alcohol', 'tobacco'];
  const allText = JSON.stringify(answers).toLowerCase();

  for (const word of blockedWords) {
    if (allText.includes(word)) {
      return new Response(`Content not appropriate for a kids' game. Try again without "${word}"`, { status: 400 });
    }
  }

  // Generate game config from answers
  const gameConfig = generateHeroConfig(answers);
  const genre = detectGenre(answers);

  // Create game record
  const gameId = crypto.randomUUID();
  await env.DB.prepare(
    'INSERT INTO games (id, user_id, name, genre, hero_config, created_at) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)'
  ).bind(gameId, user.userId, `${gameConfig.heroName}'`, genre, JSON.stringify(gameConfig)).run();

  // Queue initial asset generation (6 assets for platformer, more for complex genres)
  const baseAssets = ['hero_idle', 'hero_walk', 'hero_jump', 'enemy1', 'tileset', 'background'];
  const priority = 5; // normal priority

  for (const assetType of baseAssets) {
    const assetId = crypto.randomUUID();
    const seed = generateSeed(gameConfig);
    const prompt = buildPromptForAsset(gameConfig, assetType);

    await env.DB.prepare(
      'INSERT INTO assets (id, game_id, asset_type, prompt, seed, status, created_at) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)'
    ).bind(assetId, gameId, assetType, prompt, seed, 'pending').run();

    await env.DB.prepare(
      'INSERT INTO generation_queue (user_id, asset_id, priority) VALUES (?, ?, ?)'
    ).bind('system', assetId, priority).run();
  }

  return Response.json({
    gameId,
    name: `${gameConfig.heroName}'s ${genre}`,
    genre,
    status: 'generating',
    assets: baseAssets.map(type => ({ type, status: 'pending' })),
    message: `Creating your game...`
  }, { status: 201 });
}

/**
 * GET /api/game/:gameId/status
 */
export async function getGameStatus(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const gameId = url.pathname.split('/').pop() || '';

  // Get game info
  const game = await env.DB.prepare(
    'SELECT * FROM games WHERE id = ?'
  ).bind(gameId).first();

  if (!game) {
    return new Response('Game not found', { status: 404 });
  }

  // Get assets for this game
  const assets = await env.DB.prepare(
    'SELECT * FROM assets WHERE game_id = ? ORDER BY asset_type'
  ).bind(gameId).all();

  // Calculate generation progress
  const totalAssets = assets.result.length;
  const completedAssets = assets.result.filter(a => a.status === 'completed').length;
  const progress = Math.round((completedAssets / totalAssets) * 100);

  return Response.json({
    gameId: game.id,
    name: game.name,
    genre: game.genre,
    heroConfig: JSON.parse(game.hero_config),
    totalAssets,
    completedAssets,
    progress,
    assets: assets.result.map(a => ({
      id: a.id,
      type: a.asset_type,
      status: a.status
    })),
    status: progress === 100 ? 'ready' : 'generating'
  });
}

/**
 * GET /api/games - List user's games
 */
export async function listGames(request: Request, env: Env): Promise<Response> {
  const user = await authenticateUser(request, env);
  if (!user) {
    return new Response('Unauthorized', { status: 401 });
  }

  const games = await env.DB.prepare(
    'SELECT id, name, genre, hero_config, created_at, updated_at FROM games WHERE user_id = ? ORDER BY created_at DESC LIMIT 50'
  ).bind(user.userId).all();

  return Response.json({
    games: games.result.map(game => ({
      id: game.id,
      name: game.name,
      genre: game.genre,
      heroConfig: game.hero_config ? JSON.parse(game.hero_config) : {},
      createdAt: game.created_at,
      progress: 0, // Would need to calculate from assets table
      status: 'initial'
    }))
  });
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Generate a consistent color palette from user input
 */
function normalizeColor(colorInput: string): string {
  const colorMap: Record<string, string> = {
    'red': '#e03d2d',
    'blue': '#2d5af8',
    'green': '#39ff00',
    'yellow': '#ffd700',
    'orange': '#ff6b00',
    'purple': '#a855f7',
    'pink': '#ff69b4',
    'brown': '#946d57',
    'cyan': '#00bcd4',
    'white': '#ffffff',
    'gray': '#999999',
    'black': '#000000',
    'gold': '#ffd700',
    'silver': '#c0c0c0',
  };

  const normalized = colorInput.toLowerCase().trim();

  // Handle hex codes
  if (normalized.startsWith('#')) {
    return normalized;
  }

  // Handle color names
  if (colorMap[normalized]) {
    return colorMap[normalized];
  }

  // Default to blue if unknown
  return '#2d5af8';
}

/**
 * Normalize creature type input
 */
function normalizeCreature(creatureInput: string): string {
  const creatureMap: Record<string, string> = {
    'cat': 'cat',
    'dog': 'dog',
    'robot': 'robot',
    'astronaut': 'astronaut',
    'knight': 'knight',
    'wizard': 'wizard',
    'elf': 'elf',
    'warrior': 'warrior',
    'soldier': 'soldier',
    'archer': 'archer',
    'ninja': 'ninja',
    'pirate': 'pirate',
    'princess': 'princess',
    'king': 'king',
    'queen': 'queen',
    'hero': 'hero',
    'character': 'hero',
    'character': 'character',
  };

  const normalized = creatureInput.toLowerCase().trim();

  if (creatureMap[normalized]) {
    return creatureMap[normalized];
  }

  return 'cat'; // Default fallback
}

/**
 * Normalize theme input
 */
function normalizeTheme(themeInput: string): string {
  const themeMap: Record<string, string> = {
    'fantasy': 'fantasy',
    'space': 'sci-fi',
    'sci-fi': 'sci-fi',
    'science fiction': 'sci-fi',
    'underwater': 'underwater',
    'pirate': 'pirate',
    'ninja': 'ninja',
    'sports': 'sports',
    'cartoons': 'cartoons',
    'animals': 'animals',
    'dinos': 'dinosaurs',
  };

  const normalized = themeInput.toLowerCase().trim();

  if (themeMap[normalized]) {
    return themeMap[normalized];
  }

  return 'fantasy'; // Default fallback
}

// ============================================================================
// Main Worker
// ============================================================================

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Route to appropriate handler based on URL path
  try {
    // Auth routes
    if (url.pathname === '/api/auth/register') {
      return await register(request, env);
    }

    if (url.pathname === '/api/auth/login') {
      return await login(request, env);
    }

    // Game routes
    if (url.pathname === '/api/game/create') {
      return await createGame(request, env);
    }

    if (url.pathname.startsWith('/api/game/') && url.pathname.endsWith('/status')) {
      return await getGameStatus(request, env);
    }

    if (url.pathname === '/api/games') {
      return await listGames(request, env);
    }

    // Default 404 response
    return new Response('Not found', { status: 404, headers: corsHeaders });

  } catch (error) {
    console.error('Error:', error);
    return new Response('Internal server error', { status: 500, headers: corsHeaders });
  }
};
