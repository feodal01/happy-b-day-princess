# Intro entry cutscene fix report

## Scope

- Added the accepted `entry -> speech -> zhenyaExit` intro boundary.
- Added a deterministic south-gate entry cutscene before Zhenya's existing speech.
- Preserved the existing Zhenya north-exit sequence and all quest/reveal behavior.
- Closed the final review minor by projecting `PATH_BLOCKED.worldPoint` to the actual clicked screen position.

## RED evidence

The production changes were driven by focused failing tests:

- `src/quest/questReducer.test.ts`: 3 failures because `START` still entered `speech` and `FINISH_INTRO_ENTRY` did not exist.
- `src/game/runtime.test.ts`: missing `startIntroEntry`, then 2 failures because entry mode, outside position, gate progress, movement, zoom, and completion event were absent.
- `src/components/GameCanvas.test.tsx`: 3 failures for zoom-aware pointer conversion, open-gate rendering, and the world transform; then 2 failures for transition/event/audio/diagnostic wiring.
- `src/components/AppFlow.test.tsx`: speech remained unavailable after the new entry callback because App had not yet handled `FINISH_INTRO_ENTRY`.
- `src/components/GameCanvas.test.tsx` and `src/components/AppFlow.test.tsx`: blocked-path callbacks dropped coordinates and the mark had no projected position.

Each failure was observed before its corresponding production implementation.

## GREEN implementation

- `src/quest/types.ts`, `src/quest/questReducer.ts`
  - `introStep` now includes `entry`.
  - `START` begins at `entry`; `FINISH_INTRO_ENTRY` advances once to `speech`.
  - Out-of-order/stale intro actions remain no-ops; restart remains fresh.
- `src/game/runtime.ts`
  - Once-only `intro-entry` mode with locked requests.
  - Ksyusha begins the active entry at `{ x: 1600, y: 1988 }`, behind the south gate, and finishes exactly at `WORLD.heroStart`.
  - Deterministic opening, entering, and closing stages expose progress and gate openness.
  - Camera zooms from `0.88` to `1`, uses scale-aware viewport clamping, and finishes at the exact normal camera anchor.
  - Normal duration is 1800 ms; reduced-motion duration is 900 ms while preserving all semantic stages.
  - `INTRO_ENTRY_FINISHED` emits exactly once.
- `src/game/renderer.ts`
  - Applies runtime camera scale to the Canvas world transform.
  - Uses the existing `closed-south-gate` sprite as a lifted portcullis, omits it while fully open, and restores the normal foreground gate before speech.
- `src/components/GameCanvas.tsx`, `src/App.tsx`
  - Starts entry exactly once from the accepted quest transition.
  - Plays the door cue independently of reducer timing.
  - Delays the intro speech until runtime completion.
  - Publishes `data-entry-stage`, `data-entry-progress`, `data-gate-openness`, and a zoom-aware `data-camera`.
  - Keeps pointer conversion and keyboard hotspot placement consistent with camera zoom.
- `tests/e2e/birthday-quest.spec.ts`
  - The shared helper now observes a real `intro-entry` frame with an open gate and a moving hero before the speech, then verifies a closed gate before continuing in both configured viewports.
- `src/components/GameNotice.tsx`, `src/styles/game.css`
  - A blocked path preserves both world and projected screen points and renders the brief impossible-route mark at the clicked location.

## Verification

Fresh local gate after the final edits:

- `npm test`: 11 files, 120 tests passed.
- `npm run typecheck`: passed, including the E2E TypeScript project.
- `npm run lint`: passed.
- `npm run build`: passed; Vite production bundle built successfully.
- `git diff --check`: passed.

Per assignment, `npm run test:e2e` and screenshot regeneration were intentionally left to the root final-verification pass.

## Residual risk

- The entry animation changes a time-sensitive browser path, so the root Playwright run is still required to validate real-frame timing and the two viewport screenshots.
- No new assets or network dependencies were added; the gate reuses the accepted local sprite.

## Composite south-gate visual follow-up

The independent re-review found that `castle-base.png` already bakes the large wooden south door while the accepted `closed-south-gate` frame combines moving ironwork with static posts, flames, and flower pots. The first entry implementation moved or omitted the whole composite, leaving the baked door closed and making the decor float or vanish.

### RED evidence

Focused renderer tests were written before the repair and observed failing:

- The partially open renderer produced one translated full-composite draw instead of two fixed decor slices and one clipped moving-center slice.
- The fully open renderer produced no gate draws at all, so both static sides disappeared.
- No dark portal path or exact `1536,1748,128,224` lower mask existed over the baked center.

### GREEN implementation

- The exact closed state remains the original single source rectangle `768,768,256,256` at destination `1472,1744,256,256`.
- For every positive openness, the left source slice `0..72` and right slice `184..256` stay fixed at their original world coordinates.
- Only source `x=72,y=36,w=112,h=200` moves vertically by `320 * gateOpenness`, clipped to the accepted pointed arch.
- A two-tone aubergine portal mask covers the baked central leaf after the base and before actors, so Ksyusha remains visible in front of the passage.
- At openness `1`, the moving center is completely above the clip while the posts, flames, pots, and outer frame remain in place.
- At the entry completion boundary, the portal disappears and the original full composite is drawn exactly again before speech.
- The E2E start helper now captures native `entry-1440x900.png` and `entry-1280x720.png` evidence while `entryStage=entering` and `gateOpenness=1`; generation remains assigned to the root E2E pass.
- `docs/qa/fidelity-ledger.md` maps the new entry captures to this exact repair.

A separate-port manual smoke rendered `/tmp/entry-gate-smoke-1440x900-v2.png`; original-detail inspection confirmed a clear dark central passage, visible Ksyusha, fixed post flames and flowers, and no central wooden leaf. This temporary file was not added to the repository.

### Fresh verification

- `npm test`: 11 files, 122 tests passed.
- `npm run typecheck`: passed, including E2E TypeScript.
- `npm run lint`: passed.
- `npm run build`: passed.
- `git diff --check`: passed.
- Full E2E and committed QA PNG generation were intentionally left to the root final-verification pass.
