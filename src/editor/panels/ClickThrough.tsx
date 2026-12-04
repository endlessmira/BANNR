import { useId, useState } from 'react';
import { useEditorStore } from '../store/editorStore';
import { Section } from './fields';
import { checkLanding } from './landing';

/** The project's landing URL (clickTag fallback), editable from the banner settings. Shared with the Export dialog. */
export function ClickThroughSection() {
  const url = useEditorStore((s) => s.project?.landingUrl ?? '');
  const [focused, setFocused] = useState(false);
  const msgId = useId();
  const check = checkLanding(url);
  // While typing, don't flag errors; explain them once the user leaves the field.
  const shown = focused && check.tone === 'error' ? checkLanding('') : check;
  const invalid = !focused && check.tone === 'error';
  const set = (v: string) =>
    useEditorStore.getState().update((d) => { d.landingUrl = v; }, { coalesceKey: 'props:landing' });
  return (
    <Section title="Click-through">
      <label className="sf url-field">
        <span>Click-through URL</span>
        <input
          className="ti"
          type="url"
          inputMode="url"
          spellCheck={false}
          autoComplete="off"
          aria-label="Click-through URL"
          aria-invalid={invalid ? true : undefined}
          aria-describedby={msgId}
          placeholder="https://example.com"
          value={url}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <p id={msgId} className="url-msg" data-tone={focused && check.tone === 'error' ? 'info' : shown.tone}
        role={invalid ? 'alert' : undefined}>
        {shown.message}
      </p>
    </Section>
  );
}
