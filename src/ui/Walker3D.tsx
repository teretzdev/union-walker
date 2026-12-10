// The rendered walker. It falls back to the drawn rig until (or unless) the
// off-screen render comes back, so no screen is ever left with a hole in it.
import { useEffect, useState } from 'react';
import { walkerShot } from '../three/walkerShot';
import { Walker, type WalkerVariant } from './Walker';

export function Walker3D({
  variant = 'heavy',
  tone = 'union',
  size = 180,
  damaged = false,
  className = '',
}: {
  variant?: WalkerVariant;
  tone?: 'union' | 'npc';
  size?: number;
  damaged?: boolean;
  className?: string;
}) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    // let the screen paint first; the render itself is a few milliseconds
    const id = requestAnimationFrame(() => {
      try {
        const url = walkerShot({ variant, tone, damaged });
        if (alive && url) setSrc(url);
      } catch {
        // no WebGL here: keep the drawn walker
      }
    });
    return () => {
      alive = false;
      cancelAnimationFrame(id);
    };
  }, [variant, tone, damaged]);

  if (!src) return <Walker variant={variant} tone={tone} size={size} damaged={damaged} still />;

  return (
    <img
      src={src}
      width={size}
      height={size}
      className={`walker3d ${className}`.trim()}
      alt=""
      aria-hidden="true"
      draggable={false}
    />
  );
}
