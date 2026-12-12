// A live world in a canvas. One component hosts every scene — the battlefield,
// the Mech Bay, the title crossing — and keeps the game loop out of React.
import { useEffect, useRef } from 'react';
import { createBattlefield, type BattleUnitView } from '../world/battle';
import { createBay } from '../world/bay';
import { createCrawlerRun, type CrawlerView } from '../world/crawler';
import { createTitle } from '../world/title';
import type { WalkerVariant } from '../three/walkerModel';
import { DEFAULT_QUALITY, type Quality } from '../world/quality';

export type WorldMode = 'battle' | 'bay' | 'title' | 'crawler';

interface Props {
  mode: WorldMode;
  className?: string;
  /** Battle only. */
  units?: BattleUnitView[];
  playerId?: string;
  target?: string | null;
  onPick?: (id: string | null) => void;
  shot?: { n: number; from: string; to: string } | null;
  /** Crawler only: how much of the walking town to build. */
  quality?: Quality;
  /** Crawler only: outside the hull, or standing in a room. */
  view?: CrawlerView;
  /** Bay only. */
  variant?: WalkerVariant;
  damaged?: boolean;
}

export function World({
  mode,
  className = '',
  units,
  playerId,
  target,
  onPick,
  shot,
  quality = DEFAULT_QUALITY,
  view = 'exterior',
  variant,
  damaged,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const api = useRef<{
    sync?: (u: BattleUnitView[]) => void;
    setTarget?: (id: string | null) => void;
    fire?: (a: string, b: string) => void;
    setView?: (v: CrawlerView) => void;
    resize?: () => void;
    dispose?: () => void;
  } | null>(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  // The scene is built once per screen. A view picked before the build (or
  // kept across a quality change) is pushed in when the handle is ready.
  const viewRef = useRef(view);
  viewRef.current = view;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let handle: typeof api.current = null;
    try {
      if (mode === 'battle') {
        handle = createBattlefield(canvas, units ?? [], playerId ?? '', (id) => pickRef.current?.(id));
      } else if (mode === 'bay') {
        handle = createBay(canvas, { variant, damaged });
      } else if (mode === 'crawler') {
        handle = createCrawlerRun(canvas, quality);
      } else {
        handle = createTitle(canvas);
      }
    } catch {
      // no WebGL: the HUD still carries the whole fight
      return;
    }
    api.current = handle;
    if (handle?.setView) handle.setView(viewRef.current);

    const ro = new ResizeObserver(() => handle?.resize?.());
    ro.observe(canvas);
    return () => {
      ro.disconnect();
      handle?.dispose?.();
      api.current = null;
    };
    // the scene is built once per screen; state is pushed in below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, quality]);

  useEffect(() => {
    api.current?.setView?.(view);
  }, [view]);

  useEffect(() => {
    api.current?.sync?.(units ?? []);
  }, [units]);

  useEffect(() => {
    api.current?.setTarget?.(target ?? null);
  }, [target]);

  useEffect(() => {
    if (shot) api.current?.fire?.(shot.from, shot.to);
  }, [shot]);

  return <canvas ref={canvasRef} className={`world ${className}`.trim()} aria-hidden="true" />;
}
