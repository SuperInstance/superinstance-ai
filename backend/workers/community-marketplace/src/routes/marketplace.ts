

// Worker-specific validation schema for community-marketplace
const community-marketplaceValidationSchema = {
  title: { type: 'string', required: true, maxLength: 200 },
  description: { type: 'string', required: true, maxLength: 2000 },
  tags: { type: 'string', required: true, maxLength: 50 },
  price: { type: 'string', required: true, maxLength: 10000 },
  searchQuery: { type: 'string', required: true, maxLength: 1000 },
  reviewText: { type: 'string', required: true, maxLength: 1000 }
};

/**
 * Marketplace Routes - API endpoints for marketplace functionality
 */


import { validateRequest } from '@superinstance/shared/validator';
import { SecurityUtils, RequestValidator } from '@superinstance/security';

// Maximum request sizes
const MAX_REQUEST_SIZE = {
  DEFAULT: 1024 * 1024, // 1MB
  IMAGE: 10 * 1024 * 1024, // 10MB
  AUDIO: 50 * 1024 * 1024 // 50MB
};

// Maximum string lengths
const MAX_STRING_LENGTH = {
  ID: 64,
  CONTENT: 10000,
  PROMPT: 50000,
  FILE_PATH: 512
};

import { Hono } from 'hono';
import { z } from 'zod';
import { MarketplaceService } from '../services/marketplace.service';
import type { SearchQuery } from '../types';

const marketplaceRouter = new Hono<{ Bindings: any }>();

marketplaceRouter.get('/items', async (c) => {
  const db = c.env.DB;
  const storage = c.env.STORAGE;
  const service = new MarketplaceService(db, storage);

  const query: SearchQuery = {
    query: c.req.query('query'),
    type: c.req.query('type')?.split(','),
    category: c.req.query('category')?.split(','),
    tags: c.req.query('tags')?.split(','),
    creator: c.req.query('creator'),
    priceRange: c.req.query('minPrice') || c.req.query('maxPrice') ? {
      min: c.req.query('minPrice') ? parseFloat(c.req.query('minPrice')!) : undefined,
      max: c.req.query('maxPrice') ? parseFloat(c.req.query('maxPrice')!) : undefined,
      freeOnly: c.req.query('freeOnly') === 'true',
    } : undefined,
    rating: c.req.query('minRating') ? parseFloat(c.req.query('minRating')!) : undefined,
    godotVersion: c.req.query('godotVersion'),
    license: c.req.query('license') as any,
    sortBy: (c.req.query('sortBy') as any) || 'relevance',
    page: c.req.query('page') ? parseInt(c.req.query('page')!) : 1,
    pageSize: c.req.query('pageSize') ? parseInt(c.req.query('pageSize')!) : 20,
  };

  const result = await service.searchItems(query);

  return c.json({
    success: true,
    data: result,
  });
});

marketplaceRouter.get('/items/:id', async (c) => {
  const db = c.env.DB;
  const storage = c.env.STORAGE;
  const service = new MarketplaceService(db, storage);

  const item = await service.getItemById(c.req.param('id'));

  if (!item) {
    return c.json({
      success: false,
      error: 'Item not found',
    }, 404);
  }

  return c.json({
    success: true,
    data: item,
  });
});

marketplaceRouter.get('/items/slug/:slug', async (c) => {
  const db = c.env.DB;
  const storage = c.env.STORAGE;
  const service = new MarketplaceService(db, storage);

  const item = await service.getItemBySlug(c.req.param('slug'));

  if (!item) {
    return c.json({
      success: false,
      error: 'Item not found',
    }, 404);
  }

  return c.json({
    success: true,
    data: item,
  });
});

marketplaceRouter.post('/items', async (c) => {
  const db = c.env.DB;
  const storage = c.env.STORAGE;
  const service = new MarketplaceService(db, storage);

  const body = await c.req.json();
  const userId = c.req.header('X-User-ID') || 'demo_user';

  try {
    const item = await service.createItem(userId, body);

    return c.json({
      success: true,
      data: item,
    }, 201);
  } catch (error: any) {
    return c.json({
      success: false,
      error: error.message,
    }, 400);
  }
});

marketplaceRouter.put('/items/:id', async (c) => {
  const db = c.env.DB;
  const storage = c.env.STORAGE;
  const service = new MarketplaceService(db, storage);

  const body = await c.req.json();
  const userId = c.req.header('X-User-ID') || 'demo_user';

  const item = await service.updateItem(c.req.param('id'), userId, body);

  if (!item) {
    return c.json({
      success: false,
      error: 'Item not found or unauthorized',
    }, 404);
  }

  return c.json({
    success: true,
    data: item,
  });
});

marketplaceRouter.delete('/items/:id', async (c) => {
  const db = c.env.DB;
  const storage = c.env.STORAGE;
  const service = new MarketplaceService(db, storage);

  const userId = c.req.header('X-User-ID') || 'demo_user';

  const success = await service.deleteItem(c.req.param('id'), userId);

  if (!success) {
    return c.json({
      success: false,
      error: 'Item not found or unauthorized',
    }, 404);
  }

  return c.json({
    success: true,
  });
});

marketplaceRouter.post('/items/:id/download', async (c) => {
  const db = c.env.DB;
  const storage = c.env.STORAGE;
  const service = new MarketplaceService(db, storage);

  const userId = c.req.header('X-User-ID') || 'demo_user';
  const body = await c.req.json();

  await service.recordDownload(c.req.param('id'), userId, body.version || 'latest');

  return c.json({
    success: true,
  });
});

marketplaceRouter.get('/items/:id/reviews', async (c) => {
  const db = c.env.DB;

  const result = await db
    .prepare(`
      SELECT
        r.*,
        u.username, u.display_name, u.avatar_url
      FROM reviews r
      LEFT JOIN users u ON r.user_id = u.id
      WHERE r.item_id = ?
      ORDER BY r.helpful DESC, r.created_at DESC
    `)
    .bind(c.req.param('id'))
    .all();

  return c.json({
    success: true,
    data: result.results || [],
  });
});

marketplaceRouter.post('/items/:id/reviews', async (c) => {
  const db = c.env.DB;
  const storage = c.env.STORAGE;
  const service = new MarketplaceService(db, storage);

  const userId = c.req.header('X-User-ID') || 'demo_user';
  const body = await c.req.json();

  try {
    const review = await service.addReview(c.req.param('id'), userId, body);

    return c.json({
      success: true,
      data: review,
    }, 201);
  } catch (error: any) {
    return c.json({
      success: false,
      error: error.message,
    }, 400);
  }
});

marketplaceRouter.post('/reviews/:reviewId/helpful', async (c) => {
  const db = c.env.DB;

  const reviewId = c.req.param('reviewId');
  const voterId = c.req.header('X-User-ID') || 'demo_user';
  const body = await c.req.json();

  // Check if already voted
  const existing = await db
    .prepare('SELECT * FROM review_votes WHERE review_id = ? AND voter_id = ?')
    .bind(reviewId, voterId)
    .first();

  if (existing) {
    return c.json({
      success: false,
      error: 'Already voted',
    }, 400);
  }

  const now = Date.now();
  const voteId = crypto.randomUUID();

  await db
    .prepare('INSERT INTO review_votes (id, review_id, voter_id, helpful, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(voteId, reviewId, voterId, body.helpful, now)
    .run();

  // Update review stats
  if (body.helpful) {
    await db
      .prepare('UPDATE reviews SET helpful = helpful + 1 WHERE id = ?')
      .bind(reviewId)
      .run();
  } else {
    await db
      .prepare('UPDATE reviews SET not_helpful = not_helpful + 1 WHERE id = ?')
      .bind(reviewId)
      .run();
  }

  return c.json({
    success: true,
  });
});

export { marketplaceRouter };
