import { type KeyboardEvent as ReactKeyboardEvent, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';

/** One menu entry, or a separator. */
export type MenuItem =
  | { label: string; onSelect: () => void; shortcut?: string; disabled?: boolean; danger?: boolean }
  | 'sep';

interface Open { id: number; x: number; y: number; items: MenuItem[]; label: string; back: HTMLElement | null }
let current: Open | null = null;
let seq = 0;
const subs = new Set<() => void>();
const emit = (): void => { subs.forEach((f) => f()); };
const subscribe = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f); }; };

/** The modifier key as shown in menus. */
export const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl+';

/** No separators at the ends, never two in a row. */
export function tidy(items: readonly MenuItem[]): MenuItem[] {
  const out: MenuItem[] = [];
  for (const it of items) {
    if (it === 'sep' && (out.length === 0 || out[out.length - 1] === 'sep')) continue;
    out.push(it);
  }
  while (out[out.length - 1] === 'sep') out.pop();
  return out;
}

/** Opens a context menu at (x, y). Focus goes back to the trigger when it closes. */
export function openMenu(x: number, y: number, items: readonly MenuItem[], opts: { label?: string; returnFocus?: HTMLElement | null } = {}): void {
  const a = typeof document !== 'undefined' ? document.activeElement : null;
  current = {
    id: ++seq, x, y, items: tidy(items), label: opts.label ?? 'Actions',
    back: opts.returnFocus ?? (a instanceof HTMLElement && a !== document.body ? a : null),
  };
  emit();
}

export function closeMenu(restore = true): void {
  if (!current) return;
  const back = current.back;
  current = null;
  emit();
  if (restore && back && back.isConnected) back.focus({ preventScroll: true });
}

/** Mount once (main.tsx). */
export function MenuHost() {
  const m = useSyncExternalStore(subscribe, () => current);
  return m ? <Menu key={m.id} m={m} /> : null;
}

function Menu({ m }: { m: Open }) {
  const ref = useRef<HTMLDivElement>(null);
  const enabled = (): HTMLButtonElement[] =>
    Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? []);

  // Keep the menu inside the window, then focus the first item.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.left = `${Math.max(4, Math.min(m.x, window.innerWidth - r.width - 4))}px`;
    el.style.top = `${Math.max(4, Math.min(m.y, window.innerHeight - r.height - 4))}px`;
    el.style.visibility = 'visible';
    enabled()[0]?.focus({ preventScroll: true });
  }, [m]);

  useEffect(() => {
    const away = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) closeMenu(false); };
    const close = () => closeMenu(false);
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('resize', close);
    window.addEventListener('blur', close);
    window.addEventListener('wheel', close, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', away, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('blur', close);
      window.removeEventListener('wheel', close);
    };
  }, []);

  // Keys in the menu never reach the editor shortcuts (no nudge, no delete, no mode switch).
  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const list = enabled();
    const i = list.indexOf(document.activeElement as HTMLButtonElement);
    const to = (k: number) => { e.preventDefault(); list[(k + list.length) % list.length]?.focus(); };
    if (e.key === 'ArrowDown') to(i + 1);
    else if (e.key === 'ArrowUp') to(i < 0 ? list.length - 1 : i - 1);
    else if (e.key === 'Home') to(0);
    else if (e.key === 'End') to(list.length - 1);
    else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); closeMenu(); }
  };

  return (
    <div ref={ref} className="bn-menu" role="menu" aria-label={m.label} style={{ left: m.x, top: m.y, visibility: 'hidden' }}
      onKeyDown={onKey} onContextMenu={(e) => e.preventDefault()}>
      {m.items.map((it, i) => (it === 'sep'
        ? <div key={i} className="bn-menu-sep" role="separator" />
        : (
          <button key={i} type="button" role="menuitem" className="bn-menu-item" data-danger={it.danger ? 'true' : undefined}
            disabled={it.disabled} onClick={() => { closeMenu(); it.onSelect(); }}>
            <span>{it.label}</span>
            {it.shortcut ? <kbd aria-hidden="true">{it.shortcut}</kbd> : null}
          </button>
        )))}
    </div>
  );
}
