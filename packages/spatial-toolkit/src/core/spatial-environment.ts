/**
 * SuperInstance.AI - Spatial Environment
 *
 * Manages the 3D environment settings, lighting, fog, bounds,
 * and environmental parameters for spatial computing sessions.
 *
 * @module SpatialEnvironment
 * @description
 * Provides environment management for spatial computing:
 * - Scene environment configuration
 * - Lighting management
 * - Fog and atmospheric effects
 * - Spatial boundaries and constraints
 * - Environment presets and themes
 */

import * as THREE from 'three';

export interface SpatialEnvironmentOptions {
  /** Environment type */
  type?: 'default' | 'space' | 'underwater' | 'forest' | 'urban' | 'abstract';
  /** Gravity settings */
  gravity?: {
    x: number;
    y: number;
    z: number;
  };
  /** Lighting configuration */
  lighting?: {
    ambient: number;
    directional: number;
    point: number;
    hemisphere: number;
  };
  /** Lighting colors */
  lightColors?: {
    ambient?: THREE.Color | string;
    directional?: THREE.Color | string;
    point?: THREE.Color | string;
    hemisphere?: THREE.Color | string;
  };
  /** Fog configuration */
  fog?: {
    near: number;
    far: number;
    density?: number;
    color?: THREE.Color | string;
  };
  /** Environment bounds */
  bounds?: {
    min: { x: number; y: number; z: number };
    max: { x: number; y: number; z: number };
  };
  /** Skybox configuration */
  skybox?: {
    enabled: boolean;
    type?: 'sky' | 'space' | 'custom';
    color?: THREE.Color | string;
    texture?: string;
  };
  /** Ground plane */
  ground?: {
    enabled: boolean;
    size?: [number, number];
    segments?: number;
    color?: THREE.Color | string;
    receiveShadow?: boolean;
  };
  /** Grid configuration */
  grid?: {
    enabled: boolean;
    size?: number;
    divisions?: number;
    color?: THREE.Color | string;
    position?: [number, number, number];
  };
  /** Wind effects */
  wind?: {
    enabled: boolean;
    strength: number;
    direction: THREE.Vector3;
  };
  /** Time of day */
  timeOfDay?: {
    hour: number; // 0-24
    minute: number; // 0-59
    speed: number; // Time multiplier
  };
  /** Weather effects */
  weather?: {
    enabled: boolean;
    type?: 'clear' | 'rain' | 'snow' | 'fog' | 'storm';
    intensity: number;
    particleCount?: number;
  };
}

/**
 * Spatial environment manager for 3D scenes
 */
export class SpatialEnvironment {
  private options: SpatialEnvironmentOptions;
  private scene: THREE.Scene;
  private lights: THREE.Light[];
  private environmentObjects: THREE.Object3D[];
  private activePreset: string;
  private animationTime: number;
  private timeMultiplier: number;

  constructor(options: Partial<SpatialEnvironmentOptions> = {}) {
    this.options = {
      type: 'default',
      gravity: { x: 0, y: -9.81, z: 0 },
      lighting: {
        ambient: 0.4,
        directional: 0.8,
        point: 0.5,
        hemisphere: 0.3,
      },
      lightColors: {
        ambient: 0xffffff,
        directional: 0xffffff,
        point: 0xffffff,
        hemisphere: 0xffffff,
      },
      bounds: {
        min: { x: -100, y: -100, z: -100 },
        max: { x: 100, y: 100, z: 100 },
      },
      skybox: {
        enabled: true,
        type: 'sky',
        color: 0x87CEEB,
      },
      ground: {
        enabled: true,
        size: [200, 200],
        segments: 50,
        color: 0x90EE90,
        receiveShadow: true,
      },
      grid: {
        enabled: true,
        size: 200,
        divisions: 50,
        color: 0x444444,
        position: [0, 0, 0],
      },
      wind: {
        enabled: false,
        strength: 1,
        direction: new THREE.Vector3(1, 0, 0),
      },
      timeOfDay: {
        hour: 12,
        minute: 0,
        speed: 1,
      },
      weather: {
        enabled: false,
        type: 'clear',
        intensity: 0.5,
        particleCount: 1000,
      },
      ...options,
    };

    this.lights = [];
    this.environmentObjects = [];
    this.activePreset = this.options.type || 'default';
    this.animationTime = 0;
    this.timeMultiplier = this.options.timeOfDay?.speed || 1;

    // If scene provided, use it, otherwise create a new one
    this.scene = new THREE.Scene();
    this.scene.name = 'spatial-environment';

    this.initializeEnvironment();
  }

  /**
   * Initialize the environment
   */
  public async initialize(): Promise<void> {
    console.log(`Initializing spatial environment: ${this.options.type}`);

    try {
      // Clear existing objects
      this.clearEnvironment();

      // Apply environment preset
      await this.applyPreset(this.options.type || 'default');

      // Setup environment objects
      await this.setupEnvironmentObjects();

      // Setup lighting
      await this.setupLighting();

      // Setup atmospheric effects
      await this.setupAtmosphere();

      // Setup bounds and constraints
      await this.setupBounds();

      console.log('Spatial environment initialized successfully');
    } catch (error) {
      console.error('Failed to initialize environment:', error);
      throw error;
    }
  }

  /**
   * Clear all environment objects
   */
  private clearEnvironment(): void {
    // Remove all lights
    this.lights.forEach(light => {
      this.scene.remove(light);
      if (light instanceof THREE.DirectionalLight) {
        light.shadow?.dispose();
      }
      light.dispose();
    });
    this.lights = [];

    // Remove all environment objects
    this.environmentObjects.forEach(obj => {
      this.scene.remove(obj);
      this.disposeObject(obj);
    });
    this.environmentObjects = [];

    // Reset fog
    this.scene.fog = null;
  }

  /**
   * Apply environment preset
   */
  private async applyPreset(preset: string): Promise<void> {
    this.activePreset = preset;

    switch (preset) {
      case 'default':
        await this.applyDefaultPreset();
        break;
      case 'space':
        await this.applySpacePreset();
        break;
      case 'underwater':
        await this.applyUnderwaterPreset();
        break;
      case 'forest':
        await this.applyForestPreset();
        break;
      case 'urban':
        await this.applyUrbanPreset();
        break;
      case 'abstract':
        await this.applyAbstractPreset();
        break;
      default:
        await this.applyDefaultPreset();
    }
  }

  /**
   * Default environment preset
   */
  private async applyDefaultPreset(): Promise<void> {
    // Default lighting
    this.options.lighting = {
      ambient: 0.4,
      directional: 0.8,
      point: 0.5,
      hemisphere: 0.3,
    };

    // Default fog
    this.options.fog = {
      near: 10,
      far: 100,
      density: 0.02,
      color: 0xcccccc,
    };

    // Default sky
    this.options.skybox = {
      enabled: true,
      type: 'sky',
      color: 0x87CEEB,
    };
  }

  /**
   * Space environment preset
   */
  private async applySpacePreset(): Promise<void> {
    // Dark environment with bright stars
    this.options.lighting = {
      ambient: 0.1,
      directional: 0.3,
      point: 0.8,
      hemisphere: 0.2,
    };

    // No fog in space
    this.options.fog = null;

    // Dark sky with stars
    this.options.skybox = {
      enabled: true,
      type: 'space',
      color: 0x000011,
    };

    // No gravity in space
    this.options.gravity = { x: 0, y: 0, z: 0 };
  }

  /**
   * Underwater environment preset
   */
  private async applyUnderwaterPreset(): Promise<void> {
    // Blue tinted lighting
    this.options.lighting = {
      ambient: 0.2,
      directional: 0.5,
      point: 0.7,
      hemisphere: 0.4,
    };

    this.options.lightColors = {
      ambient: 0x006994,
      directional: 0x0099cc,
      point: 0x00ccff,
      hemisphere: 0x4da6ff,
    };

    // Water fog effect
    this.options.fog = {
      near: 5,
      far: 50,
      density: 0.05,
      color: 0x006994,
    };

    // Blue-green water sky
    this.options.skybox = {
      enabled: true,
      type: 'custom',
      color: 0x006994,
    };

    // Reduced gravity underwater
    this.options.gravity = { x: 0, y: -2, z: 0 };

    // Enable water effects
    this.options.weather = {
      enabled: true,
      type: 'fog',
      intensity: 0.8,
      particleCount: 500,
    };
  }

  /**
   * Forest environment preset
   */
  private async applyForestPreset(): Promise<void> {
    // Natural lighting
    this.options.lighting = {
      ambient: 0.3,
      directional: 0.6,
      point: 0.4,
      hemisphere: 0.5,
    };

    // Green tinted lighting
    this.options.lightColors = {
      ambient: 0x3a5f3a,
      directional: 0xffffff,
      point: 0x90ee90,
      hemisphere: 0x6b8e6b,
    };

    // Light fog in forest
    this.options.fog = {
      near: 20,
      far: 80,
      density: 0.01,
      color: 0x8fbc8f,
    };

    // Natural sky
    this.options.skybox = {
      enabled: true,
      type: 'sky',
      color: 0x87CEEB,
    };

    // Normal gravity
    this.options.gravity = { x: 0, y: -9.81, z: 0 };

    // Enable wind for trees
    this.options.wind = {
      enabled: true,
      strength: 2,
      direction: new THREE.Vector3(1, 0, 0),
    };
  }

  /**
   * Urban environment preset
   */
  private async applyUrbanPreset(): Promise<void> {
    // Bright city lighting
    this.options.lighting = {
      ambient: 0.6,
      directional: 0.9,
      point: 0.7,
      hemisphere: 0.4,
    };

    // City colors
    this.options.lightColors = {
      ambient: 0x404040,
      directional: 0xffffff,
      point: 0xffffcc,
      hemisphere: 0x666666,
    };

    // Light pollution fog
    this.options.fog = {
      near: 10,
      far: 60,
      density: 0.03,
      color: 0x444444,
    };

    // City night sky
    this.options.skybox = {
      enabled: true,
      type: 'custom',
      color: 0x1a1a2e,
    };

    // Normal gravity
    this.options.gravity = { x: 0, y: -9.81, z: 0 };
  }

  /**
   * Abstract environment preset
   */
  private async applyAbstractPreset(): Promise<void> {
    // Dynamic lighting
    this.options.lighting = {
      ambient: 0.2,
      directional: 0.5,
      point: 1.0,
      hemisphere: 0.3,
    };

    // Vibrant colors
    this.options.lightColors = {
      ambient: 0xff00ff,
      directional: 0x00ffff,
      point: 0xffff00,
      hemisphere: 0xff0080,
    };

    // Colorful fog
    this.options.fog = {
      near: 5,
      far: 30,
      density: 0.05,
      color: 0xff00ff,
    };

    // Abstract sky
    this.options.skybox = {
      enabled: true,
      type: 'custom',
      color: 0x000033,
    };

    // Normal gravity
    this.options.gravity = { x: 0, y: -9.81, z: 0 };
  }

  /**
   * Setup environment objects
   */
  private async setupEnvironmentObjects(): Promise<void> {
    // Setup ground plane
    if (this.options.ground?.enabled) {
      const ground = this.createGroundPlane();
      this.scene.add(ground);
      this.environmentObjects.push(ground);
    }

    // Setup grid
    if (this.options.grid?.enabled) {
      const grid = this.createGrid();
      this.scene.add(grid);
      this.environmentObjects.push(grid);
    }

    // Setup skybox
    if (this.options.skybox?.enabled) {
      const skybox = this.createSkybox();
      this.scene.add(skybox);
      this.environmentObjects.push(skybox);
    }

    // Setup weather effects
    if (this.options.weather?.enabled) {
      const weather = this.createWeatherEffects();
      this.scene.add(weather);
      this.environmentObjects.push(weather);
    }
  }

  /**
   * Create ground plane
   */
  private createGroundPlane(): THREE.Mesh {
    const size = this.options.ground?.size || [200, 200];
    const color = new THREE.Color(this.options.ground?.color || 0x90EE90);

    const geometry = new THREE.PlaneGeometry(size[0], size[1],
      this.options.ground?.segments || 50,
      this.options.ground?.segments || 50
    );

    const material = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.8,
      metalness: 0.2,
    });

    const ground = new THREE.Mesh(geometry, material);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    ground.receiveShadow = this.options.ground?.receiveShadow ?? true;

    return ground;
  }

  /**
   * Create grid helper
   */
  private createGrid(): THREE.GridHelper {
    const size = this.options.grid?.size || 200;
    const divisions = this.options.grid?.divisions || 50;
    const color = new THREE.Color(this.options.grid?.color || 0x444444);

    const grid = new THREE.GridHelper(size, divisions, color, color);

    if (this.options.grid?.position) {
      grid.position.set(
        this.options.grid.position[0],
        this.options.grid.position[1],
        this.options.grid.position[2]
      );
    }

    return grid;
  }

  /**
   * Create skybox
   */
  private createSkybox(): THREE.Object3D {
    const skybox = new THREE.Group();
    skybox.name = 'skybox';

    const color = new THREE.Color(this.options.skybox?.color || 0x87CEEB);

    if (this.options.skybox?.type === 'space') {
      // Create starfield
      const starGeometry = new THREE.BufferGeometry();
      const starCount = 10000;
      const positions = new Float32Array(starCount * 3);

      for (let i = 0; i < starCount * 3; i++) {
        positions[i] = (Math.random() - 0.5) * 2000;
      }

      starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

      const starMaterial = new THREE.PointsMaterial({
        color: 0xffffff,
        size: 1,
        transparent: true,
        opacity: 0.8,
      });

      const stars = new THREE.Points(starGeometry, starMaterial);
      skybox.add(stars);
    } else if (this.options.skybox?.type === 'sky') {
      // Create sky dome
      const skyGeometry = new THREE.SphereGeometry(500, 32, 32);
      const skyMaterial = new THREE.MeshBasicMaterial({
        color,
        side: THREE.BackSide,
      });

      const sky = new THREE.Mesh(skyGeometry, skyMaterial);
      skybox.add(sky);
    }

    return skybox;
  }

  /**
   * Create weather effects
   */
  private createWeatherEffects(): THREE.Object3D {
    const weatherGroup = new THREE.Group();
    weatherGroup.name = 'weather-effects';

    switch (this.options.weather?.type) {
      case 'rain':
        return this.createRainEffect(weatherGroup);
      case 'snow':
        return this.createSnowEffect(weatherGroup);
      case 'fog':
        return this.createFogEffect(weatherGroup);
      default:
        return weatherGroup;
    }
  }

  /**
   * Create rain effect
   */
  private createRainEffect(group: THREE.Group): THREE.Group {
    const particleCount = this.options.weather?.particleCount || 1000;
    const particles = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount * 3; i += 3) {
      positions[i] = (Math.random() - 0.5) * 200;
      positions[i + 1] = Math.random() * 100;
      positions[i + 2] = (Math.random() - 0.5) * 200;
    }

    particles.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
      color: 0xaaaaaa,
      size: 0.1,
      transparent: true,
      opacity: 0.6,
    });

    const rain = new THREE.Points(particles, material);
    group.add(rain);

    return group;
  }

  /**
   * Create snow effect
   */
  private createSnowEffect(group: THREE.Group): THREE.Group {
    const particleCount = this.options.weather?.particleCount || 500;
    const particles = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount * 3; i += 3) {
      positions[i] = (Math.random() - 0.5) * 200;
      positions[i + 1] = Math.random() * 100;
      positions[i + 2] = (Math.random() - 0.5) * 200;
    }

    particles.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.3,
      transparent: true,
      opacity: 0.8,
    });

    const snow = new THREE.Points(particles, material);
    group.add(snow);

    return group;
  }

  /**
   * Create fog effect
   */
  private createFogEffect(group: THREE.Group): THREE.Group {
    // Additional fog effect is handled by the scene fog
    return group;
  }

  /**
   * Setup lighting
   */
  private async setupLighting(): Promise<void> {
    const lighting = this.options.lighting!;
    const colors = this.options.lightColors!;

    // Ambient light
    const ambientLight = new THREE.AmbientLight(
      new THREE.Color(colors.ambient),
      lighting.ambient
    );
    ambientLight.name = 'ambient-light';
    this.scene.add(ambientLight);
    this.lights.push(ambientLight);

    // Directional light
    const directionalLight = new THREE.DirectionalLight(
      new THREE.Color(colors.directional),
      lighting.directional
    );
    directionalLight.position.set(5, 10, 5);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    directionalLight.shadow.camera.near = 0.5;
    directionalLight.shadow.camera.far = 500;
    directionalLight.name = 'directional-light';
    this.scene.add(directionalLight);
    this.lights.push(directionalLight);

    // Hemisphere light
    const hemisphereLight = new THREE.HemisphereLight(
      new THREE.Color(colors.hemisphere),
      new THREE.Color(colors.hemisphere),
      lighting.hemisphere
    );
    hemisphereLight.name = 'hemisphere-light';
    this.scene.add(hemisphereLight);
    this.lights.push(hemisphereLight);

    // Point light
    const pointLight = new THREE.PointLight(
      new THREE.Color(colors.point),
      lighting.point,
      100
    );
    pointLight.position.set(0, 10, 0);
    pointLight.castShadow = true;
    pointLight.name = 'point-light';
    this.scene.add(pointLight);
    this.lights.push(pointLight);
  }

  /**
   * Setup atmospheric effects
   */
  private async setupAtmosphere(): Promise<void> {
    // Setup fog
    if (this.options.fog) {
      const fog = this.options.fog;
      const color = new THREE.Color(fog.color || 0xcccccc);

      if (fog.density) {
        this.scene.fog = new THREE.FogExp2(color, fog.density);
      } else {
        this.scene.fog = new THREE.Fog(color, fog.near, fog.far);
      }
    }
  }

  /**
   * Setup bounds and constraints
   */
  private async setupBounds(): Promise<void> {
    // Bounds are handled at the session/engine level
    // This could be extended to add visual boundary indicators
  }

  /**
   * Update environment (called every frame)
   */
  public update(deltaTime: number): void {
    this.animationTime += deltaTime * this.timeMultiplier;

    // Update time of day
    if (this.options.timeOfDay) {
      this.updateTimeOfDay();
    }

    // Update wind effects
    if (this.options.wind?.enabled) {
      this.updateWindEffects();
    }

    // Update weather effects
    if (this.options.weather?.enabled) {
      this.updateWeatherEffects();
    }

    // Update skybox rotation
    if (this.options.skybox?.enabled) {
      this.updateSkybox();
    }
  }

  /**
   * Update time of day
   */
  private updateTimeOfDay(): void {
    const time = this.options.timeOfDay!;
    const totalMinutes = this.animationTime / 1000 * time.speed;
    const hours = (time.hour + totalMinutes / 60) % 24;
    const minutes = (time.minute + totalMinutes % 60) % 60;

    // Update lighting based on time of day
    const sunAngle = (hours / 24) * Math.PI * 2 - Math.PI / 2;
    const sunIntensity = Math.max(0, Math.sin(sunAngle));

    const directionalLight = this.lights.find(light =>
      light.name === 'directional-light'
    ) as THREE.DirectionalLight;

    if (directionalLight) {
      directionalLight.intensity = sunIntensity * this.options.lighting!.directional;
      directionalLight.position.set(
        Math.cos(sunAngle) * 10,
        Math.sin(sunAngle) * 10,
        5
      );
    }
  }

  /**
   * Update wind effects
   */
  private updateWindEffects(): void {
    const wind = this.options.wind!;

    // Update wind direction
    const time = this.animationTime / 1000;
    wind.direction.x = Math.cos(time * 0.1);
    wind.direction.z = Math.sin(time * 0.1);
    wind.direction.normalize();
  }

  /**
   * Update weather effects
   */
  private updateWeatherEffects(): Promise<void> {
    // Weather effects would be updated here
    return Promise.resolve();
  }

  /**
   * Update skybox rotation
   */
  private updateSkybox(): void {
    const skybox = this.environmentObjects.find(obj => obj.name === 'skybox');
    if (skybox) {
      skybox.rotation.y = this.animationTime * 0.0001;
    }
  }

  /**
   * Dispose of object and its children
   */
  private disposeObject(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach(material => material.dispose());
        } else {
          child.material.dispose();
        }
      }
    });
  }

  /**
   * Set environment type
   */
  public async setType(type: string): Promise<void> {
    await this.applyPreset(type);
    this.options.type = type as any;
    this.emit('typeChanged', type);
  }

  /**
   * Update environment options
   */
  public async updateOptions(options: Partial<SpatialEnvironmentOptions>): Promise<void> {
    this.options = { ...this.options, ...options };

    // Reinitialize if major changes
    if (options.type || options.lighting || options.fog) {
      await this.initialize();
    } else {
      // Apply incremental updates
      await this.updateEnvironmentObjects();
      await this.updateLighting();
      await this.updateAtmosphere();
    }
  }

  /**
   * Update environment objects
   */
  private async updateEnvironmentObjects(): Promise<void> {
    // Remove and recreate environment objects
    this.clearEnvironment();
    await this.setupEnvironmentObjects();
  }

  /**
   * Update lighting
   */
  private async updateLighting(): Promise<void> {
    // Clear existing lights
    this.lights.forEach(light => {
      this.scene.remove(light);
      light.dispose();
    });
    this.lights = [];

    // Setup new lighting
    await this.setupLighting();
  }

  /**
   * Update atmosphere
   */
  private async updateAtmosphere(): Promise<void> {
    this.scene.fog = null;
    await this.setupAtmosphere();
  }

  /**
   * Get environment options
   */
  public getOptions(): SpatialEnvironmentOptions {
    return { ...this.options };
  }

  /**
   * Get Three.js scene
   */
  public getScene(): THREE.Scene {
    return this.scene;
  }

  /**
   * Get lights
   */
  public getLights(): THREE.Light[] {
    return [...this.lights];
  }

  /**
   * Get environment objects
   */
  public getEnvironmentObjects(): THREE.Object3D[] {
    return [...this.environmentObjects];
  }

  /**
   * Get active preset
   */
  public getActivePreset(): string {
    return this.activePreset;
  }

  /**
   * Export environment state
   */
  public exportState(): any {
    return {
      options: this.getOptions(),
      lights: this.lights.map(light => ({
        type: light.constructor.name,
        intensity: light.intensity,
        color: (light as any).color?.getHex() || 0xffffff,
        position: {
          x: light.position.x,
          y: light.position.y,
          z: light.position.z,
        },
      })),
      fog: this.scene.fog ? {
        type: this.scene.fog.constructor.name,
        color: (this.scene.fog as any).color?.getHex() || 0xcccccc,
        near: (this.scene.fog as any).near || 0,
        far: (this.scene.fog as any).far || 0,
        density: (this.scene.fog as any).density || 0,
      } : null,
    };
  }

  /**
   * Destroy environment
   */
  public async destroy(): Promise<void> {
    this.clearEnvironment();
    this.options = {};
  }

  // EventEmitter methods
  private emit(event: string, data?: any): void {
    // This would emit events if the class had an emitter
    console.log(`Environment event: ${event}`, data);
  }
}