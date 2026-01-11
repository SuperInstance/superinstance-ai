import { test as base } from '@playwright/test';

/**
 * Test User Fixtures
 *
 * Provides test fixtures with pre-configured users
 */

export interface User {
  id: string;
  email: string;
  password: string;
  name: string;
  role: 'student' | 'instructor' | 'admin';
  avatar?: string;
}

export const TEST_USERS: Record<string, User> = {
  student: {
    id: 'student-user-id',
    email: 'test-student@example.com',
    password: 'StudentPass123!',
    name: 'Test Student',
    role: 'student',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=TestStudent',
  },
  instructor: {
    id: 'instructor-user-id',
    email: 'test-instructor@example.com',
    password: 'InstructorPass123!',
    name: 'Test Instructor',
    role: 'instructor',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=TestInstructor',
  },
  admin: {
    id: 'admin-user-id',
    email: 'test-admin@example.com',
    password: 'AdminPass123!',
    name: 'Test Admin',
    role: 'admin',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=TestAdmin',
  },
  newStudent: {
    id: 'new-student-user-id',
    email: 'new-student@example.com',
    password: 'NewStudentPass123!',
    name: 'New Student',
    role: 'student',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=NewStudent',
  },
  premium: {
    id: 'premium-user-id',
    email: 'premium@example.com',
    password: 'PremiumPass123!',
    name: 'Premium User',
    role: 'student',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=PremiumUser',
  },
};

// ============================================================================
// Test Fixtures
// ============================================================================

type MyFixtures = {
  studentUser: User;
  instructorUser: User;
  adminUser: User;
  newUser: User;
  premiumUser: User;
};

export const test = base.extend<MyFixtures>({
  studentUser: async ({}, use) => {
    await use(TEST_USERS.student);
  },

  instructorUser: async ({}, use) => {
    await use(TEST_USERS.instructor);
  },

  adminUser: async ({}, use) => {
    await use(TEST_USERS.admin);
  },

  newUser: async ({}, use) => {
    await use(TEST_USERS.newStudent);
  },

  premiumUser: async ({}, use) => {
    await use(TEST_USERS.premium);
  },
});

export { expect } from '@playwright/test';

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get user by email
 */
export function getUserByEmail(email: string): User | undefined {
  return Object.values(TEST_USERS).find((user) => user.email === email);
}

/**
 * Get users by role
 */
export function getUsersByRole(role: User['role']): User[] {
  return Object.values(TEST_USERS).filter((user) => user.role === role);
}

/**
 * Get all test users
 */
export function getAllTestUsers(): User[] {
  return Object.values(TEST_USERS);
}

/**
 * Student users
 */
export const STUDENT_USERS = Object.values(TEST_USERS).filter(
  (u) => u.role === 'student'
);

/**
 * Instructor users
 */
export const INSTRUCTOR_USERS = Object.values(TEST_USERS).filter(
  (u) => u.role === 'instructor'
);

/**
 * Admin users
 */
export const ADMIN_USERS = Object.values(TEST_USERS).filter(
  (u) => u.role === 'admin'
);
