/**
 * Education Service - Classroom management and educational features
 */

import type { Classroom, ClassroomStudent, Assignment, Submission, Achievement } from '../types';

export class EducationService {
  constructor(private db: D1Database) {}

  /**
   * Create classroom
   */
  async createClassroom(
    teacherId: string,
    name: string,
    options?: {
      description?: string;
      maxStudents?: number;
      settings?: any;
    }
  ): Promise<Classroom> {
    const id = crypto.randomUUID();
    const code = await this.generateClassCode();
    const now = Date.now();

    await this.db
      .prepare(
        `INSERT INTO classrooms (
          id, teacher_id, name, description, code,
          max_students, current_students, settings,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        id,
        teacherId,
        name,
        options?.description || null,
        code,
        options?.maxStudents || 30,
        0,
        JSON.stringify(options?.settings || {}),
        now,
        now
      )
      .run();

    return this.getClassroomById(id)!;
  }

  /**
   * Get classroom by ID
   */
  async getClassroomById(classroomId: string): Promise<Classroom | null> {
    const classroom = await this.db
      .prepare(`
        SELECT
          c.*,
          u.username as teacher_username,
          u.display_name as teacher_display_name,
          u.avatar_url as teacher_avatar_url
        FROM classrooms c
        LEFT JOIN users u ON c.teacher_id = u.id
        WHERE c.id = ?
      `)
      .bind(classroomId)
      .first<any>();

    if (!classroom) return null;

    return {
      id: classroom.id,
      teacherId: classroom.teacher_id,
      teacher: {
        id: classroom.teacher_id,
        username: classroom.teacher_username,
        displayName: classroom.teacher_display_name,
        avatarUrl: classroom.teacher_avatar_url,
      },
      name: classroom.name,
      description: classroom.description,
      code: classroom.code,
      maxStudents: classroom.max_students,
      currentStudents: classroom.current_students,
      settings: JSON.parse(classroom.settings || '{}'),
      createdAt: classroom.created_at,
      updatedAt: classroom.updated_at,
      activeUntil: classroom.active_until,
    };
  }

  /**
   * Get classroom by code
   */
  async getClassroomByCode(code: string): Promise<Classroom | null> {
    const classroom = await this.db
      .prepare(`
        SELECT c.id FROM classrooms c WHERE c.code = ?
      `)
      .bind(code)
      .first<{ id: string }>();

    if (!classroom) return null;

    return this.getClassroomById(classroom.id);
  }

  /**
   * Get teacher's classrooms
   */
  async getTeacherClassrooms(teacherId: string): Promise<Classroom[]> {
    const result = await this.db
      .prepare('SELECT * FROM classrooms WHERE teacher_id = ? ORDER BY created_at DESC')
      .bind(teacherId)
      .all();

    const classrooms: Classroom[] = [];

    for (const row of result.results || []) {
      const classroom = await this.getClassroomById(row.id);
      if (classroom) {
        classrooms.push(classroom);
      }
    }

    return classrooms;
  }

  /**
   * Get student's classrooms
   */
  async getStudentClassrooms(studentId: string): Promise<Classroom[]> {
    const result = await this.db
      .prepare(`
        SELECT c.id
        FROM classroom_students cs
        JOIN classrooms c ON cs.classroom_id = c.id
        WHERE cs.user_id = ?
        ORDER BY cs.joined_at DESC
      `)
      .bind(studentId)
      .all<{ id: string }>();

    const classrooms: Classroom[] = [];

    for (const row of result.results || []) {
      const classroom = await this.getClassroomById(row.id);
      if (classroom) {
        classrooms.push(classroom);
      }
    }

    return classrooms;
  }

  /**
   * Join classroom
   */
  async joinClassroom(classroomId: string, studentId: string): Promise<Classroom | null> {
    const classroom = await this.getClassroomById(classroomId);

    if (!classroom) return null;
    if (classroom.currentStudents >= classroom.maxStudents) return null;

    // Check if already joined
    const existing = await this.db
      .prepare('SELECT * FROM classroom_students WHERE classroom_id = ? AND user_id = ?')
      .bind(classroomId, studentId)
      .first();

    if (existing) return classroom;

    // Add student
    const now = Date.now();
    await this.db
      .prepare('INSERT INTO classroom_students (classroom_id, user_id, joined_at, progress, points) VALUES (?, ?, ?, ?, ?)')
      .bind(classroomId, studentId, now, 0, 0)
      .run();

    // Update student count
    await this.db
      .prepare('UPDATE classrooms SET current_students = current_students + 1, updated_at = ? WHERE id = ?')
      .bind(now, classroomId)
      .run();

    return this.getClassroomById(classroomId);
  }

  /**
   * Leave classroom
   */
  async leaveClassroom(classroomId: string, studentId: string): Promise<boolean> {
    const removed = await this.db
      .prepare('DELETE FROM classroom_students WHERE classroom_id = ? AND user_id = ?')
      .bind(classroomId, studentId)
      .run();

    if (removed.meta.changes === 0) return false;

    // Update student count
    await this.db
      .prepare('UPDATE classrooms SET current_students = current_students - 1, updated_at = ? WHERE id = ?')
      .bind(Date.now(), classroomId)
      .run();

    return true;
  }

  /**
   * Get classroom students
   */
  async getClassroomStudents(classroomId: string): Promise<ClassroomStudent[]> {
    const result = await this.db
      .prepare(`
        SELECT
          cs.user_id,
          cs.joined_at,
          cs.progress,
          cs.points,
          cs.badges,
          u.username,
          u.display_name,
          u.avatar_url
        FROM classroom_students cs
        LEFT JOIN users u ON cs.user_id = u.id
        WHERE cs.classroom_id = ?
        ORDER BY cs.points DESC, cs.joined_at ASC
      `)
      .bind(classroomId)
      .all<any>();

    return (result.results || []).map((row) => ({
      classroomId,
      userId: row.user_id,
      user: {
        id: row.user_id,
        username: row.username,
        displayName: row.display_name,
        avatarUrl: row.avatar_url,
      },
      joinedAt: row.joined_at,
      progress: row.progress,
      points: row.points,
      badges: JSON.parse(row.badges || '[]'),
    }));
  }

  /**
   * Create assignment
   */
  async createAssignment(
    classroomId: string,
    teacherId: string,
    title: string,
    options?: {
      description?: string;
      instructions?: string;
      itemId?: string;
      maxScore?: number;
      dueDate?: number;
    }
  ): Promise<Assignment> {
    const id = crypto.randomUUID();
    const now = Date.now();

    // Verify teacher owns classroom
    const classroom = await this.getClassroomById(classroomId);
    if (!classroom || classroom.teacherId !== teacherId) {
      throw new Error('Unauthorized');
    }

    await this.db
      .prepare(
        `INSERT INTO assignments (
          id, classroom_id, title, description, instructions,
          item_id, max_score, due_date, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        id,
        classroomId,
        title,
        options?.description || null,
        options?.instructions || null,
        options?.itemId || null,
        options?.maxScore || 100,
        options?.dueDate || null,
        now
      )
      .run();

    return this.getAssignmentById(id)!;
  }

  /**
   * Get assignment by ID
   */
  async getAssignmentById(assignmentId: string): Promise<Assignment | null> {
    const assignment = await this.db
      .prepare(`
        SELECT
          a.*,
          c.name as classroom_name,
          c.code as classroom_code
        FROM assignments a
        LEFT JOIN classrooms c ON a.classroom_id = c.id
        WHERE a.id = ?
      `)
      .bind(assignmentId)
      .first<any>();

    if (!assignment) return null;

    return {
      id: assignment.id,
      classroomId: assignment.classroom_id,
      title: assignment.title,
      description: assignment.description,
      instructions: assignment.instructions,
      itemId: assignment.item_id,
      maxScore: assignment.max_score,
      dueDate: assignment.due_date,
      createdAt: assignment.created_at,
    };
  }

  /**
   * Get classroom assignments
   */
  async getClassroomAssignments(classroomId: string): Promise<Assignment[]> {
    const result = await this.db
      .prepare('SELECT * FROM assignments WHERE classroom_id = ? ORDER BY due_date ASC, created_at DESC')
      .bind(classroomId)
      .all();

    const assignments: Assignment[] = [];

    for (const row of result.results || []) {
      const assignment = await this.getAssignmentById(row.id);
      if (assignment) {
        assignments.push(assignment);
      }
    }

    return assignments;
  }

  /**
   * Submit assignment
   */
  async submitAssignment(
    assignmentId: string,
    studentId: string,
    itemId: string,
    options?: {
      projectUrl?: string;
    }
  ): Promise<Submission> {
    const now = Date.now();

    // Check if already submitted
    const existing = await this.db
      .prepare('SELECT * FROM submissions WHERE assignment_id = ? AND student_id = ?')
      .bind(assignmentId, studentId)
      .first();

    if (existing) {
      // Update existing submission
      await this.db
        .prepare(
          'UPDATE submissions SET item_id = ?, project_url = ?, updated_at = ? WHERE assignment_id = ? AND student_id = ?'
        )
        .bind(itemId, options?.projectUrl || null, now, assignmentId, studentId)
        .run();
    } else {
      // Create new submission
      const id = crypto.randomUUID();
      await this.db
        .prepare(
          'INSERT INTO submissions (id, assignment_id, student_id, item_id, project_url, submitted_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
        )
        .bind(id, assignmentId, studentId, itemId, options?.projectUrl || null, now, now)
        .run();
    }

    return this.getSubmission(assignmentId, studentId)!;
  }

  /**
   * Get submission
   */
  async getSubmission(assignmentId: string, studentId: string): Promise<Submission | null> {
    const submission = await this.db
      .prepare(`
        SELECT
          s.*,
          a.title as assignment_title,
          a.max_score,
          u.username as student_username,
          u.display_name as student_display_name
        FROM submissions s
        LEFT JOIN assignments a ON s.assignment_id = a.id
        LEFT JOIN users u ON s.student_id = u.id
        WHERE s.assignment_id = ? AND s.student_id = ?
      `)
      .bind(assignmentId, studentId)
      .first<any>();

    if (!submission) return null;

    return {
      id: submission.id,
      assignmentId: submission.assignment_id,
      assignment: {
        id: submission.assignment_id,
        title: submission.assignment_title,
        maxScore: submission.max_score,
      } as Assignment,
      studentId: submission.student_id,
      student: {
        id: submission.student_id,
        username: submission.student_username,
        displayName: submission.student_display_name,
      },
      itemId: submission.item_id,
      projectUrl: submission.project_url,
      score: submission.score,
      feedback: submission.feedback,
      gradedBy: submission.graded_by,
      gradedAt: submission.graded_at,
      submittedAt: submission.submitted_at,
      updatedAt: submission.updated_at,
    };
  }

  /**
   * Grade submission
   */
  async gradeSubmission(
    assignmentId: string,
    studentId: string,
    teacherId: string,
    score: number,
    feedback?: string
  ): Promise<Submission | null> {
    const now = Date.now();

    // Verify teacher owns classroom
    const assignment = await this.getAssignmentById(assignmentId);
    if (!assignment) return null;

    const classroom = await this.getClassroomById(assignment.classroomId);
    if (!classroom || classroom.teacherId !== teacherId) {
      throw new Error('Unauthorized');
    }

    await this.db
      .prepare(
        'UPDATE submissions SET score = ?, feedback = ?, graded_by = ?, graded_at = ?, updated_at = ? WHERE assignment_id = ? AND student_id = ?'
      )
      .bind(score, feedback || null, teacherId, now, now, assignmentId, studentId)
      .run();

    // Update student progress
    await this.updateStudentProgress(assignment.classroomId, studentId);

    return this.getSubmission(assignmentId, studentId);
  }

  /**
   * Get assignment submissions
   */
  async getAssignmentSubmissions(assignmentId: string): Promise<Submission[]> {
    const result = await this.db
      .prepare('SELECT student_id FROM submissions WHERE assignment_id = ?')
      .bind(assignmentId)
      .all<{ student_id: string }>();

    const submissions: Submission[] = [];

    for (const row of result.results || []) {
      const submission = await this.getSubmission(assignmentId, row.student_id);
      if (submission) {
        submissions.push(submission);
      }
    }

    return submissions;
  }

  /**
   * Update student progress
   */
  private async updateStudentProgress(classroomId: string, studentId: string): Promise<void> {
    // Calculate progress based on completed assignments
    const result = await this.db
      .prepare(`
        SELECT
          COUNT(*) as total_assignments,
          SUM(CASE WHEN s.score IS NOT NULL THEN 1 ELSE 0 END) as completed_assignments,
          AVG(s.score) as avg_score
        FROM assignments a
        LEFT JOIN submissions s ON a.id = s.assignment_id AND s.student_id = ?
        WHERE a.classroom_id = ?
      `)
      .bind(studentId, classroomId)
      .first<{ total_assignments: number; completed_assignments: number; avg_score: number }>();

    const progress = result?.total_assignments
      ? Math.round((result.completed_assignments / result.total_assignments) * 100)
      : 0;

    // Award points based on progress
    const points = Math.floor(progress / 10) * 10;

    await this.db
      .prepare('UPDATE classroom_students SET progress = ?, points = ? WHERE classroom_id = ? AND user_id = ?')
      .bind(progress, points, classroomId, studentId)
      .run();

    // Check for achievements
    if (progress === 100) {
      await this.grantAchievement(studentId, 'classroom_complete', classroomId);
    }
  }

  /**
   * Grant achievement to student
   */
  private async grantAchievement(userId: string, achievementType: string, sourceId: string): Promise<void> {
    const achievementId = `${achievementType}_${sourceId}`;

    const existing = await this.db
      .prepare('SELECT * FROM user_achievements WHERE achievement_id = ? AND user_id = ?')
      .bind(achievementId, userId)
      .first();

    if (!existing) {
      const now = Date.now();
      await this.db
        .prepare(
          'INSERT INTO user_achievements (achievement_id, user_id, progress, completed, completed_at) VALUES (?, ?, ?, ?, ?)'
        )
        .bind(achievementId, userId, 100, true, now)
        .run();
    }
  }

  /**
   * Generate unique classroom code
   */
  private async generateClassCode(): Promise<string> {
    const characters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Remove confusing characters

    while (true) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += characters.charAt(Math.floor(Math.random() * characters.length));
      }

      const existing = await this.db
        .prepare('SELECT id FROM classrooms WHERE code = ?')
        .bind(code)
        .first();

      if (!existing) {
        return code;
      }
    }
  }

  /**
   * Get classroom statistics
   */
  async getClassroomStats(classroomId: string): Promise<{
    totalAssignments: number;
    completedSubmissions: number;
    averageScore: number;
    averageProgress: number;
    totalPoints: number;
  }> {
    const result = await this.db
      .prepare(`
        SELECT
          COUNT(DISTINCT a.id) as total_assignments,
          COUNT(s.id) as completed_submissions,
          AVG(s.score) as average_score,
          AVG(cs.progress) as average_progress,
          SUM(cs.points) as total_points
        FROM classrooms c
        LEFT JOIN assignments a ON c.id = a.classroom_id
        LEFT JOIN submissions s ON a.id = s.assignment_id
        LEFT JOIN classroom_students cs ON c.id = cs.classroom_id
        WHERE c.id = ?
      `)
      .bind(classroomId)
      .first<any>();

    return {
      totalAssignments: result?.total_assignments || 0,
      completedSubmissions: result?.completed_submissions || 0,
      averageScore: Math.round(result?.average_score || 0),
      averageProgress: Math.round(result?.average_progress || 0),
      totalPoints: result?.total_points || 0,
    };
  }

  /**
   * Get student statistics across all classrooms
   */
  async getStudentStats(studentId: string): Promise<{
    totalClassrooms: number;
    totalAssignments: number;
    completedAssignments: number;
    averageScore: number;
    totalPoints: number;
    badges: string[];
  }> {
    const result = await this.db
      .prepare(`
        SELECT
          COUNT(DISTINCT cs.classroom_id) as total_classrooms,
          COUNT(DISTINCT a.id) as total_assignments,
          COUNT(s.id) as completed_assignments,
          AVG(s.score) as average_score,
          SUM(cs.points) as total_points
        FROM classroom_students cs
        LEFT JOIN assignments a ON cs.classroom_id = a.classroom_id
        LEFT JOIN submissions s ON a.id = s.assignment_id AND s.student_id = cs.user_id
        WHERE cs.user_id = ?
      `)
      .bind(studentId)
      .first<any>();

    const badgesResult = await this.db
      .prepare('SELECT badges FROM classroom_students WHERE user_id = ?')
      .bind(studentId)
      .all<{ badges: string }>();

    const badgesSet = new Set<string>();
    for (const row of badgesResult.results || []) {
      const badges = JSON.parse(row.badges || '[]');
      badges.forEach((badge: string) => badgesSet.add(badge));
    }

    return {
      totalClassrooms: result?.total_classrooms || 0,
      totalAssignments: result?.total_assignments || 0,
      completedAssignments: result?.completed_assignments || 0,
      averageScore: Math.round(result?.average_score || 0),
      totalPoints: result?.total_points || 0,
      badges: Array.from(badgesSet),
    };
  }
}
