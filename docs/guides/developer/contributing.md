# Contributing Guide

Thank you for considering contributing to SuperInstance.AI! This guide will help you understand the contribution process.

---

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Contribution Areas](#contribution-areas)
- [Submission Guidelines](#submission-guidelines)
- [Review Process](#review-process)
- [Recognition](#recognition)

---

## Code of Conduct

### Our Pledge

We are committed to providing a welcoming and inclusive environment. Please:

- Be respectful and inclusive
- Use welcoming and inclusive language
- Be collaborative
- Focus on what is best for the community

### Unacceptable Behavior

- Harassment or discrimination
- Personal attacks
- Public or private harassment
- Publishing others' private information
- Other unethical or unprofessional conduct

---

## Getting Started

### 1. Fork and Clone

```bash
# Fork the repository on GitHub
# Then clone your fork
git clone https://github.com/YOUR_USERNAME/cognitivemill.git
cd cognitivemill

# Add upstream remote
git remote add upstream https://github.com/SuperInstance/cognitivemill.git
```

### 2. Set Up Development Environment

Follow the [Development Setup Guide](./dev-setup.md) to configure your environment.

### 3. Choose an Issue

Look for issues labeled:
- `good first issue` - Good for newcomers
- `help wanted` - Community contributions welcome
- `enhancement` - New features
- `bug` - Bug fixes

---

## Contribution Areas

### Backend Workers

Areas where you can contribute:

| Worker | Status | Tasks |
|--------|--------|-------|
| Gateway | Active | Rate limiting, caching optimizations |
| Session | Active | WebSocket support, batch operations |
| Memory | Active | Vector search improvements |
| Escalation | Active | New decision factors, ML models |
| Training Collector | Active | Quality scoring, export formats |
| Godot Integration | Active | RPC methods, hot reload |
| Bazaar | Active | Moderation tools, licensing |
| Gamification | Active | New achievements, challenges |

### Theia Extensions

| Extension | Tasks |
|-----------|-------|
| si-agent-director | UI improvements, new visualizations |
| si-bazaar | Search, filtering, purchase flow |
| si-cost-analytics | Reports, cost breakdowns |
| si-digital-tutor | New tutoring strategies |
| si-gassist | Voice commands, languages |
| si-multi-model | Model comparison, testing |
| si-outcome-tracker | New metrics, visualizations |
| si-setup-wizard | Onboarding flow |

### Documentation

- API documentation
- User guides
- Developer guides
- Architecture diagrams
- Code examples
- Video tutorials

### Testing

- Unit tests
- Integration tests
- E2E tests with Playwright
- Performance tests
- Security tests

---

## Submission Guidelines

### Pull Request Process

1. **Create a branch**
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make your changes**
   - Write clean, documented code
   - Add tests for new functionality
   - Update relevant documentation
   - Follow the code style guide

3. **Commit your changes**
   ```bash
   git add .
   git commit -m "type: description"
   ```

   Commit types:
   - `feat` - New feature
   - `fix` - Bug fix
   -docs` - Documentation
   - `style` - Formatting
   - `refactor` - Code restructuring
   - `test` - Tests
   - `chore` - Maintenance

4. **Push to your fork**
   ```bash
   git push origin feature/your-feature-name
   ```

5. **Create Pull Request**
   - Go to the original repository
   - Click "New Pull Request"
   - Fill in the PR template

### Pull Request Template

```markdown
## Description
Brief description of the changes

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Testing
- [ ] Unit tests added/updated
- [ ] Integration tests added/updated
- [ ] Manual testing completed

## Checklist
- [ ] Code follows style guide
- [ ] Self-review completed
- [ ] Documentation updated
- [ ] No new warnings
- [ ] Tests pass locally
- [ ] Commit messages follow conventions
```

### Code Review Guidelines

As a contributor, you should:

1. **Be responsive** - Address review comments promptly
2. **Be open** - Consider feedback constructively
3. **Explain** - Help reviewers understand your changes
4. **Test** - Ensure all tests pass before requesting review

As a reviewer, you should:

1. **Be constructive** - Provide helpful, specific feedback
2. **Be respectful** - Comment on the code, not the person
3. **Be thorough** - Check for bugs, edge cases, and improvements
4. **Be timely** - Try to review within 48 hours

---

## Review Process

### Stages

1. **Automated Checks**
   - CI pipeline runs tests
   - Linting checks
   - Type checking
   - Security scanning

2. **Code Review**
   - At least one maintainer approval required
   - All review comments addressed
   - No unresolved conversations

3. **Integration Testing**
   - Tested in staging environment
   - Performance validated
   - Security review for sensitive changes

4. **Merge**
   - Squashed to maintain clean history
   - Release notes updated
   - Deployed to staging first

### Timeframes

| PR Type | Expected Review Time |
|---------|---------------------|
| Bug fix (critical) | 24 hours |
| Feature | 1 week |
| Documentation | 3 days |
| Refactoring | 1 week |

---

## Coding Standards

### TypeScript

```typescript
// Use JSDoc for exported functions
/**
 * Calculates the XP required for a level
 * @param level - The target level
 * @returns XP required
 */
export function xpForLevel(level: number): number {
  return BASE_XP * Math.pow(MULTIPLIER, level - 1);
}

// Use meaningful names
const studentProgress = getStudentProgress(studentId);

// Prefer const over let
const config = { maxRetries: 3 };

// Use async/await over promises
const result = await fetchData();
```

### Error Handling

```typescript
// Always handle errors
try {
  await processRequest(data);
} catch (error) {
  console.error('Processing failed:', error);
  throw new Error(`Failed to process: ${error.message}`);
}

// Use custom error types
export class ValidationError extends Error {
  constructor(public field: string, message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}
```

### Testing

```typescript
// Arrange, Act, Assert
describe('escalation engine', () => {
  it('should route high stakes to human tier', () => {
    // Arrange
    const engine = new EscalationEngine();
    const context = createContext('student1', 'critical', '...');
    context.stakes = 0.9;

    // Act
    const decision = engine.routeDecision(context);

    // Assert
    expect(decision.source).toBe('human');
  });
});
```

---

## Recognition

### Contributor Tiers

| Tier | Requirements | Benefits |
|------|--------------|----------|
| Bronze | 1+ merged PRs | Name in contributors |
| Silver | 5+ merged PRs | Discord role |
| Gold | 10+ merged PRs | Special badge |
| Platinum | 25+ merged PRs | Maintainer access |

### Special Recognition

- **Bug Hunter** - For critical bug fixes
- **Documentation Hero** - For docs contributions
- **Test Champion** - For test improvements
- **Security Researcher** - For security findings

---

## Questions?

- **GitHub Issues**: For bugs and feature requests
- **GitHub Discussions**: For questions and ideas
- **Discord**: For real-time chat
- **Email**: contributors@superinstance.ai

---

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

---

Thank you for contributing to SuperInstance.AI!

---

*Last updated: 2026-01-11*
