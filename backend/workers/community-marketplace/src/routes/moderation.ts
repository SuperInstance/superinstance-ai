/**
 * Moderation Routes - Content moderation and reporting
 */

import { Hono } from 'hono';

const moderationRouter = new Hono<{ Bindings: any }>();

// Reports
moderationRouter.post('/reports', async (c) => {
  const db = c.env.DB;
  const reporterId = c.req.header('X-User-ID') || 'demo_user';
  const body = await c.req.json();

  const id = crypto.randomUUID();
  const now = Date.now();

  await db
    .prepare(
      'INSERT INTO reports (id, reporter_id, target_type, target_id, reason, description, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .bind(
      id,
      reporterId,
      body.targetType,
      body.targetId,
      body.reason,
      body.description || null,
      'pending',
      now
    )
    .run();

  return c.json({
    success: true,
    data: { id },
  }, 201);
});

moderationRouter.get('/reports', async (c) => {
  const db = c.env.DB;
  const userId = c.req.header('X-User-ID') || 'demo_user';

  // Check if user is moderator
  const user = await db
    .prepare('SELECT verified, premium FROM users WHERE id = ?')
    .bind(userId)
    .first<{ verified: number; premium: number }>();

  if (!user || (!user.verified && !user.premium)) {
    return c.json({
      success: false,
      error: 'Unauthorized',
    }, 403);
  }

  const status = c.req.query('status') || 'pending';
  const limit = c.req.query('limit') ? parseInt(c.req.query('limit')!) : 50;

  const result = await db
    .prepare('SELECT * FROM reports WHERE status = ? ORDER BY created_at ASC LIMIT ?')
    .bind(status, limit)
    .all();

  return c.json({
    success: true,
    data: result.results || [],
  });
});

moderationRouter.get('/reports/:id', async (c) => {
  const db = c.env.DB;
  const userId = c.req.header('X-User-ID') || 'demo_user';

  // Check if user is moderator or reporter
  const user = await db
    .prepare('SELECT verified, premium FROM users WHERE id = ?')
    .bind(userId)
    .first<{ verified: number; premium: number }>();

  if (!user || (!user.verified && !user.premium)) {
    return c.json({
      success: false,
      error: 'Unauthorized',
    }, 403);
  }

  const report = await db
    .prepare('SELECT * FROM reports WHERE id = ?')
    .bind(c.req.param('id'))
    .first<any>();

  if (!report) {
    return c.json({
      success: false,
      error: 'Report not found',
    }, 404);
  }

  return c.json({
    success: true,
    data: report,
  });
});

moderationRouter.post('/reports/:id/resolve', async (c) => {
  const db = c.env.DB;
  const userId = c.req.header('X-User-ID') || 'demo_user';
  const body = await c.req.json();

  // Check if user is moderator
  const user = await db
    .prepare('SELECT verified, premium FROM users WHERE id = ?')
    .bind(userId)
    .first<{ verified: number; premium: number }>();

  if (!user || (!user.verified && !user.premium)) {
    return c.json({
      success: false,
      error: 'Unauthorized',
    }, 403);
  }

  const now = Date.now();

  await db
    .prepare(
      'UPDATE reports SET status = ?, reviewed_by = ?, reviewed_at = ?, resolution = ?, action_taken = ? WHERE id = ?'
    )
    .bind(body.status || 'resolved', userId, now, body.resolution || null, body.actionTaken || null, c.req.param('id'))
    .run();

  return c.json({
    success: true,
  });
});

// Moderation queue
moderationRouter.get('/queue', async (c) => {
  const db = c.env.DB;
  const userId = c.req.header('X-User-ID') || 'demo_user';

  // Check if user is moderator
  const user = await db
    .prepare('SELECT verified, premium FROM users WHERE id = ?')
    .bind(userId)
    .first<{ verified: number; premium: number }>();

  if (!user || (!user.verified && !user.premium)) {
    return c.json({
      success: false,
      error: 'Unauthorized',
    }, 403);
  }

  const status = c.req.query('status') || 'pending';
  const type = c.req.query('type');
  const limit = c.req.query('limit') ? parseInt(c.req.query('limit')!) : 50;

  let query = 'SELECT * FROM moderation_queue WHERE status = ?';
  const params: any[] = [status];

  if (type) {
    query += ' AND type = ?';
    params.push(type);
  }

  query += ' ORDER BY created_at ASC LIMIT ?';
  params.push(limit);

  const result = await db.prepare(query).bind(...params).all();

  return c.json({
    success: true,
    data: result.results || [],
  });
});

moderationRouter.post('/queue/:id/approve', async (c) => {
  const db = c.env.DB;
  const userId = c.req.header('X-User-ID') || 'demo_user';
  const body = await c.req.json();

  // Check if user is moderator
  const user = await db
    .prepare('SELECT verified, premium FROM users WHERE id = ?')
    .bind(userId)
    .first<{ verified: number; premium: number }>();

  if (!user || (!user.verified && !user.premium)) {
    return c.json({
      success: false,
      error: 'Unauthorized',
    }, 403);
  }

  const now = Date.now();

  // Update moderation queue
  await db
    .prepare('UPDATE moderation_queue SET status = ?, moderated_by = ?, moderated_at = ?, moderation_note = ? WHERE id = ?')
    .bind('approved', userId, now, body.note || null, c.req.param('id'))
    .run();

  // Get queue item details
  const queueItem = await db
    .prepare('SELECT * FROM moderation_queue WHERE id = ?')
    .bind(c.req.param('id'))
    .first<any>();

  if (queueItem) {
    // Approve associated content
    if (queueItem.item_id) {
      await db
        .prepare('UPDATE marketplace_items SET status = ?, published_at = ? WHERE id = ?')
        .bind('approved', now, queueItem.item_id)
        .run();
    }

    // Award reputation for moderation
    await db
      .prepare('INSERT INTO reputation_events (id, user_id, type, amount, description, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(crypto.randomUUID(), userId, 'moderation', 5, 'Approved content', now)
      .run();

    await db
      .prepare('UPDATE users SET reputation_score = reputation_score + 5 WHERE id = ?')
      .bind(userId)
      .run();
  }

  return c.json({
    success: true,
  });
});

moderationRouter.post('/queue/:id/reject', async (c) => {
  const db = c.env.DB;
  const userId = c.req.header('X-User-ID') || 'demo_user';
  const body = await c.req.json();

  // Check if user is moderator
  const user = await db
    .prepare('SELECT verified, premium FROM users WHERE id = ?')
    .bind(userId)
    .first<{ verified: number; premium: number }>();

  if (!user || (!user.verified && !user.premium)) {
    return c.json({
      success: false,
      error: 'Unauthorized',
    }, 403);
  }

  const now = Date.now();

  // Update moderation queue
  await db
    .prepare('UPDATE moderation_queue SET status = ?, moderated_by = ?, moderated_at = ?, moderation_note = ? WHERE id = ?')
    .bind('rejected', userId, now, body.note || null, c.req.param('id'))
    .run();

  // Get queue item details
  const queueItem = await db
    .prepare('SELECT * FROM moderation_queue WHERE id = ?')
    .bind(c.req.param('id'))
    .first<any>();

  if (queueItem) {
    // Reject associated content
    if (queueItem.item_id) {
      await db
        .prepare('UPDATE marketplace_items SET status = ? WHERE id = ?')
        .bind('rejected', queueItem.item_id)
        .run();
    }

    // Award reputation for moderation
    await db
      .prepare('INSERT INTO reputation_events (id, user_id, type, amount, description, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(crypto.randomUUID(), userId, 'moderation', 5, 'Rejected content', now)
      .run();

    await db
      .prepare('UPDATE users SET reputation_score = reputation_score + 5 WHERE id = ?')
      .bind(userId)
      .run();
  }

  return c.json({
    success: true,
  });
});

// Content moderation (AI-assisted)
moderationRouter.post('/moderate/item/:itemId', async (c) => {
  const db = c.env.DB;

  const item = await db
    .prepare('SELECT * FROM marketplace_items WHERE id = ?')
    .bind(c.req.param('itemId'))
    .first<any>();

  if (!item) {
    return c.json({
      success: false,
      error: 'Item not found',
    }, 404);
  }

  // Run AI moderation checks (simplified for demo)
  const now = Date.now();

  // Check for inappropriate content (basic keyword filter)
  const inappropriateKeywords = ['spam', 'scam', 'illegal', 'hate', 'violence'];
  const titleLower = item.title.toLowerCase();
  const descLower = item.description.toLowerCase();

  let appropriatenessScore = 1.0;
  let flags: string[] = [];

  for (const keyword of inappropriateKeywords) {
    if (titleLower.includes(keyword) || descLower.includes(keyword)) {
      appropriatenessScore -= 0.3;
      flags.push(`Inappropriate keyword: ${keyword}`);
    }
  }

  // Check quality
  let qualityScore = 0.5;
  if (item.description && item.description.length >= 50) {
    qualityScore += 0.2;
  }
  if (item.thumbnail_url) {
    qualityScore += 0.2;
  }
  if (item.tags && item.tags.length > 0) {
    qualityScore += 0.1;
  }

  // Store results
  const resultId = crypto.randomUUID();
  await db
    .prepare(
      'INSERT INTO moderation_ai_results (id, target_type, target_id, model_version, appropriateness_score, quality_score, flags, processed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .bind(resultId, 'item', item.id, 'v1.0', appropriatenessScore, qualityScore, JSON.stringify(flags), now)
    .run();

  // Auto-reject if inappropriate
  if (appropriatenessScore < 0.5) {
    await db
      .prepare('UPDATE marketplace_items SET status = ? WHERE id = ?')
      .bind('rejected', item.id)
      .run();
  }

  return c.json({
    success: true,
    data: {
      appropriatenessScore,
      qualityScore,
      flags,
      shouldReject: appropriatenessScore < 0.5,
    },
  });
});

// Get moderation stats
moderationRouter.get('/stats', async (c) => {
  const db = c.env.DB;
  const userId = c.req.header('X-User-ID') || 'demo_user';

  // Check if user is moderator
  const user = await db
    .prepare('SELECT verified, premium FROM users WHERE id = ?')
    .bind(userId)
    .first<{ verified: number; premium: number }>();

  if (!user || (!user.verified && !user.premium)) {
    return c.json({
      success: false,
      error: 'Unauthorized',
    }, 403);
  }

  const stats = await db
    .prepare(`
      SELECT
        COUNT(*) as total_reports,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_reports,
        SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) as resolved_reports
      FROM reports
    `)
    .first<any>();

  const queueStats = await db
    .prepare(`
      SELECT
        COUNT(*) as total_queue,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_queue,
        SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved_queue,
        SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected_queue
      FROM moderation_queue
    `)
    .first<any>();

  return c.json({
    success: true,
    data: {
      reports: stats,
      queue: queueStats,
    },
  });
});

export { moderationRouter };
