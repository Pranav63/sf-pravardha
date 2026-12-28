import { useEffect, useRef, useState } from 'react';
import { regions } from '../content';
import type { ShotName } from '../voyage/shots';

type Plan = { names: ShotName[]; stops: number[]; covers: Array<[number, number]> };

/** Reads the storyboard from the page: each [data-shots] element holds its shots across its own scroll range. */
function plan(): Plan {
  const names: ShotName[] = [], stops: number[] = [], view = innerHeight, end = document.documentElement.scrollHeight - view;
  document.querySelectorAll<HTMLElement>('[data-shots]').forEach(element => {
    const own = element.dataset.shots!.split(' ') as ShotName[], box = element.getBoundingClientRect(), top = box.top + scrollY, travel = box.height - view;
    own.forEach((name, i) => {
      const y = own.length > 1 ? top + travel * i / (own.length - 1) : top + travel / 2;
      names.push(name);
      stops.push(Math.max((stops.at(-1) ?? -1) + 1, Math.min(end, Math.max(0, y))));
    });
  });
  const covers = [...document.querySelectorAll<HTMLElement>('[data-cover]')].map(element => {
    const box = element.getBoundingClientRect();
    return [box.top + scrollY, box.bottom + scrollY - view] as [number, number];
  });
  return { names, stops, covers };
}

/** The single picture behind the whole page. Decorative: every fact it illustrates is in the text. */
export default function Voyage({ reducedMotion }: { reducedMotion: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null), labels = useRef<Array<HTMLAnchorElement | null>>([]), reduced = useRef(reducedMotion);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  reduced.current = reducedMotion;

  useEffect(() => {
    let dispose = () => {}, cancelled = false, map = plan();
    const observer = new ResizeObserver(() => { map = plan(); });
    observer.observe(document.querySelector('main')!);
    const read = () => {
      const { names, stops, covers } = map, y = scrollY;
      let i = stops.findIndex(stop => stop > y);
      if (i < 0) i = stops.length;
      const position = i === 0 ? 0 : i === stops.length ? stops.length - 1 : i - 1 + (y - stops[i - 1]) / (stops[i] - stops[i - 1]);
      return { names, position, visible: !covers.some(([from, to]) => y >= from && y <= to) };
    };
    // Phones can reclaim the graphics context at any time; the still picture takes over.
    const lost = () => { dispose(); dispose = () => {}; setStatus('unavailable'); };
    canvas.current!.addEventListener('webglcontextlost', lost, { once: true });
    import('../voyage/voyage').then(({ createVoyage }) => {
      if (cancelled) return;
      dispose = createVoyage({
        canvas: canvas.current!, read, reduced: () => reduced.current, onReady: () => setStatus('ready'),
        labels: regions.map((region, i) => ({ element: labels.current[i]!, longitude: region.point[0], latitude: region.point[1], shot: region.shot })),
      });
    }).catch(() => { if (!cancelled) setStatus('unavailable'); });
    return () => { cancelled = true; observer.disconnect(); dispose(); };
  }, []);

  return <div className="voyage" data-status={status}>
    <canvas ref={canvas} aria-hidden="true" />
    {regions.map((region, i) => <a key={region.id} ref={element => { labels.current[i] = element; }} className="chart-label" data-above={region.above} href={`#${region.id}`}><span>{region.place}</span></a>)}
  </div>;
}
