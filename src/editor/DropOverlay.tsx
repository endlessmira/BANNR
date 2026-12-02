import { useEffect, useState } from 'react';
import { type DropKind, dragKind } from './dropKind';

const TEXT: Record<DropKind, string> = {
  files: 'Drop images to add them to the banner',
  component: 'Drop to add the component here',
  element: 'Drop to add the layer here',
};

interface Shown { kind: DropKind; left: number; top: number; width: number; height: number }

/** A dashed drop area over the banner while images, components or toolbar layers are dragged. */
export function DropOverlay({ active }: { active: boolean }) {
  const [shown, setShown] = useState<Shown | null>(null);
  useEffect(() => {
    if (!active) { setShown(null); return undefined; }
    let timer = 0;
    const hide = () => { window.clearTimeout(timer); setShown(null); };
    const over = (e: DragEvent) => {
      const kind = dragKind(e.dataTransfer?.types);
      // Files dragged anywhere else: no drop, so the browser never opens the image instead of BANNR.
      if (kind === 'files' && !e.defaultPrevented) {
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'none';
      }
      const stage = e.target instanceof Element ? e.target.closest('.stage') : null;
      window.clearTimeout(timer);
      if (!kind || !stage) { setShown(null); return; }
      const r = stage.getBoundingClientRect();
      setShown((s) => (s && s.kind === kind && s.left === r.left && s.top === r.top && s.width === r.width && s.height === r.height
        ? s : { kind, left: r.left, top: r.top, width: r.width, height: r.height }));
      // dragover repeats while dragging; when it stops (left the window), hide.
      timer = window.setTimeout(() => setShown(null), 1000);
    };
    const drop = (e: DragEvent) => {
      if (dragKind(e.dataTransfer?.types) === 'files' && !e.defaultPrevented) e.preventDefault();
      hide();
    };
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    window.addEventListener('dragend', hide);
    return () => {
      hide();
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
      window.removeEventListener('dragend', hide);
    };
  }, [active]);
  if (!shown) return null;
  const { kind, ...box } = shown;
  return <div className="drop-overlay" data-kind={kind} style={box}><span>{TEXT[kind]}</span></div>;
}
