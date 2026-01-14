/**
 * Collaboration Routes - Real-time collaboration API
 */

import { Hono } from 'hono';
import { CollaborationService } from '../services/collaboration.service';

const collaborationRouter = new Hono<{ Bindings: any }>();

collaborationRouter.post('/sessions', async (c) => {
  const db = c.env.DB;
  const service = new CollaborationService(db);

  const userId = c.req.header('X-User-ID') || 'demo_user';
  const body = await c.req.json();

  try {
    const session = await service.createSession(
      userId,
      body.projectId,
      body.title,
      {
        description: body.description,
        maxParticipants: body.maxParticipants,
        voiceEnabled: body.voiceEnabled,
        videoEnabled: body.videoEnabled,
      }
    );

    return c.json({
      success: true,
      data: session,
    }, 201);
  } catch (error: any) {
    return c.json({
      success: false,
      error: error.message,
    }, 400);
  }
});

collaborationRouter.get('/sessions/:id', async (c) => {
  const db = c.env.DB;
  const service = new CollaborationService(db);

  const session = await service.getSessionById(c.req.param('id'));

  if (!session) {
    return c.json({
      success: false,
      error: 'Session not found',
    }, 404);
  }

  return c.json({
    success: true,
    data: session,
  });
});

collaborationRouter.get('/projects/:projectId/sessions', async (c) => {
  const db = c.env.DB;
  const service = new CollaborationService(db);

  const sessions = await service.getActiveSessions(c.req.param('projectId'));

  return c.json({
    success: true,
    data: sessions,
  });
});

collaborationRouter.post('/sessions/:id/join', async (c) => {
  const db = c.env.DB;
  const service = new CollaborationService(db);

  const userId = c.req.header('X-User-ID') || 'demo_user';

  const session = await service.joinSession(c.req.param('id'), userId);

  if (!session) {
    return c.json({
      success: false,
      error: 'Cannot join session',
    }, 400);
  }

  return c.json({
    success: true,
    data: session,
  });
});

collaborationRouter.post('/sessions/:id/leave', async (c) => {
  const db = c.env.DB;
  const service = new CollaborationService(db);

  const userId = c.req.header('X-User-ID') || 'demo_user';

  const success = await service.leaveSession(c.req.param('id'), userId);

  if (!success) {
    return c.json({
      success: false,
      error: 'Not in session',
    }, 400);
  }

  return c.json({
    success: true,
  });
});

collaborationRouter.post('/sessions/:id/cursor', async (c) => {
  const db = c.env.DB;
  const service = new CollaborationService(db);

  const userId = c.req.header('X-User-ID') || 'demo_user';
  const body = await c.req.json();

  await service.updateCursorPosition(c.req.param('id'), userId, body.position);

  return c.json({
    success: true,
  });
});

collaborationRouter.post('/sessions/:id/selection', async (c) => {
  const db = c.env.DB;
  const service = new CollaborationService(db);

  const userId = c.req.header('X-User-ID') || 'demo_user';
  const body = await c.req.json();

  await service.updateSelection(c.req.param('id'), userId, body.selection);

  return c.json({
    success: true,
  });
});

collaborationRouter.get('/sessions/:id/sync', async (c) => {
  const db = c.env.DB;
  const service = new CollaborationService(db);

  const since = c.req.query('since') ? parseInt(c.req.query('since')!) : 0;

  const changes = await service.getParticipantChanges(c.req.param('id'), since);

  return c.json({
    success: true,
    data: changes,
  });
});

collaborationRouter.get('/user/sessions', async (c) => {
  const db = c.env.DB;
  const service = new CollaborationService(db);

  const userId = c.req.header('X-User-ID') || 'demo_user';

  const sessions = await service.getUserActiveSessions(userId);

  return c.json({
    success: true,
    data: sessions,
  });
});

collaborationRouter.get('/user/stats', async (c) => {
  const db = c.env.DB;
  const service = new CollaborationService(db);

  const userId = c.req.header('X-User-ID') || 'demo_user';

  const stats = await service.getUserCollabStats(userId);

  return c.json({
    success: true,
    data: stats,
  });
});

collaborationRouter.delete('/sessions/:id', async (c) => {
  const db = c.env.DB;
  const service = new CollaborationService(db);

  const userId = c.req.header('X-User-ID') || 'demo_user';

  // Verify user is host
  const session = await service.getSessionById(c.req.param('id'));

  if (!session || session.hostId !== userId) {
    return c.json({
      success: false,
      error: 'Unauthorized',
    }, 403);
  }

  await service.endSession(c.req.param('id'));

  return c.json({
    success: true,
  });
});

collaborationRouter.post('/sessions/:id/participants/:userId/promote', async (c) => {
  const db = c.env.DB;
  const service = new CollaborationService(db);

  const userId = c.req.header('X-User-ID') || 'demo_user';
  const body = await c.req.json();

  // Verify user is host
  const session = await service.getSessionById(c.req.param('id'));

  if (!session || session.hostId !== userId) {
    return c.json({
      success: false,
      error: 'Unauthorized',
    }, 403);
  }

  const success = await service.promoteParticipant(
    c.req.param('id'),
    c.req.param('userId'),
    body.role
  );

  if (!success) {
    return c.json({
      success: false,
      error: 'Failed to promote participant',
    }, 400);
  }

  return c.json({
    success: true,
  });
});

collaborationRouter.delete('/sessions/:id/participants/:userId', async (c) => {
  const db = c.env.DB;
  const service = new CollaborationService(db);

  const userId = c.req.header('X-User-ID') || 'demo_user';

  // Verify user is host
  const session = await service.getSessionById(c.req.param('id'));

  if (!session || session.hostId !== userId) {
    return c.json({
      success: false,
      error: 'Unauthorized',
    }, 403);
  }

  const success = await service.kickParticipant(
    c.req.param('id'),
    c.req.param('userId')
  );

  if (!success) {
    return c.json({
      success: false,
      error: 'Failed to kick participant',
    }, 400);
  }

  return c.json({
    success: true,
  });
});

export { collaborationRouter };
