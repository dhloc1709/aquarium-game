import { useEffect, useRef } from 'react';
import { Aquarium, type SceneEvents } from '../scene/Aquarium';
import type { GameState } from '../sim/state';

interface Props extends SceneEvents {
  state: GameState;
  feedMode: boolean;
}

/** Hosts the PixiJS scene; React only pushes state in and receives events out. */
export function TankView({ state, feedMode, ...events }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<Aquarium | null>(null);
  const ev = useRef(events);
  ev.current = events;
  const latest = useRef(state);
  latest.current = state;

  useEffect(() => {
    const a = new Aquarium(host.current!, {
      onSprinkle: (x) => ev.current.onSprinkle(x),
      onEat: (id, f) => ev.current.onEat(id, f),
      onSettle: (s) => ev.current.onSettle(s),
      onPeck: (id, s) => ev.current.onPeck(id, s),
      onHover: (id, x, y) => ev.current.onHover(id, x, y),
      onTap: (id) => ev.current.onTap(id),
    });
    scene.current = a;
    a.init().then(() => {
      if (scene.current === a) a.sync(latest.current);
    });
    return () => {
      scene.current = null;
      a.destroy();
    };
  }, []);

  useEffect(() => {
    scene.current?.sync(state);
  }, [state]);

  useEffect(() => {
    if (scene.current) scene.current.feedMode = feedMode;
  }, [feedMode]);

  return <div ref={host} className={feedMode ? 'tank feeding' : 'tank'} />;
}
