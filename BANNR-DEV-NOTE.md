# BANNR: Dev note

Browser-based HTML5 banner builder: drag-and-drop editor, animation, 25 interactive rich media components, and export of ad-server-ready zips for **Adform, CM360, DV360 and The Trade Desk**. Everything runs client-side.

Status: **Phases 1–7 done**, plus two rounds of beta-test fixes. **All verified:** 374 Vitest unit tests (75 files) and 154 Playwright browser tests (89 spec files) passing. Latest work: **Pages** (per size: Pages bar, new or duplicated pages, Copy to page, page timers, transitions, Final page after the animation limit, backup = the final page, component **On finish**), Depth Card **Layer bleed** and Pop out of the card, Flip (Angle, Flip on, Auto peek options, no Preset picker), **Lens Reveal** (was Zoom: a lens mask over a hidden image, Lens glow, Reveal time), Hover Reveal (no end screen, end animation, card backs, Flip effect), Animated Gradient (Sweep or a colour loop; the colour fields follow the slider), Card Swipe (no end screen; button size, shape, images and distance). Everything is committed and pushed.

Repository: **https://github.com/endlessmira/BANNR** (branch `main`, remote `origin`).

---

## 1. Setup and commands

- Node 20+. On Windows, use **Git Bash** (not PowerShell).
- Project folder: `~/Desktop/BANNR_rich-media-builder/bannr`
- `npm run dev`: app at http://localhost:5173
- `npm run check`: type check + unit tests
- `npm run test:e2e`: Playwright browser tests (one-time: `npx playwright install chromium`)
- After every tested change: `git add -A`, `git commit -m "..."`, `git push` (each on its own line, without `bash` in front).

## 2. Product decisions (the user's choices; some differ from the original brief)

| Topic | Decision |
|---|---|
| Master size | **Fixed 480×480**, always first, can't be deleted or replaced |
| Standard sizes | 300×250, 300×300, 300×600, 480×300 ("Landscape"), 320×480, 970×250. Anything else via Custom |
| New projects | **Empty 480×480 master** (no starter layout, no templates) |
| Templates | **Dropped entirely** (no gallery, no rich media templates; 7f = multi-size only) |
| Platform | Always chosen in the New project dialog (no default); can be changed in Export |
| Border | Optional per size ("Add border"), off by default, never checked |
| Landing URL | **Optional, empty by default.** Exported as an empty click tag; the ad server / DSP sets it. Warning only |
| Size target | **300 KB** target (warning), configurable per project |
| Over the platform zip limit | **Red error but NOT blocking** (`blocks: false`). Other errors still block |
| WebP | Converted to **PNG** at export |
| Fonts on TTD | Warning only |
| Animation limits | Max 30 s total, max 3 plays (errors, adjustable in Export) |
| Banner animation repeat | **Plays once by default**; "Repeat animation" checkbox shows Plays |
| Wording | The user sees **"Animation"**, never "Loop", for the banner's timing (Timeline, Preview, Properties, warnings, checklist). Code names keep "loop" (see section 6) |
| Space key | **Types a space only in text fields** (text, number, search, email, url, tel, password inputs, text areas, contenteditable). **Everywhere else it switches Edit / Preview** and never ticks, opens or presses the focused control |
| Toolbar | Add text, **Add shape** (Rectangle / Ellipse chosen in Properties › Shape), CTA, Img, Components. Text, Shape and CTA can also be **dragged** onto the banner |
| New images | **Fit inside the banner** (full-banner box, Fit: contain) |
| Rounded corners | **Corners** section for images, CTAs, text and rectangles. Components: **Corner radius** (whole layer) and **Image corners** (every image inside) |
| Components | **Fill the banner** when added (any size); "Fit to banner" button |
| Components panel | **Three columns** (420 px), **one card per component**; variants are in the Preset / Style setting. **Cascade removed** |
| Interaction hint | **Off by default** in every component |
| Coordinates | Component X / Y settings are in **%** (0 = left/top edge, 100 = right/bottom edge); Arrow distance in % of the width; sizes in px |
| Carousel arrows | Always **icon only**. The pair sits at Arrow X / Y **50 / 50 %** with Arrow distance **90 %** of the width |
| Carousel transitions | **Slide** by default; also Fade, Pop, Windmill, Card slider, Flip |
| Carousel backgrounds | Carousel: **no background images** and no Double Change. Carousel Set: slides are **transparent**; backgrounds go on a layer under the component, or a full-slide image layer |
| Carousel Set layers | Every new slide starts with **one image layer**, **100 × 100 %** by default |
| Carousel loop | **On by default** (wrap around) |
| Interact mode | The Preview toggle is named **"Preview / Interact"** |
| Pages | Per size, each with its own layers; sizes generated from the master copy its pages. New page: empty or a duplicate. Layers: **Copy to page** only (no Move) |
| Page timers | Per page, **off by default** (Switch after, To). A page without a timer waits for a component's On finish |
| Final page | **Final page after {limit} s** (default: the last page): the banner switches there at the animation limit and stays. **The backup image always shows it** (no setting) |
| Page transitions | None, **Fade** (default), Slide left / right / up / down, Flip; 0.5 s by default |
| On finish | Card Swipe, Scratch, Peel, Lens Reveal, Hover Reveal: None (default) or Switch to page (Next page by default), Wait 1 s. Games later |
| End screens | Removed from Hover Reveal and Card Swipe (pages replace them). Games keep theirs for now |
| Component names | Title Case, like the others ("Lens Reveal", "Hover Reveal") |

## 3. Tech stack

React 18 + TypeScript (strict) + Vite, Zustand + Immer (snapshot undo/redo with coalesce keys), idb-keyval (IndexedDB), JSZip, nanoid, Vitest, Playwright. No react-moveable: drag/resize/rotate/snapping are custom-built (pure, unit-tested geometry). Animations are plain CSS @keyframes (pluggable engine).

## 4. Architecture

    src/
      app/            shell, dashboard (clients, recent: dashboard/groups.ts), routing (#/p/id), BannerPreview (iframe)
      model/          types.ts (schema v2), factories, migrations, sizes, adapt, animation, emphasis, fonts, color, landing (URL per size), pages (pages of a size: pageView, claimLayers, timers, final page)
      renderer/       PURE Project JSON to HTML/CSS/JS (renderBanner / renderFragment, renderElement), sanitisers, preview shim, pages.ts (page markup, CSS and the page script)
      renderer/animation/  engine.ts, static.ts, cssKeyframes.ts (entrance, emphasis, exit)
      editor/         EditorView (layout, Space key, drops), DropOverlay + dropKind + dropFiles (drag and drop),
                      store, canvas, panels, timeline, fonts, assets, componentPanel (settings, slots, emptyImage, fieldGroups,
                      GroupedFields, slotOrder), hooks, imageOptions + png8 (Add image popup, 256-colour PNG),
                      layerMenu (right-click), assetUrlsContext (thumbnails),
                      pages.ts (page actions), panels/PagesBar.tsx + PagesSection.tsx, componentPanel/PageField.tsx
      export/         adapters/ (one file per platform + registry), links.ts (numbered click tags, wraps every adapter),
                      pipeline.ts, backup.ts, ExportDialog, KbCounter
      validation/     rules.ts (shared checks), components.ts (component checks), links.ts (click tag checks)
      components/     one folder per component + registry.ts, settings.ts, types.ts;
                      shared: three.ts (3D helpers, hint and tap settings), nav.ts (arrows and dots),
                      transitions.ts (carousel transitions), game.ts, fit.ts, time.ts, finish.ts (On finish)
      ui/             menu.tsx (context menus), confirm.tsx (confirm popups), imageDialog.tsx (Add image popup)
      runtime/        runtime.ts: shared bannr runtime (only included when a size uses components)
      persistence/    repository interfaces + IndexedDB, clients.ts (clients, own database), recent.ts (recently opened)
      styles/         one CSS file per feature (imported in app/main.tsx; the order matters, see § 9)
    tests/e2e/        Playwright specs (helpers.ts: newProject (adds "Test client", image popup off), addAt, field)

Key principles:
- **One renderer for everything:** canvas (Shadow DOM), preview iframe, backup image and export use the same render functions. The edit canvas disables all animations and transitions.
- **Click layer at the bottom.** Normal layers have `pointer-events:none`; interactive components opt back in (`bannr-interactive`).
- **All click-throughs go through `bannr.exit()`** (or `bannr.exit(n)` for an item's numbered click tag), defined by the adapter. `bannr.track(name)` reports events (preview shows an Events pill). Validation blocks `window.open` / location changes outside `bannr.exit()`.
- **Assets** are content-addressed (SHA-256). Each new image opens the **Add image** popup (Original / Recommended / Smaller / Smallest / Custom; PNG → JPG for opaque PNGs; 256-colour PNG for the rest; see § 9). Recommended is the old automatic compression: longest side max 2× the largest banner side, min 960; quality 0.82. SVG/GIF are untouched.
- **Fonts:** Google Fonts downloaded once (latin + optional latin-ext) and stored; custom uploads validated with FontFace. All embedded; no external requests at runtime.

## 5. Platform adapters (src/export/adapters/)

- **Adform:** DHTML loader in the head, `dhtml.getVar('clickTAG', fallback)`, `manifest.json`. Preview uses a dhtml stub.
- **CM360 / DV360** (separate files): `ad.size` meta + unminified `var clickTag = "..."` in the head.
- **TTD:** `ad.size` + `getClickTag()` reading the query string case-insensitively, falling back to the landing URL.
- **Default** (no ad server): `ad.size` + `clickTag` read from the query string in any casing, then `window.clickTag` / `clickTAG`, then the landing URL.
- **Flashtalking:** `ad.size`, Flashtalking's `html5API.js` from cdn.flashtalking.com, `manifest.js` (size + `clickTagCount`), clicks via `myFT.clickTag(n)`. Outside Flashtalking and in the preview, `window.clickTag`.
- **Every adapter is wrapped by `withLinks`** (`export/links.ts`): items with their own URL get numbered click tags (`clickTag1` …; Adform `clickTAG1` in manifest.json; Flashtalking click tag n + 1; TTD and Default read them from the URL). Without item URLs the output is unchanged.
- **The platform can be changed after a project is created** (editor header, project cards). The click code is always generated from it.

Limits used (from search summaries, **not verified on the official pages**): Adform 300 KB hard (assumed) + 150 KB recommended warning, 100 files; CM360 10 MB, 100 files; DV360 5 MB served, 100 files; TTD 300 KB, **10 files**, no font types, backup max 150 KB; Default 5 MB, 100 files (the shared 300 KB weight warning still applies); Flashtalking 2 MB hard + 200 KB recommended (publisher limits vary), 100 files.

**To check on first real uploads:** exact spec URLs (currently help-centre home pages, marked TODO); Adform hard limit and file types; that CM360 and Adform accept an **empty click tag**; TTD fonts and the 10-file limit; the **Adform DHTML event-tracking call** for `bannr.track` (not wired; trackEvent is a no-op everywhere); **Flashtalking:** `myFT.clickTag(n)`, whether subfolders are allowed (BANNR uses `images/`), weight limits; **multiple click tags** on each platform (DV360 direct uploads may use only `clickTag`).

Export: one zip per size named `{PROJECT_NAME}_{PLATFORM}_{W}x{H}.zip`, index.html at the root, only used images/fonts in `images/` and `fonts/`. Backup JPG is separate (never inside the zip). "All sizes" = one zip of all size zips + backups. Minification: not implemented yet.

## 6. Editor features

- **Dashboard:** create (name + required platform), open, duplicate, rename, delete; autosave to IndexedDB.
- **Canvas:** select, box-select, drag (Shift constrains, Alt no snap), resize (Shift keeps ratio), rotate (Shift 15°), snapping guides, arrow-key nudge (Shift 10 px), copy/cut/paste/duplicate/select all, group/ungroup, z-order; zoom Fit (2% steps, 40 px margin) / 50 / 100 / 200%.
- **Layers panel:** reorder by dragging, hide, lock, rename, group.
- **Properties panel:** **600 px** wide on wide screens, resizable by its left edge (300–900 px, remembered; double-click resets); two-column grid; collapsible sections (remembered); **Fill, Stroke and Shadow closed by default**, Corners open; Expand all / Collapse all; **Find a setting** (press `/`). Order: Layout, own settings (Shape, Text, Label, Image), **Animation**, Fill, **Corners**, Stroke, Shadow. Components: Component settings, Slots, Animation, Corners.
  - **Fields keep a minimum width** (number boxes 64 px, dropdowns 80 px); long labels wrap instead (`panels.css`).
- **Toolbar:** Add text, **Add shape** (one button; Rectangle or Ellipse is chosen in Properties › **Shape**, a default layer name follows the shape), CTA, Img, Components.
- **Colours:** every colour field has an **opacity %** (hex at 100%, rgba() below).
- **Drag and drop:** a dashed **drop area** over the banner while images, component cards or toolbar layers are dragged (`DropOverlay.tsx`, `dropKind.ts`). **Text, Shape and CTA** toolbar buttons can be dragged onto the banner and land centred on the drop point, kept inside the banner (`ELEMENT_DRAG_TYPE`, `addElement(kind, at)`). Component **image slots and image settings** accept dropped files (`useFileDrop` in `dropFiles.ts`; several files fill a slot up to its max). Files dropped outside a drop area are ignored instead of opening in the browser.
- **Corners:** images, CTAs, text and rectangles have a **Corners** section (Corner radius; moved out of Stroke; not for ellipses). Components have **Corner radius** (whole layer) and **Image corners** (every img inside, `!important`), stored as `corners` on the component element.
- **Strokes:** always **outside** the layer (CSS outline). The banner border stays inside.
- **Image layers:** new images fill the banner box with Fit: Contain. Fit, plus **Fill banner**, **Fit inside banner**, **Original proportions**. Background image via Banner settings.
- **Multi-size:** add standard/custom sizes from the master (auto-adapt; full-banner layers and components stretch; components respect minSize) or blank; regenerate from master; delete. **Fit warnings** (⚠ in Sizes, notice with suggestion, Hide on this size, checklist warning).
- **Animation:** entrance and exit (fade, slide, grow, shrink, zoom, spin, blur; delay, length, easing, distance). **Emphasis** between them: pulse, vertical bounce, wiggle, flash; **Length = total time, Repeat = cycles within it**; own easing; amount. Times are from the start of the animation.
- **Animation timing** section (Properties, nothing selected): Length, "Repeat animation" to show Plays, **Fit to animations**, Apply to all sizes, total / end / limits line, warnings ("…past the end of the 10 s animation, so they get cut off"). The export checklist uses the same wording.
  - Code names still say loop: `LoopSettings` (AnimationSection.tsx), `fitLoop`, `loopIssues` (model/animation.ts), `animationSettings.loops`. Renaming them is optional and touches many files.
- **Timeline:** one row per layer (amber entrance, purple emphasis, blue exit, red = past the end of the animation); drag bars; **times shown with one decimal** (stored values stay exact, e.g. 0.25 s shows as 0.3 s); header reads `Animation 5.0 s × 1 play = 5.0 s · animations end at 2.0 s`; bar tooltips like `Entrance: Fade, 0.0 s to 1.0 s`; **SNAP** (on by default, 0.1 s); **Shift = 0.5 s**; Alt flips snap for one drag; **zoom** − / % / + or Ctrl + wheel (100–800%), sideways scroll with pinned names; **resizable** by its top edge, snapping to rows (5–8, remembered); playhead and scrubbing in Preview.
- **Preview / Interact:** play, pause, restart, test click, Events pill; toolbar shows `Animation 5.0 s × 1 = 5.0 s`.
- **Space key** (EditorView.tsx): types a space only in text fields. On checkboxes, dropdowns, buttons, sliders and the canvas it **switches Edit / Preview**, unfocuses the control and never ticks, opens or presses it. Works from inside the preview too. Holding Space switches once (repeats are swallowed). Ignored with Ctrl / Cmd / Alt and while a dialog is open (`.modal-backdrop`). Tests: `tests/e2e/space.spec.ts`.
- **Export dialog:** platform, landing URL (optional), sizes, limits, **checklist** (errors / warnings / passed). **Live KB counter** bottom-left.
- **Scrollbars:** thin, dark, amber on hover.

## 7. Components (src/components/, 25 total)

Contract: `ComponentDefinition` in types.ts: settingsSchema (number, slider, color, toggle, select, text, font, date, image, and **group** = repeatable items with sub-settings, tabs or list layout; `when` conditions (chained: a field also hides when the field it depends on is hidden); hidden fields), slots, presets (+ `hidePresetCards`; a preset with `card: true` keeps its own card, currently unused), capturesPointer, addAsBackground, notice, validate(props, slots), allowedHosts, emits, weightBudgetKB, styles, render, runtime (vanilla JS string registered with `bannr.define`), backupState.

Shared runtime (`bannr.*`): `gesture` (tap = under 10 px and 300 ms; a drag never exits), `loop` (rAF, pauses while hidden), `hint`, `reducedMotion`, `onVisibility`, `define`, `start`, `destroy`. Included **once per banner, only for the component types that size uses**.

| Category | Components |
|---|---|
| Motion | Animated Gradient (bottom layer, CSS only), **Gesture** |
| 3D | **Cube** (Style: full / half), **Flip** (one card / Flip Parallax), **Depth Card** (type `tilt`; presets Deep layers, Rocker), Orbit Carousel |
| Carousel | **Carousel** (Classic, Double, Blur, Card Deck, Cube Flow in one card; images in the **Slides** slot; Transition for Classic and Blur; Background colour only, no background images, no Double Change), **Carousel Set** (2–6 slides × up to 4 image/text layers; **transparent slides**; every slide starts with one image layer at 100 × 100 %; **+ Add slide** and **Duplicate**; transitions between slides and per layer), Card Swipe, Panorama Scroller (shared arrows, no dots) |
| Reveal | Scratch (canvas), Peel (always-visible curled corner, repeating peek, hover lift, 3D shading), **50:50** (type `wipe`; presets Wipe, 50:50 Box), Hover Reveal, **Lens Reveal** (type `zoom`) |
| Widgets | **Counter** (presets Discount, Sold counter), Countdown (explicit time zone, default Prague), Clock, Lead Form (HTTPS endpoint + privacy link required, consent can't be removed, warning on every platform; preview simulates sending) |
| Games | Memory, Catch Falling Objects, Slice, Drag and Drop. Shared engine: start/win/lose screens, HUD, always-visible **Skip · Shop now**, Play again |

- **Slots:** every image slot has Upload, Use an uploaded image, **Empty layer**, **drag and drop**, **↑ ↓ reorder** and ×. Image settings (e.g. in Carousel Set) have Upload, **Empty** and drag and drop. Empty = a transparent PNG the size of the component (`empty-WxH.png`, `componentPanel/emptyImage.ts`), which counts as a filled slot.
- **Interaction hint:** `HINT_FIELD` in three.ts, off by default (a unit test checks every component).
- **Shared arrows and dots** (nav.ts) for Carousel, Carousel Set and Panorama (arrows only): Arrows, Arrow icon (chevron, bold chevron, triangle, arrow; always icon only, box as wide as the icon, drawn with clip-path), Arrow size, **Arrow distance** (% of the width from outer edge to outer edge, default 90 %, never narrower than both arrows), **Arrow X / Y** (% for the pair, default 50 / 50), colour, hover-only. Dots: style, size, position (presets or **Custom X / Y** in %, default 50 / 50, via left + translate), colours. Arrow style, Arrow background and Arrow placement were removed.
- **Carousel transitions** (transitions.ts): Slide, Fade, Pop, Windmill, Card slider, Flip. `transitionAt` (editor, TS) and `TRANSITION_JS` (runtime) must stay identical; a unit test compares them. Pop uses an overshoot easing. Carousel: "Transition" for Classic and Blur (Double, Card Deck and Cube Flow have built-in motion). Carousel Set: "Between slides" (the six plus Cube turn, None) and per layer ("Transition", keyframes in carouselset/index.ts, played when its slide appears, with its own delay and length).
- **Depth Card:** follows the mouse on its own layer and on the whole page (`document` listeners; each move handled once), so layers on top such as a Carousel don't block it. **Layer bleed** (Auto by default, Custom %, Off) draws the top layers a little bigger, so their edges stay past the banner edge while the card tilts (`layerBleed` in tilt/index.ts works it out from the projected edge at Max tilt, + 2 px). **Pop out of the card** lets the top layers move past the Depth Card's own edge (`ComponentDefinition.overflowVisible`; the banner still clips them; the background stays on the card; no bleed).
- **Flip:** **Angle** (0° sideways by default, 90° up and down, diagonals in between) replaces Flips; `flipTransform` (flip/index.ts) and `rot()` in its runtime must stay identical. Old 'Up and down' layers become 90° (`upgradeProps`). **Flip on:** Tap and drag (default), Tap, Drag (a tap opens the landing page), Hover (mouse; phones tap). **Auto peek** card: Peek after, Peeks, Back shows for (from the start of the flip), Time between peeks; peeking stops at 30 s. No Preset picker (`hidePresetPicker`); Style still picks Flip Parallax.
- **Lens Reveal** (type `zoom`, was Zoom): the **Top image** (slot `image`) has a round hole (CSS mask, `--bzx/--bzy/--bzr`) that follows the mouse or finger over the **Hidden image** (slot `hidden`; Empty shows the banner underneath). Lens 150 px and Soft edge 1 px by default; no tip text (use a Gesture). Appearance: border, the **Lens glow** card (colour, size; inside and outside the edge like the 50:50 line glow), then Lens shadow. **Reveal time** card in Timing (off by default): **Without interaction** (Reveal / Don't reveal; Time without interaction, from the start; an interaction cancels it) and **After interaction** (Time after interaction, from the first touch or hover), Reveal style grow / fade, Reveal duration. Events: `peek`, `reveal_complete`. `@property --bzr` animates the radius (older browsers jump). Backup: lens, top only or hidden. **`SettingField.row`** puts a setting in a chosen row of the settings panel (`rowOf` in fieldGroups.ts), e.g. Lens glow in `shadow`, Reveal time in `timing`.
- **Hover Reveal:** Reveal effect Fade, Zoom out or **Flip** (each card turns over in 3D, CSS only; the faces round their own corners, the card is not clipped while it turns). No end screen. When every image is revealed (or after **End anyway after**, 15 s by default), the whole component **fades or slides away** (End animation: fade, left, right, up, down or none; Wait after the last reveal; End animation duration; all in Timing via `row`), then lets clicks through to the click layer (event `end`). Card backs: colour, a **Card back text** switch (on by default: Text on the card backs, Card back text colour), Card corners and one optional **Card back image** (slot `cover`): spread across all cards (positioned per card in px from the grid) or the whole image on each, with its own fit.
- **Animated Gradient:** the colour fields follow the **Colours** slider (`when` on colorCount; upgradeProps rounds it). **Motion** = Sweep (default, as before: background-position) or **Rotation (colours loop)**: the colours flow along the Angle in an endless loop (1, 2, 3, 1, 2, 3…; Seconds per rotation, Rotations). A square as big as the diagonal (+ 2 px), turned to Angle − 90°, holds `.bc-grad-s`, a strip with the colours twice (`loopGradient`); it moves by half its width (one round), so there is no seam. CSS only. Editor and backup show it still.
- **Card Swipe:** no end screen and no Background colour. Buttons card: **Button size** (24–120 px; `--bsb`, the stack and gap follow), **Button shape** (circle, rounded, square, pill), **Button distance** (centre to centre, % of the width, default 20 %, at least 4 px apart), **Buttons after the last card** (Fade out, Slide down, Stay; `.bsw-done` + `data-be`) and Button exit duration. Slots **Image for the Like button** / **Image for the Dislike button** (`likeImage`, `dislikeImage`): the image replaces the whole button (no colour, no shadow). After the last card a tap opens the landing page; events unchanged (`swipe_complete`). A voted card gets z-index 140 (above the cards, below the buttons at 150) so it stays on top while it flies away.
- **Pages (part 1, editor):** `Size.pages` (id, name) and `BannerElement.pageId` on top-level layers; missing = the first page, and a size has no page list until its second page (no migration). `model/pages.ts`: pagesOf, currentPage, pageElements, **pageView** (the size as one page), projectPageView, **claimLayers** (after every store update, layers new to the active size go on `activePageId`; old ones without a page stay on the first), **onPage** (layers.ts edits one page). EditorView passes the page view to the canvas, Layers, Timeline, Properties and preview; actions.ts / layers.ts `activeSize()` return it. `editor/pages.ts`: addPage (empty / duplicate), renamePage, movePage, deletePage, copyToPage, pageCopyItems ("Copy to Page 2" in the layer menu). `PagesBar.tsx` (tabs, + Add, right-click menu, double-click to rename; also in Preview). adaptSize / regenerate copy the pages.
- **Pages (part 2, banner):** 2+ pages render as `.bannr-page` divs (only `[data-on]` shows; display:none restarts a page's CSS animations), plus `.bannr-clock`, a hidden CSS animation as long as the animation limit: the page script (`renderer/pages.ts`, pagesJs) reads its currentTime, so the preview's pause / scrub also pause page timers. **Page timers** per page (`Page.timerOn`, `after` s, `next`; off by default; `pageTimer`), **Transition** (none, fade, slide ×4, flip; `Size.pageSettings`, `pageSettingsOf`), **Final page after {limit} s** (`finalPage`, default the last; the banner switches there at the limit and ignores further switches). **Backup = the final page.** `bannr.page(n)` (number from 1, or page id) for part 3; events `page_2`… The editor preview plays every page from the page being edited (`projectPreviewFrom`, `Size.previewPage`, never saved). UI: `PagesSection.tsx` (size settings, before Animation timing).
- **Pages (part 3, On finish):** `FINISH_FIELDS` (components/finish.ts: On finish None / Switch to page, **Switch to** = setting type `page` (page id, '' = next page; `PageField.tsx` lists the active size's pages), Wait before switching) in Card Swipe (last card), Scratch (reveal), Peel (peel_complete), Lens Reveal (reveal_complete), Hover Reveal (end, or reveal_all with End animation None). Runtimes call `bannr.finish(p)` (defined by the page script; unknown page = next; nothing after the limit). `PAGE_MOUNT_JS` (renderer/pages.ts) wraps `bannr.define` so a component on a hidden page starts when the page appears (`bannr.pageShown`). Banner JS order with pages: CORE, engine, RUNTIME_JS, PAGE_MOUNT_JS, component runtimes, MOUNT_JS, page script. Games: later.
- **Gesture:** cursor (hand, mouse pointer, finger dot, touch ring) with fill and **outside** stroke (paint-order), size, shadow. Gestures: tap, double tap, swipe left/right (starts on the right), swipe up/down, one-way swipes, drag A to B, scratch, circle, **hover** (left and right, no press). Repeats, then a Pause during which it **fades out (0.25 s) and reappears at the start position** (no fade if Pause is 0); easing; appear after; stop after (max 30 s). Movement size = % of the banner's shorter side. Hide when: hover or touch (default), touch or click, never. Ripple (off by default), label, optional in backup. Presets: Tap, Swipe, Swipe up and down, Scratch, Drag, Peel, Rotate, Hover; one "Gesture" card. Never captures the pointer.

## 8. Delivery workflow and pitfalls

Full rules: **BANNR-PATCH-GUIDE.md**. In short:

- Larger changes come as **bash update scripts inside an HTML artifact** (script in a textarea, Download/Copy buttons, "✔ Complete" check on the last line `exit $STATUS`). Small fixes come as a `cat > .bannr-fix.cjs` Node patch (never a `node -e` one-liner: Git Bash expands `!` inside double quotes) pasted into Git Bash.
- **The Download button is often blocked inside the chat.** The user copies the artifact's HTML into a local `setup-NAME.html`, opens it in the browser and downloads from there.
- **Long replies can time out** (it happened once). Split big work into parts, each installable and testable on its own.
- **Artifact rules:**
  - The chat splits text at a literal HTML doctype line, so long scripts must go in an artifact, never in a markdown code block.
  - **Never put triple backticks inside an artifact**; they end the outer code block and leave the artifact blank.
  - A raw closing script tag inside a script element breaks the artifact: write it as `<\/script>` in TS strings, and HTML-escape the ampersand and less-than characters inside the textarea.
  - Very large artifacts can come out blank: split into parts and keep the payload in a textarea.
- **Patches** use exact find/replace pairs, are skipped if already applied, and fail loudly if the text isn't found. Read the current file (GitHub `main` or `cat`) first; never guess.
  - **The new text must be unique.** The "already applied" check looks for the new text, so a deletion (new text empty or a shorter piece of the old text) is always skipped silently. This happened twice (a backlog line, the Carousel Set `bgImage` lines). For deletions, remove with a regex and then **check that the old text is gone and `exit 1` if not**.
  - **Count brackets** when a patch rewrites an expression; one extra `)` broke the type check once. `npm run check` catches it.
- **Stop before changing anything:** before renaming or removing something, grep `src` and `tests` for it, excluding the files the script updates, and `exit 1` with the list. This caught `widgets.test.ts` (Cascade) and `nav.spec.ts` (arrow settings).
- **Shared modules** are used by several components: `nav.ts` (Carousel, Carousel Set, Panorama), `three.ts`, `transitions.ts`. A `nav.ts` change once broke `swipe.test.ts` (Panorama). Grep for imports and update every affected test.
- **Renames of visible wording:** grep `src` and `tests` for the old text in the same script (unit tests check message strings, e.g. `emphasis.test.ts`, `animation.test.ts`), and update the tests in the same delivery.
- **Tests:**
  - Count elements by their **own attributes** (`data-*`), not by shared class names.
  - Use made-up names like `not-a-component` for "unknown" cases.
  - Account for Fit zoom when dragging in browser tests.
  - Work out expected pixel values from the settings: e.g. Gesture Movement size 40% on a 300×250 banner = 100 px total = 50 px each way (not 40 px).
  - **Tests that check defaults** (sample layers, counts, sizes) must change with the defaults (e.g. `carouselset.test.ts` counted 6 layers).
  - **Fake DOMs** in unit tests only do what they implement: the tilt test's fake document doesn't forward events, so runtimes that need page-wide events listen on the element too.
  - Tell the user the expected test totals after each change (now **374 unit, 154 browser**).
- **Reading the repo:** `raw.githubusercontent.com/endlessmira/BANNR/main/PATH` works; github.com tree / search / commit pages and api.github.com are blocked, so ask the user for `ls` or `git ls-files` output.
- **Line endings:** Windows CRLF breaks bash. Downloading avoids it; when pasting, set VS Code to LF.
- **No `!` in `node -e "…"`:** Git Bash treats `!` in double quotes as history expansion ("event not found"). Use a `cat > .bannr-fix.cjs <<'EOF'` file instead.

## 9. Updates since the design revamp (December 2026)

Built from the Design Manual (`BANNR-Design-System.html`). Patches followed `BANNR-PATCH-GUIDE.md`. Where §§ 1–8 say something different, this section is newer.

### Design system and UI
- **Stylesheets** load from `src/app/main.tsx` in this order, and later files win: `index`, `editor`, `canvas`, `panels`, `sizes`, `fonts`, `animation`, `timeline`, `export`, `validation`, `components`, `color`, `carouselset`, `fit`, `props-wide`, `timeline-zoom`, `scrollbars`, `design-system`, `sliders`, `settings-groups`, `items`, `compact-fields`, `slots`, `items-compact`, `selected`, `field-widths`, `dashboard`, `platforms`, `set-editor`, `properties-rows`, `export-checks`, `platform-pick`, `menus`, `links`, `screen-lock`, `select-align`, `grid-selects`, `image-dialog`. **Add new stylesheets at the end.**
- **Tokens** are in `design-system.css` (`--shell`, `--panel`, `--ink`, `--amber`, `--selection`, `--focus`, `--pass`/`--warn`/`--error`, spacing, radii, heights). The old `--bg`/`--line`/`--text`/`--amber-soft` names point to them. `src/styles/tokens.ts` mirrors the colours, and tests check contrast and that the CSS matches.
- **Colour roles:** amber = action and selection, blue (`--focus`) = keyboard focus only. **One "selected" look** (`selected.css`): selection background, ink text and an amber marker (a left bar in lists and option cards, a straight underline in tabs and toggles). Primary buttons, ticked switches and slider fills stay amber.
- **Dropdowns** (`menus.css`, `select-align.css`) keep native `<select>` elements. Chrome/Edge 135+ also style the open list (`appearance: base-select`); other browsers show their own. The header platform badge is a dropdown (`platform-pick.css`).
- **Context menus** (`src/ui/menu.tsx`, `openMenu`, `MenuHost`) on canvas layers, Layers rows and project cards. Layer actions are in `src/editor/layerMenu.ts`.
- **Confirm popups** (`src/ui/confirm.tsx`, `confirmAction`, `ConfirmHost`) replace `window.confirm`. They have focus on Cancel and a red destructive button.
- **The editor screen is locked** (`screen-lock.css`): the page never scrolls, only the panels do.

### Properties panel
- **% fields with a min and max get a slider** (`NumberField`, `sliders.css`, `panels/range.ts`). Typed values out of range show an error and keep the last valid value.
- **Common widths** (`field-widths.css`): number boxes 96 px, dropdowns and text 240 px. Rows with a dropdown use two columns (`grid-selects.css`). Typography: Weight with Style, Size/Line/Spacing together, Align with Vertical.
- **On/off settings head a switch card** (`.ps-switch`, `properties-rows.css`): Stroke, Shadow, Border, Text shadow, Text outline, URL per size, Images.
- **Click-through** (`panels/ClickThrough.tsx`): the project URL (shared with the Export dialog) plus an optional `Size.landingUrl`. `withSizeLanding()` (`src/model/landing.ts`) is used in `export/pipeline.ts`, `validation/rules.ts` and `renderer/preview.ts`.
- **Text outline** (`TextStyle.textStroke` {width, color, join}) is drawn on a copy behind the letters (`.bnr-ts` in `renderElement.ts`), so it sits outside them. **Text layers have no box stroke:** the renderer ignores `box.stroke` on text.

### Component settings
- **Grouping** (`componentPanel/fieldGroups.ts`, `GroupedFields.tsx`): rows are chosen by setting name (`RULES`, `rowOf`), and sections come in a fixed order. A toggle that other settings depend on (`when`) gets a switch card, worked out from the full schema, so the card stays when the toggle is off. Wide or tall fields take a full row (`spanOf`). X/Y, W/H and Width/Height always pair up (`pairUp`). Items merge single-setting sections (`compactGroups`).
- **New fields on `ComponentDefinition`** (`components/types.ts`): `hidePresetPicker`, `presetSetting`, `presetFollows`, `upgradeProps(raw)` (runs on every read and must be safe to run twice), `editor: 'layered-slides'`, `linkItem`, `itemUrls(props, slots)`.
- **Group fields** can be `fixed` (no add, remove or move). **`SlotDefinition.linkable`** marks items that can have their own URL. A hidden field no longer hides the fields that depend on it.
- **Slots are draggable pills** (`slotOrder.ts`) with thumbnails (`editor/assetUrlsContext.ts`). Alt+↑/↓ moves a pill, Delete removes it, and the focused pill shows as selected.
- **Repeatable items:** tabs, item cards with actions in the header, and short visible labels. Full names stay in `aria-label`, for tests.

### Components
- **Gesture:** the `gesture` setting is labelled **Preset**, and the preset picker is hidden. `presetFollows: 'gesture'` applies the tuned preset for that motion.
- **Carousel:** Style is hidden, and **Preset** replaces it (`presetSetting: 'style'`, no "None").
- **Carousel Set is a multi-level carousel:** `props.layers` (each with a `lid`) plus `slides[].content`, one item per layer, matched by `lid`. `upgradeSetProps` converts v1 sets. The editor is `LayeredSlidesEditor` in `ComponentSettings.tsx`: slide tabs on top, and a layer card holding this slide's content plus the layer settings shared by every slide. Layers move with the Carousel's `TRANSITION_JS`. A drag follows the finger, and snapping skips the delays. The first slide doesn't animate. "Between slides" was removed.
- **50:50 (`wipe`):** labels and Style removed, presets hidden. Handle icon (incl. arrows on each side of the line, and None = just the line), shape, size, colours and pulse. `control`: drag or hover (touch still drags). The old `style: 'box'` is converted by `upgradeProps`.
- **Orbit Carousel:** Carousel arrows (off by default). They're handled in a capture-phase `pointerdown` before the gesture, so they never exit. Also **Back items opacity** (`backOpacity`, default 45%).

### Platforms and export
- **New adapters:** `default.ts` (reads clickTag from the URL in any casing, then globals, then the landing URL) and `flashtalking.ts` (`html5API.js` from cdn.flashtalking.com, `manifest.js`, `myFT.clickTag(n)`). `PLATFORM_LABELS` order is the dialog order. **The platform can be changed after creation** (header dropdown, project cards); the click code is always generated from it.
- **Numbered click tags** (`src/export/links.ts`, wrapped around every adapter in `registry.ts` with `withLinks`; checks in `src/validation/links.ts`):
  - **Numbering:** an item's number is its position (slide 1 = `clickTag1`). A number that's already taken moves to the next free one.
  - **Per platform:** Adform uses `clickTAG{n}` in `manifest.json`. In Flashtalking, `clickTag n` is FT click tag n + 1. TTD and Default read the tag from the URL. DV360 gets a warning.
  - **At runtime:** the gesture tap finds `[data-link]` inside `[data-el]` and calls `bannr.exit(n)` through `bannr.links`.
  - **Interface change:** `PlatformAdapter.injectClickScript(project, size?)`.
  - **Linked items:** Carousel and Carousel Set slides, Orbit products, Cube sides, Panorama images, Flip back.
- **Export checks** show labelled tags: × Blocks download, × Error, ! Warning, ✓ Pass (`export-checks.css`).
- **Preview:** the playhead follows only the timeline's `bk-*` animations. Shift+Space pauses and plays.

### Images
- **"Add image" popup** (`src/ui/imageDialog.tsx`, `src/editor/imageOptions.ts`, `ImageDialogHost`):
  - **Options:** Original, Recommended (the old automatic compression), Smaller, Smallest and Custom, each with a real estimate.
  - **PNGs:** Convert to JPG for opaque PNGs. Reduce colours (256-colour PNG, `src/editor/png8.ts`: median cut plus `CompressionStream`, keeps transparency) for the rest.
  - **Skipped:** GIF, SVG and Empty layer PNGs are never asked about.
  - **Settings:** saved in localStorage under `bannr:imageOptions`, and switched on or off in Banner settings → Images.

### Home screen
- **Clients** (`src/persistence/clients.ts`, IndexedDB `bannr-clients`, `Project.clientId`, `app/dashboard/groups.ts`): clients A–Z, projects newest first, and "No client" last. New projects require a client. Deleting a client moves its projects to "No client".
- **Recent:** localStorage `bannr:recentProjects`, recorded in `App.tsx` (`markOpened`).

### Tests
- `tests/e2e/helpers.ts` → `newProject` fills in "Test client" and switches the image popup off (`addInitScript`). Tests that need the popup switch it on themselves.

### Delivery pitfalls (learned)
- **Deletions:** `patch()` skips a pair when its new text is already in the file, and an empty string always is. Check removals by what's left in the file.
- **Safety greps:** exclude the update's own files and the tests written earlier.
- **When code is replaced,** update the tests that checked the old code in the same patch.
- **Test data with mixed shapes:** cast it as `as unknown as Raw`.
- **Byte checks:** `TextDecoder('latin1')` decodes as Windows-1252, so compare bytes instead.
- **Unused parameters** fail `npm run check` (TS6133).
- **Lengths in calc():** `px(0)` returns a bare `0`, and `calc(60px - 0)` is invalid, which drops the whole declaration (Lens Reveal mask). CSS variables used inside calc() get an explicit unit (`${n}px`). Browser tests check the computed value (an invalid mask computes to `none`).
- **Playwright:**
  - `page.mouse` doesn't scroll, so `scrollIntoView` first.
  - Read colours after transitions finish (`getAnimations().finished`).
  - `getByLabel` also matches non-form elements such as layer names, so use `getByRole`.
  - **Slider settings:** the slider has the setting's name (`getByRole('slider', { name: 'Bleed amount' })`); its number box adds "value" (`spinbutton` "Bleed amount value").
- **Long chats** hit image limits. Start a new chat with a handover after pushing.
- **Files the fetch tool will not quote** word for word (runtime.ts, peel/index.ts, ComponentSettings.tsx, parts of PropertiesPanel.tsx): ask for `cat` / `grep -n -A` output, or patch by a pattern that must match exactly once (count it, `exit 1` otherwise).
- **Big features:** agree the design first, split into parts that install and test on their own, and ask for one context bundle (`{ cat ...; grep ...; } > bannr-NAME-context.txt`).
- **Safety greps** match only markers the change owns (CSS classes like `bsw-end`, new function names), never shared labels: "Cover colour" also exists in Scratch. Exclude every file the same script writes or edits, including tests it edited earlier (pages.test.ts).
- **Placing code by scanning lines:** skip blank lines (`<LoopSettings` had one above it); when unsure, stop and print the grep to run.
- **Equal z-index:** the later element is drawn on top. Give a leaving card an explicit z-index (Card Swipe uses 140).
- **Ambiguous wording:** restate the request in one sentence before building (gradient "rotation" meant a colour loop, not a turning gradient).

## 10. Open items / backlog

1. **Beta-test components** on phone and desktop; troubleshoot one by one.
2. **Real uploads** to each platform to confirm section 5. Flashtalking especially: `myFT.clickTag(n)` (the official docs are behind their support portal), whether subfolders are allowed (BANNR uses `images/`), and its weight limits.
3. **Adform event tracking:** wire `trackEvent` once the DHTML call is confirmed (needs the doc page).
4. **DV360 multiple click tags:** direct uploads may use only `clickTag`. Decide between a fallback and a Studio/CM360 route.
5. **Minification** of exported JS/CSS (the clickTag line must stay readable).
6. **Somplo / Motionblender reference:** demo.somplo.com/demo/434232369 couldn't be opened, and admin.somplo.com needs a login. Match motion from screenshots or still frames of a recording.
7. **UX ideas offered, not built:** drag a label to change its number; tabs (Design / Animation / Component); changed-setting markers; multi-layer editing; pinned settings; an "Arrange ▾" menu to shorten the toolbar; hiding the number-box arrows; a URL for the Flip front (needs a second gesture, since a tap flips it); Gesture Peel values (Drag and Peel share one motion); dithering for 256-colour PNGs; faster estimates for very large photos.
8. **Small open choices:** no on/off for idle motion on Cube, Orbit, Panorama etc.; a full-banner Lead Form covers the click layer; internal code names still say "loop"; rename Carousel "Product size" to "Slide size"; remove Carousel "Background colour"; hide the Empty button per component; tune transition motion (Windmill swing, Pop overshoot) after testing.
9. **Check in backup images:** 50:50 SVG handle icons and the text outline (`-webkit-text-stroke`).
10. **Known limitations:** no dragging layers inside a Carousel Set (fields only); group contents not individually selectable; px bounce heights and slide distances aren't scaled for other sizes; an outside stroke on a full-banner layer is cut off (use the banner border); reduced motion isn't applied to entrance, emphasis and exit; the backup image is the final frame and 3D is drawn flat there; selecting layers under a full-banner Gesture or a full-banner image needs it locked (or use the Layers panel); Image corners don't round Scratch's canvas; with Fit: Contain an image's own corners stay square; an Empty layer PNG keeps its size after the component is resized; old Carousel background images and Carousel Set slide backgrounds stay in saved projects but aren't shown; the open dropdown list is styled only in Chrome/Edge 135+; clicks on 3D items rely on the browser's 3D hit testing (check Safari and Firefox).
11. **Pages UI review:** the user has UI comments on the Pages bar and the Pages settings. Start the next session with them.
12. **On finish for games** (Memory, Catch, Slice, Drag and Drop); their end screens stay until then.
13. **Pages and checks:** the checklist, the Timeline and the animation limits are per size, not per page; page timers and On finish are not counted in the checklist.
14. **Offered, not built:** Hover Reveal Flip duration (fixed 0.6 s); Animated Gradient band width for the colour loop.
15. **To check:** the backup image of Lens Reveal (CSS mask) and of a final page with components; the editor canvas ignores `@property`, so the Lens Reveal radius does not animate there (preview and export do).

## 11. Next session

1. Read this note, BANNR-PATCH-GUIDE.md and the files a change touches (raw.githubusercontent.com); ask for `git ls-files src tests` if needed.
2. Start with the user's **UI comments on Pages** (backlog 11).
3. Then On finish for the games (backlog 12).
4. Expected totals before the next change: **374 unit (75 files), 154 browser (89 spec files)**.
