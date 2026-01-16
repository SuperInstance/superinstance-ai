# Tutorial System Implementation Guide

## Overview

This guide explains how the 60-Second Robot tutorial is implemented and how to extend it for additional tutorials.

---

## Tutorial System Architecture

### Components

1. **Tutorial Definition** (`SIXTY_SECOND_ROBOT_TUTORIAL.md`)
   - Step-by-step instructions
   - Component requirements
   - Expected outcomes

2. **Tutorial Engine** (TODO: Create)
   - Tutorial state management
   - Progress tracking
   - Step validation
   - Hints and feedback

3. **Tutorial Integration Points**
   - Device Palette: Highlight required components
   - Assembly Canvas: Validate placement
   - Wire Visualizer: Check connections
   - Code Panel: Generate appropriate code
   - Simulation: Run and verify behavior

---

## Tutorial State Machine

```
┌─────────────────────────────────────────────────────────────────┐
│                    TUTORIAL STATE MACHINE                      │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  [START] → Step 1: Gather Components                           │
│     ↓                                                           │
│  Step 2: Place Components                                      │
│     ↓                                                           │
│  Step 3: Connect Wires                                          │
│     ↓                                                           │
│  Step 4: Generate Code                                          │
│     ↓                                                           │
│  Step 5: Customize & Celebrate                                  │
│     ↓                                                           │
│  [COMPLETE] → Show achievements, suggest next tutorial          │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Tutorial Data Structure

### Tutorial Definition Interface

```typescript
interface TutorialStep {
  id: string;
  title: string;
  description: string;
  duration: number; // seconds
  action: TutorialAction;
  validation: TutorialValidation;
  hints: string[];
  onSuccess?: string;
  onFailure?: string;
}

interface TutorialAction {
  type: 'place_component' | 'remove_component' | 'connect_wire' |
        'disconnect_wire' | 'generate_code' | 'run_simulation' |
        'modify_property' | 'write_code';
  target: string;
  params?: Record<string, any>;
}

interface TutorialValidation {
  type: 'component_exists' | 'component_count' | 'wire_exists' |
        'wire_count' | 'code_generated' | 'simulation_running' |
        'property_value' | 'custom_check';
  condition: any;
}
```

### 60-Second Robot Tutorial Data

```typescript
const SIXTY_SECOND_ROBOT_TUTORIAL: Tutorial = {
  id: 'sixty-second-robot',
  name: '60-Second Robot',
  description: 'Build your first obstacle-avoiding robot',
  difficulty: 'beginner',
  duration: 60, // seconds
  prerequisites: [],
  requiredComponents: [
    'arduino-uno',
    'battery-pack',
    'dcmotor',
    'ultrasonic-sensor'
  ],
  steps: [
    {
      id: 'gather-components',
      title: 'Gather Components',
      description: 'Find the required components in the Device Palette',
      duration: 10,
      action: {
        type: 'identify_components'
      },
      validation: {
        type: 'component_identified',
        components: ['arduino-uno', 'battery-pack', 'dcmotor', 'ultrasonic-sensor']
      },
      hints: [
        'Look in the Device Palette on the left',
        'Use the search bar to find components quickly',
        'Hover over components to see their names'
      ]
    },
    {
      id: 'place-components',
      title: 'Place Components',
      description: 'Drag each component onto the Assembly Canvas',
      duration: 15,
      action: {
        type: 'place_component',
        target: 'all'
      },
      validation: {
        type: 'component_count',
        count: 4
      },
      hints: [
        'Drag Arduino Uno to the center',
        'Place Battery Pack below Arduino',
        'Place DC Motor to the right',
        'Place Ultrasonic Sensor to the left'
      ]
    },
    {
      id: 'connect-wires',
      title: 'Connect Wires',
      description: 'Create the electrical connections between components',
      duration: 15,
      action: {
        type: 'connect_wire'
      },
      validation: {
        type: 'wire_count',
        count: 4,
        requiredConnections: [
          { from: 'battery-pack.6V', to: 'arduino-uno.VIN' },
          { from: 'battery-pack.GND', to: 'arduino-uno.GND' },
          { from: 'arduino-uno.D9', to: 'dcmotor.+' },
          { from: 'arduino-uno.D12', to: 'ultrasonic-sensor.TRIG' }
        ]
      },
      hints: [
        'Click and drag from one pin to another',
        'Start with power connections (battery to Arduino)',
        'Then connect control signals (Arduino to peripherals)',
        'Gray wires = no signal, Orange = signal flowing'
      ]
    },
    {
      id: 'generate-code',
      title: 'Generate Code',
      description: 'Let the AI generate code for your circuit',
      duration: 10,
      action: {
        type: 'generate_code'
      },
      validation: {
        type: 'code_generated',
        language: 'arduino-cpp'
      },
      hints: [
        'Click the "Code" tab at the top',
        'Review the automatically generated code',
        'Click "Run Simulation" to start'
      ],
      onSuccess: 'Great job! Your robot code is ready!'
    },
    {
      id: 'customize-celebrate',
      title: 'Customize & Celebrate',
      description: 'Modify your robot and celebrate your success!',
      duration: 10,
      action: {
        type: 'customize'
      },
      validation: {
        type: 'any_modification'
      },
      hints: [
        'Try changing motor speed in Properties',
        'Adjust sensor detection range',
        'Modify the code directly',
        'Click "Upload" to see changes!'
      ],
      onSuccess: '🎉 Congratulations! You built a robot in 60 seconds!'
    }
  ],
  achievements: [
    {
      id: 'first-circuit',
      name: 'Builder',
      description: 'Successfully assembled your first circuit'
    },
    {
      id: 'first-code',
      name: 'Programmer',
      description: 'Generated and deployed your first code'
    },
    {
      id: 'first-robot',
      name: 'Robot Creator',
      description: 'Built your first working robot'
    }
  ]
};
```

---

## Implementation Checklist

### Phase 1: Tutorial Engine (TODO)

- [ ] Create `TutorialManager.ts` class
- [ ] Implement state management
- [ ] Add progress tracking
- [ ] Create validation system
- [ ] Add hint system

### Phase 2: UI Integration (TODO)

- [ ] Tutorial sidebar panel
- [ ] Step indicator (1/5, 2/5, etc.)
- [ ] Highlight/overlay system
- [ ] Progress bar
- [ ] Next/Back buttons
- [ ] Hint display

### Phase 3: Component Integration (TODO)

- [ ] Device Palette: Highlight required components
- [ ] Assembly Canvas: Show placement hints
- [ ] Wire Visualizer: Show required connections
- [ ] Code Panel: Generate tutorial-specific code
- [ ] Simulation: Validate tutorial objectives

### Phase 4: Tutorial Content (TODO)

- [ ] 60-Second Robot tutorial ✅
- [ ] Line Follower tutorial
- [ ] Maze Solver tutorial
- [ ] Bluetooth Control tutorial
- [ ] Advanced Sensor Fusion tutorial

---

## Tutorial Engine Implementation

### TutorialManager Class

```typescript
export class TutorialManager {
  private currentTutorial: Tutorial | null = null;
  private currentStep: number = 0;
  private progress: Map<string, boolean> = new Map();

  startTutorial(tutorial: Tutorial): void {
    this.currentTutorial = tutorial;
    this.currentStep = 0;
    this.progress.clear();
    this.emit('tutorialStarted', tutorial);
  }

  getCurrentStep(): TutorialStep | null {
    if (!this.currentTutorial) return null;
    return this.currentTutorial.steps[this.currentStep];
  }

  validateStep(action: any): boolean {
    const step = this.getCurrentStep();
    if (!step) return false;

    const validation = step.validation;
    // Perform validation based on type
    return this.performValidation(validation, action);
  }

  completeStep(): void {
    const step = this.getCurrentStep();
    if (!step) return;

    this.progress.set(step.id, true);
    this.emit('stepCompleted', step);

    // Move to next step or complete tutorial
    if (this.currentStep < this.currentTutorial!.steps.length - 1) {
      this.currentStep++;
      this.emit('stepChanged', this.getCurrentStep());
    } else {
      this.completeTutorial();
    }
  }

  completeTutorial(): void {
    this.emit('tutorialCompleted', {
      tutorial: this.currentTutorial,
      achievements: this.currentTutorial!.achievements
    });
  }

  private performValidation(validation: TutorialValidation, action: any): boolean {
    switch (validation.type) {
      case 'component_count':
        return this.validateComponentCount(validation.condition, action);
      case 'wire_count':
        return this.validateWireCount(validation.condition, action);
      case 'wire_exists':
        return this.validateWireExists(validation.condition, action);
      // ... more validation types
      default:
        return false;
    }
  }
}
```

---

## Extending the Tutorial System

### Adding a New Tutorial

1. **Create Tutorial Definition**

```typescript
const MY_TUTORIAL: Tutorial = {
  id: 'my-tutorial',
  name: 'My Tutorial',
  description: 'Description of what users will build',
  difficulty: 'beginner',
  duration: 120,
  prerequisites: ['sixty-second-robot'],
  requiredComponents: ['arduino-uno', 'servo-motor'],
  steps: [
    // Define your steps...
  ],
  achievements: [
    // Define achievements...
  ]
};
```

2. **Register Tutorial**

```typescript
tutorialRegistry.register(MY_TUTORIAL);
```

3. **Add Tutorial Content**

Create markdown file: `docs/tutorials/MY_TUTORIAL.md`

4. **Test Tutorial**

- Complete each step manually
- Verify validation logic
- Test hint system
- Confirm achievements unlock

---

## Tutorial Analytics

### Trackable Metrics

- **Start Rate**: Percentage of users who start tutorial
- **Completion Rate**: Percentage who complete all steps
- **Time per Step**: Average time spent on each step
- **Hint Usage**: How often hints are requested
- **Drop-off Points**: Where users abandon tutorial
- **Success Rate**: Percentage who complete on first try

### Improvement Targets

- **Start Rate**: >80% of new users
- **Completion Rate**: >95% (current target)
- **Average Completion Time**: <120% of estimated time
- **Hint Usage**: <30% of users
- **First-Try Success**: >90% per step

---

## Future Enhancements

### Short-Term (Weeks 1-2)

- [ ] Interactive tutorial overlay
- [ ] Voice instructions (text-to-speech)
- [ ] Video tutorials
- [ ] Multi-language support

### Medium-Term (Months 1-3)

- [ ] Adaptive difficulty
- [ ] Personalized learning paths
- [ ] Achievement system
- [ ] Social features (share progress)

### Long-Term (Months 3-6)

- [ ] AI tutor assistance
- [ ] Virtual reality tutorial mode
- [ ] Collaborative tutorials
- [ ] User-generated tutorials

---

## Success Metrics

The 60-Second Robot tutorial is successful when:

✅ **95% completion rate** - Users finish the tutorial
✅ **<60 second average time** - Users complete quickly
✅ **90% first-try success** - Steps pass validation on first attempt
✅ **<30% hint usage** - Tutorial is intuitive
✅ **80% continue to next tutorial** - Users want to learn more

---

## Related Documentation

- [Function-First Simulation MVP Plan](../research/minimax/FUNCTION_FIRST_SIMULATION_MVP_PLAN.md)
- [Device Palette README](../../packages/@superinstance/simulation-ui/src/components/DevicePalette.tsx)
- [Assembly Canvas README](../../packages/@superinstance/simulation-ui/src/components/AssemblyCanvas.tsx)
- [Code Panel README](../../packages/@superinstance/simulation-ui/src/components/CodePanel.tsx)

---

**Last Updated**: 2026-01-15
**Version**: 1.0.0
**Status**: Tutorial Content Complete, Engine Implementation Pending
