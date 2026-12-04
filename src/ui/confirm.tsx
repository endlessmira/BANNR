import { type KeyboardEvent as ReactKeyboardEvent, useEffect, useId, useRef, useSyncExternalStore } from 'react';

export interface ConfirmOptions {
  title: string;
  /** What happens, what is affected, and whether it can be undone. */
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Destructive: red confirm button. */
  danger?: boolean;
}

interface Pending extends ConfirmOptions { id: number; resolve: (ok: boolean) => void; back: HTMLElement | null }
let pending: Pending | null = null;
let seq = 0;
const subs = new Set<() => void>();
const emit = (): void => { subs.forEach((f) => f()); };
const subscribe = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f); }; };

/** BANNR's own confirm popup. Resolves true when confirmed, false when cancelled. */
export function confirmAction(opts: ConfirmOptions): Promise<boolean> {
  if (pending) pending.resolve(false);
  const a = document.activeElement;
  return new Promise<boolean>((resolve) => {
    pending = { ...opts, id: ++seq, resolve, back: a instanceof HTMLElement && a !== document.body ? a : null };
    emit();
  });
}

function finish(ok: boolean): void {
  const p = pending;
  if (!p) return;
  pending = null;
  emit();
  p.resolve(ok);
  if (p.back && p.back.isConnected) p.back.focus({ preventScroll: true });
}

/** Mount once (main.tsx). */
export function ConfirmHost() {
  const p = useSyncExternalStore(subscribe, () => pending);
  return p ? <ConfirmDialog key={p.id} p={p} /> : null;
}

function ConfirmDialog({ p }: { p: Pending }) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  // Cancel has focus, so a stray Enter never confirms a destructive action.
  useEffect(() => { cancel.current?.focus(); }, []);
  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); finish(false); return; }
    if (e.key !== 'Tab') return;
    const list = Array.from(box.current?.querySelectorAll<HTMLButtonElement>('button') ?? []);
    const first = list[0];
    const last = list[list.length - 1];
    if (!first || !last) return;
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  return (
    <div className="modal-backdrop bn-confirm-backdrop" onPointerDown={(e) => { if (e.target === e.currentTarget) finish(false); }}>
      <div ref={box} className="modal bn-confirm" role="alertdialog" aria-modal="true" aria-labelledby={`${id}t`}
        aria-describedby={p.message ? `${id}m` : undefined} onKeyDown={onKey}>
        <h1 id={`${id}t`}>{p.title}</h1>
        {p.message ? <p id={`${id}m`}>{p.message}</p> : null}
        <div className="modal-actions">
          <button ref={cancel} type="button" className="secondary" onClick={() => finish(false)}>{p.cancelLabel ?? 'Cancel'}</button>
          <button type="button" className={p.danger ? 'secondary bn-danger' : 'primary'} onClick={() => finish(true)}>
            {p.confirmLabel ?? 'OK'}
          </button>
        </div>
      </div>
    </div>
  );
}
