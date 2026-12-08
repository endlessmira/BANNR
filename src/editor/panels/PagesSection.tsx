import { PAGE_TRANSITION_OPTIONS, finalPageId, pageSettingsOf, pageTimer } from '@/model/pages';
import type { PageTransition, Size } from '@/model/types';
import { mutateSize } from '../mutate';
import { findSize } from '../ops';
import { useEditorStore } from '../store/editorStore';
import { NumberField, Section } from './fields';

/** Size settings › Pages (2+ pages): each page's timer, the transition, and the final page. */
export function PagesSection() {
  const size = useEditorStore((s) => (s.project ? findSize(s.project, s.activeSizeId) : undefined));
  const limit = useEditorStore((s) => s.project?.settings.maxAnimationSeconds ?? 30);
  const pages = size?.pages;
  if (!size || !pages || pages.length < 2) return null;
  const edit = (fn: (s: Size) => void, key?: string): void => {
    useEditorStore.getState().update((d) => mutateSize(d, size.id, fn), key ? { coalesceKey: key } : undefined);
  };
  const ps = pageSettingsOf(size);
  const fin = finalPageId(size) ?? '';
  return (
    <Section title="Pages">
      <p className="hint">Each page can switch to another after a set time. With its timer off, a page stays until a component switches it (On finish).</p>
      {pages.map((pg, i) => {
        const t = pageTimer(size, i);
        return (
          <div key={pg.id} className="page-timer" data-page-timer={i + 1}>
            <label className="pg-switch">
              <input type="checkbox" checked={t.on} aria-label={`${pg.name}: switch after a set time`}
                onChange={(e) => { const v = e.currentTarget.checked; edit((s) => { const p = s.pages?.[i]; if (p) p.timerOn = v; }); }} />
              <span>{pg.name}: switch after a set time</span>
            </label>
            {t.on && (
              <div className="pg-row">
                <NumberField label="Switch after" ariaLabel={`${pg.name} switches after`} value={t.after} min={0.5} max={30} step={0.5} suffix="s"
                  onChange={(v) => edit((s) => { const p = s.pages?.[i]; if (p) p.after = v; }, `pg-after-${pg.id}`)} />
                <label className="pg-field">
                  <span>To</span>
                  <select aria-label={`${pg.name} switches to`} value={t.next}
                    onChange={(e) => { const v = e.currentTarget.value; edit((s) => { const p = s.pages?.[i]; if (p) p.next = v; }); }}>
                    {pages.filter((o) => o.id !== pg.id).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                  </select>
                </label>
              </div>
            )}
          </div>
        );
      })}
      <label className="pg-field">
        <span>Transition</span>
        <select aria-label="Page transition" value={ps.transition}
          onChange={(e) => { const v = e.currentTarget.value as PageTransition; edit((s) => { s.pageSettings = { ...s.pageSettings, transition: v }; }); }}>
          {PAGE_TRANSITION_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      {ps.transition !== 'none' && (
        <NumberField label="Transition duration" value={ps.duration} min={0.1} max={2} step={0.1} suffix="s"
          onChange={(v) => edit((s) => { s.pageSettings = { ...s.pageSettings, duration: v }; }, 'pg-duration')} />
      )}
      <label className="pg-field">
        <span>Final page after {limit} s</span>
        <select aria-label="Final page" value={fin}
          onChange={(e) => { const v = e.currentTarget.value; edit((s) => { s.pageSettings = { ...s.pageSettings, finalPage: v }; }); }}>
          {pages.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      </label>
      <p className="hint">At {limit} s the banner switches to this page and stays there. The backup image shows it.</p>
    </Section>
  );
}
