import { useEffect, useRef } from 'react';
import { sfx } from '../game/sfx';

interface VictoryConfettiProps {
  active: boolean;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  rotation: number;
  rotSpeed: number;
  tilt: number;
  tiltSpeed: number;
  life: number;
  maxLife: number;
}

interface FireworkRocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  trail: Array<{ x: number; y: number }>;
}

interface FireworkSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

const CELEBRATION_COLORS = [
  '#ffcc00',
  '#ff6b35',
  '#38bdf8',
  '#4ade80',
  '#f472b6',
  '#c084fc',
  '#ffffff',
];

export function VictoryConfetti({ active }: VictoryConfettiProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const confetti: ConfettiPiece[] = [];
    const rockets: FireworkRocket[] = [];
    const sparks: FireworkSpark[] = [];

    const spawnConfettiBurst = (originX: number, originY: number, dirX: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI / 2 + dirX * 0.45 + (Math.random() - 0.5) * 1.15;
        const speed = 320 + Math.random() * 520;
        const life = 2.6 + Math.random() * 1.6;
        confetti.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          w: 7 + Math.random() * 6,
          h: 4 + Math.random() * 4,
          color: CELEBRATION_COLORS[Math.floor(Math.random() * CELEBRATION_COLORS.length)],
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 9,
          tilt: Math.random() * Math.PI * 2,
          tiltSpeed: 4 + Math.random() * 6,
          life,
          maxLife: life,
        });
      }
    };

    const launchRocket = () => {
      const startX = width * (0.14 + Math.random() * 0.72);
      const targetY = height * (0.14 + Math.random() * 0.26);
      const color = CELEBRATION_COLORS[Math.floor(Math.random() * CELEBRATION_COLORS.length)];
      rockets.push({
        x: startX,
        y: height + 12,
        vx: (Math.random() - 0.5) * 90,
        vy: -(580 + Math.random() * 190),
        targetY,
        color,
        trail: [],
      });
    };

    const explodeRocket = (rx: number, ry: number, baseColor: string) => {
      const secondaryColor =
        CELEBRATION_COLORS[Math.floor(Math.random() * CELEBRATION_COLORS.length)];
      const count = 44;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.12;
        const speed = 110 + Math.random() * 260;
        const life = 0.75 + Math.random() * 0.55;
        sparks.push({
          x: rx,
          y: ry,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: i % 3 === 0 ? secondaryColor : baseColor,
          size: 2.2 + Math.random() * 2.5,
          life,
          maxLife: life,
        });
      }
      sfx.playFireworkPop();
    };

    if (reducedMotion) {
      // Gentle static confetti frame when reduced motion is requested
      spawnConfettiBurst(width * 0.25, height * 0.3, 0, 22);
      spawnConfettiBurst(width * 0.75, height * 0.3, 0, 22);
      for (const c of confetti) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rotation);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
        ctx.restore();
      }
      return () => window.removeEventListener('resize', resize);
    }

    // Initial twin confetti cannons + immediate rockets
    spawnConfettiBurst(width * 0.12, height * 0.85, 0.7, 55);
    spawnConfettiBurst(width * 0.88, height * 0.85, -0.7, 55);
    launchRocket();
    launchRocket();

    let elapsed = 0;
    let nextRocketAt = 0.45;
    let rocketsLaunched = 2;
    let lastTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      if (elapsed >= nextRocketAt && rocketsLaunched < 7) {
        launchRocket();
        rocketsLaunched += 1;
        nextRocketAt += 0.42;
      }

      if (elapsed < 1.8 && Math.random() < dt * 28) {
        confetti.push({
          x: Math.random() * width,
          y: -14,
          vx: (Math.random() - 0.5) * 90,
          vy: 140 + Math.random() * 140,
          w: 7 + Math.random() * 6,
          h: 4 + Math.random() * 4,
          color: CELEBRATION_COLORS[Math.floor(Math.random() * CELEBRATION_COLORS.length)],
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 8,
          tilt: Math.random() * Math.PI * 2,
          tiltSpeed: 4 + Math.random() * 5,
          life: 3.2,
          maxLife: 3.2,
        });
      }

      ctx.clearRect(0, 0, width, height);

      // Update & draw rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const rk = rockets[i];
        rk.trail.push({ x: rk.x, y: rk.y });
        if (rk.trail.length > 8) rk.trail.shift();

        rk.vy += 260 * dt;
        rk.x += rk.vx * dt;
        rk.y += rk.vy * dt;

        // Draw glowing trail
        for (let t = 0; t < rk.trail.length; t++) {
          const pt = rk.trail[t];
          ctx.globalAlpha = ((t + 1) / rk.trail.length) * 0.7;
          ctx.fillStyle = rk.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(rk.x, rk.y, 3.2, 0, Math.PI * 2);
        ctx.fill();

        if (rk.y <= rk.targetY || rk.vy >= -40) {
          explodeRocket(rk.x, rk.y, rk.color);
          rockets.splice(i, 1);
        }
      }

      // Update & draw firework sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life -= dt;
        if (sp.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        sp.vx *= Math.pow(0.94, dt * 60);
        sp.vy *= Math.pow(0.94, dt * 60);
        sp.vy += 190 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;

        const alpha = Math.max(0, sp.life / sp.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
        ctx.fill();
      }

      // Update & draw fluttering confetti
      for (let i = confetti.length - 1; i >= 0; i--) {
        const c = confetti[i];
        c.life -= dt;
        if (c.life <= 0 || c.y > height + 40) {
          confetti.splice(i, 1);
          continue;
        }

        c.vx *= Math.pow(0.985, dt * 60);
        c.vy += 380 * dt;
        c.vy = Math.min(c.vy, 320);
        c.x += (c.vx + Math.sin(c.tilt) * 24) * dt;
        c.y += c.vy * dt;
        c.rotation += c.rotSpeed * dt;
        c.tilt += c.tiltSpeed * dt;

        const alpha = Math.min(1, (c.life / c.maxLife) * 2.2);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rotation);
        ctx.scale(1, Math.cos(c.tilt));
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
        ctx.restore();
      }

      ctx.globalAlpha = 1;

      if (rockets.length > 0 || sparks.length > 0 || confetti.length > 0 || elapsed < 2.6) {
        rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 h-full w-full"
    />
  );
}
