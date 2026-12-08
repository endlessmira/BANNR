import { useSyncExternalStore } from 'react';
import { PRESET_LABEL, loadPrefs, prefsSnapshot, savePrefs, subscribePrefs } from '../imageOptions';
import { Section } from './fields';

/** Banner settings → Images: turn the "Add image" popup on or off (saved in this browser). */
export function ImageUploadSection() {
  useSyncExternalStore(subscribePrefs, prefsSnapshot);
  const p = loadPrefs();
  return (
    <Section title="Images">
      <div className="ps-switch" data-ps-switch="image-ask" data-on={p.ask}>
        <label className="check">
          <input type="checkbox" checked={p.ask} onChange={(e) => savePrefs({ ask: e.target.checked })} />
          Ask how to compress each new image
        </label>
      </div>
      <p className="muted small">
        {p.ask
          ? 'A popup shows each new image’s size and ways to make it smaller.'
          : `New images use ${PRESET_LABEL[p.preset]}${p.jpg ? '; PNGs without transparency become JPG' : ''}${p.png8 ? '; other PNGs get 256 colours' : ''}.`}
        {' '}Saved in this browser.
      </p>
    </Section>
  );
}
