/** Inline check for the landing URL. Same rules as the export checklist (src/validation/rules.ts). */
export type LandingTone = 'info' | 'error' | 'warn' | 'pass';
export interface LandingCheck { tone: LandingTone; message: string }

export function checkLanding(raw: string): LandingCheck {
  const v = raw.trim();
  if (v === '') return { tone: 'info', message: 'Optional. Leave empty to set it in the ad server or DSP.' };
  let url: URL | null = null;
  try { url = new URL(v); } catch { url = null; }
  if (!url || (url.protocol !== 'https:' && url.protocol !== 'http:')) {
    return { tone: 'error', message: '× Enter a full URL, e.g. https://example.com.' };
  }
  if (url.protocol === 'http:') return { tone: 'warn', message: '! This URL uses http://. Most platforms expect https://.' };
  return { tone: 'pass', message: '✓ Valid. Used by every size and the Export dialog.' };
}
