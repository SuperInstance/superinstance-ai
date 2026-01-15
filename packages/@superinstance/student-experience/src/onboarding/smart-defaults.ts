/**
 * Smart Defaults System
 *
 * Ensures every student succeeds immediately by providing
 * intelligent default choices that guarantee working robots.
 */

/**
 * Smart defaults configuration
 */
export interface SmartDefaultsConfig {
  robotBase: RobotBaseDefaults;
  components: ComponentDefaults;
  programming: ProgrammingDefaults;
  environment: EnvironmentDefaults;
}

/**
 * Robot base defaults
 */
export interface RobotBaseDefaults {
  options: RobotBaseOption[];
  default: string;
  autoSelect: boolean;
}

/**
 * Robot base option
 */
export interface RobotBaseOption {
  id: string;
  name: string;
  description: string;
  personality: string;
  recommended: boolean;
  icon: string;
}

/**
 * Component defaults
 */
export interface ComponentDefaults {
  wheels: WheelDefaults;
  motors: MotorDefaults;
  sensors: SensorDefaults;
  controllers: ControllerDefaults;
}

/**
 * Wheel defaults
 */
export interface WheelDefaults {
  placement: 'auto-snap' | 'manual';
  quantity: number;
  type: 'standard' | 'large' | 'small';
  autoAlign: boolean;
}

/**
 * Motor defaults
 */
export interface MotorDefaults {
  autoConnect: boolean;
  power: 'safe' | 'medium' | 'maximum';
  quantity: number;
}

/**
 * Sensor defaults
 */
export interface SensorDefaults {
  suggestPlacement: boolean;
  type: 'none' | 'distance' | 'line' | 'light';
  autoConfigure: boolean;
}

/**
 * Controller defaults
 */
export interface ControllerDefaults {
  autoProgram: boolean;
  showCode: boolean;
  complexity: 'minimal' | 'standard' | 'advanced';
}

/**
 * Programming defaults
 */
export interface ProgrammingDefaults {
  behavior: 'move-forward' | 'move-backward' | 'spin' | 'custom';
  autoGenerate: boolean;
  showCode: boolean;
  allowModification: boolean;
}

/**
 * Environment defaults
 */
export interface EnvironmentDefaults {
  type: 'open-space' | 'track' | 'maze' | 'custom';
  showGuides: boolean;
  enableHints: boolean;
}

/**
 * Smart defaults implementation
 */
export class SmartDefaultsSystem {
  private config: SmartDefaultsConfig;

  constructor() {
    this.config = this.getDefaultConfig();
  }

  /**
   * Get default configuration
   */
  private getDefaultConfig(): SmartDefaultsConfig {
    return {
      robotBase: {
        options: [
          {
            id: 'explorer',
            name: 'Explorer',
            description: 'Curious and adventurous',
            personality: 'friendly, inquisitive',
            recommended: true,
            icon: '🤖',
          },
          {
            id: 'racer',
            name: 'Racer',
            description: 'Fast and competitive',
            personality: 'energetic, confident',
            recommended: false,
            icon: '⚡',
          },
          {
            id: 'helper',
            name: 'Helper',
            description: 'Helpful and reliable',
            personality: 'calm, supportive',
            recommended: false,
            icon: '🤝',
          },
        ],
        default: 'explorer',
        autoSelect: true,
      },

      components: {
        wheels: {
          placement: 'auto-snap',
          quantity: 2,
          type: 'standard',
          autoAlign: true,
        },

        motors: {
          autoConnect: true,
          power: 'safe',
          quantity: 1,
        },

        sensors: {
          suggestPlacement: true,
          type: 'none',
          autoConfigure: true,
        },

        controllers: {
          autoProgram: true,
          showCode: false,
          complexity: 'minimal',
        },
      },

      programming: {
        behavior: 'move-forward',
        autoGenerate: true,
        showCode: false,
        allowModification: true,
      },

      environment: {
        type: 'open-space',
        showGuides: true,
        enableHints: true,
      },
    };
  }

  /**
   * Get robot base options
   */
  getRobotBaseOptions(): RobotBaseOption[] {
    return this.config.robotBase.options;
  }

  /**
   * Get default robot base
   */
  getDefaultRobotBase(): string {
    return this.config.robotBase.default;
  }

  /**
   * Should auto-select robot base
   */
  shouldAutoSelectRobotBase(): boolean {
    return this.config.robotBase.autoSelect;
  }

  /**
   * Get wheel defaults
   */
  getWheelDefaults(): WheelDefaults {
    return this.config.components.wheels;
  }

  /**
   * Get motor defaults
   */
  getMotorDefaults(): MotorDefaults {
    return this.config.components.motors;
  }

  /**
   * Get sensor defaults
   */
  getSensorDefaults(): SensorDefaults {
    return this.config.components.sensors;
  }

  /**
   * Get programming defaults
   */
  getProgrammingDefaults(): ProgrammingDefaults {
    return this.config.programming;
  }

  /**
   * Get environment defaults
   */
  getEnvironmentDefaults(): EnvironmentDefaults {
    return this.config.environment;
  }

  /**
   * Update defaults based on student behavior
   */
  adaptToStudent(behavior: StudentBehavior): void {
    // Adapt based on student's observed behavior
    if (behavior.pace === 'fast') {
      this.config.components.motors.power = 'medium';
      this.config.programming.showCode = true;
    }

    if (behavior.style === 'experimental') {
      this.config.components.sensors.type = 'distance';
      this.config.programming.allowModification = true;
    }

    if (behavior.confidence === 'high') {
      this.config.environment.showGuides = false;
      this.config.environment.enableHints = false;
    }
  }

  /**
   * Reset to defaults
   */
  resetToDefaults(): void {
    this.config = this.getDefaultConfig();
  }
}

/**
 * Student behavior for adaptation
 */
export interface StudentBehavior {
  pace: 'fast' | 'medium' | 'slow';
  style: 'experimental' | 'careful' | 'creative';
  confidence: 'high' | 'medium' | 'low';
  interests: 'speed' | 'exploration' | 'creativity' | 'competition';
}

/**
 * Singleton instance
 */
let smartDefaultsInstance: SmartDefaultsSystem | null = null;

export function getSmartDefaultsSystem(): SmartDefaultsSystem {
  if (!smartDefaultsInstance) {
    smartDefaultsInstance = new SmartDefaultsSystem();
  }
  return smartDefaultsInstance;
}
