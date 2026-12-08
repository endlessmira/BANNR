# BANNR

A browser-based HTML5 banner builder. Design banners visually, animate them, and export
ad-server-ready `.zip` files for **Adform, Google Campaign Manager 360, Display & Video 360,
The Trade Desk and Flashtalking**, or a plain HTML5 zip (Default). Everything runs in the browser: no server, no account.

## Setup

Requirements: **Node.js 20+**. On Windows, use Git Bash or WSL for the shell commands.

```bash
npm install
npm run dev                      # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Start the app |
| `npm run check` | Type check + unit tests |
| `npm run typecheck` | Strict TypeScript check |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | Browser tests (Playwright). First time: `npx playwright install chromium` |
| `npm run build` | Production build in `dist/` |

Projects and uploaded files are stored in the browser (IndexedDB), per browser profile.

## Using BANNR

1. **New project:** pick a name, a client and the ad platform. Every project starts with an empty
   **480×480 master**.
2. **Design** on the canvas: text, shapes, CTA buttons, images (auto-compressed), Google Fonts or
   your own fonts (embedded in the export). Drag toolbar buttons, component cards or image files
   straight onto the banner.
3. **Sizes:** `+ Add` offers 300×250, 300×300, 300×600, 480×300, 320×480 and 970×250, plus any
   custom size. New sizes are auto-adapted from the master and can then be edited on their own.
4. **Pages:** a size can have several pages, each with its own layers (the Pages bar under Sizes: + Add, right-click to rename, duplicate, move or delete; right-click a layer for **Copy to page**). In the size settings each page can switch after a set time, with a transition. At the animation limit the banner shows its **final page**, which is also the backup image. Components such as Scratch or Card Swipe can switch pages when they are finished (**On finish**).
5. **Animate:** entrance, emphasis and exit presets per layer, animation length and plays, and a
   timeline. Play, pause, restart and scrub in **Preview / Interact** (Space switches modes).
6. **Components:** `✦ Components` adds interactive layers (carousels, 3D, reveals, games…). Their
   settings, slots and presets are in Properties; try them live in **Preview / Interact**.
7. **Export:** pick the platform, sizes and an (optional) landing URL. The checklist must show no
   errors. You get one zip per size plus separate backup JPGs, or everything in one zip.

The landing URL may stay empty: it is then set in the ad server or DSP.

## Architecture

```
src/
├─ app/            App shell, dashboard, routing, preview iframe
├─ model/          Document schema (types.ts), factories, migrations, sizes, animation, fonts, pages
├─ renderer/       PURE: Project JSON in, HTML/CSS/JS out (+ animation engines, pages)
├─ editor/         Store (undo/redo), canvas, panels, timeline, fonts, assets, shortcuts, pages
├─ export/
│  ├─ adapters/    ONE FILE PER PLATFORM + registry.ts (all platform snippets and limits)
│  ├─ pipeline.ts  Zip building (JSZip), asset paths, file names
│  └─ backup.ts    Backup image
├─ validation/     Pre-export checklist (rules.ts)
├─ persistence/    Repository interfaces + IndexedDB implementation
└─ styles/
tests/e2e/         Playwright tests
```

Components live in `src/components/[type]/` (one folder each, plus `registry.ts`), the shared
banner runtime in `src/runtime/`, and the editor's component UI in `src/editor/componentPanel/`.
Shared helpers in `src/components/`: `nav.ts` (carousel arrows and dots), `transitions.ts`
(carousel transitions; the TS and runtime versions are kept identical by a test) and `three.ts`
(3D helpers, hint and tap settings).

### Key ideas

- **One renderer for everything.** `renderBanner()` / `renderFragment()` are pure functions. The
  editor canvas (in a Shadow DOM), the Preview iframe, the backup image and the export all use
  them, so what you see is what you export.
- **Undo/redo** stores immutable project snapshots (Immer). Updates with the same `coalesceKey`
  within 800 ms merge into one step, so a drag or typing is one undo step.
- **Schema versions.** `SCHEMA_VERSION` in `model/types.ts` plus `model/migrations.ts`.
  Stored projects are upgraded when they are loaded.
- **Storage is swappable.** The app only uses `ProjectRepository` and `AssetStore`
  (`persistence/repository.ts`). Replace the IndexedDB classes to add a backend.
- **Animation engines are pluggable** (`renderer/animation/engine.ts`). The default is plain CSS
  `@keyframes`, with no scripts in the banner.
- **Pages.** A size can have several pages (`Size.pages`; each top-level layer has a `pageId`). Everything that reads `size.elements` sees every page; the editor works on one page through `pageView` (`model/pages.ts`), and new layers get their page in the store (`claimLayers`). In the banner every page is a `.bannr-page` and one shows at a time; `renderer/pages.ts` holds the page CSS and the page script (`bannr.page(n)`, `bannr.finish(props)`).

### Clicks: `bannr.exit()`

Every click-through goes through **one function, `bannr.exit()`**. Nothing else in a banner may
call `window.open` or change `location`; the checklist blocks the export if it does.

- A transparent **click layer** sits at the **bottom** of the banner. Normal layers use
  `pointer-events: none`, so clicks fall through to it. Interactive components opt back in
  with the `bannr-interactive` class.
- The click layer calls `bannr.exit()`. The **platform adapter** defines what `exit()` does.
- `bannr.track(name)` reports interaction events. The adapter's optional `trackEvent` maps them
  to platform tracking; by default it does nothing.
- Preview injects the **same adapter code** plus preview-only helpers (an Adform `dhtml` stub,
  a `window.open` that shows the URL instead of opening it).

### Export pipeline (`export/pipeline.ts`)

For each size: render with relative paths → inject the adapter's head and click code → add the
adapter's extra files (e.g. Adform `manifest.json`) → copy **only the images and fonts that size
uses** into `images/` and `fonts/` (WebP is converted to PNG) → zip with `index.html` at the root
→ name it `{{PROJECT_NAME}}_{{PLATFORM}}_{{WIDTH}}x{{HEIGHT}}.zip`. Backup images are separate
files, never inside the zip.

### Validation (`validation/rules.ts`)

Shared checks (zip size vs limit and target, file count, file types, `index.html` at the root,
missing files, landing URL, `bannr.exit()` rules, external requests, animation limits) plus the
adapter's own `validate()`. **Errors block the export; warnings don't.** The same build runs in
the live KB counter.

## How to add a platform adapter

1. Add the id to `PlatformId` in `src/model/types.ts` and a label in `src/model/platforms.ts`.
2. Create `src/export/adapters/myplatform.ts`:

```ts
import { PLATFORM_LABELS } from '@/model/platforms';
import { jsString } from '@/renderer/escape';
import { BASE_EXTENSIONS, adSizeMeta, check, entryText, headOf } from './common';
import type { PlatformAdapter } from './types';

/** MY PLATFORM. Spec: https://… (link the official HTML5 spec page) */
export const myplatform: PlatformAdapter = {
  id: 'myplatform',
  label: PLATFORM_LABELS.myplatform,
  specUrl: 'https://…',
  injectHead: (size, project) =>
    `${adSizeMeta(size)}\n<script>var clickTag = ${jsString(project.landingUrl)};<\/script>`,
  // Must define bannr.exit(). This is the ONLY place a URL may be opened.
  injectClickScript: () => `<script>bannr.exit = function(){ window.open(window.clickTag, '_blank'); };<\/script>`,
  extraFiles: () => ({}),                       // e.g. { 'manifest.json': '…' }
  validate: (zip) => [
    check('click-tag', /var clickTag = "[^"]*";/.test(headOf(entryText(zip, 'index.html') ?? '')),
      'clickTag is declared', 'clickTag is missing'),
  ],
  constraints: { maxZipKB: 300, maxFiles: 100, allowedExtensions: BASE_EXTENSIONS, allowedExternalHosts: [] },
};
```

3. Register it in `src/export/adapters/registry.ts` (`ADAPTERS`).
4. Add tests to `src/export/adapters/adapters.test.ts`: the exact head and click code, extra
   files, and that a built banner passes `validate()`.
5. Run `npm run check` and `npm run test:e2e`.

Notes: inside a TypeScript string, write closing script tags as `<\/script>` so the source stays
safe to embed in HTML. Use `jsString()` for every value that goes into a script.

## How to add a component

Components are interactive layers (25 so far: counter, cube, carousel, scratch…). Users add them from the
**✦ Components** button; their settings panel is generated from the schema, and **Preview / Interact**
runs them live.

1. Create `src/components/mything/index.ts` exporting a `ComponentDefinition`
   (`src/components/types.ts`). `src/components/counter/` is a complete example.
2. Register it in `src/components/registry.ts`.
3. Run `npm run check`. The registry test validates every component's schema, presets, minimum size
   and weight budget, and checks that its runtime never opens URLs itself.

Minimal example:

```ts
import { escapeText } from '@/renderer/escape';
import type { ComponentDefinition } from '../types';

export const badge: ComponentDefinition = {
  type: 'badge', version: 1, label: 'Badge', category: 'widget', icon: '★',
  description: 'A round badge with a label.',
  defaultSize: { width: 120, height: 120 }, minSize: { width: 40, height: 40 },
  recommendedSizes: ['300x250'],
  settingsSchema: {
    text: { type: 'text', label: 'Label', default: 'NEW' },
    color: { type: 'color', label: 'Color', default: '#f2a902' },
  },
  slots: [], capturesPointer: false, emits: ['badge_shown'], weightBudgetKB: 1,
  styles: '.bb{display:grid;place-items:center;width:100%;height:100%;border-radius:50%;font:700 20px Arial}',
  render: (p, _slots, ctx) => ({
    html: `<div class="bb">${escapeText(String(p.text))}</div>`,
    css: `${ctx.sel} .bb{background:${p.color}}`, // colours are already sanitised by the schema
  }),
  runtime: "bannr.define('badge', function (el, props) { bannr.track('badge_shown'); return null; });",
  backupState: (p, slots, ctx) => badge.render(p, slots, ctx),
};
```

How it works:

- The renderer outputs `<div data-component="badge" data-props="…">` with the `render()` markup.
  The editor canvas shows that static markup; the backup image uses `backupState()`.
- Preview and export add the shared runtime (`src/runtime/runtime.ts`) and the runtime of each
  component type **used in that size**, once. `bannr.start()` then calls your `bannr.define`
  factory with the element and its resolved props. Return `{ destroy }` to clean up.
- `capturesPointer: true` gives the layer the `bannr-interactive` class, so it receives swipes and
  drags instead of the click layer below it. Use `bannr.gesture(el, { move, end, tap }, { tapToExit })`:
  a drag never exits, a tap calls `bannr.exit()` unless your `tap` returns `true`.
- Other helpers: `bannr.loop(step)` (requestAnimationFrame, pauses when hidden), `bannr.hint(el)`,
  `bannr.reducedMotion`, `bannr.onVisibility(fn)`, `bannr.track(name)`.
- With 2 or more pages: `bannr.page(n)` switches pages (a number from 1, or a page id) and `bannr.finish(props)` runs the **On finish** setting. Add `...FINISH_FIELDS` (`src/components/finish.ts`) to the schema and call `if (bannr.finish) bannr.finish(p);` when the component is finished. A component on a hidden page is started when its page appears.

Rules: vanilla JS and CSS only, no network requests (except the Lead Form), touch and mouse, stay
within `weightBudgetKB`, open URLs only via `bannr.exit()`, report every declared event via
`bannr.track()`, and clean up listeners and timers in `destroy`.

Conventions: X / Y settings are in % (0 = left / top edge, 100 = right / bottom edge), the
interaction hint is off by default, and image slots get Empty layer, drag and drop and ↑ ↓
reordering automatically.

Settings can choose their row in the settings panel with `row` (a row name from `editor/componentPanel/fieldGroups.ts`), and the `page` setting type lists the pages of the size.

## Platform details not verified

All limits come from search summaries of each platform's docs, not from the official pages.
They live in the adapter files, ready to update.

- **Spec links** point to each help centre's home page (marked `TODO`), not the exact HTML5 article.
- **Adform:** hard zip limit unknown (300 KB used, plus a warning at the recommended 150 KB); file
  count and file types assumed from CM360; the DHTML event-tracking call is still to be confirmed.
- **DV360:** allowed file types assumed from CM360; the 5 MB figure is the served weight.
- **Flashtalking:** `myFT.clickTag(n)`, whether subfolders are allowed (BANNR uses `images/`) and the weight limits come from community guides; test one upload before a campaign.
- **Default** (no ad server): reads `clickTag` from the page address in any casing, then `window.clickTag`, then the landing URL.
- **The Trade Desk:** fonts not on the type list (warning); the 300 KB and 10-file limits are for
  the initial load and are applied to the whole banner.
- **Empty click tags:** not confirmed that CM360 and Adform accept an empty value at upload.
  Check on the first real upload.

## Tests

- **Unit (Vitest):** renderer, model, editor actions, geometry, animation engine, timeline,
  adapters (exact click code, files, meta tags), export pipeline, validation rules, components
  (schemas, weight budgets, runtimes against a fake DOM), carousel transitions.
- **Browser (Playwright):** editor interactions, panels, sizes, fonts, compression, animation,
  timeline, clicks, export, validation, components, drag and drop, and an end-to-end export for
  every platform, plus pages and page switching. The current totals are in BANNR-DEV-NOTE.md.
