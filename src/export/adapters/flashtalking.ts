import { PLATFORM_LABELS } from '@/model/platforms';
import { jsString } from '@/renderer/escape';
import { BASE_EXTENSIONS, adSizeMeta, check, entryText, headOf } from './common';
import type { PlatformAdapter } from './types';

/**
 * FLASHTALKING
 * Spec: https://www.flashtalking.com/  (TODO: exact HTML5 creative spec page; not verified)
 * From search summaries (not verified on the official page): the creative loads Flashtalking's HTML5 API
 * from cdn.flashtalking.com; a manifest.js in the zip root declares the size and clickTagCount; clicks go
 * through the API (myFT), and the click URLs are set in Flashtalking, not in the banner. All files belong
 * in the zip root. Weight limits depend on the publisher (150–200 KB initial load is common).
 * TODO: verify myFT.clickTag(n) against the API docs. Outside Flashtalking, and in the BANNR preview,
 * the click falls back to window.clickTag (the landing URL).
 */
const SPEC_URL = 'https://www.flashtalking.com/';
const API_URL = 'https://cdn.flashtalking.com/frameworks/js/api/2/9/html5API.js';

export const flashtalking: PlatformAdapter = {
  id: 'flashtalking',
  label: PLATFORM_LABELS.flashtalking,
  specUrl: SPEC_URL,
  injectHead: (size, project) => [
    adSizeMeta(size),
    `<script type="text/javascript" src="${API_URL}"><\/script>`,
    `<script type="text/javascript">var clickTag = ${jsString(project.landingUrl)};<\/script>`,
  ].join('\n'),
  injectClickScript: () => [
    '<script type="text/javascript">',
    'var myFT = window.FT && !(window.bannr && window.bannr.preview) ? new FT() : null;',
    "bannr.exit = function(){ return myFT ? myFT.clickTag(1) : window.open(window.clickTag, '_blank'); };",
    '<\/script>',
  ].join('\n'),
  extraFiles: (size) => ({
    'manifest.js': `FT.manifest(${JSON.stringify({
      filename: 'index.html', width: Math.round(size.width), height: Math.round(size.height), clickTagCount: 1,
    }, null, 2)});\n`,
  }),
  validate: (zip) => {
    const head = headOf(entryText(zip, 'index.html') ?? '');
    const manifest = entryText(zip, 'manifest.js') ?? '';
    const nested = zip.entries.filter((e) => e.path.includes('/'));
    return [
      check('ft-api', head.includes(API_URL),
        'The Flashtalking HTML5 API is loaded in the head', 'The Flashtalking HTML5 API script is missing from the head'),
      check('ft-manifest', manifest.includes('FT.manifest(') && manifest.includes('"clickTagCount": 1'),
        'manifest.js declares the size and one clickTag', 'manifest.js is missing or does not declare clickTagCount'),
      nested.length === 0
        ? { ruleId: 'ft-root', level: 'pass', message: 'All files are in the zip root' }
        : { ruleId: 'ft-root', level: 'warning', message: 'Flashtalking expects all files in the zip root',
          detail: nested.map((e) => e.path).join(', ') },
    ];
  },
  constraints: {
    maxZipKB: 2048, recommendedZipKB: 200, maxFiles: 100,
    allowedExtensions: BASE_EXTENSIONS, allowedExternalHosts: ['cdn.flashtalking.com'],
  },
};
