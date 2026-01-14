/**
 * Recommendations Routes - Content discovery API
 */

import { Hono } from 'hono';
import { RecommendationService } from '../services/recommendation.service';

const recommendationsRouter = new Hono<{ Bindings: any }>();

recommendationsRouter.get('/user', async (c) => {
  const db = c.env.DB;
  const vectorIndex = c.env.VECTOR_INDEX;
  const service = new RecommendationService(db, vectorIndex);

  const userId = c.req.header('X-User-ID') || 'demo_user';
  const limit = c.req.query('limit') ? parseInt(c.req.query('limit')!) : 20;

  const recommendations = await service.getRecommendations(userId, limit);

  return c.json({
    success: true,
    data: recommendations,
  });
});

recommendationsRouter.get('/items/:itemId/similar', async (c) => {
  const db = c.env.DB;
  const vectorIndex = c.env.VECTOR_INDEX;
  const service = new RecommendationService(db, vectorIndex);

  const limit = c.req.query('limit') ? parseInt(c.req.query('limit')!) : 10;

  const recommendations = await service.getMoreLikeThis(c.req.param('itemId'), limit);

  return c.json({
    success: true,
    data: recommendations,
  });
});

recommendationsRouter.post('/track/click', async (c) => {
  const db = c.env.DB;
  const vectorIndex = c.env.VECTOR_INDEX;
  const service = new RecommendationService(db, vectorIndex);

  const userId = c.req.header('X-User-ID') || 'demo_user';
  const body = await c.req.json();

  await service.trackClick(userId, body.itemId);

  return c.json({
    success: true,
  });
});

recommendationsRouter.post('/track/install', async (c) => {
  const db = c.env.DB;
  const vectorIndex = c.env.VECTOR_INDEX;
  const service = new RecommendationService(db, vectorIndex);

  const userId = c.req.header('X-User-ID') || 'demo_user';
  const body = await c.req.json();

  await service.trackInstall(userId, body.itemId);

  return c.json({
    success: true,
  });
});

export { recommendationsRouter };
