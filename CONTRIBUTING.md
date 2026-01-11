# Contributing to SuperInstance.AI

Thank you for your interest in contributing to SuperInstance.AI! This document provides guidelines and instructions for contributing.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Coding Standards](#coding-standards)
- [Commit Messages](#commit-messages)
- [Pull Request Process](#pull-request-process)
- [Testing Guidelines](#testing-guidelines)

---

## Code of Conduct

### Our Pledge

We are committed to providing a welcoming and inclusive environment for all contributors. Please be respectful and constructive in all interactions.

### Standards

- Use welcoming and inclusive language
- Respect differing viewpoints and experiences
- Gracefully accept constructive criticism
- Focus on what is best for the community
- Show empathy towards other community members

---

## Getting Started

### Prerequisites

- Node.js 18 or higher
- pnpm 8 or higher
- Git
- A code editor (VS Code recommended)

### Initial Setup

```bash
# Fork and clone the repository
git clone https://github.com/YOUR_USERNAME/superinstance.ai.git
cd superinstance.ai

# Add upstream remote
git remote add upstream https://github.com/SuperInstance/superinstance.ai.git

# Install dependencies
pnpm install

# Create a feature branch
git checkout -b feature/your-feature-name
```

---

## Development Workflow

### 1. Find an Issue

Look for issues labeled `good first issue` or `help wanted`. If you have your own idea, please open an issue first to discuss it.

### 2. Create a Branch

```bash
git checkout -b feature/your-feature-name
```

Branch naming conventions:
- `feature/` - New features
- `fix/` - Bug fixes
- `docs/` - Documentation updates
- `refactor/` - Code refactoring
- `test/` - Test additions or updates
- `chore/` - Maintenance tasks

### 3. Make Your Changes

- Write clean, idiomatic code
- Follow the coding standards below
- Add tests for new functionality
- Update documentation as needed

### 4. Run Tests

```bash
pnpm test
pnpm typecheck
pnpm lint
```

### 5. Commit Your Changes

Follow the [Commit Messages](#commit-messages) guidelines.

### 6. Pull Request

Create a pull request with:
- Clear title and description
- Reference to related issue
- Screenshots for UI changes (if applicable)
- List of changes made

---

## Coding Standards

### TypeScript

```typescript
// Use interfaces for object shapes
interface User {
  id: string;
  name: string;
  email: string;
}

// Use type aliases for unions and primitives
type ID = string;
type Status = 'pending' | 'active' | 'complete';

// Use const assertions for objects
const config = {
  apiUrl: 'https://api.example.com',
  timeout: 5000,
} as const;

// Use async/await over Promises
async function fetchData(): Promise<User> {
  const response = await fetch(config.apiUrl);
  return response.json();
}

// Use template literals for multi-line strings
const message = `Hello, ${user.name}!`;

// Use optional chaining
const city = user?.address?.city;

// Use nullish coalescing
const timeout = config.timeout ?? 3000;
```

### React/JSX

```tsx
// Use function components with hooks
function MyComponent({ title }: { title: string }) {
  const [count, setCount] = useState(0);

  return (
    <div className="my-component">
      <h1>{title}</h1>
      <button onClick={() => setCount(c => c + 1)}>
        Count: {count}
      </button>
    </div>
  );
}

// Use meaningful component names
// Use props destructuring
// Avoid inline functions in render
// Use React.memo for expensive components
```

### File Organization

```
feature-name/
├── index.ts          # Main entry point, exports
├── types.ts          # Type definitions
├── utils.ts          # Utility functions
├── config.ts         # Configuration
├── api.ts            # API functions
├── components/       # React components
│   ├── ComponentA.tsx
│   └── ComponentB.tsx
├── hooks/            # Custom hooks
│   └── useFeature.ts
├── tests/            # Tests
│   └── feature.test.ts
└── README.md         # Documentation
```

---

## Commit Messages

Follow the Conventional Commits specification:

```
<type>[optional scope]: <description>

[optional body]

[optional footer(s)]
```

### Types

- `feat`: A new feature
- `fix`: A bug fix
- `docs`: Documentation only changes
- `style`: Changes that do not affect the meaning of the code
- `refactor`: A code change that neither fixes a bug nor adds a feature
- `perf`: A code change that improves performance
- `test`: Adding missing tests or correcting existing tests
- `build`: Changes that affect the build system or external dependencies
- `ci`: Changes to CI configuration files and scripts
- `chore`: Other changes that don't modify src or test files
- `revert`: Reverts a previous commit

### Examples

```
feat(worker): add session timeout handling

Fix session worker to properly handle timeout conditions
when external APIs take too long to respond.

Closes #123
```

```
fix(extension): resolve memory leak in voice assistant

The audio buffer was not being released after use, causing
memory to accumulate over time.

Fixes #456
```

```
docs(readme): update installation instructions

Add prerequisite requirements for Go and Rust toolchains.
```

---

## Pull Request Process

### PR Title

Use the same format as commit messages:

```
feat(worker): add session timeout handling
```

### PR Description

Include:

- **Summary**: Brief description of changes
- **Motivation**: Why this change is needed
- **Changes**: List of files modified
- **Testing**: How you tested the changes
- **Screenshots**: For UI changes
- **Related Issues**: Links to related issues

### Review Process

1. **Automated Checks**: All CI checks must pass
2. **Code Review**: At least one maintainer approval required
3. **Address Feedback**: Make requested changes
4. **Approval**: PR approved and merged

---

## Testing Guidelines

### Unit Tests

- Write tests for all new functions
- Aim for >80% code coverage
- Use descriptive test names
- Test edge cases

```typescript
describe('UserService', () => {
  describe('createUser', () => {
    it('should create a new user with valid data', async () => {
      const user = await createUser({
        name: 'Test User',
        email: 'test@example.com',
      });

      expect(user.id).toBeDefined();
      expect(user.name).toBe('Test User');
    });

    it('should throw error for duplicate email', async () => {
      await expectAsync(
        async () => {
          await createUser({
            name: 'Test User',
            email: 'existing@example.com',
          });
        }
      ).rejects.toThrow('Email already exists');
    });
  });
});
```

### Integration Tests

- Test component interactions
- Test API endpoints
- Test database operations

### E2E Tests

- Test critical user flows
- Use Playwright for browser tests
- Keep tests maintainable

---

## Questions?

- Open an issue for discussion
- Ask in Discord: https://discord.superinstance.ai
- Email: support@superinstance.ai

---

Thank you for contributing to SuperInstance.AI! 🎉
