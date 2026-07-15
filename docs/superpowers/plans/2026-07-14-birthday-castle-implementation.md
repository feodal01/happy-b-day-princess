# Birthday Castle Game Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the complete offline browser game «Ксюша и Замок пяти тайн» with a large furnished pixel-art castle, click-to-move navigation, five freely ordered riddles, magical gift reveals, and a count-triggered birthday finale.

**Architecture:** React owns the typed quest state and code-native interface while Canvas 2D owns the world, camera, sprites, particles, and movement. Pure modules implement content, quest transitions, navigation, camera math, render ordering, and cut-scene sampling so behavior can be driven test-first without a browser. Image Gen provides the accepted visual concept and production raster art before scene code begins.

**Tech Stack:** React 19.2.7, React DOM 19.2.7, TypeScript 6.0.2, Vite 8.1.1, Canvas 2D, Vitest 4.1.10, Testing Library 16.3.2, Playwright 1.61.1, jsdom 29.1.1, Oxlint 1.71.0.

## Global Constraints

- Work only on branch `codex/birthday-castle`.
- Target a laptop browser; verify at `1440 × 900` and `1280 × 720`.
- Use only mouse interaction for the primary game flow: floor click moves, character hover identifies, character click approaches and talks.
- Keep all five rooms available from the central hall from the first free-roam state.
- Store revealed characters as unique identifiers; never encode a required reveal order.
- Trigger the finale only when the fifth unique character reveal completes; the identity of that character is irrelevant.
- Preserve every Russian line, riddle, gift label, character name, button label, and finale line from the approved design spec verbatim.
- Do not persist progress in local storage, cookies, IndexedDB, a server, or the URL.
- Make runtime operation network-independent: all images, fonts, and sounds are local or code-native.
- Use approved Image Gen raster art for the castle, characters, gifts, and star texture; keep HUD text, controls, hit areas, collision, and state code-native.
- Keep Canvas high-frequency state in refs and pure engine objects rather than React state to avoid frame-rate rerenders.
- Respect `prefers-reduced-motion`; shortened animation must preserve all state transitions and required labels.
- A Git commit requires a concise change summary and explicit user approval immediately before the commit.

---

## File Structure

### Project and test configuration

- `package.json` — exact scripts and dependency versions.
- `package-lock.json` — reproducible npm resolution.
- `.nvmrc` — pinned local Node major (`26`).
- `index.html` — Vite entry document and Russian metadata.
- `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json` — strict TypeScript project references.
- `vite.config.ts` — React plugin and production asset base.
- `vitest.config.ts` — jsdom unit/component test environment.
- `playwright.config.ts` — desktop browser projects and local Vite server.
- `src/test/setup.ts` — Testing Library matchers and cleanup.

### Approved art and design contract

- `docs/design/layout-blockout.html` — tracked, exact accepted production geometry.
- `docs/design/layout-blockout.png` — rendered 1440 × 900 geometry reference.
- `docs/design/concept-primary.png` — accepted 1440 × 900 primary game screen.
- `docs/design/design-system.md` — palette, typography, sprite scale, camera framing, layering, and allowed copy.
- `public/assets/manifest.json` — machine-readable grids, source frames, anchors, draw sizes, and critical flags.
- `public/assets/world/castle-base.png` — floor, walls, rugs, built-ins, and wall decor.
- `public/assets/world/castle-props.png` — furniture and foreground occlusion atlas.
- `public/assets/characters/ksyusha.png` — 4-direction walk and idle frame grid.
- `public/assets/characters/lena.png`, `fry.png`, `jessie.png`, `panda.png` — idle and reaction strips.
- `public/assets/characters/zhenya.png` — idle, reaction, and north-walk strips.
- `public/assets/quest/gifts.png` — enchanted, colored, and open present states.
- `public/assets/quest/star.png` — reusable golden magic texture.
- `public/assets/title/title-castle.png` — title-screen castle illustration.

### Quest domain and content

- `src/quest/types.ts` — character identifiers, quest phases, state, and actions.
- `src/content/questContent.ts` — exact approved copy and mapping data.
- `src/quest/questReducer.ts` — pure state machine and invariants.
- `src/quest/questReducer.test.ts` — order, uniqueness, finale, close, and restart tests.

### World and engine

- `src/game/geometry.ts` — vectors, rectangles, cells, coordinate conversion, and clamping.
- `src/game/world.ts` — fixed production rooms, doors, furniture footprints, NPC positions, and gift positions.
- `src/game/world.test.ts` — topology, placements, footprints, portals, and reachability contract.
- `src/game/navigation.ts` — deterministic shortest path and interaction-cell selection.
- `src/game/navigation.test.ts` — obstacle, unreachable target, replacement path, and interaction tests.
- `src/game/camera.ts` — follow, world bounds, screen/world transforms, and cut-scene targeting.
- `src/game/camera.test.ts` — bounds and transform tests.
- `src/game/assets.ts` — local raster manifest and preload result.
- `src/game/assets.test.ts` — manifest paths, PNG dimensions, frame grids, anchors, and loader failure tests.
- `src/game/runtime.ts` — pure fixed-step movement, interaction, arrival, room, and reveal runtime.
- `src/game/runtime.test.ts` — replacement targets, arrival timing, locked input, and resize tests.
- `src/game/renderModel.ts` — depth ordering, hero walk pose, and reveal timeline sampling.
- `src/game/renderModel.test.ts` — depth and timeline boundary tests.
- `src/game/renderer.ts` — Canvas draw commands only.
- `src/game/useGameLoop.ts` — requestAnimationFrame lifecycle and ref-based engine state.

### React interface

- `src/main.tsx` — React root and stylesheet imports.
- `src/App.tsx` — composition and reducer wiring only.
- `src/components/TitleScreen.tsx` — title art and «Войти в сказку».
- `src/components/LoadingScreen.tsx` — thematic preload, retry, and critical-asset error state.
- `src/components/GameCanvas.tsx` — Canvas element, pointer mapping, accessible character hotspots.
- `src/components/GameCanvas.test.tsx` — quest-phase/runtime command synchronization and remount tests.
- `src/components/DialoguePanel.tsx` — wooden dialogue panel and typewriter behavior.
- `src/components/ProgressPlaque.tsx` — «Раскрыто тайн: N из 5».
- `src/components/GameNotice.tsx` — short gate and unreachable-path notices.
- `src/components/FinaleModal.tsx` — approved finale copy and two choices.
- `src/components/SoundToggle.tsx` — code-native sound icon and accessible label.
- `src/components/AppFlow.test.tsx` — title, intro, dialogue, reveal, finale, completed, and reset component flow.
- `src/styles/tokens.css` — accepted design tokens.
- `src/styles/global.css` — viewport, typography, focus, and reduced motion.
- `src/styles/game.css` — game shell, overlays, wood panel, hotspots, particles, and responsive rules.

### Audio and end-to-end verification

- `src/audio/musicPattern.ts` — deterministic waltz notes and effect envelopes.
- `src/audio/musicPattern.test.ts` — loop duration and mute-independent score tests.
- `src/audio/audioEngine.ts` — lazy Web Audio initialization, mute, music, and effects.
- `src/audio/audioEngine.test.ts` — lazy start, scheduling, mute, finale variation, and safe fallback tests.
- `tests/e2e/birthday-quest.spec.ts` — complete free-order browser scenario and restart.
- `docs/qa/fidelity-ledger.md` — concept/render comparison and repaired mismatches.

---

### Task 0: Lock the reviewed implementation plan

**Files:**
- Create: `docs/superpowers/plans/2026-07-14-birthday-castle-implementation.md`

- [ ] **Step 1: Review the plan diff and request explicit commit approval**

Run `git diff --no-index --check /dev/null docs/superpowers/plans/2026-07-14-birthday-castle-implementation.md` and `git status --short --branch`. Summarize the six implementation tasks and request explicit approval immediately before committing.

- [ ] **Step 2: Commit the implementation plan**

After approval, run:

```bash
git add docs/superpowers/plans/2026-07-14-birthday-castle-implementation.md
git commit -m "docs: add birthday castle implementation plan"
```

Expected: the reviewed plan is tracked before visual production starts and the worktree is clean.

---

### Task 1: Generate, approve, and lock the visual system

**Files:**
- Create: `docs/design/layout-blockout.html`
- Create: `docs/design/layout-blockout.png`
- Create: `docs/design/concept-primary.png`
- Create: `docs/design/design-system.md`
- Create: `public/assets/manifest.json`
- Create: `public/assets/world/castle-base.png`
- Create: `public/assets/world/castle-props.png`
- Create: `public/assets/characters/ksyusha.png`
- Create: `public/assets/characters/lena.png`
- Create: `public/assets/characters/fry.png`
- Create: `public/assets/characters/jessie.png`
- Create: `public/assets/characters/zhenya.png`
- Create: `public/assets/characters/panda.png`
- Create: `public/assets/quest/gifts.png`
- Create: `public/assets/quest/star.png`
- Create: `public/assets/title/title-castle.png`

**Interfaces:**
- Consumes: the approved design spec and accepted production room coordinates.
- Produces: one approved concept, final local PNG assets, a machine-readable manifest, and these locked tokens: `#2f1f2a`, `#6f3f38`, `#9a5c52`, `#f6ddb9`, `#df8fad`, `#a45b73`, `#d6aa61`, `#fff3df`, `#4a2d36`.

- [ ] **Step 1: Version the exact accepted production blockout**

Use the already approved companion drawing at `.superpowers/brainstorm/6647-1784049551/content/castle-layout-v2.html` as the visual starting point, then create a self-contained tracked HTML/SVG drawing at `docs/design/layout-blockout.html` with a `3200 × 2000` viewBox and these exact accepted production rectangles: hall `x=992–2208, y=620–2000`, throne `x=992–2208, y=0–620`, library `x=0–992, y=0–740`, winter garden `x=0–992, y=740–2000`, mirror gallery `x=2208–3200, y=0–740`, fireplace room `x=2208–3200, y=740–2000`. The corresponding boundaries are `x=992/2208` (`31%/69%`), `y=620` (`31%`) and `y=740` (`37%`). Draw five direct hall doors, the closed south gate, the central table with five black gifts, required furniture blocks, NPC anchors, hero start, and broad walk corridors. Render it to `docs/design/layout-blockout.png` at `1440 × 900` and inspect it with `view_image`. If the ignored companion file is unavailable in a fresh checkout, reconstruct the same tracked blockout directly from these exact coordinates and furnishings.

Expected: all six zones share believable walls; none floats; every side room has one direct hall door; furniture does not close a corridor.

- [ ] **Step 2: Generate the complete primary-screen concept from the blockout**

Call the built-in Image Gen tool with `referenced_image_paths: ["docs/design/layout-blockout.png"]` and this prompt:

Use this prompt verbatim except for tool-required formatting:

```text
Use case: stylized-concept
Asset type: full desktop game-screen concept, 1440 × 900 composition
Primary request: «Ксюша и Замок пяти тайн», a polished top-down pixel-art adventure game screen for a birthday quest
Scene/backdrop: one large physically coherent fairy-tale castle floor, much larger than the viewport; the camera currently shows the central grand hall and parts of adjacent rooms; continuous outer walls and believable shared interior walls; a south entrance, central hall, north throne room, northwest library, southwest winter garden, northeast mirror gallery, southeast fireplace room
Subject: Ksyusha near the central round table, wearing a full pink princess dress, light-brown hair with visible pink streaks; five black enchanted gift boxes on the table; glimpses of large royal furniture such as sofas, cabinets, bookshelves, fireplace, fountain, mirrors, columns, rugs, candles, paintings and plants
Style/medium: premium warm 1990s pixel-art RPG, crisp pixels, sophisticated pastel palette, readable Sims-like dollhouse interior, detailed but uncluttered
Composition/framing: 16:10 laptop viewport, top-down with a slight dollhouse angle; camera close enough that furniture is large and readable; wide carved dark-wood dialogue panel occupying the lower 38 percent; character name plaque; small wooden progress plaque at top left and sound control at top right
Lighting/mood: warm peach-and-rose evening light, cream floors, muted gold, burgundy wood, gentle candle glow, romantic and celebratory
Color palette: #2f1f2a, #6f3f38, #9a5c52, #f6ddb9, #df8fad, #a45b73, #d6aa61, #fff3df, #4a2d36
Text (verbatim): only «ФРАЙ», «Раскрыто тайн: 2 из 5», «Я отгадала!», «Мне нужно подумать»
Constraints: practical game layout; code-native UI text and buttons; no floating rooms; no isometric exterior; no tiny furniture; no mobile controls; no extra characters; no watermark; no logos; no invented badges or labels
```

- [ ] **Step 3: Inspect and obtain explicit visual approval before code**

Use `view_image` on both `layout-blockout.png` and the generated candidate in the same pass. Reject the candidate if room adjacency or doors diverge from the blockout, rooms float, furniture is unreadable, the dialogue is not wood, the camera is too far away, or the palette leaves the warm pastel direction. Show the accepted candidate to the user and pause until they approve it. This is a blocking visual gate.

- [ ] **Step 4: Copy the accepted concept by its exact returned path**

Create the asset directories, then copy the concrete output path reported by the accepted Image Gen call directly to `docs/design/concept-primary.png`; do not scan for a global “latest PNG”. Expected: `file docs/design/concept-primary.png` reports a PNG and `view_image` matches the specifically approved candidate.

- [ ] **Step 5: Generate production environment plates from both accepted references**

For every call use `referenced_image_paths: ["docs/design/layout-blockout.png", "docs/design/concept-primary.png"]`.

- `castle-base`: exact same architectural floor and camera angle, no UI, characters, gifts, text, hall table, or particles; preserve the accepted rich baked furnishings, floors, continuous walls, rugs, built-ins, windows, fireplace structure, and wall decor. For the accepted source, center-crop `1586 × 992` to `1586 × 991`, then nearest-neighbor scale to exactly `3200 × 2000`.
- `castle-props`: clean `4 × 4` atlas on perfectly flat `#00ff00`; separate matching top-down clusters for the central table, throne, library, winter garden, mirror gallery, fireplace seating, columns, sofas, cabinets, plants, fountain, candles, and foreground wall caps. Keep a transparent-safe gutter around every cell and no green inside subjects.

After each call, copy the concrete output path returned by that call to `tmp/imagegen/castle-base-source.png` or `tmp/imagegen/castle-props-source.png`, respectively. Never select a directory-wide latest result.

- [ ] **Step 6: Generate frame-complete character sheets from the accepted concept**

Use the accepted concept as the style/identity reference. For each keyed sheet require flat `#00ff00`, no baked shadow, no text, fixed feet anchors, identical scale and costume across frames, and visible pose changes rather than a duplicated static figure:

- `ksyusha.png`: `6 columns × 4 rows`, `96 × 128` per cell; rows down/left/right/up; columns `0–3` are a four-frame walk cycle and `4–5` are a two-frame idle cycle. Pink full dress, light-brown hair, clear pink streaks.
- `lena.png`: `4 × 2`, `96 × 128` cells; idle row then talking reaction row; straight nearly-white hair.
- `fry.png`: `4 × 2`, `96 × 96` cells; idle tail cycle then talking reaction; black cat with light eyes.
- `jessie.png`: `4 × 2`, `96 × 96` cells; idle ear/tail cycle then excited talking reaction; small black-and-tan terrier.
- `panda.png`: `4 × 2`, `112 × 128` cells; idle row then talking reaction row.
- `zhenya.png`: `4 × 3`, `96 × 128` cells; idle row, talking reaction row, then four-frame north-walk row for the intro exit; light-brown hair.

Generate one character at a time using `referenced_image_paths: ["docs/design/concept-primary.png"]`. Copy each exact returned output path immediately to the matching named source: `ksyusha-source.png`, `lena-source.png`, `fry-source.png`, `jessie-source.png`, `zhenya-source.png`, or `panda-source.png` under `tmp/imagegen`. Inspect every cell before moving to the next character; repeat only the failed sheet by reference/edit if identity, feet, grid, or animation drifts.

- [ ] **Step 7: Generate quest, effect, and title assets from the accepted references**

Use one built-in Image Gen call per asset with these exact constraints and copy each exact returned result path to `tmp/imagegen/<asset>-source.png`:

```text
gifts: five rows in order Fry/Panda/Lena/Jessie/Zhenya and three columns enchanted/colored/open; equal cells; black cursed present in column one; personalized pastel present in column two; open present showing LEGO bricks/book/sparkling mosaic/elegant darsonval case/velvet jewelry envelope in column three; flat #00ff00 background; no shadow; no text.
star: one crisp golden eight-point pixel star with small rose sparkles; centered with generous padding; flat #00ff00 background; no shadow; no text.
title-castle: warm dusk exterior of the same rose-and-gold fairy-tale castle, symmetrical front gates, crisp premium pixel art, 16:10, no characters, no text, no UI, no watermark.
```

Use `concept-primary.png` for all three; add `layout-blockout.png` for any interior element. Gifts are `3 × 5` with `128 × 128` cells, and the star is `128 × 128`. Title art is opaque `2048 × 1280` before responsive cropping.

- [ ] **Step 8: Remove chroma key, normalize grids, and validate alpha**

Copy the two opaque sources, then remove chroma key from every keyed source using the bundled helper. Use `python3` if bare `python` is unavailable.

```bash
cp tmp/imagegen/castle-base-source.png public/assets/world/castle-base.png
cp tmp/imagegen/title-castle-source.png public/assets/title/title-castle.png
for asset in castle-props ksyusha lena fry jessie zhenya panda gifts star; do
  case "$asset" in
    castle-props) destination="public/assets/world/castle-props.png" ;;
    ksyusha|lena|fry|jessie|zhenya|panda) destination="public/assets/characters/${asset}.png" ;;
    gifts|star) destination="public/assets/quest/${asset}.png" ;;
  esac
  python3 "${CODEX_HOME:-$HOME/.codex}/skills/.system/imagegen/scripts/remove_chroma_key.py" \
    --input "tmp/imagegen/${asset}-source.png" \
    --out "$destination" \
    --auto-key border \
    --soft-matte \
    --transparent-threshold 12 \
    --opaque-threshold 220 \
    --despill
done
```

Normalize each sheet to its declared pixel grid with nearest-neighbor sampling. Normalize the base to `3200 × 2000`. Expected: RGBA keyed assets, transparent corners, no green fringe, no cropped subjects, stable feet, and all required frames. Use `view_image` on every final project asset; repeat a targeted reference/edit for a failed sheet.

- [ ] **Step 9: Write the locked design system and machine-readable asset manifest**

Create `docs/design/design-system.md` with the exact palette above, `image-rendering: pixelated`, world size `3200 × 2000`, source-to-world art scale `2`, hero draw height `104`, NPC draw heights from `76–88`, dialogue height `38vh`, wood-panel border `8px`, button minimum height `48px`, camera follow half-life `140ms`, hover glow `#f3ce78`, focus outline `3px solid #fff3df`, and the allowed visible-copy list from the approved design spec.

Create `public/assets/manifest.json` with one entry per sheet/image. Each sheet entry must declare `src`, exact pixel dimensions, columns, rows, per-frame width/height, row semantics, anchor normalized to the point between feet, draw size, and `critical`. The `castle-props` entry additionally partitions all sixteen frame identifiers into three exact, exhaustive, pairwise-disjoint sets: `dynamicPropFrameIds: ['hall-table']`; `foregroundOnlyFrameIds: ['foreground-wall-cap-west', 'foreground-wall-cap-east', 'closed-south-gate']`; and `bakedReferenceFrameIds` containing the other twelve frames, including `interior-double-door`. Every source rectangle derives from grid metadata; the renderer must not invent rectangles.

Lock the world-object record to require `visualMode: baked | prop | foreground`, `assetFrameId`, `worldPosition`, `anchor`, `drawSize`, `footprint`, and `depthPolicy`. Baked objects remain authoritative for collision and placement but never emit draw commands; dynamic props draw before actors; foreground objects draw after actors.

- [ ] **Step 10: Verify the asset contract**

Run:

```bash
rm -rf tmp/imagegen
file docs/design/concept-primary.png public/assets/world/*.png public/assets/characters/*.png public/assets/quest/*.png public/assets/title/*.png
git diff --check
```

Expected: every listed asset is PNG; the base is exactly `3200 × 2000`; sheet dimensions divide by their declared grids; alpha assets have transparent corners; no required animation row is absent; the castle-props policy sets are exhaustive and pairwise disjoint; no missing file or whitespace error. Compare `layout-blockout.png`, `concept-primary.png`, and the base together with `view_image`. Show the asset summary and request explicit approval before committing.

- [ ] **Step 11: Commit the approved visual contract**

After explicit approval, run:

```bash
git add docs/design public/assets
git commit -m "art: add birthday castle visual system"
```

Expected: one commit containing the exact blockout, accepted concept, design-system document, manifest, and production raster assets.

---

### Task 2: Scaffold Vite and implement the quest domain through TDD

**Files:**
- Create: `package.json`, `package-lock.json`, `.nvmrc`, `index.html`
- Create: `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`
- Create: `vite.config.ts`, `vitest.config.ts`, `src/test/setup.ts`
- Create: `src/quest/types.ts`, `src/content/questContent.ts`
- Create: `src/quest/questReducer.test.ts`, `src/quest/questReducer.ts`

**Interfaces:**
- Consumes: exact approved content from the design spec.
- Produces: `CharacterId`, `QuestState`, `QuestAction`, `initialQuestState`, `questReducer`, `QUEST_CONTENT`, and `CHARACTER_IDS`.

- [ ] **Step 1: Add deterministic project configuration**

Create `package.json` exactly as follows, then run `npm install` and `npx playwright install chromium`:

```json
{
  "name": "happy-birthday-princess",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "engines": {
    "node": ">=24.0.0"
  },
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "typecheck": "tsc -b --pretty false",
    "lint": "oxlint src",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test"
  },
  "dependencies": {
    "react": "19.2.7",
    "react-dom": "19.2.7"
  },
  "devDependencies": {
    "@playwright/test": "1.61.1",
    "@testing-library/jest-dom": "6.9.1",
    "@testing-library/react": "16.3.2",
    "@testing-library/user-event": "14.6.1",
    "@types/node": "24.13.2",
    "@types/react": "19.2.17",
    "@types/react-dom": "19.2.3",
    "@vitejs/plugin-react": "6.0.3",
    "jsdom": "29.1.1",
    "oxlint": "1.71.0",
    "typescript": "6.0.2",
    "vite": "8.1.1",
    "vitest": "4.1.10"
  }
}
```

Create `.nvmrc` containing exactly `26`. Create `index.html` exactly as follows:

```html
<!doctype html>
<html lang="ru">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#2f1f2a" />
    <title>Ксюша и Замок пяти тайн</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

Create the exact TypeScript references:

```json
{
  "files": [],
  "references": [
    { "path": "./tsconfig.app.json" },
    { "path": "./tsconfig.node.json" }
  ]
}
```

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "useDefineForClassFields": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "Bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "types": ["vite/client", "node"]
  },
  "include": ["src"]
}
```

```json
{
  "compilerOptions": {
    "composite": true,
    "target": "ES2023",
    "lib": ["ES2023", "DOM"],
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "types": ["node"]
  },
  "include": ["vite.config.ts", "vitest.config.ts", "playwright.config.ts", "tests/e2e"]
}
```

Configure Vitest with:

```ts
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    restoreMocks: true,
    include: ['src/**/*.test.{ts,tsx}'],
    exclude: ['tests/e2e/**'],
  },
})
```

Use this Vite config:

```ts
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  base: './',
})
```

Create `src/test/setup.ts` exactly as follows:

```ts
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(cleanup)
```

- [ ] **Step 2: Write failing quest-state tests**

Create tests that dispatch the public actions and assert behavior rather than reducer internals:

```ts
import { describe, expect, it } from 'vitest'
import { CHARACTER_IDS } from '../content/questContent'
import { initialQuestState, questReducer } from './questReducer'

const reveal = (state: ReturnType<typeof questReducer>, id: (typeof CHARACTER_IDS)[number]) => {
  const talking = questReducer(state, { type: 'OPEN_DIALOGUE', characterId: id })
  const success = questReducer(talking, { type: 'CONFIRM_RIDDLE' })
  const revealing = questReducer(success, { type: 'BEGIN_REVEAL', characterId: id })
  return questReducer(revealing, { type: 'COMPLETE_REVEAL', characterId: id })
}

describe('questReducer', () => {
  it('does not change progress when a dialogue is closed', () => {
    const talking = questReducer({ ...initialQuestState, phase: 'explore' }, { type: 'OPEN_DIALOGUE', characterId: 'fry' })
    expect(questReducer(talking, { type: 'CLOSE_DIALOGUE' })).toMatchObject({ phase: 'explore', revealedCharacterIds: [] })
  })

  it('counts a character only once', () => {
    const start = { ...initialQuestState, phase: 'explore' as const }
    const once = reveal(start, 'fry')
    expect(reveal({ ...once, phase: 'explore' }, 'fry').revealedCharacterIds).toEqual(['fry'])
  })

  it('starts the finale after any fifth unique reveal', () => {
    const order = ['zhenya', 'jessie', 'fry', 'lena', 'panda'] as const
    const end = order.reduce((state, id) => reveal({ ...state, phase: 'explore' }, id), { ...initialQuestState, phase: 'explore' as const })
    expect(end).toMatchObject({ phase: 'finale', revealedCharacterIds: expect.arrayContaining(order) })
  })

  it('restarts without retained progress', () => {
    const revealed = reveal({ ...initialQuestState, phase: 'explore' }, 'panda')
    expect(questReducer(revealed, { type: 'RESTART' })).toEqual(initialQuestState)
  })

  it('ignores a stale reveal callback after restart', () => {
    const talking = questReducer({ ...initialQuestState, phase: 'explore' }, { type: 'OPEN_DIALOGUE', characterId: 'panda' })
    const success = questReducer(talking, { type: 'CONFIRM_RIDDLE' })
    const revealing = questReducer(success, { type: 'BEGIN_REVEAL', characterId: 'panda' })
    const restarted = questReducer(revealing, { type: 'RESTART' })
    expect(questReducer(restarted, { type: 'COMPLETE_REVEAL', characterId: 'panda' })).toEqual(initialQuestState)
  })

  it('ignores a stale completion from another reveal', () => {
    const talking = questReducer({ ...initialQuestState, phase: 'explore' }, { type: 'OPEN_DIALOGUE', characterId: 'lena' })
    const success = questReducer(talking, { type: 'CONFIRM_RIDDLE' })
    const revealing = questReducer(success, { type: 'BEGIN_REVEAL', characterId: 'lena' })
    expect(questReducer(revealing, { type: 'COMPLETE_REVEAL', characterId: 'fry' })).toEqual(revealing)
  })

  it('shows success before a reveal can start', () => {
    const talking = questReducer({ ...initialQuestState, phase: 'explore' }, { type: 'OPEN_DIALOGUE', characterId: 'jessie' })
    const success = questReducer(talking, { type: 'CONFIRM_RIDDLE' })
    expect(success).toMatchObject({ phase: 'success', pendingRevealId: 'jessie' })
    expect(questReducer(success, { type: 'BEGIN_REVEAL', characterId: 'fry' })).toEqual(success)
    expect(questReducer(success, { type: 'BEGIN_REVEAL', characterId: 'jessie' }).phase).toBe('reveal')
  })
})
```

- [ ] **Step 3: Run the test and verify RED**

Run: `npm test -- src/quest/questReducer.test.ts`

Expected: FAIL because `questReducer` and the quest types do not exist.

- [ ] **Step 4: Implement the typed quest state machine**

Use these public types and transitions:

```ts
export type CharacterId = 'fry' | 'panda' | 'lena' | 'jessie' | 'zhenya'
export type QuestPhase = 'title' | 'intro' | 'explore' | 'dialogue' | 'success' | 'reveal' | 'finale' | 'completed'

export interface QuestState {
  phase: QuestPhase
  introStep: 'speech' | 'zhenyaExit' | null
  revealedCharacterIds: readonly CharacterId[]
  activeCharacterId: CharacterId | null
  pendingRevealId: CharacterId | null
  dialogueReturnPhase: 'explore' | 'completed' | null
}

export type QuestAction =
  | { type: 'START' }
  | { type: 'BEGIN_INTRO_EXIT' }
  | { type: 'FINISH_INTRO' }
  | { type: 'OPEN_DIALOGUE'; characterId: CharacterId }
  | { type: 'CLOSE_DIALOGUE' }
  | { type: 'CONFIRM_RIDDLE' }
  | { type: 'BEGIN_REVEAL'; characterId: CharacterId }
  | { type: 'COMPLETE_REVEAL'; characterId: CharacterId }
  | { type: 'CLOSE_FINALE' }
  | { type: 'RESTART' }
```

`START` enters `intro/speech`; `BEGIN_INTRO_EXIT` enters `intro/zhenyaExit`; `FINISH_INTRO` works only from that exit step and enters `explore`. `OPEN_DIALOGUE` records whether it was opened from `explore` or `completed`, and `CLOSE_DIALOGUE` returns to that recorded phase. `CONFIRM_RIDDLE` may enter `success` only from `dialogue` with an unrevealed active character and stores that identifier in `pendingRevealId`. `BEGIN_REVEAL` works only after the exact character's success text has fully displayed; a mismatched or premature event is ignored. `COMPLETE_REVEAL` is ignored unless its `characterId` matches `pendingRevealId`; a match appends that identifier once, clears active fields, and chooses `finale` when the unique length is five or `explore` otherwise. `CLOSE_FINALE` returns `completed`; `RESTART` returns the same frozen initial value, so stale text or animation callbacks after reset are harmless.

- [ ] **Step 5: Add exact content and content-integrity tests**

Export `CHARACTER_IDS` in this exact order solely for stable rendering: `['fry', 'panda', 'lena', 'jessie', 'zhenya']`. Export one `CharacterQuest` record per identifier with name, room, gift label, real-world answer, greeting, four riddle lines, success text, and completed text copied verbatim from the design spec. Add a test asserting five unique identifiers and these gift mappings: Fry/LEGO, Panda/book about Michael, Lena/diamond mosaic, Jessie/darsonval, Zhenya/jewelry certificate.

Add this exhaustive order test; the helper returns all `120` permutations:

```ts
const permutations = <T,>(items: readonly T[]): T[][] =>
  items.length === 0
    ? [[]]
    : items.flatMap((item, index) =>
        permutations([...items.slice(0, index), ...items.slice(index + 1)]).map((tail) => [item, ...tail]),
      )

it('finishes for every possible reveal order', () => {
  const orders = permutations(CHARACTER_IDS)
  expect(orders).toHaveLength(120)
  for (const order of orders) {
    const end = order.reduce((state, id) => reveal({ ...state, phase: 'explore' }, id), { ...initialQuestState, phase: 'explore' as const })
    expect(end.phase).toBe('finale')
    expect(new Set(end.revealedCharacterIds)).toEqual(new Set(CHARACTER_IDS))
  }
})
```

- [ ] **Step 6: Verify GREEN and the toolchain**

Run:

```bash
npm test -- src/quest/questReducer.test.ts
npm run typecheck
npm run lint
```

Expected: all quest tests pass; TypeScript and Oxlint exit `0`. Show the change summary and request explicit approval before committing.

- [ ] **Step 7: Commit the tested quest domain**

After explicit approval, run:

```bash
git add package.json package-lock.json .nvmrc index.html tsconfig*.json vite.config.ts vitest.config.ts src/test src/quest src/content
git commit -m "feat: add typed birthday quest state"
```

Expected: project configuration and quest-domain tests/implementation commit together.

---

### Task 3: Implement accepted production geometry, navigation, and camera through TDD

**Files:**
- Create: `src/game/geometry.ts`
- Create: `src/game/world.ts`
- Create: `src/game/world.test.ts`
- Create: `src/game/navigation.test.ts`
- Create: `src/game/navigation.ts`
- Create: `src/game/camera.test.ts`
- Create: `src/game/camera.ts`

**Interfaces:**
- Consumes: `CharacterId`.
- Produces: `Vec2`, `Rect`, `Cell`, `WorldDefinition`, `WORLD`, `findPath`, `findInteractionPath`, `screenToWorld`, `updateFollowCamera`.

- [ ] **Step 1: Write failing navigation tests**

Use a real 7 × 5 walkability grid and assert the complete path properties:

```ts
import { describe, expect, it } from 'vitest'
import { createGrid, findInteractionPath, findPath } from './navigation'

describe('findPath', () => {
  it('routes around blocked furniture', () => {
    const grid = createGrid(7, 5, [{ x: 3, y: 1 }, { x: 3, y: 2 }, { x: 3, y: 3 }])
    const path = findPath(grid, { x: 1, y: 2 }, { x: 5, y: 2 })
    expect(path.at(0)).toEqual({ x: 1, y: 2 })
    expect(path.at(-1)).toEqual({ x: 5, y: 2 })
    expect(path).not.toContainEqual({ x: 3, y: 2 })
  })

  it('returns null for an unreachable target', () => {
    const grid = createGrid(3, 3, [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }])
    expect(findPath(grid, { x: 1, y: 0 }, { x: 1, y: 2 })).toBeNull()
  })

  it('ends beside a character instead of inside its blocked cell', () => {
    const grid = createGrid(5, 5, [{ x: 3, y: 2 }])
    const path = findInteractionPath(grid, { x: 0, y: 2 }, { x: 3, y: 2 })
    expect(path?.at(-1)).toEqual({ x: 2, y: 2 })
  })
})
```

- [ ] **Step 2: Run navigation tests and verify RED**

Run: `npm test -- src/game/navigation.test.ts`

Expected: FAIL because `createGrid`, `findPath`, and `findInteractionPath` are missing.

- [ ] **Step 3: Implement deterministic shortest-path navigation**

Represent the grid as `{ width, height, blocked: ReadonlySet<string> }` and use four-way breadth-first search, which is shortest-path equivalent on this uniform-cost grid. Visit neighbors in stable order up, left, right, down. Reconstruct the path from a `Map<string, Cell | null>`. `findInteractionPath` tries the four walkable adjacent cells, selects the shortest successful path, then breaks ties by the stable neighbor order.

Core signature:

```ts
export interface Cell { x: number; y: number }
export interface WalkGrid { width: number; height: number; blocked: ReadonlySet<string> }

export function findPath(grid: WalkGrid, start: Cell, goal: Cell): Cell[] | null
export function findInteractionPath(grid: WalkGrid, start: Cell, occupied: Cell): Cell[] | null
```

- [ ] **Step 4: Write failing production-world contract tests**

Assert exact world size and the six accepted room rectangles split at `x=992/2208`, `y=620`, and side-room `y=740`; five direct hall portals with manifest `world.geometry.doors` as the source of truth: `door-library` at `x=992, y=620–718`, `door-winter-garden` at `x=992, y=1068–1164`, `door-throne` at `y=620, x=1490–1710`, `door-mirror-gallery` at `x=2208, y=620–718`, and `door-fireplace` at `x=2208, y=1068–1164`; the permanently closed south gate; unique NPC and gift anchors; and a complete furniture/object manifest. Assert every portal record has its exact ID, connected rooms, orientation, wall coordinate, and `from`/`to` span. For every object require `visualMode: baked | prop | foreground`, `assetFrameId`, `worldPosition`, `anchor`, `drawSize`, `footprint`, and `depthPolicy`. Assert every footprint stays inside its room, every interaction point is walkable, and a path exists from the hero start through each hall portal to all five NPC interaction cells.

Run: `npm test -- src/game/world.test.ts`

Expected: FAIL because the world definition does not exist.

- [ ] **Step 5: Define the accepted production world**

Use `WORLD_WIDTH = 3200`, `WORLD_HEIGHT = 2000`, `CELL_SIZE = 32`. Define exact room rectangles from `x=992/2208`, throne/hall `y=620`, and side-room split `y=740`; one south entrance; and the five direct hall doors from manifest `world.geometry.doors` at these exact spans: `door-library` `x=992, y=620–718`, `door-winter-garden` `x=992, y=1068–1164`, `door-throne` `y=620, x=1490–1710`, `door-mirror-gallery` `x=2208, y=620–718`, and `door-fireplace` `x=2208, y=1068–1164`. Define hero start `{ x: 1600, y: 1710 }`, table center `{ x: 1600, y: 1210 }`, NPC positions, and interaction radius `112`. Define every furniture placement from the accepted blockout with the required world-object fields. Assign `baked` to integrated reference furniture, `prop` only to `hall-table`, and `foreground` only to the two wall caps and closed south gate. Build the grid by blocking walls and footprints and reopening each door corridor at least `96` world pixels wide.

- [ ] **Step 6: Write failing camera tests**

Test that `screenToWorld` adds the camera origin and divides by scale, follow camera never exposes outside the `3200 × 2000` world, and `reducedMotion` snaps while ordinary motion approaches without overshooting.

- [ ] **Step 7: Implement camera math and verify GREEN**

Use:

```ts
export const updateFollowCamera = (
  current: Vec2,
  target: Vec2,
  viewport: Vec2,
  world: Vec2,
  deltaMs: number,
  reducedMotion: boolean,
): Vec2 => {
  const desired = {
    x: Math.max(0, Math.min(world.x - viewport.x, target.x - viewport.x / 2)),
    y: Math.max(0, Math.min(world.y - viewport.y, target.y - viewport.y / 2)),
  }
  if (reducedMotion) return desired
  const alpha = 1 - Math.pow(0.5, deltaMs / 140)
  return { x: current.x + (desired.x - current.x) * alpha, y: current.y + (desired.y - current.y) * alpha }
}
```

Run:

```bash
npm test -- src/game/navigation.test.ts src/game/world.test.ts src/game/camera.test.ts
npm run typecheck
```

Expected: navigation and camera tests pass; TypeScript exits `0`. Show the change summary and request explicit approval before committing.

- [ ] **Step 8: Commit navigation and camera**

After explicit approval, run:

```bash
git add src/game/geometry.ts src/game/world.ts src/game/world.test.ts src/game/navigation.ts src/game/navigation.test.ts src/game/camera.ts src/game/camera.test.ts
git commit -m "feat: add castle navigation and camera"
```

Expected: one focused commit with passing geometry, pathfinding, world, and camera tests.

---

### Task 4: Build the ref-based Canvas engine and reveal timeline through TDD

**Files:**
- Create: `src/game/assets.ts`
- Create: `src/game/assets.test.ts`
- Create: `src/game/renderModel.test.ts`
- Create: `src/game/renderModel.ts`
- Create: `src/game/runtime.test.ts`
- Create: `src/game/runtime.ts`
- Create: `src/game/renderer.ts`
- Create: `src/game/useGameLoop.ts`
- Create: `src/components/GameCanvas.tsx`
- Create: `src/components/GameCanvas.test.tsx`

**Interfaces:**
- Consumes: `WORLD`, `CharacterId`, `QuestState`, and the approved asset manifest.
- Produces: `loadGameAssets`, `createGameRuntime`, `buildRenderList`, frame samplers, `sampleReveal`, `GameCanvas`, and arrival-based `GameEvent` values.

- [ ] **Step 1: Write failing asset-contract and loader tests**

Create a Node-environment test that reads `public/assets/manifest.json`, resolves every declared `src` under `public`, parses the PNG IHDR width/height bytes, and asserts:

- the file exists and its dimensions equal the manifest;
- width/height divide into the declared frame grid exactly;
- every anchor component is between `0` and `1`;
- Ksyusha declares four directional rows with four walk and two idle frames;
- Lena, Fry, Jessie, and Panda declare four idle and four reaction frames;
- Zhenya also declares four north-walk frames;
- gifts declare the fixed `Fry/Panda/Lena/Jessie/Zhenya × enchanted/colored/open` grid;
- the flattened sixteen `castle-props.frameIds` are partitioned exactly into `dynamicPropFrameIds`, `foregroundOnlyFrameIds`, and `bakedReferenceFrameIds`;
- those three sets are pairwise disjoint and their union is exhaustive, with `hall-table` as the only dynamic prop, the two wall caps plus closed gate as the only foreground frames, and all other twelve frames—including `interior-double-door`—baked;
- every critical URL is local and contains no `http:`, `https:`, or protocol-relative prefix.

Inject a fake `loadManifest` and `loadImage` into `loadGameAssets`. Assert that a failed or malformed local manifest rejects with `GameAssetError` naming `manifest`, all image loads start before resolution, a failed critical image rejects naming that key, and retrying with working loaders resolves a complete immutable `LoadedGameAssets` record.

- [ ] **Step 2: Run asset tests and verify RED**

Run: `npm test -- src/game/assets.test.ts`

Expected: FAIL because `assets.ts` and its loader do not exist.

- [ ] **Step 3: Implement the manifest validator and parallel preload**

Fetch `./assets/manifest.json` through an injectable local `loadManifest` function; do not import a Vite `public/` file into the module graph. Treat it as the only source for URLs, grid dimensions, row semantics, anchors, draw sizes, the exhaustive castle-props frame policy, and critical flags, and validate it before loading. Reject missing, overlapping, duplicate, or non-exhaustive policy sets. `loadGameAssets({ loadManifest = browserManifestLoader, loadImage = browserImageLoader } = {})` starts all image promises together with `Promise.all`, returns the parsed manifest plus a typed frozen image record, and throws `GameAssetError(assetId, cause)` for a manifest or critical-image failure. Sound is not part of raster preload. The renderer receives source rectangles computed from manifest cells; it contains no magic atlas coordinates.

- [ ] **Step 4: Write failing render-model tests**

Assert that the opaque background draws first; objects with `visualMode: baked` never reach `buildRenderList` or the renderer; the single dynamic `prop` frame draws before actors; actors sort by their bottom `y`; and `foreground` frames draw after actors. Assert that a hovered character's render command carries the exact approved glow `#f3ce78`. Assert that ordinary reveal samples progress through `fly`, `lift`, `burst`, `label`, and `return` at exact normalized boundaries `0`, `.22`, `.48`, `.72`, `.88`, `1`. Also assert that `sampleReveal(progress, true)` includes castle lights, five orbiting lights, petals, and confetti before completion while `sampleReveal(progress, false)` does not.

```ts
expect(buildRenderList([
  { id: 'library-cluster', visualMode: 'baked', bottomY: 650 },
  { id: 'hall-table', visualMode: 'prop', bottomY: 620 },
  { id: 'closed-south-gate', visualMode: 'foreground', bottomY: 1900 },
  { id: 'ksyusha', layer: 'actor', bottomY: 820 },
  { id: 'fry', layer: 'actor', bottomY: 700 },
])).toEqual(['hall-table', 'fry', 'ksyusha', 'closed-south-gate'])

expect(sampleReveal(0.5, false).stage).toBe('burst')
expect(sampleReveal(0.8, true).celebrationAlpha).toBeGreaterThan(0)
expect(sampleReveal(1, false).stage).toBe('return')
```

- [ ] **Step 5: Run render-model tests and verify RED**

Run: `npm test -- src/game/renderModel.test.ts`

Expected: FAIL because the render model does not exist.

- [ ] **Step 6: Implement real frame sampling and the pure reveal timeline**

Define layers `background`, `prop`, `actor`, `foreground`, `effect`; sort by layer rank and then `bottomY` only within prop/actor. `sampleHeroFrame(elapsedMs, moving, direction)` selects an actual declared source frame: four walk frames over `360ms`, or two idle frames over `1200ms`. `sampleNpcFrame(elapsedMs, speaking, id)` selects one of four real idle/reaction frames. Small code-native bob, skirt, ear, or tail offsets may supplement the raster frames but never replace them.

Define `sampleReveal(progress, isFinalReveal)` as a pure clamped sampler returning stage, star position ratio, gift lift, darkness alpha, burst alpha, label alpha, camera-return ratio, castle-light alpha, five orbit-light angles/colors, petal alpha, and confetti alpha. The final extension depends only on the pre-reveal unique count being `4`, never on `characterId`. Reduced motion samples the same stages on a shorter timeline and never skips the gift label or completion callback.

- [ ] **Step 7: Write failing pure-runtime tests**

Drive `createGameRuntime` with fixed `16ms` updates and a recorded event sink. Test these boundaries:

- requesting a character from across a room creates a path but emits no dialogue/arrival event immediately;
- `CHARACTER_REACHED` fires exactly once only after the hero reaches the chosen interaction point;
- a second floor or character request replaces the current path and pending interaction;
- a blocked point leaves the hero unchanged and emits one `PATH_BLOCKED` event;
- `setMovementLocked(true)` rejects floor and character requests;
- the intro north-walk emits `INTRO_EXIT_FINISHED` only at Zhenya's throne anchor;
- a reveal emits `REVEAL_FINISHED` exactly once and reports the same character id;
- viewport resize changes camera bounds without changing hero position, active path, or pending interaction;
- room changes emit stable room identifiers.

- [ ] **Step 8: Run runtime tests and verify RED**

Run: `npm test -- src/game/runtime.test.ts`

Expected: FAIL because the runtime does not exist.

- [ ] **Step 9: Implement the pure runtime, renderer, and one RAF wrapper**

`createGameRuntime` owns mutable high-frequency world state but no React or quest state. It exposes deterministic `update(deltaMs)`, `requestFloorTarget`, `requestCharacterInteraction`, `startIntroExit`, `startReveal`, `setMovementLocked`, `setViewport`, and `snapshot` methods. It emits this discriminated union only from `update`, except immediate invalid/gate feedback:

```ts
export type GameEvent =
  | { type: 'CHARACTER_REACHED'; characterId: CharacterId }
  | { type: 'INTRO_EXIT_FINISHED' }
  | { type: 'REVEAL_FINISHED'; characterId: CharacterId }
  | { type: 'ROOM_CHANGED'; roomId: RoomId }
  | { type: 'PATH_BLOCKED'; worldPoint: Vec2 }
  | { type: 'GATE_CLICKED' }
```

`useGameLoop` owns one `requestAnimationFrame`, clamps `deltaMs` to `50`, updates the runtime in fixed substeps, and calls a stable event ref. It cancels cleanly on unmount. The renderer resets the transform, clears once, applies DPR and camera transforms, sets `imageSmoothingEnabled = false`, draws base, back objects, depth-sorted actors, front masks, world effects, and the complete ordinary/final reveal timeline. It never dispatches quest actions.

Add a quest-to-runtime synchronization table in `GameCanvas` and cover it with an injected fake runtime plus React `rerender`:

| Quest state | Runtime command |
| --- | --- |
| `intro/speech` | `setMovementLocked(true)` |
| first entry into `intro/zhenyaExit` | `startIntroExit()` exactly once |
| `explore` or `completed` | `setMovementLocked(false)` |
| `dialogue` or `success` | `setMovementLocked(true)` |
| first entry into `reveal` for pending id | `startReveal(id, revealedCount === 4, reducedMotion)` exactly once |
| `finale` | `setMovementLocked(true)` |

Use a transition token `{ phase, introStep, pendingRevealId }` to prevent React rerenders from restarting an intro exit or reveal. `App` conditionally unmounts the game surface on `RESTART`/title; starting again constructs a fresh runtime at initial hero, camera, gifts, and NPC positions. Test that remount behavior and assert a stale event from the prior instance cannot affect the new reducer session.

- [ ] **Step 10: Implement Canvas pointer input with arrival-only dialogue**

`GameCanvas` converts pointer coordinates through `screenToWorld`. A floor click calls `requestFloorTarget`. A Canvas character hit or transparent accessible hotspot calls only `requestCharacterInteraction`; it must never call the React dialogue callback directly. When and only when the runtime later emits `CHARACTER_REACHED`, `GameCanvas` calls `onCharacterReached(characterId)`. Hovering the Canvas hit area or focusing its hotspot displays the character's exact name plaque and glow.

Expose this React boundary so component tests can replace only the graphical surface without mocking quest logic:

```ts
export interface GameSurfaceProps {
  state: QuestState
  assets: LoadedGameAssets
  onIntroFinished: () => void
  onCharacterReached: (characterId: CharacterId) => void
  onRevealFinished: (characterId: CharacterId) => void
  onGateClicked: () => void
  onPathBlocked: () => void
}
```

- [ ] **Step 11: Add accessible hotspots and observable room diagnostics**

Render five transparent DOM buttons above the Canvas, positioned from NPC world coordinates through the current camera. Read each exact `talkLabel` from content: «Поговорить с Фраем», «Поговорить с Пандой», «Поговорить с Леной», «Поговорить с Джесси», «Поговорить с Женей». They appear only on focus, share the runtime request path with Canvas hit testing, and disappear while movement is locked. Include a visually hidden `role="status"` that announces the current room. Imperatively update `data-hero-cell`, `data-camera`, `data-runtime-mode`, `data-hovered-character`, `data-gift-states`, and `data-reveal-label` on the Canvas for browser verification without React frame rerenders. `data-gift-states` is a stable five-id mapping to `enchanted | revealing | open`; `data-reveal-label` is the exact current gift label or empty. Clicking the permanently closed south gate emits `onGateClicked`; it never creates a path outside the map.

- [ ] **Step 12: Verify engine behavior**

Run:

```bash
npm test -- src/game/assets.test.ts src/game/renderModel.test.ts src/game/runtime.test.ts src/game/navigation.test.ts src/game/camera.test.ts src/components/GameCanvas.test.tsx
npm run typecheck
npm run lint
```

Expected: manifest/loader, frame, reveal, arrival, path, camera, lock, and resize tests all pass with no type or lint errors. Show the change summary and request explicit approval before committing.

- [ ] **Step 13: Commit the Canvas engine**

After explicit approval, run:

```bash
git add src/game/assets.ts src/game/assets.test.ts src/game/renderModel.ts src/game/renderModel.test.ts src/game/runtime.ts src/game/runtime.test.ts src/game/renderer.ts src/game/useGameLoop.ts src/components/GameCanvas.tsx src/components/GameCanvas.test.tsx
git commit -m "feat: add canvas game engine"
```

Expected: one focused commit containing the verified asset contract, loader, arrival-based runtime, renderer, loop, Canvas surface, and tests.

---

### Task 5: Implement the complete React quest interface and exact dialogue flow through TDD

**Files:**
- Create: `src/main.tsx`, `src/App.tsx`
- Create: `src/components/TitleScreen.tsx`
- Create: `src/components/LoadingScreen.tsx`
- Create: `src/components/DialoguePanel.tsx`
- Create: `src/components/ProgressPlaque.tsx`
- Create: `src/components/GameNotice.tsx`
- Create: `src/components/FinaleModal.tsx`
- Create: `src/components/SoundToggle.tsx`
- Create: `src/components/AppFlow.test.tsx`
- Create: `src/styles/tokens.css`, `src/styles/global.css`, `src/styles/game.css`
- Modify: `src/components/GameCanvas.tsx`

**Interfaces:**
- Consumes: reducer, content, `GameCanvas`, `GameEvent`, design tokens.
- Produces: fully interactive title, intro, explore, dialogue, reveal, finale, completed, and restart flow.

- [ ] **Step 1: Write failing component-flow tests**

Use Testing Library with the real reducer, an immediately resolved fake asset loader, and a deterministic `GameCanvas` adapter supplied through an `App` prop. The adapter models arrival, never raw character click:

```tsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { GameSurfaceProps } from './GameCanvas'
import type { LoadedGameAssets } from '../game/assets'
import { App } from '../App'

const fakeAssets = {} as LoadedGameAssets
const loadAssets = async () => fakeAssets

const TestGameSurface = ({ state, onIntroFinished, onCharacterReached, onRevealFinished }: GameSurfaceProps) => (
  <div>
    {state.phase === 'intro' && state.introStep === 'zhenyaExit' ? (
      <button onClick={onIntroFinished}>Завершить вступление</button>
    ) : null}
    {state.phase === 'explore' || state.phase === 'completed' ? (
      <>
        <button onClick={() => onCharacterReached('fry')}>Поговорить с Фраем</button>
        <button onClick={() => onCharacterReached('panda')}>Поговорить с Пандой</button>
        <button onClick={() => onCharacterReached('lena')}>Поговорить с Леной</button>
        <button onClick={() => onCharacterReached('jessie')}>Поговорить с Джесси</button>
        <button onClick={() => onCharacterReached('zhenya')}>Поговорить с Женей</button>
      </>
    ) : null}
    {state.phase === 'reveal' && state.pendingRevealId ? (
      <button onClick={() => onRevealFinished(state.pendingRevealId!)}>Завершить раскрытие</button>
    ) : null}
  </div>
)

const startAndFinishIntro = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole('button', { name: 'Войти в сказку' }))
  await user.click(screen.getByRole('dialog'))
  await user.click(screen.getByRole('button', { name: 'Продолжить' }))
  await user.click(screen.getByRole('button', { name: 'Завершить вступление' }))
}

it('leaves a riddle without changing progress', async () => {
  const user = userEvent.setup()
  render(<App GameSurface={TestGameSurface} loadAssets={loadAssets} />)
  await startAndFinishIntro(user)
  await user.click(screen.getByRole('button', { name: 'Поговорить с Фраем' }))
  await user.click(screen.getByRole('dialog'))
  await user.click(screen.getByRole('button', { name: 'Мне нужно подумать' }))
  expect(screen.getByText('Раскрыто тайн: 0 из 5')).toBeVisible()
})

it('shows the finale after five confirmations in a free order', async () => {
  const user = userEvent.setup()
  render(<App GameSurface={TestGameSurface} loadAssets={loadAssets} />)
  await startAndFinishIntro(user)
  for (const name of ['Женей', 'Джесси', 'Фраем', 'Леной', 'Пандой']) {
    await user.click(screen.getByRole('button', { name: `Поговорить с ${name}` }))
    await user.click(screen.getByRole('dialog'))
    await user.click(screen.getByRole('button', { name: 'Я отгадала!' }))
    expect(screen.getByRole('dialog')).toHaveTextContent(/Верный ответ|Именно|След взят|Ты нашла ответ|безупречно/)
    await user.click(screen.getByRole('dialog'))
    await user.click(screen.getByRole('button', { name: 'Завершить раскрытие' }))
  }
  expect(screen.getByRole('dialog', { name: 'Ксюша, с днём рождения, моя принцесса!' })).toBeVisible()
})
```

Also add focused tests for these component boundaries:

- the title is absent while an asset promise is pending;
- a rejected critical load shows the thematic error and «Попробовать снова»; retry uses a fresh promise and reaches the title;
- the exact success line appears before `phase === 'reveal'` is observable by `TestGameSurface`;
- Escape and «Мне нужно подумать» preserve progress;
- a completed character shows only `completedText`, cannot reveal twice, and a panel click returns to the castle;
- «Остаться в замке» preserves `5 из 5` while «Начать сказку заново» returns to the title and then `0 из 5`.

- [ ] **Step 2: Run component tests and verify RED**

Run: `npm test -- src/components/AppFlow.test.tsx`

Expected: FAIL because `App` and the interface components are missing.

- [ ] **Step 3: Implement `App` as composition glue**

Use `useReducer(questReducer, initialQuestState)`. Keep a separate asset-load state `loading | ready | error`; an attempt token ignores stale promise results, and «Попробовать снова» starts a fresh load. Handle only these quest mappings: title button → `START`; intro continue → `BEGIN_INTRO_EXIT`; Zhenya arrival → `FINISH_INTRO`; `CHARACTER_REACHED` → `OPEN_DIALOGUE`; think/Escape → `CLOSE_DIALOGUE`; solved → `CONFIRM_RIDDLE`; success typewriter completion → `BEGIN_REVEAL` for the pending id; Canvas reveal finished → `COMPLETE_REVEAL` with the emitted id; stay → `CLOSE_FINALE`; restart → `RESTART`. Derive progress from `revealedCharacterIds.length`; do not mirror it in state.

- [ ] **Step 4: Implement the exact UI surfaces**

`LoadingScreen` renders a themed loading state, a clear critical-asset error, and «Попробовать снова». `TitleScreen` renders only the local title art, title, and «Войти в сказку». `ProgressPlaque` renders `Раскрыто тайн: ${count} из 5`. `GameNotice` renders the exact closed-gate line or a short inaccessible-path mark. `DialoguePanel` renders the character name plaque, greeting, four riddle lines, exact success/completed text according to mode, and only the approved riddle buttons. `FinaleModal` renders the four approved lines and «Остаться в замке»/«Начать сказку заново».

The typewriter reveals one Unicode code point every `24ms`; a panel click completes the current text without confirming a riddle. Completing success text automatically dispatches `BEGIN_REVEAL` exactly once. A click on a fully displayed completed-character line closes that dialogue for mouse-only usability without adding invented visible copy. Escape closes an ordinary or completed dialogue, but not intro, success, reveal, or finale.

- [ ] **Step 5: Implement the accepted design tokens and states**

Set CSS custom properties from Task 1. Make `.game-shell` a fixed `100dvw × 100dvh` dark-rose frame; Canvas fills it. Make `.dialogue-panel` fixed to the lower `38vh`, with dark burgundy wood, `8px` gold/wood compound border, cream inset, carved-corner pseudo-elements, and responsive text clamped from `18px` to `24px`. Buttons have `48px` minimum height, deliberate serif UI typography, gold hover, visible focus, pressed translation, and disabled state. At `1280 × 720`, no approved copy may clip or overflow.

- [ ] **Step 6: Verify GREEN and exact copy**

Run:

```bash
npm test -- src/components/AppFlow.test.tsx src/quest/questReducer.test.ts
npm run typecheck
npm run lint
```

Expected: component and reducer tests pass; type and lint checks exit `0`. Compare every visible string to the design spec. Show the change summary and request explicit approval before committing.

- [ ] **Step 7: Commit the complete React interface**

After explicit approval, run:

```bash
git add src/main.tsx src/App.tsx src/components src/styles
git commit -m "feat: add birthday quest interface"
```

Expected: one focused commit with loading/retry, title, arrival-wired dialogue, required success phase, HUD, notices, finale, sound-control shell, styles, and component-flow tests.

---

### Task 6: Add audio, end-to-end coverage, visual fidelity repair, and final verification

**Files:**
- Create: `src/audio/musicPattern.test.ts`
- Create: `src/audio/musicPattern.ts`
- Create: `src/audio/audioEngine.test.ts`
- Create: `src/audio/audioEngine.ts`
- Create: `playwright.config.ts`
- Create: `tests/e2e/birthday-quest.spec.ts`
- Create: `docs/qa/fidelity-ledger.md`
- Modify: `src/App.tsx`, `src/components/SoundToggle.tsx`, `src/game/runtime.ts`, `src/game/renderer.ts`, `src/components/GameCanvas.tsx`, `src/styles/game.css`

**Interfaces:**
- Consumes: app events, approved concept, complete game.
- Produces: lazy audio, full browser proof, native-size screenshots, and a written fidelity ledger.

- [ ] **Step 1: Write failing deterministic music and safe-engine tests**

Define `NoteEvent` as `{ at: number; duration: number; frequency: number; gain: number; voice: 'lead' | 'bell' | 'bass' }`. Test that the score starts at `0`, ends by `12`, contains all three voices, uses only positive durations/frequencies, and repeats without generating random values. With an injected fake `AudioContext`, test lazy initialization, mute, step/star/gift/finale scheduling, the festive fifth-reveal variation, and an unavailable or rejected context returning a callable no-op engine instead of throwing.

- [ ] **Step 2: Run the audio test and verify RED**

Run: `npm test -- src/audio/musicPattern.test.ts src/audio/audioEngine.test.ts`

Expected: FAIL because the score module does not exist.

- [ ] **Step 3: Implement the quiet pixel-waltz score and audio engine**

Create a fixed 12-second 3/4 arpeggio using frequencies from C major/A minor, gains no greater than `.055`, short square-wave lead and bass, and sine-wave bell. `createAudioEngine()` lazily creates `AudioContext` only after «Войти в сказку», schedules one look-ahead bar, exposes `setMuted`, `playStep`, `playDoor`, `playUi`, `playStar`, `playGift`, `playFinale`, and returns no-op behavior when Web Audio initialization fails. `playFinale` adds the approved festive bell variation without restarting music or touching quest state.

- [ ] **Step 4: Wire sound and the complete fifth-reveal celebration**

Start/resume audio only from the title button's trusted click. Wire step, door, UI, text, star, gift, and finale sounds to runtime/UI events without making quest transitions depend on audio. During each reveal pass `isFinalReveal = revealedCharacterIds.length === 4` into the runtime. On the fifth reveal the Canvas timeline must visibly light castle windows, candles, and stained glass; orbit five differently colored lights above the table; shower petals and confetti; and play the festive variation before `REVEAL_FINISHED`. Under reduced motion, shorten camera travel and particle lifetimes but preserve every visual stage, label, finale modal, and completion event.

- [ ] **Step 5: Write the real Playwright scenario using Canvas input**

Configure `webServer.command = 'npm run dev -- --host 127.0.0.1'`, `webServer.url = 'http://127.0.0.1:5173'`, Chromium only, trace on first retry, and projects with `1440 × 900` and `1280 × 720` viewports.

Build a helper that reads the Canvas bounding box and its imperative `data-camera="x,y,scale"` value, transforms a target from imported `WORLD` coordinates to screen coordinates, and uses `page.mouse.click` or `page.mouse.move` on the real Canvas. Do not use the transparent character buttons for the primary flow. The test must:

1. enter the story;
2. read the full intro and continue;
3. use floor clicks to cross each of the five hall doors and wait for the hidden room-status announcement;
4. hover every NPC on Canvas and assert the exact name plaque plus matching `data-hovered-character`, while the renderer test proves the approved golden highlight color;
5. click Fry on Canvas from a distance, assert the dialogue is absent before runtime arrival and appears only after `data-hero-cell` reaches an interaction cell, then choose «Мне нужно подумать» and assert `0 из 5`;
6. while a dialogue is open, click a floor point and assert `data-hero-cell` does not change;
7. click a blocked furniture point and the closed south gate, asserting no movement, inaccessible feedback, and the exact gate line;
8. reveal in order Zhenya, Jessie, Fry, Lena, Panda through Canvas clicks, asserting the exact success line appears first, `data-reveal-label` matches «Ювелирный сертификат»/«Дарсонваль»/«Набор LEGO»/«Алмазная мозаика»/«Книга про Майкла», and progress changes only after completion;
9. after every reveal assert the matching id alone changed to `open` in `data-gift-states`; resize after two reveals and assert quest count, hero cell, and all gift states persist;
10. assert no finale after four; on the fifth, observe `data-runtime-mode="reveal-final"` before the approved finale dialog;
11. toggle sound off and on without changing quest state;
12. choose «Остаться в замке», reopen a completed character, and assert no sixth reveal;
13. restart and assert the title plus no retained progress after re-entry;
14. fail on `pageerror`, a failed local asset response, any external network request, or a console message of type `error`.

- [ ] **Step 6: Run full automated verification**

Run:

```bash
npm test
npm run typecheck
npm run lint
npm run build
npm run test:e2e
```

Expected: zero failing tests, zero type/lint errors, successful Vite build, two passing Playwright viewport projects, no browser errors.

- [ ] **Step 7: Verify in the built-in Browser/IAB and capture native screenshots**

Use the in-app browser first. Exercise title → intro → floor movement → every character → think → reveal → finale → stay → restart. Capture the primary game screen and dialogue at `1440 × 900`, plus a no-clipping shot at `1280 × 720`. Use Playwright screenshots only if the in-app browser is unavailable or unreliable, and record the reason.

- [ ] **Step 8: Perform mandatory concept/render comparison**

In one QA pass, use `view_image` on `docs/design/concept-primary.png` and the latest `1440 × 900` implementation screenshot. Record at least these rows in `docs/qa/fidelity-ledger.md`: room geometry/camera scale, furniture size and layering, palette/lighting, Ksyusha silhouette, NPC legibility, dialogue wood/inset/name plaque, progress/sound controls, gift states, hover/focus, and reveal/finale effects. For every mismatch, record the concept evidence, render evidence, and concrete fix; do not leave a fixable mismatch open.

- [ ] **Step 9: Run above-the-fold copy and asset audits**

Assert the title screen contains only «Ксюша и Замок пяти тайн» and «Войти в сказку». Assert the game HUD contains only the approved progress and sound labels until a character is hovered or a dialogue is open. Use browser network inspection to confirm every runtime request resolves locally and no external host is contacted. Confirm every asset-manifest entry loads and no UI text is baked into environment images.

- [ ] **Step 10: Run the fresh completion gate**

Repeat, in this order:

```bash
npm test
npm run typecheck
npm run lint
npm run build
npm run test:e2e
git diff --check
git status --short --branch
```

Expected: all commands exit `0`; only intentional project files are modified; no temporary screenshots or reports remain outside `docs/qa`. Show the full change summary and request explicit approval before the final implementation commit.

- [ ] **Step 11: Commit final audio and verified browser flow**

After explicit approval, run:

```bash
git add src/audio src/App.tsx src/components/SoundToggle.tsx src/game/runtime.ts src/game/renderer.ts src/components/GameCanvas.tsx src/styles/game.css playwright.config.ts tests/e2e docs/qa
git commit -m "feat: complete birthday castle experience"
```

Expected: final implementation commit contains audio, end-to-end coverage, verified polish, and the fidelity ledger.

---

## Execution Notes

- Task 1 is a blocking visual-approval gate. No application code begins until the full primary screen is accepted.
- Every production function is introduced only after its focused test has failed for the expected missing behavior.
- Configuration and generated raster assets are the only TDD exceptions.
- Per-task commit steps obey `git-workflow-guardrails`: show the diff summary and obtain explicit approval immediately before each commit.
- The final handoff must name the accepted concept path, browser verification method, both tested viewport sizes, `view_image` comparison, fixed fidelity mismatches, automated command results, and any intentional visual deviation.
