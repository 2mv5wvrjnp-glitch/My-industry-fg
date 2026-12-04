import React, { useEffect, useState } from 'react';

export interface CoinBurst {
  id: string;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  kind: 'coins' | 'goods';
}

interface FlyingParticle {
  id: string;
  x: number;
  y: number;
  scale: number;
  opacity: number;
  kind: 'coins' | 'goods';
}

interface CoinFlyOverlayProps {
  bursts: CoinBurst[];
  onBurstFinished: (id: string) => void;
}

export const CoinFlyOverlay: React.FC<CoinFlyOverlayProps> = ({
  bursts,
  onBurstFinished,
}) => {
  const [particles, setParticles] = useState<FlyingParticle[]>([]);

  useEffect(() => {
    if (bursts.length === 0) return;

    let raf = 0;
    const activeEntries = bursts.map((b) => ({
      burst: b,
      startTime: performance.now(),
      coins: Array.from({ length: 7 }, (_, i) => ({
        id: `${b.id}_${i}`,
        delay: i * 48,
        arcOffsetX: (i - 3) * 26,
        arcOffsetY: -45 - Math.abs(i - 3) * 14,
      })),
    }));

    const doneIds = new Set<string>();

    const tick = (now: number) => {
      const nextParticles: FlyingParticle[] = [];

      for (const entry of activeEntries) {
        let allDone = true;
        for (const c of entry.coins) {
          const elapsed = now - entry.startTime - c.delay;
          if (elapsed < 0) {
            allDone = false;
            continue;
          }
          const duration = 640;
          const t = Math.min(1, elapsed / duration);
          if (t < 1) allDone = false;

          // Curva di Bezier quadratica verso il contatore Cassa in alto
          const mt = 1 - t;
          const sx = entry.burst.startX;
          const sy = entry.burst.startY;
          const tx = entry.burst.targetX;
          const ty = entry.burst.targetY;
          const cx = (sx + tx) * 0.5 + c.arcOffsetX;
          const cy = Math.min(sy, ty) + c.arcOffsetY;

          const x = mt * mt * sx + 2 * mt * t * cx + t * t * tx;
          const y = mt * mt * sy + 2 * mt * t * cy + t * t * ty;

          if (t < 1) {
            nextParticles.push({
              id: c.id,
              x,
              y,
              scale: 1.05 - t * 0.35,
              opacity: t > 0.84 ? (1 - t) / 0.16 : 1,
              kind: entry.burst.kind,
            });
          }
        }
        if (allDone && !doneIds.has(entry.burst.id)) {
          doneIds.add(entry.burst.id);
          onBurstFinished(entry.burst.id);
        }
      }

      setParticles(nextParticles);
      if (nextParticles.length > 0 || activeEntries.some((e) => !doneIds.has(e.burst.id))) {
        raf = requestAnimationFrame(tick);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [bursts, onBurstFinished]);

  if (particles.length === 0) return null;

  return (
    <div className="fixed inset-0 z-40 pointer-events-none overflow-hidden">
      {particles.map((p) => (
        <div
          key={p.id}
          style={{
            transform: `translate3d(${p.x - 14}px, ${p.y - 14}px, 0) scale(${p.scale})`,
            opacity: p.opacity,
          }}
          className={`absolute w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-black shadow-md ${
            p.kind === 'coins'
              ? 'bg-amber-400 border-amber-700 text-amber-950'
              : 'bg-sky-400 border-sky-800 text-white'
          }`}
        >
          {p.kind === 'coins' ? '€' : '★'}
        </div>
      ))}
    </div>
  );
};
