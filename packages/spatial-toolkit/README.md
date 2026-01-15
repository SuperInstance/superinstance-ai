# @superinstance/spatial-toolkit

Comprehensive spatial computing toolkit for immersive XR development with SuperInstance.AI.

## Overview

The Spatial Toolkit provides a complete framework for building immersive 3D applications and spatial programming environments. It integrates seamlessly with SuperInstance.AI's ecosystem and provides tools for:

- **3D Scene Management**: Create and manage interactive 3D environments
- **Spatial Components**: Build and manipulate 3D objects with rich interactions
- **XR Integration**: Support for VR, AR, and spatial desktop experiences
- **Collaboration**: Real-time multi-user spatial collaboration
- **Gesture Recognition**: Natural interaction with 3D interfaces
- **Performance Optimization**: Built-in performance monitoring and optimization

## Features

### Core Components
- **SpatialEngine**: Main orchestration engine for 3D operations
- **SpatialSession**: Collaborative workspace management
- **SpatialComponent**: Individual 3D objects with behavior
- **SpatialEnvironment**: Scene configuration and effects

### XR Features
- **WebXR Integration**: Native support for VR and AR
- **Multi-modal Input**: Gestures, motion controllers, and touch
- **Spatial Programming**: Code visualization and editing in 3D
- **Real-time Collaboration**: Multi-user shared spaces

### Development Tools
- **React Integration**: React components for spatial interfaces
- **Three.js Integration**: Full Three.js compatibility
- **Performance Monitoring**: Real-time performance metrics
- **Animation System**: Built-in animation framework

## Installation

```bash
npm install @superinstance/spatial-toolkit
```

## Quick Start

```tsx
import { SpatialEngine, SpatialComponent } from '@superinstance/spatial-toolkit';

// Initialize the spatial engine
const engine = await SpatialEngine.initialize({
  camera: {
    position: [0, 0, 5],
    target: [0, 0, 0]
  }
});

// Create a session
const session = await engine.createSession('my-session');

// Add a component
const component = await session.addComponent({
  id: 'cube',
  type: 'primitive',
  name: 'My Cube',
  position: [0, 0, 0],
  size: [1, 1, 1]
});

// Interact with the component
component.on('clicked', () => {
  console.log('Cube clicked!');
});
```

## React Integration

```tsx
import { SpatialViewer, useSpatialSession } from '@superinstance/spatial-toolkit';

function MySpatialApp() {
  const session = useSpatialSession('my-session');

  return (
    <SpatialViewer session={session}>
      <SpatialComponent
        id="my-component"
        type="code"
        position={[0, 0, 0]}
        onHover={handleHover}
        onClick={handleClick}
      />
    </SpatialViewer>
  );
}
```

## XR Development

```tsx
import { XRManager, useXRSession } from '@superinstance/spatial-toolkit';

function XRExperience() {
  const session = useXRSession('vr');

  return (
    <XRManager session={session}>
      <XREnvironment type="space" />
      <XRHandInteraction />
      <XRCollaboration />
    </XRManager>
  );
}
```

## API Reference

### SpatialEngine

Main engine for managing spatial operations.

```ts
class SpatialEngine {
  static getInstance(options?: SpatialEngineOptions): SpatialEngine;
  async initialize(): Promise<void>;
  async createSession(id: string): Promise<SpatialSession>;
  addComponent(component: SpatialComponent): void;
  updateComponent(id: string, updates: Partial<SpatialComponent>): void;
  removeComponent(id: string): void;
  getPerformanceMetrics(): PerformanceMetrics;
}
```

### SpatialSession

Manages a collaborative workspace.

```ts
class SpatialSession {
  async addUser(user: SpatialUser): Promise<SpatialUser>;
  async addComponent(component: SpatialComponent): Promise<SpatialComponent>;
  async updateSharedState(updates: SharedState): Promise<void>;
  async sendAnnotation(annotation: Annotation): Promise<void>;
  getStats(): SessionStats;
}
```

### SpatialComponent

Represents a 3D object in the workspace.

```ts
class SpatialComponent {
  moveTo(position: Vector3): void;
  rotateTo(rotation: Quaternion): void;
  scaleTo(scale: Vector3): void;
  playAnimation(name: string, options: AnimationOptions): void;
  on('click', handler: (event: any) => void): void;
}
```

## Configuration

The toolkit can be configured using environment variables or runtime options:

```ts
const engine = SpatialEngine.getInstance({
  performance: {
    minFPS: 45,
    maxFPS: 90,
    memoryTarget: 512 * 1024 * 1024 // 512MB
  },
  environment: {
    type: 'forest',
    fog: {
      near: 10,
      far: 100,
      density: 0.02
    }
  }
});
```

## Performance Optimization

### Built-in Optimizations

- **Frustum Culling**: Automatic culling of off-screen objects
- **Level of Detail**: Multi-resolution rendering
- **Occlusion Culling**: Hidden object elimination
- **Instanced Rendering**: Efficient batch rendering
- **Memory Management**: Automatic cleanup

### Monitoring

```ts
engine.getPerformanceMetrics().then(metrics => {
  console.log('FPS:', metrics.fps);
  console.log('Memory:', metrics.memoryUsage);
  console.log('Components:', metrics.componentCount);
});
```

## Examples

See the `/examples` directory for complete usage examples:

- **Basic 3D Scene**: Creating and manipulating 3D objects
- **XR Experience**: VR/AR integration examples
- **Collaborative Workspace**: Multi-user spatial collaboration
- **Spatial Programming**: 3D code visualization
- **Gesture Control**: Natural interaction examples

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

For support and questions:
- GitHub Issues: [Create an issue](https://github.com/SuperInstance/cognitivemill/issues)
- Documentation: [View full docs](https://docs.superinstance.ai)
- Community: [Join our Discord](https://discord.gg/superinstance)