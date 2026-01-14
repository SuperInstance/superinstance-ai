/**
 * Social Routes - Followers, collections, bookmarks
 */

import { Hono } from 'hono';

const socialRouter = new Hono<{ Bindings: any }>();

// Bookmarks
socialRouter.get('/user/bookmarks', async (c) => {
  const db = c.env.DB;
  const userId = c.req.header('X-User-ID') || 'demo_user';

  const result = await db
    .prepare(`
      SELECT
        b.*,
        mi.id as item_id, mi.title, mi.thumbnail_url, mi.type, mi.category,
        mi.rating, mi.downloads, mi.price, mi.free
      FROM bookmarks b
      LEFT JOIN marketplace_items mi ON b.item_id = mi.id
      WHERE b.user_id = ?
      ORDER BY b.created_at DESC
    `)
    .bind(userId)
    .all();

  return c.json({
    success: true,
    data: result.results || [],
  });
});

socialRouter.post('/items/:itemId/bookmark', async (c) => {
  const db = c.env.DB;
  const userId = c.req.header('X-User-ID') || 'demo_user';
  const body = await c.req.json();

  // Check if already bookmarked
  const existing = await db
    .prepare('SELECT * FROM bookmarks WHERE item_id = ? AND user_id = ?')
    .bind(c.req.param('itemId'), userId)
    .first();

  if (existing) {
    return c.json({
      success: false,
      error: 'Already bookmarked',
    }, 400);
  }

  const id = crypto.randomUUID();
  const now = Date.now();

  await db
    .prepare('INSERT INTO bookmarks (id, item_id, user_id, notes, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(id, c.req.param('itemId'), userId, body.notes || null, now)
    .run();

  // Update item bookmark count
  await db
    .prepare('UPDATE marketplace_items SET bookmarks = bookmarks + 1 WHERE id = ?')
    .bind(c.req.param('itemId'))
    .run();

  return c.json({
    success: true,
  }, 201);
});

socialRouter.delete('/items/:itemId/bookmark', async (c) => {
  const db = c.env.DB;
  const userId = c.req.header('X-User-ID') || 'demo_user';

  const result = await db
    .prepare('DELETE FROM bookmarks WHERE item_id = ? AND user_id = ?')
    .bind(c.req.param('itemId'), userId)
    .run();

  if (result.meta.changes === 0) {
    return c.json({
      success: false,
      error: 'Bookmark not found',
    }, 404);
  }

  // Update item bookmark count
  await db
    .prepare('UPDATE marketplace_items SET bookmarks = bookmarks - 1 WHERE id = ?')
    .bind(c.req.param('itemId'))
    .run();

  return c.json({
    success: true,
  });
});

// Likes
socialRouter.post('/items/:itemId/like', async (c) => {
  const db = c.env.DB;
  const userId = c.req.header('X-User-ID') || 'demo_user';

  // Check if already liked
  const existing = await db
    .prepare('SELECT * FROM likes WHERE item_id = ? AND user_id = ?')
    .bind(c.req.param('itemId'), userId)
    .first();

  if (existing) {
    return c.json({
      success: false,
      error: 'Already liked',
    }, 400);
  }

  const id = crypto.randomUUID();
  const now = Date.now();

  await db
    .prepare('INSERT INTO likes (id, item_id, user_id, created_at) VALUES (?, ?, ?, ?)')
    .bind(id, c.req.param('itemId'), userId, now)
    .run();

  // Update item like count
  await db
    .prepare('UPDATE marketplace_items SET likes = likes + 1 WHERE id = ?')
    .bind(c.req.param('itemId'))
    .run();

  return c.json({
    success: true,
  }, 201);
});

socialRouter.delete('/items/:itemId/like', async (c) => {
  const db = c.env.DB;
  const userId = c.req.header('X-User-ID') || 'demo_user';

  const result = await db
    .prepare('DELETE FROM likes WHERE item_id = ? AND user_id = ?')
    .bind(c.req.param('itemId'), userId)
    .run();

  if (result.meta.changes === 0) {
    return c.json({
      success: false,
      error: 'Like not found',
    }, 404);
  }

  // Update item like count
  await db
    .prepare('UPDATE marketplace_items SET likes = likes - 1 WHERE id = ?')
    .bind(c.req.param('itemId'))
    .run();

  return c.json({
    success: true,
  });
});

// Followers
socialRouter.post('/users/:userId/follow', async (c) => {
  const db = c.env.DB;
  const followerId = c.req.header('X-User-ID') || 'demo_user';

  if (followerId === c.req.param('userId')) {
    return c.json({
      success: false,
      error: 'Cannot follow yourself',
    }, 400);
  }

  // Check if already following
  const existing = await db
    .prepare('SELECT * FROM followers WHERE follower_id = ? AND following_id = ?')
    .bind(followerId, c.req.param('userId'))
    .first();

  if (existing) {
    return c.json({
      success: false,
      error: 'Already following',
    }, 400);
  }

  const now = Date.now();

  await db
    .prepare('INSERT INTO followers (follower_id, following_id, created_at) VALUES (?, ?, ?)')
    .bind(followerId, c.req.param('userId'), now)
    .run();

  // Update follower counts
  await db
    .prepare('UPDATE users SET followers_count = followers_count + 1 WHERE id = ?')
    .bind(c.req.param('userId'))
    .run();

  await db
    .prepare('UPDATE users SET following_count = following_count + 1 WHERE id = ?')
    .bind(followerId)
    .run();

  return c.json({
    success: true,
  }, 201);
});

socialRouter.delete('/users/:userId/follow', async (c) => {
  const db = c.env.DB;
  const followerId = c.req.header('X-User-ID') || 'demo_user';

  const result = await db
    .prepare('DELETE FROM followers WHERE follower_id = ? AND following_id = ?')
    .bind(followerId, c.req.param('userId'))
    .run();

  if (result.meta.changes === 0) {
    return c.json({
      success: false,
      error: 'Not following',
    }, 404);
  }

  // Update follower counts
  await db
    .prepare('UPDATE users SET followers_count = followers_count - 1 WHERE id = ?')
    .bind(c.req.param('userId'))
    .run();

  await db
    .prepare('UPDATE users SET following_count = following_count - 1 WHERE id = ?')
    .bind(followerId)
    .run();

  return c.json({
    success: true,
  });
});

socialRouter.get('/user/following', async (c) => {
  const db = c.env.DB;
  const userId = c.req.header('X-User-ID') || 'demo_user';

  const result = await db
    .prepare(`
      SELECT
        u.id, u.username, u.display_name, u.avatar_url, u.bio,
        u.verified, u.items_published, u.total_downloads
      FROM followers f
      LEFT JOIN users u ON f.following_id = u.id
      WHERE f.follower_id = ?
      ORDER BY f.created_at DESC
    `)
    .bind(userId)
    .all();

  return c.json({
    success: true,
    data: result.results || [],
  });
});

socialRouter.get('/user/followers', async (c) => {
  const db = c.env.DB;
  const userId = c.req.header('X-User-ID') || 'demo_user';

  const result = await db
    .prepare(`
      SELECT
        u.id, u.username, u.display_name, u.avatar_url, u.bio,
        u.verified, u.items_published, u.total_downloads
      FROM followers f
      LEFT JOIN users u ON f.follower_id = u.id
      WHERE f.following_id = ?
      ORDER BY f.created_at DESC
    `)
    .bind(userId)
    .all();

  return c.json({
    success: true,
    data: result.results || [],
  });
});

// Collections
socialRouter.post('/collections', async (c) => {
  const db = c.env.DB;
  const userId = c.req.header('X-User-ID') || 'demo_user';
  const body = await c.req.json();

  const id = crypto.randomUUID();
  const now = Date.now();

  await db
    .prepare(
      'INSERT INTO collections (id, creator_id, title, description, thumbnail_url, private, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .bind(id, userId, body.title, body.description || null, body.thumbnailUrl || null, body.private !== false, now, now)
    .run();

  return c.json({
    success: true,
    data: { id },
  }, 201);
});

socialRouter.get('/collections/:id', async (c) => {
  const db = c.env.DB;

  const collection = await db
    .prepare(`
      SELECT
        c.*,
        u.username as creator_username, u.display_name as creator_display_name, u.avatar_url as creator_avatar_url
      FROM collections c
      LEFT JOIN users u ON c.creator_id = u.id
      WHERE c.id = ?
    `)
    .bind(c.req.param('id'))
    .first<any>();

  if (!collection) {
    return c.json({
      success: false,
      error: 'Collection not found',
    }, 404);
  }

  // Get collection items
  const items = await db
    .prepare(`
      SELECT mi.*
      FROM collection_items ci
      LEFT JOIN marketplace_items mi ON ci.item_id = mi.id
      WHERE ci.collection_id = ?
      ORDER BY ci.order_index ASC
    `)
    .bind(c.req.param('id'))
    .all();

  return c.json({
    success: true,
    data: {
      id: collection.id,
      creatorId: collection.creator_id,
      creator: {
        id: collection.creator_id,
        username: collection.creator_username,
        displayName: collection.creator_display_name,
        avatarUrl: collection.creator_avatar_url,
      },
      title: collection.title,
      description: collection.description,
      thumbnailUrl: collection.thumbnail_url,
      private: Boolean(collection.private),
      featured: Boolean(collection.featured),
      itemsCount: collection.items_count,
      items: items.results || [],
      followersCount: collection.followers_count,
      createdAt: collection.created_at,
      updatedAt: collection.updated_at,
    },
  });
});

socialRouter.post('/collections/:id/items', async (c) => {
  const db = c.env.DB;
  const userId = c.req.header('X-User-ID') || 'demo_user';
  const body = await c.req.json();

  // Verify ownership
  const collection = await db
    .prepare('SELECT * FROM collections WHERE id = ? AND creator_id = ?')
    .bind(c.req.param('id'), userId)
    .first();

  if (!collection) {
    return c.json({
      success: false,
      error: 'Collection not found or unauthorized',
    }, 404);
  }

  // Check if item already in collection
  const existing = await db
    .prepare('SELECT * FROM collection_items WHERE collection_id = ? AND item_id = ?')
    .bind(c.req.param('id'), body.itemId)
    .first();

  if (existing) {
    return c.json({
      success: false,
      error: 'Item already in collection',
    }, 400);
  }

  const now = Date.now();

  // Get current max order index
  const maxOrder = await db
    .prepare('SELECT MAX(order_index) as max_order FROM collection_items WHERE collection_id = ?')
    .bind(c.req.param('id'))
    .first<{ max_order: number }>();

  await db
    .prepare('INSERT INTO collection_items (collection_id, item_id, added_at, order_index) VALUES (?, ?, ?, ?)')
    .bind(c.req.param('id'), body.itemId, now, (maxOrder?.max_order || 0) + 1)
    .run();

  // Update collection item count
  await db
    .prepare('UPDATE collections SET items_count = items_count + 1, updated_at = ? WHERE id = ?')
    .bind(now, c.req.param('id'))
    .run();

  return c.json({
    success: true,
  }, 201);
});

socialRouter.delete('/collections/:id/items/:itemId', async (c) => {
  const db = c.env.DB;
  const userId = c.req.header('X-User-ID') || 'demo_user';

  // Verify ownership
  const collection = await db
    .prepare('SELECT * FROM collections WHERE id = ? AND creator_id = ?')
    .bind(c.req.param('id'), userId)
    .first();

  if (!collection) {
    return c.json({
      success: false,
      error: 'Collection not found or unauthorized',
    }, 404);
  }

  const result = await db
    .prepare('DELETE FROM collection_items WHERE collection_id = ? AND item_id = ?')
    .bind(c.req.param('id'), c.req.param('itemId'))
    .run();

  if (result.meta.changes === 0) {
    return c.json({
      success: false,
      error: 'Item not in collection',
    }, 404);
  }

  const now = Date.now();

  // Update collection item count
  await db
    .prepare('UPDATE collections SET items_count = items_count - 1, updated_at = ? WHERE id = ?')
    .bind(now, c.req.param('id'))
    .run();

  return c.json({
    success: true,
  });
});

socialRouter.get('/user/collections', async (c) => {
  const db = c.env.DB;
  const userId = c.req.header('X-User-ID') || 'demo_user';

  const result = await db
    .prepare('SELECT * FROM collections WHERE creator_id = ? ORDER BY updated_at DESC')
    .bind(userId)
    .all();

  return c.json({
    success: true,
    data: result.results || [],
  });
});

// Notifications
socialRouter.get('/user/notifications', async (c) => {
  const db = c.env.DB;
  const userId = c.req.header('X-User-ID') || 'demo_user';
  const limit = c.req.query('limit') ? parseInt(c.req.query('limit')!) : 50;

  const result = await db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?')
    .bind(userId, limit)
    .all();

  return c.json({
    success: true,
    data: result.results || [],
  });
});

socialRouter.post('/notifications/:id/read', async (c) => {
  const db = c.env.DB;

  await db
    .prepare('UPDATE notifications SET read = TRUE WHERE id = ?')
    .bind(c.req.param('id'))
    .run();

  return c.json({
    success: true,
  });
});

socialRouter.post('/notifications/read-all', async (c) => {
  const db = c.env.DB;
  const userId = c.req.header('X-User-ID') || 'demo_user';

  await db
    .prepare('UPDATE notifications SET read = TRUE WHERE user_id = ?')
    .bind(userId)
    .run();

  return c.json({
    success: true,
  });
});

export { socialRouter };
