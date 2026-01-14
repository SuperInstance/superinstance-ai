/**
 * Education Routes - Classroom and learning API
 */

import { Hono } from 'hono';
import { EducationService } from '../services/education.service';

const educationRouter = new Hono<{ Bindings: any }>();

// Classrooms
educationRouter.post('/classrooms', async (c) => {
  const db = c.env.DB;
  const service = new EducationService(db);

  const teacherId = c.req.header('X-User-ID') || 'demo_user';
  const body = await c.req.json();

  try {
    const classroom = await service.createClassroom(teacherId, body.name, {
      description: body.description,
      maxStudents: body.maxStudents,
      settings: body.settings,
    });

    return c.json({
      success: true,
      data: classroom,
    }, 201);
  } catch (error: any) {
    return c.json({
      success: false,
      error: error.message,
    }, 400);
  }
});

educationRouter.get('/classrooms/:id', async (c) => {
  const db = c.env.DB;
  const service = new EducationService(db);

  const classroom = await service.getClassroomById(c.req.param('id'));

  if (!classroom) {
    return c.json({
      success: false,
      error: 'Classroom not found',
    }, 404);
  }

  return c.json({
    success: true,
    data: classroom,
  });
});

educationRouter.get('/classrooms/code/:code', async (c) => {
  const db = c.env.DB;
  const service = new EducationService(db);

  const classroom = await service.getClassroomByCode(c.req.param('code'));

  if (!classroom) {
    return c.json({
      success: false,
      error: 'Classroom not found',
    }, 404);
  }

  return c.json({
    success: true,
    data: classroom,
  });
});

educationRouter.get('/teacher/classrooms', async (c) => {
  const db = c.env.DB;
  const service = new EducationService(db);

  const teacherId = c.req.header('X-User-ID') || 'demo_user';

  const classrooms = await service.getTeacherClassrooms(teacherId);

  return c.json({
    success: true,
    data: classrooms,
  });
});

educationRouter.get('/student/classrooms', async (c) => {
  const db = c.env.DB;
  const service = new EducationService(db);

  const studentId = c.req.header('X-User-ID') || 'demo_user';

  const classrooms = await service.getStudentClassrooms(studentId);

  return c.json({
    success: true,
    data: classrooms,
  });
});

educationRouter.post('/classrooms/:id/join', async (c) => {
  const db = c.env.DB;
  const service = new EducationService(db);

  const studentId = c.req.header('X-User-ID') || 'demo_user';

  const classroom = await service.joinClassroom(c.req.param('id'), studentId);

  if (!classroom) {
    return c.json({
      success: false,
      error: 'Cannot join classroom',
    }, 400);
  }

  return c.json({
    success: true,
    data: classroom,
  });
});

educationRouter.delete('/classrooms/:id/leave', async (c) => {
  const db = c.env.DB;
  const service = new EducationService(db);

  const studentId = c.req.header('X-User-ID') || 'demo_user';

  const success = await service.leaveClassroom(c.req.param('id'), studentId);

  if (!success) {
    return c.json({
      success: false,
      error: 'Not in classroom',
    }, 400);
  }

  return c.json({
    success: true,
  });
});

educationRouter.get('/classrooms/:id/students', async (c) => {
  const db = c.env.DB;
  const service = new EducationService(db);

  const students = await service.getClassroomStudents(c.req.param('id'));

  return c.json({
    success: true,
    data: students,
  });
});

educationRouter.get('/classrooms/:id/stats', async (c) => {
  const db = c.env.DB;
  const service = new EducationService(db);

  const stats = await service.getClassroomStats(c.req.param('id'));

  return c.json({
    success: true,
    data: stats,
  });
});

// Assignments
educationRouter.post('/classrooms/:id/assignments', async (c) => {
  const db = c.env.DB;
  const service = new EducationService(db);

  const teacherId = c.req.header('X-User-ID') || 'demo_user';
  const body = await c.req.json();

  try {
    const assignment = await service.createAssignment(
      c.req.param('id'),
      teacherId,
      body.title,
      {
        description: body.description,
        instructions: body.instructions,
        itemId: body.itemId,
        maxScore: body.maxScore,
        dueDate: body.dueDate,
      }
    );

    return c.json({
      success: true,
      data: assignment,
    }, 201);
  } catch (error: any) {
    return c.json({
      success: false,
      error: error.message,
    }, 400);
  }
});

educationRouter.get('/classrooms/:id/assignments', async (c) => {
  const db = c.env.DB;
  const service = new EducationService(db);

  const assignments = await service.getClassroomAssignments(c.req.param('id'));

  return c.json({
    success: true,
    data: assignments,
  });
});

educationRouter.get('/assignments/:id', async (c) => {
  const db = c.env.DB;
  const service = new EducationService(db);

  const assignment = await service.getAssignmentById(c.req.param('id'));

  if (!assignment) {
    return c.json({
      success: false,
      error: 'Assignment not found',
    }, 404);
  }

  return c.json({
    success: true,
    data: assignment,
  });
});

educationRouter.get('/assignments/:id/submissions', async (c) => {
  const db = c.env.DB;
  const service = new EducationService(db);

  const submissions = await service.getAssignmentSubmissions(c.req.param('id'));

  return c.json({
    success: true,
    data: submissions,
  });
});

// Submissions
educationRouter.post('/assignments/:id/submit', async (c) => {
  const db = c.env.DB;
  const service = new EducationService(db);

  const studentId = c.req.header('X-User-ID') || 'demo_user';
  const body = await c.req.json();

  try {
    const submission = await service.submitAssignment(
      c.req.param('id'),
      studentId,
      body.itemId,
      {
        projectUrl: body.projectUrl,
      }
    );

    return c.json({
      success: true,
      data: submission,
    }, 201);
  } catch (error: any) {
    return c.json({
      success: false,
      error: error.message,
    }, 400);
  }
});

educationRouter.get('/assignments/:id/submission', async (c) => {
  const db = c.env.DB;
  const service = new EducationService(db);

  const studentId = c.req.header('X-User-ID') || 'demo_user';

  const submission = await service.getSubmission(c.req.param('id'), studentId);

  if (!submission) {
    return c.json({
      success: false,
      error: 'Submission not found',
    }, 404);
  }

  return c.json({
    success: true,
    data: submission,
  });
});

educationRouter.post('/assignments/:id/grade/:studentId', async (c) => {
  const db = c.env.DB;
  const service = new EducationService(db);

  const teacherId = c.req.header('X-User-ID') || 'demo_user';
  const body = await c.req.json();

  try {
    const submission = await service.gradeSubmission(
      c.req.param('id'),
      c.req.param('studentId'),
      teacherId,
      body.score,
      body.feedback
    );

    if (!submission) {
      return c.json({
        success: false,
        error: 'Submission not found',
      }, 404);
    }

    return c.json({
      success: true,
      data: submission,
    });
  } catch (error: any) {
    return c.json({
      success: false,
      error: error.message,
    }, 400);
  }
});

// Student stats
educationRouter.get('/student/stats', async (c) => {
  const db = c.env.DB;
  const service = new EducationService(db);

  const studentId = c.req.header('X-User-ID') || 'demo_user';

  const stats = await service.getStudentStats(studentId);

  return c.json({
    success: true,
    data: stats,
  });
});

export { educationRouter };
