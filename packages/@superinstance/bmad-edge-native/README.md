# BMAD Edge-Native Expansion Pack

This expansion pack provides specialized agents, workflows, templates, and best practices for building edge-native applications using SuperInstance.AI architecture.

## Overview

The Edge-Native Expansion Pack extends the BMAD framework with domain-specific knowledge and automation for:

- **Memory-Mapped Communication**: SharedArrayBuffer implementations
- **Device Simulation**: Ephemeral device workers and IoT management
- **High-Performance Simulation**: ECS architecture and 60Hz updates
- **AI Integration**: MCP function calling and semantic caching
- **Security**: Input validation and sanitization
- **Deployment**: Automated CI/CD and infrastructure as code

## Agents

### Core Architecture Agents

#### `edge-native-architect`
**Role**: Systems Architect
**Focus**: Designing edge-native architectures with performance requirements
- Designs low-latency communication patterns
- Implements memory-mapped data structures
- Specifies device simulation strategies
- Optimizes for 60Hz performance targets

#### `performance-optimizer`
**Role**: Performance Engineer
**Focus**: Optimizing edge-native systems for maximum performance
- Implements benchmarking and profiling
- Optimizes hot-reload times (<100ms)
- Fine-tunes concurrent device handling
- Monitors memory efficiency

#### `security-specialist`
**Role**: Security Engineer
**Focus**: Securing edge-native applications
- Implements input validation and sanitization
- Manages security scanning and compliance
- Configures rate limiting and access control
- Monitors security posture

#### `devops-engineer`
**Role**: DevOps Engineer
**Focus**: Deployment and operations
- Implements infrastructure as code
- Manages CI/CD pipelines
- Coordinates blue-green deployments
- Monitors system health

### Simulation Agents

#### `device-simulation-engineer`
**Role**: Simulation Specialist
**Focus**: Device simulation and IoT management
- Designs device simulation frameworks
- Implements ephemeral device workers
- Manages device lifecycle
- Optimizes simulation performance

#### `ecs-simulation-architect`
**Role**: Simulation Architect
**Focus**: Entity Component System design
- Designs ECS architectures for simulation
- Implements physics and game loops
- Manages entity relationships
- Optimizes for 60Hz updates

### AI Integration Agents

#### `ai-integration-architect`
**Role**: AI Systems Architect
**Focus**: Integrating AI capabilities into edge systems
- Designs AI-driven workflows
- Implements MCP function calling
- Manages semantic caching
- Optimizes AI performance

#### `ml-engineer`
**Role**: Machine Learning Engineer
**Focus**: ML model integration and optimization
- Deploys ML models to edge devices
- Implements model optimization techniques
- Manages model lifecycle
- Monitors model performance

## Teams

### `edge-native-architecture-team`
**Composition**:
- `edge-native-architect`
- `performance-optimizer`
- `security-specialist`
- `devops-engineer`

**Focus**: End-to-end edge-native architecture development

### `simulation-development-team`
**Composition**:
- `device-simulation-engineer`
- `ecs-simulation-architect`
- `performance-optimizer`

**Focus**: High-performance simulation development

### `ai-integration-team`
**Composition**:
- `ai-integration-architect`
- `ml-engineer`
- `edge-native-architect`

**Focus**: AI-powered edge-native applications

## Templates

### Architecture Templates

#### `edge-native-architecture-tmpl.yaml`
Template for edge-native system architecture documentation:
- Performance requirements (<100ms hot-reload, <10ms device access)
- Device simulation specifications
- Security considerations
- Deployment strategy

#### `memory-mapped-bridge-tmpl.yaml`
Template for memory-mapped communication design:
- SharedArrayBuffer implementations
- Atomic signaling patterns
- Message queue design
- Performance optimization strategies

#### `ecs-simulation-tmpl.yaml`
Template for ECS simulation architecture:
- Entity and component design
- System architecture patterns
- Physics integration
- Performance optimization

### Deployment Templates

#### `ci-ccd-pipeline-tmpl.yaml`
Template for continuous integration/deployment:
- Multi-stage build pipeline
- Automated testing
- Blue-green deployment strategy
- Canary deployment configuration

#### `infrastructure-as-code-tmpl.yaml`
Template for infrastructure automation:
- Terraform configurations
- Kubernetes deployments
- Security group configurations
- Auto-scaling policies

### Security Templates

#### `security-assessment-tmpl.yaml`
Template for security assessment:
- Input validation requirements
- Security scanning protocols
- Compliance checklist
- Risk assessment matrix

## Tasks

### Architecture Tasks

#### `design-edge-native-architecture.md`
Design comprehensive edge-native architecture:
- Define performance targets
- Specify device simulation requirements
- Design memory-mapped communication
- Plan security strategy

#### `optimize-performance.md`
Optimize edge-native performance:
- Profile system performance
- Identify bottlenecks
- Implement optimizations
- Validate improvements

#### `implement-security-framework.md`
Implement security framework:
- Design input validation
- Configure security scanning
- Implement access control
- Monitor security posture

### Simulation Tasks

#### `design-device-simulation.md`
Design device simulation framework:
- Define device specifications
- Design simulation patterns
- Implement device lifecycle
- Optimize performance

#### `implement-ecs-architecture.md`
Implement ECS architecture:
- Design entity-component systems
- Implement simulation systems
- Integrate physics engines
- Optimize for 60Hz updates

### Deployment Tasks

#### `setup-cicd-pipeline.md`
Set up CI/CD pipeline:
- Configure build stages
- Implement automated testing
- Deploy staging environment
- Coordinate production deployment

#### `implement-blue-green-deployment.md`
Implement blue-green deployment:
- Configure deployment environments
- Implement traffic routing
- Coordinate rollbacks
- Monitor deployment health

## Data

### Knowledge Base

#### `edge-native-patterns.md`
Common patterns for edge-native development:
- Memory-mapped communication patterns
- Device simulation strategies
- Performance optimization techniques
- Security best practices

#### `performance-benchmarks.md`
Performance benchmarks and targets:
- Hot-reload time targets (<100ms)
- Device access targets (<10ms)
- Simulation update targets (<50ms)
- Memory efficiency targets (<512MB)

#### `security-guidelines.md`
Security guidelines and best practices:
- Input validation patterns
- Security scanning protocols
- Compliance requirements
- Risk mitigation strategies

### Technical Specifications

#### `device-simulation-specs.md`
Device simulation specifications:
- Device type classifications
- Simulation precision requirements
- Performance characteristics
- Integration patterns

#### `memory-mapped-communication-specs.md`
Memory-mapped communication specifications:
- SharedArrayBuffer usage patterns
- Atomic signaling protocols
- Message format specifications
- Performance characteristics

#### `ecs-architecture-specs.md`
ECS architecture specifications:
- Entity management patterns
- Component design guidelines
- System architecture rules
- Performance optimization strategies

## Checklists

### Architecture Checklists

#### `edge-native-architecture-checklist.md`
Quality checklist for edge-native architecture:
- Performance requirements validation
- Security compliance verification
- Scalability assessment
- Maintainability evaluation

#### `performance-optimization-checklist.md`
Performance optimization checklist:
- Bottleneck identification
- Optimization implementation
- Performance validation
- Regression prevention

### Deployment Checklists

#### `ci-cd-pipeline-checklist.md`
CI/CD pipeline checklist:
- Build stage validation
- Test coverage verification
- Deployment coordination
- Rollback readiness

#### `blue-green-deployment-checklist.md`
Blue-green deployment checklist:
- Environment preparation
- Traffic routing configuration
- Health monitoring setup
- Rollback procedures

## Expansion Pack Dependencies

This expansion pack extends the core BMAD agents and teams with edge-native domain knowledge:

### Core Agent Extensions
- `analyst` → Enhanced with edge-native performance analysis
- `architect` → Specialized for edge-native architectures
- `dev` → Extended with device simulation expertise
- `pm` → Enhanced with deployment coordination
- `qa` → Extended with performance testing

### Team Extensions
- `team-fullstack` → Enhanced with edge-native components
- `team-ide-minimal` → Extended with simulation debugging

## Usage

### Building with BMAD CLI
```bash
# Install the expansion pack
bmad install edge-native

# Build edge-native teams
bmad build:expansions

# Validate edge-native configurations
bmad validate
```

### Using Edge-Native Teams
```bash
# Run edge-native architecture team
bmad run team:edge-native-architecture-team

# Run simulation development team
bmad run team:simulation-development-team

# Run AI integration team
bmad run team:ai-integration-team
```

### Custom Team Composition
Create custom teams combining edge-native specialists:
```yaml
team:
  name: custom-edge-team
  agents:
    - edge-native-architect
    - performance-optimizer
    - device-simulation-engineer
    - ai-integration-architect
```

## Contributing

### Adding New Agents
1. Create agent specification in `.bmad-edge-native/agents/`
2. Update team configurations
3. Add related templates and tasks
4. Update documentation

### Expanding Templates
1. Create new template files in `.bmad-edge-native/templates/`
2. Document template usage
3. Provide examples and best practices
4. Update related tasks

### Enhancing Tasks
1. Create detailed task descriptions
2. Include step-by-step instructions
3. Provide success criteria
4. Update related checklists

## License

This expansion pack is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For support and questions:
- Create an issue in the BMAD repository
- Join the BMAD community discussions
- Refer to the core BMAD documentation

---

**BMAD Edge-Native Expansion Pack v1.0.0**
*Building the future of edge-native applications*