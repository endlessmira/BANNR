import { PLATFORM_LABELS } from '@/model/platforms';
import { jsString } from '@/renderer/escape';
import { BASE_EXTENSIONS, adSizeMeta, check, entryText, headOf } from './common';
import type { PlatformAdapter } from './types';

/**
 * FLASHTALKING
 * Spec: https://www.flashtalking.com/  (TODO: exact HTML5 creative spec page; not verified)
 * From search summaries (not verified on the official page): the creative loads Flashtalking's HTML5 API
 * from cdn.flashtalking.com; a manifest.js in the zip root declares the size and clickTagCount; clicks go
 * through the API (myFT), and the click URLs are set in Flashtalking, not in the banner. Some guides say all files belong
 * in the zip root (unverified; BANNR keeps images in images/). Weight limits depend on the publisher (150–200 KB initial load is common).
 * myFT.clickTag(n) fires click-through n by hand (community guides; the official API docs are behind Flashtalking's
 * support portal: test one upload before a campaign). Outside Flashtalking, and in the BANNR preview,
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
    return [
      check('ft-api', head.includes(API_URL),
        'The Flashtalking HTML5 API is loaded in the head', 'The Flashtalking HTML5 API script is missing from the head'),
      check('ft-manifest', manifest.includes('FT.manifest(') && /"clickTagCount": [1-9]\d*/.test(manifest),
        'manifest.js declares the size and its click tags', 'manifest.js is missing or does not declare clickTagCount'),
    ];
  },
  constraints: {
    maxZipKB: 2048, recommendedZipKB: 200, maxFiles: 100,
    allowedExtensions: BASE_EXTENSIONS, allowedExternalHosts: ['cdn.flashtalking.com'],
  },
};
