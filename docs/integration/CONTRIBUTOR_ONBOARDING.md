# Contributor Onboarding Guide

Welcome to the SuperInstance.AI community! This guide will help you get started with contributing to the project, whether you're a developer, designer, writer, or community enthusiast.

## Table of Contents

1. [Joining the Community](#joining-the-community)
2. [Understanding the Project](#understanding-the-project)
3. [Development Setup](#development-setup)
4. [Contributing Guidelines](#contributing-guidelines)
5. [Project Structure](#project-structure)
6. [Development Workflow](#development-workflow)
7. [Code Standards](#code-standards)
8. [Testing Requirements](#testing-requirements)
9. [Documentation Standards](#documentation-standards)
10. [Community Guidelines](#community-guidelines)

## Joining the Community

### Where to Connect

1. **GitHub Repository**
   - Main development hub
   - Issues and pull requests
   - Code reviews and discussions

2. **Discord Server**
   - Real-time chat with developers
   - Help channels for questions
   - Show and tell for contributions

3. **Community Forums**
   - Long-form discussions
   - Feature requests and feedback
   - Showcase and feedback

### Getting Started

1. **Star the Repository**
   ```bash
   # GitHub star helps visibility
   ```

2. **Join Our Community**
   - Introduce yourself in Discord #introductions
   - Let us know your interests and skills
   - Ask any questions you have

3. **Subscribe to Updates**
   - Watch the repository for notifications
   - Join our newsletter for updates
   - Follow us on social media

## Understanding the Project

### Vision and Mission

SuperInstance.AI is building the world's first in-game vibe-coding platform where creators can step inside their game world and speak it into existence using AI agents.

**Mission Statement**:
> "Enter the world. Speak your vision. Watch it become reality."

### Core Technologies

| Component | Technology | Purpose |
|-----------|------------|---------|
| **IDE Framework** | Eclipse Theia | Extensible IDE foundation |
| **AI Integration** | Confucius Patterns | Advanced AI coding |
| **Game Engine** | Godot 4.4+ | Visual game creation |
| **Memory System** | 6-tier hierarchy | Knowledge retention |
| **Orchestration** | LangGraph | Multi-agent coordination |

### Architecture Overview

```
SuperInstance.AI Architecture
├── Frontend (Theia IDE)
│   ├── Extensions (14 total)
│   ├── VSCode-compatible
│   └── Real-time collaboration
├── Backend Workers (26 total)
│   ├── Memory & Confucius
│   ├── LangGraph Orchestration
│   ├── SLM Swarm
│   ├── Asset Generation
│   └── Integration Services
├── Game Engines
│   ├── Godot (MicroVerse)
│   ├── Minetest (Luanti)
│   └── Unreal (OpenRTS)
└── External APIs
    ├── OpenAI / ElevenLabs
    ├── Spreader Vector Database
    └── Cloudflare Services
```

### Key Concepts

- **Vibe-Coding**: The ability to code by speaking while inside the game
- **Multi-Agent Teams**: AI agents working together on complex tasks
- **6-tier Memory**: Hierarchical knowledge system
- **Self-Modifying IDE**: The AI can improve its own tools
- **Family-Friendly**: Designed for parents and children creating together

## Development Setup

### Prerequisites

Before you start, ensure you have:

- **Node.js**: 18.0.0 or higher
- **pnpm**: Package manager (required)
- **Git**: Version control
- **Docker**: For containerized development
- **Basic knowledge**: TypeScript, React, Cloudflare Workers

### System Setup

1. **Clone the Repository**
   ```bash
   # Clone with full history
   git clone https://github.com/SuperInstance/SuperInstance-ai
   cd SuperInstance-ai

   # Configure git
   git config user.name "Your Name"
   git config user.email "your.email@example.com"
   ```

2. **Install Dependencies**
   ```bash
   # Install pnpm if not already installed
   npm install -g pnpm

   # Install all dependencies
   pnpm install

   # Verify installation
   pnpm run test:all
   ```

3. **Environment Configuration**
   ```bash
   # Copy environment template
   cp .env.example .env

   # Edit your configuration
   nano .env

   # Required environment variables
   OPENAI_API_KEY=your_openai_key
   ELEVENLABS_API_KEY=your_elevenlabs_key
   NODE_ENV=development
   ```

4. **Setup Development Databases**
   ```bash
   # Create D1 database
   pnpm d1:create

   # Create KV namespace
   pnpm kv:create

   # Run migrations
   pnpm d1:migrate
   ```

### IDE Setup

1. **VS Code / Theia Setup**
   ```json
   // .vscode/settings.json
   {
     "typescript.preferences.preferTypeOnlyAutoImports": true,
     "editor.formatOnSave": true,
     "editor.codeActionsOnSave": {
       "source.fixAll.eslint": true
     },
     "files.associations": {
       "*.ts": "typescript"
     }
   }
   ```

2. **Recommended Extensions**
   - ESLint
   - Prettier
   - TypeScript Importer
   - GitLens
   - Docker

3. **Theia IDE Development**
   ```bash
   # Start Theia development
   cd apps/theia-ide
   yarn install
   yarn watch

   # Theia will be available at http://localhost:3000
   ```

## Contributing Guidelines

### Types of Contributions

1. **Code Contributions**
   - New features
   - Bug fixes
   - Performance improvements
   - Testing enhancements

2. **Documentation**
   - API documentation
   - User guides
   - Tutorials
   - Architecture diagrams

3. **Design**
   - UI/UX improvements
   - Game design patterns
   - Asset generation examples
   - User experience flows

4. **Community**
   - Help answer questions
   - Translate content
   - Organize events
   - Share creations

### Getting Your First Contribution

#### Step 1: Find an Issue

1. **Good First Issues**: Look for issues labeled `good first issue`
2. **Help Wanted**: Issues labeled `help wanted`
3. **Bugs**: Fix reported bugs

#### Step 2: Fork and Clone

```bash
# Fork the repository on GitHub
# Clone your fork
git clone https://github.com/YOUR_USERNAME/SuperInstance-ai
cd SuperInstance-ai

# Add upstream remote
git remote add upstream https://github.com/SuperInstance/SuperInstance-ai
```

#### Step 3: Create Branch

```bash
# Create feature branch
git checkout -b feature/your-feature-name

# Or for bug fixes
git checkout -b fix/issue-number-brief-description
```

#### Step 4: Make Changes

1. **Make your changes**
2. **Test thoroughly**
3. **Update documentation if needed**
4. **Run tests**

```bash
# Run tests
pnpm test

# Run type checking
pnpm typecheck

# Run linting
pnpm lint
```

#### Step 5: Commit Changes

```bash
# Stage changes
git add .

# Commit with descriptive message
git commit -m "feat: add new level generation feature

- Implement AI-powered level creation
- Add support for multiple themes
- Include performance optimizations

Closes #123"

# Push to your fork
git push origin feature/your-feature-name
```

#### Step 6: Create Pull Request

1. Go to your fork on GitHub
2. Click "New Pull Request"
3. Select your branch
4. Fill in the PR template
5. Submit for review

### Pull Request Template

```markdown
## Description
Brief description of the changes

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Documentation update
- [ ] Performance improvement
- [ ] Refactoring

## Testing
- [ ] I have tested my changes
- [ ] I have added tests for new functionality
- [ ] I have run the test suite

## Checklist
- [ ] My code follows the style guidelines
- [ ] I have performed a self-review
- [ ] I have commented my code
- [ ] I have updated documentation

## Related Issues
Closes #123
Fixes #456
```

## Project Structure

### Root Level
```
SuperInstance-ai/
├── apps/                    # Applications
│   └── theia-ide/          # Theia IDE application
├── backend/                # Backend services
│   └── workers/           # Cloudflare Workers
├── packages/               # Shared packages
├── godot-microverse/       # Godot integration
├── docs/                  # Documentation
├── scripts/               # Build and deployment scripts
└── tests/                # Integration tests
```

### Backend Workers
```
backend/workers/
├── memory/               # Memory system with Confucius patterns
├── langgraph/            # Workflow orchestration
├── session/              # Session management
├── asset-generation/     # 2D/3D/audio asset generation
├── voice-pipeline/       # STT/TTS integration
├── slm-swarm/            # Small model orchestration
├── agent-director/       # Multi-agent coordination
└── [19 more workers]
```

### Packages
```
packages/
├── @superinstance/character-sdk/     # AI character system
├── @superinstance/ui-components/     # React component library
├── @superinstance/design-tokens/     # Design system
├── @superinstance/animation/          # Animation utilities
├── @superinstance/juice/              # Game feel effects
├── @superinstance/holos-toolkit/      # Holographic tools
└── @superinstance/tool-stdlib/        # Standard tool library
```

### Documentation
```
docs/
├── api/                    # API reference
├── user/                   # User guides
├── integration/            # Integration documentation
├── architecture/           # Architecture diagrams
├── troubleshooting/        # Help and support
└── community/              # Community resources
```

## Development Workflow

### 1. Development Process

```mermaid
graph TD
    A[Choose Issue] --> B[Fork Repository]
    B --> C[Create Branch]
    C --> D[Make Changes]
    D --> E[Test Changes]
    E --> F[Submit PR]
    F --> G[Code Review]
    G --> H[Merge]
```

### 2. Git Workflow

```bash
# Update from main before starting work
git fetch upstream
git checkout main
git merge upstream/main

# Create new branch from main
git checkout -b feature/amazing-feature

# Work on your changes
git add .
git commit -m "feat: add amazing feature"

# Push to your fork
git push origin feature/amazing-feature

# Create PR
# Go to GitHub and create PR from your fork
```

### 3. Code Review Process

1. **Automated Checks**
   - ESLint for code quality
   - Type checking
   - Test coverage
   - Security scans

2. **Manual Review**
   - Code review by maintainers
   - Architecture review
   - Performance review
   - Documentation review

3. **Feedback and Iteration**
   - Address review comments
   - Make requested changes
   - Respond to reviewer comments

## Code Standards

### TypeScript Standards

```typescript
// Use strict TypeScript configuration
// Always define types

interface User {
  id: string;
  name: string;
  preferences: UserPreferences;
}

// Use interface for objects, type for unions
type UserRole = 'admin' | 'user' | 'guest';

// Use meaningful variable names
const fetchUserData = async (userId: string): Promise<User> => {
  // Implementation
};
```

### Code Organization

```typescript
// 1. Imports
import { Router } from 'itty-router';
import { SecurityUtils } from '@superinstance/security';

// 2. Interfaces and Types
interface MyServiceConfig {
  apiKey: string;
  timeout: number;
}

// 3. Constants
const DEFAULT_TIMEOUT = 5000;
const MAX_RETRIES = 3;

// 4. Main Class/Function
export class MyService {
  constructor(private config: MyServiceConfig) {}

  // 5. Methods
  async execute(): Promise<Result> {
    // Implementation
  }
}

// 6. Exports
export default MyService;
```

### Error Handling

```typescript
// Use proper error handling
class ServiceError extends Error {
  constructor(
    message: string,
    public code: string,
    public details?: any
  ) {
    super(message);
    this.name = 'ServiceError';
  }
}

// Handle async operations properly
try {
  const result = await riskyOperation();
  return result;
} catch (error) {
  if (error instanceof ServiceError) {
    logger.error('Service error:', error);
    throw error;
  }

  logger.error('Unexpected error:', error);
  throw new ServiceError('Internal server error', 'INTERNAL_ERROR');
}
```

### Testing Requirements

#### Unit Tests

```typescript
// Use descriptive test names
describe('UserService', () => {
  let userService: UserService;
  let mockUserRepository: jest.Mocked<UserRepository>;

  beforeEach(() => {
    mockUserRepository = mockRepository();
    userService = new UserService(mockUserRepository);
  });

  describe('getUser', () => {
    it('should return user by id', async () => {
      // Arrange
      const userId = 'user123';
      const expectedUser = { id: userId, name: 'John' };
      mockUserRepository.getUser.mockResolvedValue(expectedUser);

      // Act
      const result = await userService.getUser(userId);

      // Assert
      expect(result).toEqual(expectedUser);
      expect(mockUserRepository.getUser).toHaveBeenCalledWith(userId);
    });

    it('should throw error if user not found', async () => {
      // Arrange
      mockUserRepository.getUser.mockResolvedValue(null);

      // Act & Assert
      await expect(userService.getUser('nonexistent'))
        .rejects.toThrow('User not found');
    });
  });
});
```

#### Integration Tests

```typescript
// Integration tests should be comprehensive
describe('LevelGenerationIntegration', () => {
  let memoryService: MemoryService;
  let langGraphEngine: LangGraphEngine;
  let testEnv: TestEnvironment;

  beforeAll(async () => {
    testEnv = await createTestEnvironment();
    memoryService = testEnv.getMemoryService();
    langGraphEngine = testEnv.getLangGraphEngine();
  });

  afterAll(async () => {
    await testEnvironment.cleanup();
  });

  it('should generate level with AI and store in memory', async () => {
    // Given
    const levelRequest = {
      theme: 'fantasy',
      complexity: 5,
      size: 'medium'
    };

    // When
    const result = await langGraphEngine.generateLevel(levelRequest);

    // Then
    expect(result.success).toBe(true);
    expect(result.level).toBeDefined();

    // Verify stored in memory
    const memories = await memoryService.getMemories({
      type: 'level',
      limit: 1
    });
    expect(memories.items.length).toBeGreaterThan(0);
  });
});
```

#### Test Coverage Requirements

- **Minimum Coverage**: 80%
- **Critical Paths**: 95%
- **New Features**: 100%

```bash
# Run tests with coverage
pnpm test:coverage

# Check coverage report
open coverage/index.html
```

## Documentation Standards

### API Documentation

```markdown
# API Reference

## Endpoint: GET /api/users

### Description
Get all users in the system

### Parameters
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `limit` | number | No | Maximum results to return |
| `offset` | number | No | Offset for pagination |

### Response
```json
{
  "users": [
    {
      "id": "user123",
      "name": "John Doe",
      "email": "john@example.com"
    }
  ],
  "total": 1
}
```

### Example
```bash
curl -X GET "https://api.example.com/api/users?limit=10"
```
```

### Code Documentation

```typescript
/**
 * Service for managing user authentication and sessions.
 *
 * This service handles user login, logout, and session management
 * with JWT token-based authentication.
 *
 * @example
 * ```typescript
 * const authService = new AuthService();
 * const user = await authService.login('user@example.com', 'password');
 * ```
 */
export class AuthService {
  /**
   * Authenticate a user with credentials
   *
   * @param email - User's email address
   * @param password - User's password
   * @returns Authenticated user object with JWT token
   * @throws AuthenticationError if credentials are invalid
   */
  async login(email: string, password: string): Promise<User> {
    // Implementation
  }

  /**
   * Verify JWT token and return user data
   *
   * @param token - JWT token to verify
   * @returns User object if token is valid
   * @throws AuthenticationError if token is invalid
   */
  async verifyToken(token: string): Promise<User> {
    // Implementation
  }
}
```

### Documentation Structure

```
docs/
├── README.md                    # Root documentation
├── api/                         # API documentation
│   ├── TEMPLATE.md              # API reference template
│   ├── memory/                  # Worker-specific docs
│   ├── langgraph/
│   └── session/
├── user/                        # User guides
│   ├── GETTING_STARTED.md       # Quick start
│   ├── LEVEL_DESIGN.md          # Tutorials
│   └── FAMILY_MODE.md           # Special guides
├── integration/                 # Integration docs
│   ├── COMPONENT_INTERACTION_PATTERNS.md
│   └── PLUGINS.md
└── architecture/                # Technical docs
    ├── SYSTEM_OVERVIEW.md
    └── DATA_FLOW.md
```

## Community Guidelines

### Code of Conduct

1. **Be Respectful**: Treat everyone with respect and kindness
2. **Be Inclusive**: Welcome contributors from all backgrounds
3. **Be Helpful**: Offer help and accept help graciously
4. **Be Patient**: Everyone starts somewhere
5. **Be Collaborative**: Work together for the greater good

### Communication Guidelines

#### GitHub Communication

- **Issues**: Be specific and provide reproduction steps
- **Pull Requests**: Be descriptive about changes made
- **Discussions**: Ask questions and share knowledge

#### Discord Communication

- Use appropriate channels for topics
- Be patient with response times
- Keep discussions respectful and on-topic

#### Email Communication

- Use clear subject lines
- Be concise and to the point
- Include context when needed

### Giving Feedback

1. **Be Specific**: "This button doesn't work" → "The submit button on the login page doesn't respond when clicked"
2. **Be Constructive**: Focus on improvement, not criticism
3. **Be Kind**: Remember there's a human behind the code
4. **Be Patient**: Allow time for response and action

### Receiving Feedback

1. **Listen Carefully**: Understand the feedback before responding
2. **Be Open**: Consider all feedback, even if you disagree
3. **Be Grateful**: Thank people for taking time to help
4. **Be Responsive**: Respond to feedback in a timely manner

### Recognition and Appreciation

1. **Shout Outs**: Give credit to contributors in PRs and commits
2. **Feature Credits**: Acknowledge people who help shape features
3. **Community Spotlight**: Highlight outstanding community members
4. **Thank You**: Always say thank you for contributions

## Advanced Topics

### Architecture Decision Records

When making significant architectural decisions, create an ADR:

```markdown
# ADR-001: Use Cloudflare Workers for Backend

## Status
Accepted

## Context
We need a scalable, secure backend that can handle global traffic with minimal maintenance.

## Decision
Use Cloudflare Workers for all backend services.

## Consequences
- Pros: Global CDN, automatic scaling, security features
- Cons: Cold start latency, vendor lock-in
```

### Performance Considerations

```typescript
// Always consider performance
export class OptimizedService {
  private cache = new Map<string, any>();

  // Use cache appropriately
  async getData(id: string): Promise<any> {
    const cached = this.cache.get(id);
    if (cached) {
      return cached;
    }

    const data = await this.fetchFromDatabase(id);
    this.cache.set(id, data);
    return data;
  }

  // Use efficient data structures
  private index: Map<string, Set<string>> = new Map();

  // Batch operations when possible
  async batchUpdate(updates: Update[]): Promise<void> {
    await this.database.beginTransaction();
    try {
      for (const update of updates) {
        await this.applyUpdate(update);
      }
      await this.database.commit();
    } catch (error) {
      await this.database.rollback();
      throw error;
    }
  }
}
```

### Security Best Practices

```typescript
// Always validate inputs
export class SecureService {
  async processData(input: unknown): Promise<any> {
    // Validate input structure
    if (!this.isValidInput(input)) {
      throw new Error('Invalid input');
    }

    // Sanitize data
    const sanitized = this.sanitizeInput(input);

    // Process securely
    return await this.process(sanitized);
  }

  // Use proper error handling without exposing sensitive data
  handleError(error: Error): never {
    // Log detailed error for debugging
    logger.error('Service error:', {
      message: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString()
    });

    // Return generic error to client
    throw new Error('An internal error occurred');
  }
}
```

## Resources and Support

### Getting Help

1. **Documentation**: Check existing docs first
2. **Issues**: Search GitHub issues, create new ones if needed
3. **Discord**: Join our community for real-time help
4 **Discussions**: Use GitHub discussions for broader topics

### Learning Resources

1. **Theia IDE Documentation**: [Eclipse Theia docs](https://theia-ide.org/)
2. **Cloudflare Workers**: [Cloudflare docs](https://developers.cloudflare.com/workers/)
3. **TypeScript**: [TypeScript handbook](https://www.typescriptlang.org/docs/)
4. **Game Development**: [Godot docs](https://docs.godotengine.org/)

### Tools

1. **Development**: VS Code, Theia, Docker
2. **Testing**: Vitest, Jest, Playwright
3. **Linting**: ESLint, Prettier
4. **Build**: Turbo, pnpm

### Community Events

1. **Weekly Sync**: Every Tuesday at 15:00 UTC
2. **Code Review Sessions**: Every Thursday at 16:00 UTC
3. **Community Showcase**: First Friday of each month
4. **Office Hours**: By appointment

## Final Checklist

Before submitting your first contribution:

- [ ] I have read the contributing guidelines
- [ ] I have joined the community channels
- [ ] I have set up my development environment
- [ ] I have tested my changes thoroughly
- [ ] I have updated documentation if needed
- [ ] I have run the linting and type checking
- [ ] I have created a descriptive pull request
- [ ] I have linked to any related issues

## Welcome Aboard! 🎉

We're excited to have you join the SuperInstance.AI community. Together, we're building the future of game creation - where anyone can step inside their imagination and bring it to life.

Remember: every contribution, big or small, helps make SuperInstance.AI better for everyone.

**Let's create something amazing together!** 🚀

---

**Need help?**
- Join our [Discord server](https://discord.gg/superinstance)
- Check out our [community forum](https://forum.superinstance.ai)
- Email us at hello@superinstance.ai