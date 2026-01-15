/**
 * Particle Effects Component
 *
 * Create delightful particle effects for:
 * - Success celebrations
 * - Achievement unlocks
 * - Confetti explosions
 * - Magic sparkles
 * - Firework displays
 *
 * Family-friendly visual feedback with accessibility support.
 */

import * as React from 'react';
import { useAccessibility } from '../../contexts/accessibility-context';
import { prefersReducedMotion } from '../../animations';

// ============================================================================
// Types
// ============================================================================

export interface Particle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  rotationSpeed: number;
  opacity: number;
  life: number;
  maxLife: number;
  type: 'circle' | 'square' | 'triangle' | 'star' | 'heart';
}

export interface ParticleSystemProps {
  x?: number;
  y?: number;
  count?: number;
  colors?: string[];
  spread?: number;
  speed?: number;
  size?: number;
  gravity?: number;
  duration?: number;
  onComplete?: () => void;
  children?: React.ReactNode;
}

// ============================================================================
// Particle System Component
// ============================================================================

export const ParticleSystem: React.FC<ParticleSystemProps> = ({
  x = window.innerWidth / 2,
  y = window.innerHeight / 2,
  count = 50,
  colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8'],
  spread = 300,
  speed = 5,
  size = 10,
  gravity = 0.1,
  duration = 2000,
  onComplete,
  children,
}) => {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const particlesRef = React.useRef<Particle[]>([]);
  const animationRef = React.useRef<number>();
  const { reducedMotion } = useAccessibility();

  const createParticle = React.useCallback((): Particle => {
    const angle = Math.random() * Math.PI * 2;
    const velocity = Math.random() * speed + 2;
    const types: Array<'circle' | 'square' | 'triangle' | 'star' | 'heart'> = ['circle', 'square', 'triangle', 'star', 'heart'];

    return {
      id: Math.random().toString(36).substr(2, 9),
      x: x,
      y: y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity - 3,
      size: Math.random() * size + 5,
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: Math.random() * 360,
      rotationSpeed: (Math.random() - 0.5) * 10,
      opacity: 1,
      life: 0,
      maxLife: duration,
      type: types[Math.floor(Math.random() * types.length)],
    };
  }, [x, y, speed, size, colors, duration]);

  const drawParticle = React.useCallback((ctx: CanvasRenderingContext2D, particle: Particle) => {
    ctx.save();
    ctx.translate(particle.x, particle.y);
    ctx.rotate((particle.rotation * Math.PI) / 180);
    ctx.globalAlpha = particle.opacity;
    ctx.fillStyle = particle.color;

    switch (particle.type) {
      case 'circle':
        ctx.beginPath();
        ctx.arc(0, 0, particle.size, 0, Math.PI * 2);
        ctx.fill();
        break;

      case 'square':
        ctx.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size);
        break;

      case 'triangle':
        ctx.beginPath();
        ctx.moveTo(0, -particle.size / 2);
        ctx.lineTo(particle.size / 2, particle.size / 2);
        ctx.lineTo(-particle.size / 2, particle.size / 2);
        ctx.closePath();
        ctx.fill();
        break;

      case 'star':
        drawStar(ctx, 0, 0, 5, particle.size / 2, particle.size);
        break;

      case 'heart':
        drawHeart(ctx, 0, 0, particle.size);
        break;
    }

    ctx.restore();
  }, []);

  const drawStar = React.useCallback((
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    spikes: number,
    outerRadius: number,
    innerRadius: number
  ) => {
    let rot = (Math.PI / 2) * 3;
    let x = cx;
    let y = cy;
    const step = Math.PI / spikes;

    ctx.beginPath();
    ctx.moveTo(cx, cy - outerRadius);

    for (let i = 0; i < spikes; i++) {
      x = cx + Math.cos(rot) * outerRadius;
      y = cy + Math.sin(rot) * outerRadius;
      ctx.lineTo(x, y);
      rot += step;

      x = cx + Math.cos(rot) * innerRadius;
      y = cy + Math.sin(rot) * innerRadius;
      ctx.lineTo(x, y);
      rot += step;
    }

    ctx.lineTo(cx, cy - outerRadius);
    ctx.closePath();
    ctx.fill();
  }, []);

  const drawHeart = React.useCallback((
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number
  ) => {
    ctx.beginPath();
    ctx.moveTo(x, y + size / 4);
    ctx.quadraticCurveTo(x, y, x + size / 4, y);
    ctx.quadraticCurveTo(x + size / 2, y, x + size / 2, y + size / 4);
    ctx.quadraticCurveTo(x + size / 2, y, x + size * 3 / 4, y);
    ctx.quadraticCurveTo(x + size, y, x + size, y + size / 4);
    ctx.quadraticCurveTo(x + size, y + size / 2, x + size / 2, y + size * 3 / 4);
    ctx.quadraticCurveTo(x, y + size, x, y + size / 4);
    ctx.fill();
  }, []);

  const updateParticles = React.useCallback((deltaTime: number) => {
    particlesRef.current = particlesRef.current.filter((particle) => {
      particle.life += deltaTime;
      particle.opacity = 1 - particle.life / particle.maxLife;

      if (particle.opacity <= 0) {
        return false;
      }

      particle.x += particle.vx;
      particle.y += particle.vy;
      particle.vy += gravity;
      particle.rotation += particle.rotationSpeed;

      return true;
    });
  }, [gravity]);

  const animate = React.useCallback((currentTime: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    updateParticles(16);

    particlesRef.current.forEach((particle) => {
      drawParticle(ctx, particle);
    });

    if (particlesRef.current.length > 0) {
      animationRef.current = requestAnimationFrame(animate);
    } else {
      onComplete?.();
    }
  }, [drawParticle, updateParticles, onComplete]);

  React.useEffect(() => {
    if (reducedMotion || prefersReducedMotion()) {
      onComplete?.();
      return;
    }

    // Initialize particles
    particlesRef.current = Array.from({ length: count }, createParticle);

    // Start animation
    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [count, reducedMotion, createParticle, animate, onComplete]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-50"
      style={{ width: '100%', height: '100%' }}
      width={window.innerWidth}
      height={window.innerHeight}
      aria-hidden="true"
    >
      {children}
    </canvas>
  );
};

// ============================================================================
// Confetti Explosion Component
// ============================================================================

export const ConfettiExplosion: React.FC<Omit<ParticleSystemProps, 'x' | 'y'>> = (props) => {
  return (
    <ParticleSystem
      {...props}
      colors={['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8', '#F7DC6F', '#BB8FCE']}
      count={100}
      spread={400}
      speed={8}
    />
  );
};

// ============================================================================
// Success Celebration Component
// ============================================================================

export const SuccessCelebration: React.FC<{ onComplete?: () => void }> = ({ onComplete }) => {
  return (
    <>
      <ParticleSystem
        colors={['#4ECDC4', '#44A08D', '#98D8C8']}
        count={30}
        speed={6}
        gravity={0.05}
        duration={1500}
        onComplete={onComplete}
      />
    </>
  );
};

// ============================================================================
// Achievement Unlock Component
// ============================================================================

export const AchievementUnlock: React.FC<{
  title: string;
  description: string;
  icon?: React.ReactNode;
  onComplete?: () => void;
}> = ({ title, description, icon, onComplete }) => {
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    setVisible(true);
    const timer = setTimeout(() => {
      setVisible(false);
      onComplete?.();
    }, 3000);

    return () => clearTimeout(timer);
  }, [onComplete]);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 pointer-events-none">
      <ConfettiExplosion onComplete={onComplete} />
      <div className="bg-gradient-to-br from-yellow-400 to-orange-500 p-1 rounded-2xl shadow-2xl animate-bounce">
        <div className="bg-white rounded-xl p-8 flex flex-col items-center gap-4">
          {icon && <div className="text-6xl">{icon}</div>}
          <div className="text-center">
            <h3 className="text-2xl font-bold text-gray-900 mb-2">{title}</h3>
            <p className="text-gray-600">{description}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Magic Sparkles Component
// ============================================================================

export const MagicSparkles: React.FC<{
  x?: number;
  y?: number;
  count?: number;
  duration?: number;
}> = ({ x, y, count = 20, duration = 1000 }) => {
  return (
    <ParticleSystem
      x={x}
      y={y}
      count={count}
      colors={['#FFD700', '#FFA500', '#FFFF00', '#FFFACD']}
      spread={100}
      speed={3}
      size={5}
      gravity={0}
      duration={duration}
    />
  );
};

// ============================================================================
// Firework Display Component
// ============================================================================

export const FireworkDisplay: React.FC<{
  x?: number;
  y?: number;
  color?: string;
  onComplete?: () => void;
}> = ({ x, y, color, onComplete }) => {
  return (
    <ParticleSystem
      x={x}
      y={y}
      count={80}
      colors={color ? [color] : ['#FF6B6B', '#4ECDC4', '#45B7D1']}
      spread={200}
      speed={10}
      gravity={0.15}
      duration={1500}
      onComplete={onComplete}
    />
  );
};

// ============================================================================
// Hook to Trigger Particle Effects
// ============================================================================

export function useParticles() {
  const [particles, setParticles] = React.useState<Array<{
    key: number;
    type: 'confetti' | 'success' | 'sparkles' | 'firework';
    props?: any;
  }>>([]);

  const triggerConfetti = React.useCallback((props?: Partial<ParticleSystemProps>) => {
    const key = Date.now();
    setParticles((prev) => [...prev, { key, type: 'confetti', props }]);
    return key;
  }, []);

  const triggerSuccess = React.useCallback(() => {
    const key = Date.now();
    setParticles((prev) => [...prev, { key, type: 'success' }]);
    return key;
  }, []);

  const triggerSparkles = React.useCallback((x: number, y: number) => {
    const key = Date.now();
    setParticles((prev) => [...prev, { key, type: 'sparkles', props: { x, y } }]);
    return key;
  }, []);

  const triggerFirework = React.useCallback((x: number, y: number, color?: string) => {
    const key = Date.now();
    setParticles((prev) => [...prev, { key, type: 'firework', props: { x, y, color }]);
    return key;
  }, []);

  const removeParticle = React.useCallback((key: number) => {
    setParticles((prev) => prev.filter((p) => p.key !== key));
  }, []);

  const ParticleComponents = React.useCallback(() => {
    return (
      <>
        {particles.map(({ key, type, props }) => {
          const Component = {
            confetti: ConfettiExplosion,
            success: SuccessCelebration,
            sparkles: MagicSparkles,
            firework: FireworkDisplay,
          }[type];

          return <Component key={key} {...props} onComplete={() => removeParticle(key)} />;
        })}
      </>
    );
  }, [particles, removeParticle]);

  return {
    triggerConfetti,
    triggerSuccess,
    triggerSparkles,
    triggerFirework,
    ParticleComponents,
  };
}
