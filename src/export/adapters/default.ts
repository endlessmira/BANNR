import { PLATFORM_LABELS } from '@/model/platforms';
import { jsString } from '@/renderer/escape';
import { BASE_EXTENSIONS, adSizeMeta, check, entryText, headOf } from './common';
import type { PlatformAdapter } from './types';

/**
 * DEFAULT (not tied to an ad server or DSP)
 * A versatile clickTag for publishers and ad servers without their own spec, following the common
 * IAB-style convention: the click URL is read from the URL query (clickTag, any casing), then from a
 * clickTag / clickTAG global set by the serving page, then from the project's landing URL.
 * bannr.exit() opens it in a new tab. Limits are generous; the shared 300 KB weight warning still applies.
 */
const SPEC_URL = 'https://www.iab.com/guidelines/html5-for-digital-advertising-guidance-for-ad-designers-creative-technologists/';

export const defaultAdapter: PlatformAdapter = {
  id: 'default',
  label: PLATFORM_LABELS.default,
  specUrl: SPEC_URL,
  injectHead: (size, project) => [
    adSizeMeta(size),
    '<script type="text/javascript">',
    'var clickTag = (function(){',
    "  var q = new URLSearchParams(window.location.search), u = '';",
    "  q.forEach(function(v, k){ if (!u && k.toLowerCase() === 'clicktag') u = v; });",
    `  return u || window.clickTag || window.clickTAG || ${jsString(project.landingUrl)};`,
    '})();',
    'var clickTAG = clickTag;',
    '<\/script>',
  ].join('\n'),
  injectClickScript: () =>
    `<script type="text/javascript">bannr.exit = function(){ window.open(window.clickTag, '_blank'); };<\/script>`,
  extraFiles: () => ({}),
  validate: (zip) => {
    const head = headOf(entryText(zip, 'index.html') ?? '');
    return [
      check('ad-size-meta', head.includes('<meta name="ad.size"'),
        'The ad.size meta tag is in the head', 'The ad.size meta tag is missing from the head'),
      check('click-tag', head.includes("k.toLowerCase() === 'clicktag'") && head.includes('var clickTag = '),
        'clickTag is read from the URL (any casing), the page, or the landing URL',
        'The clickTag reader is missing from the head'),
    ];
  },
  constraints: { maxZipKB: 5120, maxFiles: 100, allowedExtensions: BASE_EXTENSIONS, allowedExternalHosts: [] },
};
