# Contributing to SuperInstance.AI

Thank you for your interest in contributing to SuperInstance.AI! This document provides guidelines and instructions for contributing.

---

## Table of Contents

1. [Code of Conduct](#code-of-conduct)
2. [Types of Contributions](#types-of-contributions)
3. [Before You Contribute](#before-you-contribute)
4. [Development Workflow](#development-workflow)
5. [Pull Request Process](#pull-request-process)
6. [Coding Standards](#coding-standards)
7. [Testing Guidelines](#testing-guidelines)
8. [Documentation Standards](#documentation-standards)
9. [Getting Help](#getting-help)

---

## Code of Conduct

### Our Pledge

We are committed to providing a welcoming and inclusive environment for all contributors. Please be respectful and constructive in all interactions.

### Our Standards

- **Be respectful**: Treat others with dignity and respect
- **Be inclusive**: Welcome diverse perspectives and backgrounds
- **Be collaborative**: Work together to solve problems
- **Be constructive**: Provide helpful feedback and suggestions
- **Be professional**: Maintain professional demeanor at all times

### Reporting Issues

If you encounter any issues or have concerns, please contact us at [conduct@superinstance.ai](mailto:conduct@superinstance.ai)

---

## Types of Contributions

We welcome many types of contributions:

### Code Contributions

- Bug fixes
- New features
- Performance improvements
- Refactoring
- Test improvements

### Documentation Contributions

- Documentation improvements
- Tutorial creation
- Example code
- Video tutorials
- Translation

### Design Contributions

- UI/UX improvements
- Accessibility enhancements
- Visual design improvements
- Icon and graphics design

### Community Contributions

- Answering questions in discussions
- Triaging issues
- Reviewing pull requests
- Mentoring new contributors
- Organizing events

---

## Before You Contribute

### 1. Set Up Your Development Environment

Follow the [Developer Getting Started Guide](./getting-started.md) to set up your environment.

### 2. Check Existing Issues

Search [GitHub Issues](https://github.com/SuperInstance/SuperInstance-ai/issues) to see if someone else is already working on similar issues.

### 3. Discuss Your Plans

For major contributions, please open a discussion or issue first to discuss your plans. This helps avoid duplication of effort.

---

## Development Workflow

### Step 1: Fork and Clone

```bash
# Fork the repository on GitHub
# Then clone your fork
git clone https://github.com/YOUR_USERNAME/SuperInstance-ai.git
cd SuperInstance-ai

# Add upstream remote
git remote add upstream https://github.com/SuperInstance/SuperInstance-ai.git
```

### Step 2: Create a Branch

Use conventional branch names:

```bash
# For new features
git checkout -b feature/your-feature-name

# For bug fixes
git checkout -b fix/your-bug-fix

# For documentation
git checkout -b docs/your-doc-change

# For refactoring
git checkout -b refactor/your-refactor
```

### Step 3: Make Your Changes

- Write clean, readable code
- Follow [Coding Standards](#coding-standards)
- Write tests for your changes
- Update documentation

### Step 4: Test Your Changes

```bash
# Run linting
pnpm lint

# Run type checking
pnpm typecheck

# Run tests
pnpm test

# Run integration tests
pnpm test:integration

# Run E2E tests
pnpm test:e2e
```

### Step 5: Commit Your Changes

Use [Conventional Commits](https://www.conventionalcommits.org/) format:

```bash
# Format: <type>: <description>
git commit -m "feat: add new feature"
git commit -m "fix: resolve bug in memory worker"
git commit -m "docs: update getting started guide"
git commit -m "refactor: improve code structure"
git commit -m "test: add tests for character SDK"
git commit -m "chore: update dependencies"
```

**Types:**
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes (formatting)
- `refactor`: Code refactoring
- `test`: Test additions or changes
- `chore`: Maintenance tasks
- `perf`: Performance improvements
- `ci`: CI/CD changes

### Step 6: Push to Your Fork

```bash
git push origin feature/your-feature-name
```

### Step 7: Create Pull Request

See [Pull Request Process](#pull-request-process)

---

## Pull Request Process

### Creating a Pull Request

1. Go to the [SuperInstance-ai](https://github.com/SuperInstance/SuperInstance-ai) repository
2. Click "Pull Requests" → "New Pull Request"
3. Click "Compare across forks" (if needed)
4. Select your branch
5. Fill out the PR template

### Pull Request Template

```markdown
## Description
<!-- Briefly describe your changes -->

## Type of Change
<!-- Mark with an 'x' -->
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Related Issue
<!-- Link to related issue (e.g., Fixes #123) -->

## Changes Made
<!-- List the main changes -->
-

## Testing
<!-- Describe how you tested your changes -->
- [ ] Unit tests pass
- [ ] Integration tests pass
- [ ] E2E tests pass
- [ ] Manual testing completed

## Screenshots (if applicable)
<!-- Add screenshots for UI changes -->

## Checklist
- [ ] Code follows [coding standards](./code-style.md)
- [ ] Tests added/updated
- [ ] Documentation updated
- [ ] Commit messages follow conventions
- [ ] No new warnings/errors
```

### Pull Request Review Process

1. **Automated Checks**: CI/CD runs tests, linting, type checking
2. **Review**: Maintainers review your code
3. **Feedback**: Address review comments
4. **Approval**: Once approved, your PR will be merged

### Review Guidelines

**For Reviewers:**

- Be constructive and respectful
- Explain reasoning for suggestions
- Approve if changes meet standards
- Request changes if issues found

**For Contributors:**

- Respond to all review comments
- Make requested changes or explain why not
- Ask for clarification if needed

---

## Coding Standards

### General Principles

1. **Readability**: Code should be easy to read and understand
2. **Simplicity**: Favor simple solutions over complex ones
3. **Consistency**: Follow existing patterns in the codebase
4. **Testing**: Write tests for all new code
5. **Documentation**: Document complex logic and public APIs

### TypeScript Guidelines

**Naming Conventions:**

```typescript
// Classes: PascalCase
class UserService {}

// Interfaces: PascalCase with 'I' prefix
interface IUserService {}

// Functions/Variables: camelCase
function getUserData() {}
const userName = 'John';

// Constants: UPPER_SNAKE_CASE
const MAX_RETRY_COUNT = 3;

// Types: PascalCase
type UserData = {
  id: string;
  name: string;
};

// Enums: PascalCase
enum UserRole {
  Admin = 'ADMIN',
  User = 'USER',
}
```

**Code Organization:**

```typescript
// 1. Imports
import { foo } from 'foo';

// 2. Type definitions
interface Props {
  // ...
}

// 3. Constants
const CONSTANT = 'value';

// 4. Class/component definition
export class Component {
  // 5. Private properties
  private property: string;

  // 6. Constructor
  constructor() {}

  // 7. Public methods
  public method(): void {}

  // 8. Private methods
  private helper(): void {}
}
```

**Best Practices:**

```typescript
// Use explicit return types
function getUser(id: string): Promise<User> {
  return fetch(`/api/users/${id}`).then(r => r.json());
}

// Use async/await over promises
async function getUser(id: string): Promise<User> {
  const response = await fetch(`/api/users/${id}`);
  return response.json();
}

// Use const over let
const userName = user.name;

// Use template literals
const message = `Hello, ${userName}!`;

// Use optional chaining
const city = user?.address?.city;

// Use nullish coalescing
const name = userName ?? 'Anonymous';

// Prefer interface for public APIs
interface User {
  id: string;
  name: string;
}

// Prefer type for unions/intersections
type Status = 'pending' | 'success' | 'error';
```

### Python Guidelines

**Follow PEP 8:**

```python
# Imports: standard library, third-party, local
import os
import sys

from fastapi import FastAPI

from app.services import user_service

# Constants: UPPER_SNAKE_CASE
MAX_RETRY_COUNT = 3

# Classes: PascalCase
class UserService:
    pass

# Functions/Variables: snake_case
def get_user_data():
    pass

# Private members: leading underscore
class UserService:
    def _internal_method(self):
        pass
```

### Rust Guidelines

**Follow Rust style guidelines:**

```rust
// Use snake_case for functions and variables
fn get_user_data() -> String {
    String::from("data")
}

// Use PascalCase for types and structs
struct UserData {
    id: String,
    name: String,
}

// Use SCREAMING_SNAKE_CASE for constants
const MAX_RETRY_COUNT: u32 = 3;

// Use Result for error handling
fn get_user(id: &str) -> Result<User, Error> {
    // ...
}
```

---

## Testing Guidelines

### Test Structure

```typescript
import { describe, it, expect, beforeEach, afterEach } from 'vitest';

describe('UserService', () => {
  let service: UserService;

  beforeEach(() => {
    service = new UserService();
  });

  afterEach(() => {
    service.cleanup();
  });

  describe('getUser', () => {
    it('should return user when found', async () => {
      const user = await service.getUser('123');
      expect(user).toBeDefined();
      expect(user.id).toBe('123');
    });

    it('should return null when not found', async () => {
      const user = await service.getUser('999');
      expect(user).toBeNull();
    });

    it('should throw on invalid input', async () => {
      await expect(service.getUser('')).rejects.toThrow();
    });
  });
});
```

### Test Coverage

- Aim for **80%+ code coverage**
- Test all public APIs
- Test error cases
- Test edge cases
- Test integration points

### Test Types

| Type | Purpose | Example |
|------|---------|---------|
| **Unit** | Test single function/class | `userService.getUser()` |
| **Integration** | Test multiple components together | User → Database → Cache |
| **E2E** | Test complete user flows | User login → Dashboard → Logout |

---

## Documentation Standards

### Code Comments

**When to add comments:**

- Explain **why** something is done (not **what**)
- Document complex algorithms
- Add examples for public APIs
- Note workarounds or known issues

```typescript
// GOOD: Explains why
// Using setTimeout to avoid race condition with database transaction
setTimeout(() => callback(), 100);

// BAD: Repeats code
// Set timeout to 100ms
setTimeout(() => callback(), 100);
```

### JSDoc Comments

```typescript
/**
 * Retrieves a user by their ID.
 *
 * @example
 * ```typescript
 * const user = await userService.getUser('123');
 * console.log(user.name);
 * ```
 *
 * @param id - The user's unique identifier
 * @returns The user object, or null if not found
 * @throws {ValidationError} If ID is invalid
 * @throws {DatabaseError} If database query fails
 *
 * @see {@link User} for user object structure
 */
async function getUser(id: string): Promise<User | null> {
  // ...
}
```

### README Files

Each package/worker/extension should have a README with:

1. **Description**: What it does
2. **Installation**: How to install
3. **Usage**: How to use it
4. **API**: Public API reference
5. **Examples**: Code examples
6. **Contributing**: How to contribute

---

## Getting Help

### Documentation

- [Developer Docs](./README.md) - Developer documentation
- [API Docs](../api/README.md) - API reference
- [User Docs](../user/README.md) - User documentation

### Community

- **GitHub Issues**: [github.com/SuperInstance/SuperInstance-ai/issues](https://github.com/SuperInstance/SuperInstance-ai/issues)
- **GitHub Discussions**: [github.com/SuperInstance/SuperInstance-ai/discussions](https://github.com/SuperInstance/SuperInstance-ai/discussions)
- **Discord**: (Coming soon)

### Asking Questions

When asking questions:

1. **Search first**: Check if it's already answered
2. **Be specific**: Provide context and details
3. **Show effort**: Explain what you've tried
4. **Use appropriate channel**: Issue vs Discussion

**Good question example:**

> "I'm trying to add a new backend worker following the getting started guide. I've created the worker directory and added wrangler.toml, but when I run `wrangler dev`, I get 'Error: Could not resolve dependency'. Here's my package.json and wrangler.toml. What am I missing?"

---

## Recognition

### Contributors

All contributors are recognized in:
- [CONTRIBUTORS.md](../../CONTRIBUTORS.md) - Contributor list
- Release notes - For each release
- Annual report - Yearly contributions summary

### Becoming a Maintainer

Active contributors may be invited to become maintainers. Criteria:

- Consistent contributions over 6+ months
- High-quality code reviews
- Active community involvement
- Understanding of codebase

---

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](../../LICENSE).

---

## Additional Resources

- [Developer Getting Started](./getting-started.md)
- [Code Style Guide](./code-style.md)
- [Testing Guide](./testing.md)
- [Architecture Overview](./architecture.md)

---

**Thank you for contributing to SuperInstance.AI! Every contribution helps make the platform better for everyone.**

*Every layer is a mill. Every agent is a millwright. Every contributor is building the future.*
