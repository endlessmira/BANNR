import { useId, useState } from 'react';
import type { Size } from '@/model/types';
import { mutateSize } from '../mutate';
import { useEditorStore } from '../store/editorStore';
import { Section } from './fields';
import { checkLanding } from './landing';

/** A URL box with an inline check. Errors show once the user leaves the field. */
function UrlField({ label, value, emptyMessage, onChange }:
  { label: string; value: string; emptyMessage?: string; onChange: (v: string) => void }) {
  const [focused, setFocused] = useState(false);
  const msgId = useId();
  const check = checkLanding(value);
  const typingError = focused && check.tone === 'error';
  const invalid = !focused && check.tone === 'error';
  const info = emptyMessage ?? checkLanding('').message;
  const message = check.tone === 'info' || typingError ? info : check.message;
  return (
    <>
      <label className="sf url-field">
        <span>{label}</span>
        <input
          className="ti" type="url" inputMode="url" spellCheck={false} autoComplete="off"
          aria-label={label} aria-invalid={invalid ? true : undefined} aria-describedby={msgId}
          placeholder="https://example.com" value={value}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
      <p id={msgId} className="url-msg" data-tone={typingError ? 'info' : check.tone} role={invalid ? 'alert' : undefined}>{message}</p>
    </>
  );
}

/** The project's click-through URL (shared with the Export dialog), and an optional URL for this size only. */
export function ClickThroughSection({ size }: { size: Size }) {
  const url = useEditorStore((s) => s.project?.landingUrl ?? '');
  const name = `${size.width}×${size.height}`;
  const own = size.landingUrl !== undefined;
  const setAll = (v: string) =>
    useEditorStore.getState().update((d) => { d.landingUrl = v; }, { coalesceKey: 'props:landing' });
  const edit = (field: string, fn: (s: Size) => void) =>
    useEditorStore.getState().update((d) => mutateSize(d, size.id, fn), { coalesceKey: `${size.id}:${field}` });
  return (
    <Section title="Click-through">
      <UrlField label="Click-through URL" value={url} onChange={setAll} />
      <div className="ps-switch" data-ps-switch="size-url" data-on={own}>
        <label className="check">
          <input
            type="checkbox"
            checked={own}
            onChange={(e) => {
              const on = e.target.checked;
              edit('landing-on', (s) => { if (on) s.landingUrl = s.landingUrl ?? ''; else delete s.landingUrl; });
            }}
          />
          Different URL for {name}
        </label>
        {own && (
          <UrlField label={`Click-through URL for ${name}`} value={size.landingUrl ?? ''}
            emptyMessage={`Empty: ${name} uses the URL above.`}
            onChange={(v) => edit('landing', (s) => { s.landingUrl = v; })} />
        )}
      </div>
    </Section>
  );
}
