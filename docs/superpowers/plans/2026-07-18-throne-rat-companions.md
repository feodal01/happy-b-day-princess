# Крысы-компаньоны, Тронный вход и проход в Каминной — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Перенести два куста к входу в Тронный зал, добавить Капучинатора с Паштетом как двух минимально анимированных, кликабельных и не связанных с квестом крыс-компаньонов, а также освободить визуальный проход в Каминной точной raster-правкой кресла и collision-геометрии.

**Architecture:** Новый локальный PNG-атлас `5×2` и отдельный `CompanionId` не входят в `CharacterId`, поэтому пять хранителей, подарки и quest reducer остаются неизменными. `WORLD.companions` задаёт геометрию, чистый sampler выбирает idle/reaction frame, renderer рисует крыс как depth-sorted actors, а `App` хранит независимое локальное состояние карточки и запуска поглаживания. `GameCanvas` сохраняет приоритет `NPC → companion → gift → floor`, клавиатурные hotspots и Canvas-эффект сердечек. Каминная получает новый производный baked-фон и более точные collision-регионы без foreground-накладок.

**Tech Stack:** React 19, TypeScript, Canvas 2D, Vite, Vitest + Testing Library, Playwright, локальные PNG-ассеты и встроенный imagegen.

## Global Constraints

- Капучинатор: левая кушетка, anchor `(1408, 425)`, draw size `58×43`, белая шерсть, красные глаза, чуть приспущенные ушки.
- Паштет: правая кушетка, anchor `(1824, 425)`, draw size `64×48`, белая шерсть, красные глаза, ушки торчком.
- Капучинатор примерно на 10% меньше Паштета по каждой линейной размерности; оба смотрят к центру комнаты.
- Обе исходные строки атласа имеют один номинальный масштаб `64×48`; Капучинатор уменьшается ровно один раз только destination-размером renderer `58×43`, без встроенного padding или уменьшенного source-силуэта.
- Атлас крыс имеет размер `320×96`, ячейку `64×48`, две строки и пять кадров на крысу: `idle-0`, `idle-1`, `idle-2`, `idle-3`, `petted`.
- Idle длится `3200ms` по восемь тактов; Паштет сдвинут на `800ms`; при reduced motion используется неподвижный `idle-0`, а во время сердечек — `petted`.
- Bottom-center anchor, лапы, нижний контур тела и общий силуэт ушей не меняются между кадрами одной крысы.
- Западный куст переносится в `(1448, 726)`, восточный — в `(1752, 726)`; draw size остаётся `52×84`, проход `x=1490–1710` остаётся свободным.
- В Каминной `fireplace-low-table` становится `(2624,1394,184×160)`, а объединённый `fireplace-chairs-east` заменяется на `(2864,1216,160×184)` и `(2944,1224,192×272)`.
- Фиолетовое кресло переносится в baked-фоне с `(2280,1070,190×250)` на `(2344,958,190×250)`; исходные фоны не перезаписываются, foreground-накладки не используются.
- Raster-edit ограничен маской `(2240,896,352×480)`; вне неё `castle-base-polished.png` должен быть pixel-identical исходному `castle-base-cleaned.png`.
- Крысы не входят в `CharacterId`, не меняют quest reducer, пять подарков, свободный порядок или финал после пяти уникальных подарков.
- Клик по крысе не строит маршрут на кушетку; карточка открывается сразу.
- Исходная кнопка карточки — `Погладить`; после реакции — `Вернуться в замок`; `Escape` закрывает обе стадии.
- Сердечки розово-золотые; при `prefers-reduced-motion` используются неподвижные пиксельные сердечки без полёта.
- Основной pointer-поток остаётся на Canvas; скрытые hotspots предназначены для клавиатуры и не перехватывают мышь.
- Новые зависимости, удалённые изображения и сохранения не добавляются.

---

## File Structure

**Create:**

- `public/assets/companions/rat-companions.png` — прозрачный атлас `320×96`, десять кадров `64×48`.
- `public/assets/world/castle-base-polished.png` — производный baked-фон с перенесённым фиолетовым креслом и восстановленным старым местом.
- `src/content/companionContent.ts` — идентификаторы, имена и четыре утверждённых текста.
- `src/components/CompanionCard.tsx` — компактная доступная карточка двух стадий.

**Modify:**

- `public/assets/manifest.json` — регистрация `rat-companions` и переключение `castle-base` на производный фон.
- `src/game/assets.ts` — asset id и строгая проверка атласа.
- `src/game/assets.test.ts` — фон, размеры, сетка и десять frame ids.
- `src/game/world.ts` — геометрия Каминной, новые позиции кустов и `WORLD.companions`.
- `src/game/world.test.ts` — геометрия Каминной, кустов, крыс, кушеток и обоих свободных проходов.
- `src/game/renderModel.ts` — детерминированные sampler кадров и модель пиксельных сердечек.
- `src/game/renderModel.test.ts` — idle/reaction/reduced-motion sampling.
- `src/game/renderer.ts` — анимированные companion actors, hover plaque и сердечки.
- `src/components/GameCanvas.test.tsx` — depth-sort, точные source/destination draw calls и Canvas-взаимодействие.
- `src/components/GameCanvas.tsx` — hit-test, hover/focus, hotspots, interaction lock и burst token.
- `src/App.tsx` — независимое companion state и restart/Escape.
- `src/components/AppFlow.test.tsx` — карточка, фокус, Escape, restart и неизменный прогресс.
- `src/styles/game.css` — компактная деревянная карточка для двух viewport.
- `tests/e2e/birthday-quest.spec.ts` — реальные Canvas-клики, кусты, проход Каминной, карточка, анимация, сердечки и прогресс.
- `docs/qa/fidelity-ledger.md`, `docs/qa/throne-*.png`, `docs/qa/fireplace-*.png` и новые `docs/qa/companions-*.png` — обновлённый визуальный аудит.

---

### Task 1: Десятикадровый локальный атлас крыс и строгий asset contract

**Files:**

- Create: `public/assets/companions/rat-companions.png`
- Modify: `public/assets/manifest.json`
- Modify: `src/game/assets.ts`
- Test: `src/game/assets.test.ts`

**Interfaces:**

- Produces: `AssetId` со значением `'rat-companions'`.
- Produces: definition `rat-companions` с десятью уникальными кадрами, frame size `64×48`, anchor `{ x: 0.5, y: 1 }`.
- Consumers: Task 3 использует `assets.images['rat-companions']` и результат `sampleCompanionFrame(...)`.

- [ ] **Step 1: Написать RED-тест asset contract**

В `src/game/assets.test.ts` изменить ожидаемое число ассетов и добавить буквальную проверку:

```ts
expect(parsed.assets).toHaveLength(12)

const companions = parsed.assets.find(({ id }) => id === 'rat-companions')
const expectedCompanionAsset = {
  id: 'rat-companions',
  kind: 'sheet',
  src: '/assets/companions/rat-companions.png',
  width: 320,
  height: 96,
  columns: 5,
  rows: 2,
  frame: { width: 64, height: 48 },
  rowSemantics: ['kapuchinator', 'pashtet'],
  columnSemantics: ['idle-0', 'idle-1', 'idle-2', 'idle-3', 'petted'],
  frameIds: [
    ['kapuchinator-idle-0', 'kapuchinator-idle-1', 'kapuchinator-idle-2', 'kapuchinator-idle-3', 'kapuchinator-petted'],
    ['pashtet-idle-0', 'pashtet-idle-1', 'pashtet-idle-2', 'pashtet-idle-3', 'pashtet-petted'],
  ],
  anchor: { x: 0.5, y: 1, semantic: 'bottom-center' },
  drawSize: { width: 64, height: 48 },
  alpha: true,
  critical: true,
}
expect(companions).toMatchObject(expectedCompanionAsset)
expect(pngDimensions(resolve(process.cwd(), 'public/assets/companions/rat-companions.png'))).toEqual({
  width: 320,
  height: 96,
})
expect(new Set(companions?.frameIds.flat()).size).toBe(10)

const malformedRatGrid = {
  ...structuredClone(manifest),
  assets: [
    ...manifest.assets.filter(({ id }) => id !== 'rat-companions'),
    { ...expectedCompanionAsset, columns: 4 },
  ],
}
expect(() => validateAssetManifest(malformedRatGrid)).toThrow()
```

- [ ] **Step 2: Запустить тест и подтвердить RED**

Run:

```bash
npm test -- src/game/assets.test.ts
```

Expected: FAIL — ожидается `12`, получено `11`, и definition `rat-companions` отсутствует.

- [ ] **Step 3: Сгенерировать утверждённый pixel-art atlas через imagegen**

Использовать `imagegen` с двумя reference images: `docs/qa/throne-1440x900.png` для палитры/масштаба и `public/assets/characters/jessie.png` для уровня детализации. Точный prompt:

```text
Create one transparent pixel-art sprite sheet for a warm 1990s top-down fantasy RPG. Exact final canvas 320 by 96 pixels, a strict grid of five columns and two rows, ten equal 64 by 48 cells, no gutters, no background, nearest-neighbor hard pixel edges, no antialiasing.

Top row is Kapuchinator: a small white pet rat in a relaxed three-quarter top-down seated pose facing right toward the room center, ruby-red eyes, pale pink paws, nose and tail, ears slightly lowered. Draw him at the same nominal 64 by 48 source scale and with the same cell-filling proportions as Pashtet; do not make him smaller inside the source cell and do not add extra transparent padding. The game renderer will scale this entire row once to 58 by 43 pixels.

Bottom row is Pashtet: a white pet rat in a mirrored relaxed three-quarter top-down seated pose facing left toward the room center, ruby-red eyes, pale pink paws, nose and tail, ears standing upright. Draw him at the nominal 64 by 48 source scale. The final ten-percent size difference must come only from destination scaling in the game, never from a second size difference inside this atlas.

For each row the five columns are: idle-0 neutral pose; idle-1 almost imperceptible breathing; idle-2 blink plus tiny whisker motion; idle-3 tiny tail-tip or inner-ear-pixel motion without moving the outer ear silhouette; petted with a pleased expression and gently closed eyes. Across all five cells of one rat, keep bottom-center anchor, paws, lowest body pixels, body outline and outer ear silhouette at exactly the same pixel coordinates. Only change internal pixels and the named tiny detail. This alignment is critical: no horizontal or vertical jitter between frames.

Match the supplied castle game's warm burgundy, cream and muted-gold pixel aesthetic. Both rats must read clearly at native size. Do not include text, furniture, cushions, sparkles, hearts, extra animals, drop shadows outside the cell or duplicated body parts.
```

Сохранить итог строго как `public/assets/companions/rat-companions.png`. Проверить прозрачный фон и все десять кадров через `view_image` на native scale и увеличении с nearest-neighbor.

- [ ] **Step 4: Зарегистрировать asset и его validation contract**

В `src/game/assets.ts` добавить id в union и tuple:

```ts
export type AssetId =
  | 'castle-base'
  | 'castle-props'
  | 'rat-companions'
  | 'ksyusha'
  | 'lena'
  | 'fry'
  | 'jessie'
  | 'zhenya'
  | 'panda'
  | 'gifts'
  | 'star'
  | 'title-castle'

const ASSET_IDS = [
  'castle-base',
  'castle-props',
  'rat-companions',
  'ksyusha',
  'lena',
  'fry',
  'jessie',
  'zhenya',
  'panda',
  'gifts',
  'star',
  'title-castle',
] as const satisfies readonly AssetId[]
```

В `validateAnimationContract` добавить:

```ts
const companions = requireAsset(assets, 'rat-companions')
assert(companions.rows === 2 && companions.columns === 5, 'invalid rat companion grid')
assert(
  JSON.stringify(companions.frameIds) === JSON.stringify([
    ['kapuchinator-idle-0', 'kapuchinator-idle-1', 'kapuchinator-idle-2', 'kapuchinator-idle-3', 'kapuchinator-petted'],
    ['pashtet-idle-0', 'pashtet-idle-1', 'pashtet-idle-2', 'pashtet-idle-3', 'pashtet-petted'],
  ]),
  'invalid rat companion frames',
)
assert(
  companions.frame.width === 64 && companions.frame.height === 48,
  'invalid rat companion frame size',
)
```

В `public/assets/manifest.json` добавить:

```json
{
  "id": "rat-companions",
  "kind": "sheet",
  "src": "/assets/companions/rat-companions.png",
  "width": 320,
  "height": 96,
  "columns": 5,
  "rows": 2,
  "frame": { "width": 64, "height": 48 },
  "rowSemantics": ["kapuchinator", "pashtet"],
  "columnSemantics": ["idle-0", "idle-1", "idle-2", "idle-3", "petted"],
  "frameIds": [
    ["kapuchinator-idle-0", "kapuchinator-idle-1", "kapuchinator-idle-2", "kapuchinator-idle-3", "kapuchinator-petted"],
    ["pashtet-idle-0", "pashtet-idle-1", "pashtet-idle-2", "pashtet-idle-3", "pashtet-petted"]
  ],
  "anchor": { "x": 0.5, "y": 1, "semantic": "bottom-center" },
  "drawSize": { "width": 64, "height": 48 },
  "alpha": true,
  "critical": true
}
```

- [ ] **Step 5: Подтвердить GREEN и визуальный contract**

Run:

```bash
npm test -- src/game/assets.test.ts
npm run typecheck
git diff --check
```

Expected: asset tests PASS, TypeScript PASS, diff check без вывода.

- [ ] **Step 6: Commit**

```bash
git add public/assets/companions/rat-companions.png public/assets/manifest.json src/game/assets.ts src/game/assets.test.ts
git commit -m "feat: add royal rat companion sprites"
```

---

### Task 2: Baked-перенос кресла и точная проходимость Каминной

**Files:**

- Create: `public/assets/world/castle-base-polished.png`
- Modify: `public/assets/manifest.json`
- Modify: `src/game/world.ts`
- Test: `src/game/assets.test.ts`
- Test: `src/game/world.test.ts`
- Test: `tests/e2e/birthday-quest.spec.ts`

**Interfaces:**

- Сохраняет публичный `AssetId = 'castle-base'`, но переключает его `src` на новый локальный производный фон.
- Заменяет старые `fireplace-chair-west`, `fireplace-chairs-east` и `fireplace-low-table` на четыре literal collision-региона, совпадающие с raster-мебелью.
- Ограничивает raster-различия crop-маской `{ x: 2240, y: 896, width: 352, height: 480 }`; вне неё RGBA pixel diff равен нулю.
- Consumers: Task 5 проверяет новый фон и маршрут реальными Canvas-кликами на двух viewport.

- [ ] **Step 1: Написать RED-тест нового background contract**

В `src/game/assets.test.ts` заменить существующую проверку пути `castle-base-cleaned.png` на точный новый `castle-base` contract:

```ts
const castleBase = parsed.assets.find(({ id }) => id === 'castle-base')
expect(castleBase).toMatchObject({
  kind: 'image',
  src: '/assets/world/castle-base-polished.png',
  width: 3200,
  height: 2000,
  columns: 1,
  rows: 1,
  frame: { width: 3200, height: 2000 },
  frameIds: [['complete-castle-floor']],
  critical: true,
})
expect(pngDimensions(resolve(process.cwd(), 'public/assets/world/castle-base-polished.png'))).toEqual({
  width: 3200,
  height: 2000,
})
```

- [ ] **Step 2: Написать RED-регрессию collision-геометрии и маршрута**

В `src/game/world.test.ts` добавить:

```ts
it('matches the polished fireplace furniture and leaves the visible carpet corridor walkable', () => {
  expect(
    WORLD.collisionRegions
      .filter(({ id }) => [
        'fireplace-chair-west',
        'fireplace-chair-east-north',
        'fireplace-chair-east-south',
        'fireplace-low-table',
      ].includes(id))
      .map(({ id, footprint }) => ({ id, footprint })),
  ).toEqual([
    {
      id: 'fireplace-chair-west',
      footprint: { x: 2344, y: 958, width: 190, height: 250 },
    },
    {
      id: 'fireplace-chair-east-north',
      footprint: { x: 2864, y: 1216, width: 160, height: 184 },
    },
    {
      id: 'fireplace-chair-east-south',
      footprint: { x: 2944, y: 1224, width: 192, height: 272 },
    },
    {
      id: 'fireplace-low-table',
      footprint: { x: 2624, y: 1394, width: 184, height: 160 },
    },
  ])
  expect(WORLD.collisionRegions.some(({ id }) => id === 'fireplace-chairs-east')).toBe(false)

  expect(WORLD.grid.blocked.has('72,39'), 'old west-chair floor').toBe(false)
  expect(WORLD.grid.blocked.has('74,34'), 'moved west chair').toBe(true)
  for (const key of ['88,43', '88,44', '89,44', '90,44']) {
    expect(WORLD.grid.blocked.has(key), `visible fireplace carpet ${key}`).toBe(false)
  }

  const carpetRoute = findPath(WORLD.grid, { x: 87, y: 42 }, { x: 90, y: 44 })
  expect(carpetRoute).not.toBeNull()
  expect(carpetRoute?.length).toBeLessThanOrEqual(6)
  expect(carpetRoute).toContainEqual({ x: 88, y: 44 })
})
```

В `tests/e2e/birthday-quest.spec.ts` до изменения ассета добавить постоянный raster-preservation test:

```ts
test('changes the baked castle only inside the approved fireplace-chair crop', async ({ page }) => {
  await page.goto('/')
  const diff = await page.evaluate(async () => {
    const load = (src: string): Promise<HTMLImageElement> => new Promise((resolveImage, rejectImage) => {
      const image = new Image()
      image.onload = () => resolveImage(image)
      image.onerror = () => rejectImage(new Error(`Unable to load ${src}`))
      image.src = src
    })
    const [before, after] = await Promise.all([
      load('/assets/world/castle-base-cleaned.png'),
      load('/assets/world/castle-base-polished.png'),
    ])
    const canvas = document.createElement('canvas')
    canvas.width = 3200
    canvas.height = 2000
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (context === null) throw new Error('2D context unavailable')
    context.drawImage(before, 0, 0)
    const beforePixels = context.getImageData(0, 0, 3200, 2000).data
    context.clearRect(0, 0, 3200, 2000)
    context.drawImage(after, 0, 0)
    const afterPixels = context.getImageData(0, 0, 3200, 2000).data
    let inside = 0
    let outside = 0
    for (let offset = 0; offset < beforePixels.length; offset += 4) {
      if (
        beforePixels[offset] === afterPixels[offset] &&
        beforePixels[offset + 1] === afterPixels[offset + 1] &&
        beforePixels[offset + 2] === afterPixels[offset + 2] &&
        beforePixels[offset + 3] === afterPixels[offset + 3]
      ) continue
      const pixel = offset / 4
      const x = pixel % 3200
      const y = Math.floor(pixel / 3200)
      if (x >= 2240 && x < 2592 && y >= 896 && y < 1376) inside += 1
      else outside += 1
    }
    return { inside, outside }
  })

  expect(diff.outside).toBe(0)
  expect(diff.inside).toBeGreaterThan(0)
})
```

Заменить устаревший fireplace sample `'73,38'` в `blockedVisualSamples` на `'74,34'`; остальные комнаты и samples не менять.

- [ ] **Step 3: Запустить выбранные тесты и подтвердить RED**

```bash
npm test -- src/game/assets.test.ts src/game/world.test.ts
npx playwright test tests/e2e/birthday-quest.spec.ts --grep "approved fireplace-chair crop" --retries=0
```

Expected: unit FAIL — файла `castle-base-polished.png` ещё нет, manifest указывает на `castle-base-cleaned.png`, кресло и объединённые collision-регионы имеют старые границы, а клетки ковра заблокированы; Playwright FAIL — производный фон ещё не загружается.

- [ ] **Step 4: Создать производный baked-фон через изолированный crop edit**

Сначала открыть `public/assets/world/castle-base-cleaned.png` через `view_image` в original detail и отдельно проверить Каминную. Создать временный `./.tmp-bake-fireplace-region.mjs` в корне репозитория через `apply_patch`; расположение рядом с `package.json` позволяет Node разрешить уже установленный `@playwright/test`, dependency не добавляется. Скрипт поддерживает два режима:

```js
import { readFile, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const [mode, sourcePath, patchPath, outputPath] = process.argv.slice(2)
const sourceBytes = await readFile(sourcePath)
const patchBytes = mode === 'bake' ? await readFile(patchPath) : null
const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage()
  const pngBase64 = await page.evaluate(async ({ mode, source, patch }) => {
    const load = (base64) => new Promise((resolveImage, rejectImage) => {
      const image = new Image()
      image.onload = () => resolveImage(image)
      image.onerror = () => rejectImage(new Error('Unable to decode PNG'))
      image.src = `data:image/png;base64,${base64}`
    })
    const sourceImage = await load(source)
    const canvas = document.createElement('canvas')
    canvas.width = mode === 'extract' ? 352 : 3200
    canvas.height = mode === 'extract' ? 480 : 2000
    const context = canvas.getContext('2d')
    if (context === null) throw new Error('2D context unavailable')
    context.imageSmoothingEnabled = false
    if (mode === 'extract') {
      context.drawImage(sourceImage, 2240, 896, 352, 480, 0, 0, 352, 480)
    } else {
      if (patch === null) throw new Error('Patch PNG is required')
      const patchImage = await load(patch)
      context.drawImage(sourceImage, 0, 0)
      context.drawImage(patchImage, 0, 0, patchImage.width, patchImage.height, 2240, 896, 352, 480)
    }
    return canvas.toDataURL('image/png').split(',')[1]
  }, {
    mode,
    source: sourceBytes.toString('base64'),
    patch: patchBytes?.toString('base64') ?? null,
  })
  await writeFile(outputPath, Buffer.from(pngBase64, 'base64'))
} finally {
  await browser.close()
}
```

Извлечь только утверждённую маску:

```bash
node ./.tmp-bake-fireplace-region.mjs extract \
  public/assets/world/castle-base-cleaned.png \
  unused \
  /tmp/fireplace-chair-source.png
```

Открыть crop через `view_image`, затем вызвать imagegen как edit с единственным referenced image `/tmp/fireplace-chair-source.png` и точным prompt в локальных координатах crop:

```text
Edit only this 352 by 480 pixel crop from a warm 1990s top-down fantasy RPG castle. Preserve the crop dimensions, palette, lighting, perspective and crisp nearest-neighbor pixel edges. Do not add overlays, thresholds, rugs, characters, plants, labels or new furniture.

Remove the purple-and-gold armchair whose current crop-relative visible bounding box is approximately x=40..230, y=174..424. Reconstruct the exposed stone floor, wall trim and decorative pixels seamlessly, with no rectangular patch edge or blur.

Place the same armchair at crop-relative x=104..294, y=62..312, exactly 64 pixels right and 112 pixels upward. Preserve its original 190 by 250 pixel scale, top-down perspective, purple upholstery, muted-gold frame and lighting direction. The nearby west doorway must look visually open.

Do not move, resize, repaint or cover the fireplace edge or any other pixels except what is required to erase and relocate this one chair. Return exactly one 352 by 480 transparent-or-opaque PNG crop with no border.
```

Сохранить imagegen-результат как `/tmp/fireplace-chair-edited.png`, проверить его через `view_image`, затем lossless-впечатать crop в точную копию исходника:

```bash
node ./.tmp-bake-fireplace-region.mjs bake \
  public/assets/world/castle-base-cleaned.png \
  /tmp/fireplace-chair-edited.png \
  public/assets/world/castle-base-polished.png
```

Не изменять `castle-base.png` и `castle-base-cleaned.png`. Проверить `castle-base-polished.png` через `view_image` в original detail:

- размер ровно `3200×2000`;
- старое место восстановлено без шва;
- кресло находится в новых границах и не перекрывает дверной просвет;
- остальная карта не получила новых объектов или видимых прямоугольных патчей.

После успешного bake удалить `./.tmp-bake-fireplace-region.mjs` через `apply_patch`; временный helper не входит в commit.

- [ ] **Step 5: Переключить manifest и заменить collision-регионы**

В `public/assets/manifest.json` изменить только путь `castle-base`:

```json
"src": "/assets/world/castle-base-polished.png"
```

В `src/game/world.ts` заменить соответствующие literals на:

```ts
{ id: 'fireplace-chair-west', roomId: 'fireplace-room', footprint: { x: 2344, y: 958, width: 190, height: 250 } },
{ id: 'fireplace-clock', roomId: 'fireplace-room', footprint: { x: 2980, y: 840, width: 150, height: 390 } },
{ id: 'fireplace-chair-east-north', roomId: 'fireplace-room', footprint: { x: 2864, y: 1216, width: 160, height: 184 } },
{ id: 'fireplace-chair-east-south', roomId: 'fireplace-room', footprint: { x: 2944, y: 1224, width: 192, height: 272 } },
{ id: 'fireplace-low-table', roomId: 'fireplace-room', footprint: { x: 2624, y: 1394, width: 184, height: 160 } },
```

Не добавлять `WorldObject`, foreground-спрайт или отдельный collider для ковра.

- [ ] **Step 6: Подтвердить GREEN и отсутствие raster-регрессий**

```bash
npm test -- src/game/assets.test.ts src/game/world.test.ts
npm run typecheck
npm run lint
npx playwright test tests/e2e/birthday-quest.spec.ts --grep "approved fireplace-chair crop" --retries=0
git diff --check
```

Expected: выбранные unit и Playwright tests PASS, включая `outside = 0` и `inside > 0`; TypeScript/lint PASS; diff check без вывода. Через `view_image` повторно сравнить полный новый фон с `castle-base-cleaned.png` и подтвердить, что смысловое изменение ограничено одним креслом и восстановленным старым местом.

- [ ] **Step 7: Commit**

```bash
git add public/assets/world/castle-base-polished.png public/assets/manifest.json src/game/assets.test.ts src/game/world.ts src/game/world.test.ts tests/e2e/birthday-quest.spec.ts
git commit -m "fix: open the fireplace carpet passage"
```

---

### Task 3: Геометрия кустов, companion registry и анимированный рендер

**Files:**

- Create: `src/content/companionContent.ts`
- Modify: `src/game/world.ts`
- Modify: `src/game/renderModel.ts`
- Modify: `src/game/renderer.ts`
- Test: `src/game/world.test.ts`
- Test: `src/game/renderModel.test.ts`
- Test: `src/components/GameCanvas.test.tsx`

**Interfaces:**

- Produces: `COMPANION_IDS`, `CompanionId`, `COMPANION_CONTENT`.
- Produces: `WORLD.companions: Readonly<Record<CompanionId, CompanionDefinition>>`.
- `CompanionDefinition`: `{ companionId, roomId, position, drawSize, hitBox }`; animation frame не хранится в world geometry.
- Produces: `sampleCompanionFrame(elapsedMs, id, reacting, reducedMotion)`.
- Consumers: Task 4 использует те же ids для hit-test, hotspots, карточки, реакции `petted` и сердечек.

- [ ] **Step 1: Написать RED-тесты content и world geometry**

Добавить в `src/game/world.test.ts`:

```ts
it('moves both small plants directly beside the open throne passage', () => {
  const plants = WORLD.objects.filter(({ id }) => id.startsWith('hall-throne-plant'))
  expect(plants.map(({ worldPosition, footprint }) => ({ worldPosition, footprint }))).toEqual([
    {
      worldPosition: { x: 1448, y: 726 },
      footprint: { x: 1422, y: 642, width: 52, height: 84 },
    },
    {
      worldPosition: { x: 1752, y: 726 },
      footprint: { x: 1726, y: 642, width: 52, height: 84 },
    },
  ])
  expect(findPath(WORLD.grid, { x: 50, y: 26 }, { x: 50, y: 18 })).not.toBeNull()
  for (const x of [47, 48, 49, 50, 51, 52]) {
    expect(WORLD.grid.blocked.has(`${x},21`), `throne passage ${x},21`).toBe(false)
  }
})

it('seats two non-quest companions inside the existing throne benches', () => {
  expect(WORLD.companions).toEqual({
    kapuchinator: {
      companionId: 'kapuchinator',
      roomId: 'throne-room',
      position: { x: 1408, y: 425 },
      drawSize: { width: 58, height: 43 },
      hitBox: { x: 1379, y: 382, width: 58, height: 43 },
    },
    pashtet: {
      companionId: 'pashtet',
      roomId: 'throne-room',
      position: { x: 1824, y: 425 },
      drawSize: { width: 64, height: 48 },
      hitBox: { x: 1792, y: 377, width: 64, height: 48 },
    },
  })
  expect(WORLD.companions.kapuchinator.drawSize.width / WORLD.companions.pashtet.drawSize.width)
    .toBeCloseTo(0.9, 1)
  expect(WORLD.companions.kapuchinator.drawSize.height / WORLD.companions.pashtet.drawSize.height)
    .toBeCloseTo(0.9, 1)
  for (const [companionId, benchId] of [
    ['kapuchinator', 'throne-bench-west'],
    ['pashtet', 'throne-bench-east'],
  ] as const) {
    const bench = WORLD.collisionRegions.find(({ id }) => id === benchId)
    if (bench === undefined) throw new Error(`Missing ${benchId}`)
    const anchor = WORLD.companions[companionId].position
    expect(anchor.x).toBeGreaterThanOrEqual(bench.footprint.x)
    expect(anchor.x).toBeLessThanOrEqual(bench.footprint.x + bench.footprint.width)
    expect(anchor.y).toBeGreaterThanOrEqual(bench.footprint.y)
    expect(anchor.y).toBeLessThanOrEqual(bench.footprint.y + bench.footprint.height)
  }
  expect(WORLD.collisionRegions.some(({ id }) => id.includes('kapuchinator') || id.includes('pashtet'))).toBe(false)
})
```

В `src/game/renderModel.test.ts` добавить rat actors в ожидаемый depth-sort:

```ts
expect(buildRenderList([
  { id: 'castle-base', layer: 'background', bottomY: 0 },
  { id: 'companion-kapuchinator', layer: 'actor', bottomY: 425 },
  { id: 'zhenya', layer: 'actor', bottomY: 430 },
  { id: 'companion-pashtet', layer: 'actor', bottomY: 425 },
])).toEqual(['castle-base', 'companion-kapuchinator', 'companion-pashtet', 'zhenya'])
```

И точный animation contract:

```ts
it('samples slow offset rat idles, petted reactions and reduced motion without changing anchors', () => {
  expect([0, 400, 800, 1200, 1600, 2000, 2400, 2800, 3200].map((time) =>
    sampleCompanionFrame(time, 'kapuchinator', false, false).frameId,
  )).toEqual([
    'kapuchinator-idle-0',
    'kapuchinator-idle-0',
    'kapuchinator-idle-1',
    'kapuchinator-idle-0',
    'kapuchinator-idle-2',
    'kapuchinator-idle-0',
    'kapuchinator-idle-3',
    'kapuchinator-idle-0',
    'kapuchinator-idle-0',
  ])
  expect(sampleCompanionFrame(0, 'pashtet', false, false).frameId).toBe('pashtet-idle-1')
  expect(sampleCompanionFrame(0, 'kapuchinator', true, false).frameId).toBe('kapuchinator-petted')
  expect(sampleCompanionFrame(1600, 'pashtet', false, true).frameId).toBe('pashtet-idle-0')
  expect(sampleCompanionFrame(1600, 'pashtet', true, true).frameId).toBe('pashtet-petted')
})
```

- [ ] **Step 2: Запустить тесты и подтвердить RED**

```bash
npm test -- src/game/world.test.ts src/game/renderModel.test.ts
```

Expected: FAIL — старые plant coordinates, отсутствующий `WORLD.companions` и отсутствующий `sampleCompanionFrame`.

- [ ] **Step 3: Добавить изолированный companion content**

Создать `src/content/companionContent.ts`:

```ts
export const COMPANION_IDS = ['kapuchinator', 'pashtet'] as const
export type CompanionId = (typeof COMPANION_IDS)[number]

export interface CompanionContent {
  name: string
  inspectLabel: string
  initialText: string
  pettedText: string
}

export const COMPANION_CONTENT: Readonly<Record<CompanionId, CompanionContent>> = {
  kapuchinator: {
    name: 'Капучинатор',
    inspectLabel: 'Погладить Капучинатора',
    initialText: 'Капучинатор сонно шевелит усами и доверчиво подставляет макушку.',
    pettedText: 'Капучинатор довольно прикрывает глазки.',
  },
  pashtet: {
    name: 'Паштет',
    inspectLabel: 'Погладить Паштета',
    initialText: 'Паштет важно расправляет ушки и ждёт королевских почёсываний.',
    pettedText: 'Паштет довольно попискивает и шевелит ушками.',
  },
}
```

- [ ] **Step 4: Реализовать новые plant anchors и `WORLD.companions`**

В `src/game/world.ts` добавить:

```ts
import type { CompanionId } from '../content/companionContent'

export interface CompanionDefinition {
  companionId: CompanionId
  roomId: 'throne-room'
  position: Vec2
  drawSize: Size
  hitBox: Rect
}

const COMPANIONS = {
  kapuchinator: {
    companionId: 'kapuchinator',
    roomId: 'throne-room',
    position: { x: 1408, y: 425 },
    drawSize: { width: 58, height: 43 },
    hitBox: { x: 1379, y: 382, width: 58, height: 43 },
  },
  pashtet: {
    companionId: 'pashtet',
    roomId: 'throne-room',
    position: { x: 1824, y: 425 },
    drawSize: { width: 64, height: 48 },
    hitBox: { x: 1792, y: 377, width: 64, height: 48 },
  },
} as const satisfies Readonly<Record<CompanionId, CompanionDefinition>>
```

Изменить plant anchors:

```ts
const THRONE_PLANTS = [
  thronePlantObject('hall-throne-plant-west', { x: 1448, y: 726 }),
  thronePlantObject('hall-throne-plant-east', { x: 1752, y: 726 }),
] as const satisfies readonly WorldObject[]
```

Добавить `companions` в `WorldDefinition` и `WORLD`:

```ts
companions: Readonly<Record<CompanionId, CompanionDefinition>>
```

```ts
companions: COMPANIONS,
```

- [ ] **Step 5: Реализовать детерминированный frame sampler**

В `src/game/renderModel.ts` расширить `FrameSample.assetId` значением `'rat-companions'` и добавить:

```ts
import type { CompanionId } from '../content/companionContent'

const COMPANION_IDLE_SEQUENCE = [
  'idle-0',
  'idle-0',
  'idle-1',
  'idle-0',
  'idle-2',
  'idle-0',
  'idle-3',
  'idle-0',
] as const

export const sampleCompanionFrame = (
  elapsedMs: number,
  id: CompanionId,
  reacting: boolean,
  reducedMotion: boolean,
): FrameSample => {
  if (reacting) return { assetId: 'rat-companions', frameId: `${id}-petted` }
  if (reducedMotion) return { assetId: 'rat-companions', frameId: `${id}-idle-0` }
  const phaseOffsetMs = id === 'pashtet' ? 800 : 0
  const index = Math.floor(positiveModulo(elapsedMs + phaseOffsetMs, 3200) / 400)
  return {
    assetId: 'rat-companions',
    frameId: `${id}-${COMPANION_IDLE_SEQUENCE[index]}`,
  }
}
```

- [ ] **Step 6: Нарисовать обеих крыс как анимированные actor-команды**

В `src/game/renderer.ts` добавить actor items:

```ts
...COMPANION_IDS.map((id) => ({
  id: `companion-${id}`,
  layer: 'actor' as const,
  bottomY: WORLD.companions[id].position.y,
})),
```

И обработку команды до подарков:

```ts
if (command.id.startsWith('companion-')) {
  const id = command.id.slice('companion-'.length) as CompanionId
  const companion = WORLD.companions[id]
  const frame = sampleCompanionFrame(runtime.elapsedMs, id, false, false)
  drawSprite(context, assets, {
    ...frame,
    position: companion.position,
    drawSize: companion.drawSize,
    glow: command.glow,
  })
  continue
}
```

Импортировать `COMPANION_IDS`/`CompanionId` и `sampleCompanionFrame`. В `src/components/GameCanvas.test.tsx` при `runtime.elapsedMs = 0` подтвердить два `drawImage` с source rects `{x:0,y:0,w:64,h:48}` и `{x:64,y:48,w:64,h:48}`, destinations `(1379,382,58,43)` и `(1792,377,64,48)`. Повторить renderer при `elapsedMs = 800`, `1600` и `2400` и проверить, что для каждой крысы меняется source rect, но множество destination rect остаётся буквально `{1379,382,58,43}` и `{1792,377,64,48}` — это регрессия против визуального прыжка.

- [ ] **Step 7: Подтвердить GREEN**

```bash
npm test -- src/game/world.test.ts src/game/renderModel.test.ts src/components/GameCanvas.test.tsx
npm run typecheck
npm run lint
git diff --check
```

Expected: все выбранные tests PASS, TypeScript/lint PASS, diff check без вывода.

- [ ] **Step 8: Commit**

```bash
git add src/content/companionContent.ts src/game/world.ts src/game/world.test.ts src/game/renderModel.ts src/game/renderModel.test.ts src/game/renderer.ts src/components/GameCanvas.test.tsx
git commit -m "feat: seat rat companions in throne room"
```

---

### Task 4: Canvas-взаимодействие, реакция `petted`, карточка и пиксельные сердечки

**Files:**

- Create: `src/components/CompanionCard.tsx`
- Modify: `src/game/renderModel.ts`
- Modify: `src/game/renderModel.test.ts`
- Modify: `src/game/renderer.ts`
- Modify: `src/components/GameCanvas.tsx`
- Modify: `src/components/GameCanvas.test.tsx`
- Modify: `src/App.tsx`
- Modify: `src/components/AppFlow.test.tsx`
- Modify: `src/styles/game.css`

**Interfaces:**

- Produces: `CompanionHeartBurst = { companionId: CompanionId; token: number }`.
- Produces: `CompanionFocusRequest = { companionId: CompanionId; token: number }`.
- Adds to `GameSurfaceProps`: `onCompanionClicked`, `interactionLocked`, `companionHeartBurst`, `companionFocusRequest`.
- Produces: `sampleCompanionHearts(progress, reducedMotion)` and `CompanionHeartParticle`.
- `CompanionCard` consumes `{ companionId, stage, onPet, onClose }`.
- Task 5 E2E relies on Canvas diagnostics `data-hovered-companion`, `data-companion-heart` and `data-companion-frames`.

- [ ] **Step 1: Написать RED-тесты Canvas hit priority и hotspots**

В `src/components/GameCanvas.test.tsx` добавить:

```ts
const callbacks = {
  onIntroEntryFinished: vi.fn(),
  onIntroFinished: vi.fn(),
  onCharacterReached: vi.fn(),
  onGiftClicked: vi.fn(),
  onRevealFinished: vi.fn(),
  onGateClicked: vi.fn(),
  onPathBlocked: vi.fn(),
  onCompanionClicked: vi.fn(),
}

const propsFor = (state: QuestState): GameSurfaceProps => ({
  state,
  assets,
  ...callbacks,
  interactionLocked: false,
  companionHeartBurst: null,
  companionFocusRequest: null,
})
```

Затем добавить тесты:

```ts
it('opens a companion immediately through the real Canvas hit-test without requesting movement', () => {
  const fake = fakeRuntime(snapshot({
    camera: { x: 0, y: 0 },
    viewport: { x: 3200, y: 2000 },
  }))
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    width: 3200,
    height: 2000,
    top: 0,
    right: 3200,
    bottom: 2000,
    left: 0,
    toJSON: () => ({}),
  })
  render(
    <GameCanvas
      {...propsFor(stateFor({ phase: 'explore' }))}
      runtimeFactory={() => fake.runtime}
    />,
  )
  const canvas = screen.getByRole('img', { name: 'Сказочный замок' })

  fireEvent.click(canvas, { clientX: WORLD.companions.kapuchinator.position.x, clientY: WORLD.companions.kapuchinator.position.y })

  expect(callbacks.onCompanionClicked).toHaveBeenCalledWith('kapuchinator')
  expect(fake.runtime.requestFloorTarget).not.toHaveBeenCalled()
  expect(fake.runtime.requestCharacterInteraction).not.toHaveBeenCalled()
})

it('exposes two keyboard-only companion hotspots and locks them with the world', () => {
  const fake = fakeRuntime()
  const view = render(
    <GameCanvas
      {...propsFor(stateFor({ phase: 'explore' }))}
      runtimeFactory={() => fake.runtime}
    />,
  )
  expect(screen.getByRole('button', { name: 'Погладить Капучинатора' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Погладить Паштета' })).toBeVisible()

  view.rerender(
    <GameCanvas
      {...propsFor(stateFor({ phase: 'explore' }))}
      runtimeFactory={() => fake.runtime}
      interactionLocked
    />,
  )
  expect(screen.queryByRole('button', { name: 'Погладить Капучинатора' })).not.toBeInTheDocument()
  expect(fake.runtime.setMovementLocked).toHaveBeenLastCalledWith(true)
})

it('focuses the remounted companion hotspot after an explicit close request', () => {
  const fake = fakeRuntime()
  const view = render(
    <GameCanvas
      {...propsFor(stateFor({ phase: 'explore' }))}
      runtimeFactory={() => fake.runtime}
      interactionLocked
    />,
  )
  expect(screen.queryByRole('button', { name: 'Погладить Капучинатора' })).not.toBeInTheDocument()

  view.rerender(
    <GameCanvas
      {...propsFor(stateFor({ phase: 'explore' }))}
      runtimeFactory={() => fake.runtime}
      interactionLocked={false}
      companionFocusRequest={{ companionId: 'kapuchinator', token: 1 }}
    />,
  )
  expect(screen.getByRole('button', { name: 'Погладить Капучинатора' })).toHaveFocus()
})

it('draws the approved hover names for both companion targets', () => {
  const runtime = createGameRuntime({ viewport: { x: 1280, y: 720 } })
  const first = recordingCanvasContext()
  renderGameFrame(first.context, assets, runtime.snapshot(), stateFor({ phase: 'explore' }), {
    hoveredCharacterId: null,
    hoveredCompanionId: 'kapuchinator',
    companionHeartEffect: null,
    devicePixelRatio: 1,
  })
  expect(first.context.fillText).toHaveBeenCalledWith('Капучинатор', 1408, expect.any(Number))

  const second = recordingCanvasContext()
  renderGameFrame(second.context, assets, runtime.snapshot(), stateFor({ phase: 'explore' }), {
    hoveredCharacterId: null,
    hoveredCompanionId: 'pashtet',
    companionHeartEffect: null,
    devicePixelRatio: 1,
  })
  expect(second.context.fillText).toHaveBeenCalledWith('Паштет', 1824, expect.any(Number))
})

it('renders a petted rat during its heart effect and freezes both idles for reduced motion', () => {
  const runtime = createGameRuntime({ viewport: { x: 1280, y: 720 } })
  const petted = recordingCanvasContext()
  renderGameFrame(petted.context, assets, runtime.snapshot(), stateFor({ phase: 'explore' }), {
    hoveredCharacterId: null,
    companionHeartEffect: { companionId: 'kapuchinator', progress: 0.25, reducedMotion: false },
    reducedMotion: false,
    devicePixelRatio: 1,
  })
  expect(petted.drawImage.mock.calls).toContainEqual([
    assets.images['rat-companions'],
    256, 0, 64, 48,
    1379, 382, 58, 43,
  ])

  const reduced = recordingCanvasContext()
  renderGameFrame(reduced.context, assets, runtime.snapshot(), stateFor({ phase: 'explore' }), {
    hoveredCharacterId: null,
    companionHeartEffect: null,
    reducedMotion: true,
    devicePixelRatio: 1,
  })
  const reducedCalls = reduced.drawImage.mock.calls.filter(([image]) => image === assets.images['rat-companions'])
  expect(reducedCalls).toEqual([
    [assets.images['rat-companions'], 0, 0, 64, 48, 1379, 382, 58, 43],
    [assets.images['rat-companions'], 0, 48, 64, 48, 1792, 377, 64, 48],
  ])
})

it('consumes each unchanged heart token once instead of restarting the burst forever', () => {
  const raf = installRafHarness()
  const fake = fakeRuntime(snapshot({ elapsedMs: 0 }))
  render(
    <GameCanvas
      {...propsFor(stateFor({ phase: 'explore' }))}
      companionHeartBurst={{ companionId: 'kapuchinator', token: 1 }}
      runtimeFactory={() => fake.runtime}
      reducedMotion={false}
    />,
  )

  raf.flush(0)
  const canvas = screen.getByRole('img', { name: 'Сказочный замок' })
  expect(canvas).toHaveAttribute('data-companion-heart', 'kapuchinator')

  fake.setSnapshot(snapshot({ elapsedMs: 1300 }))
  raf.flush(16)
  expect(canvas).toHaveAttribute('data-companion-heart', '')

  fake.setSnapshot(snapshot({ elapsedMs: 1316 }))
  raf.flush(32)
  expect(canvas).toHaveAttribute('data-companion-heart', '')
  expect(canvas).not.toHaveAttribute('data-companion-frames', /kapuchinator-petted/)
})
```

- [ ] **Step 2: Написать RED-тесты модели сердечек**

В `src/game/renderModel.test.ts`:

```ts
it('raises and fades seven normal companion hearts', () => {
  const start = sampleCompanionHearts(0, false)
  const middle = sampleCompanionHearts(0.5, false)
  expect(start).toHaveLength(7)
  expect(middle).toHaveLength(7)
  expect(middle[0].y).toBeLessThan(start[0].y)
  expect(middle[0].alpha).toBeLessThan(start[0].alpha)
  expect(sampleCompanionHearts(1, false)).toEqual([])
})

it('keeps reduced-motion hearts in a fixed constellation', () => {
  const first = sampleCompanionHearts(0.1, true)
  const later = sampleCompanionHearts(0.8, true)
  expect(later.map(({ x, y }) => ({ x, y }))).toEqual(first.map(({ x, y }) => ({ x, y })))
  expect(first.every(({ alpha }) => alpha === 1)).toBe(true)
})
```

- [ ] **Step 3: Написать RED-тест App flow**

Дополнить fake `TestGameSurface`: деструктурировать `onCompanionClicked`/`interactionLocked`, а кнопки крыс рендерить только в `explore|completed` и только при `!interactionLocked`, как это делает реальный Canvas:

```tsx
{(state.phase === 'explore' || state.phase === 'completed') && !interactionLocked ? (
  <>
    <button type="button" onClick={() => onCompanionClicked('kapuchinator')}>
      Погладить Капучинатора
    </button>
    <button type="button" onClick={() => onCompanionClicked('pashtet')}>
      Погладить Паштета
    </button>
  </>
) : null}
```

Затем добавить в `src/components/AppFlow.test.tsx`:

```ts
it('pets both companions repeatedly without touching quest progress', async () => {
  const user = userEvent.setup()
  render(<App GameSurface={TestGameSurface} loadAssets={immediatelyLoaded} />)
  await startAndFinishIntro(user)

  const kapuchinatorTrigger = screen.getByRole('button', { name: 'Погладить Капучинатора' })
  kapuchinatorTrigger.focus()
  await user.click(kapuchinatorTrigger)
  const kapuchinator = screen.getByRole('dialog', { name: 'Капучинатор' })
  expect(kapuchinator).toHaveTextContent('Капучинатор сонно шевелит усами и доверчиво подставляет макушку.')
  expect(kapuchinator).toHaveAttribute('aria-modal', 'true')
  expect(document.querySelector('.game-world-layer')).toHaveAttribute('inert')
  expect(screen.getByText('Раскрыто тайн: 0 из 5')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Погладить' })).toHaveFocus()
  fireEvent.keyDown(screen.getByRole('button', { name: 'Погладить' }), { key: 'Tab' })
  expect(screen.getByRole('button', { name: 'Погладить' })).toHaveFocus()

  await user.click(screen.getByRole('button', { name: 'Погладить' }))
  expect(kapuchinator).toHaveTextContent('Капучинатор довольно прикрывает глазки.')
  expect(renderedSurfaces.at(-1)?.companionHeartBurst).toMatchObject({ companionId: 'kapuchinator' })
  await user.click(screen.getByRole('button', { name: 'Вернуться в замок' }))
  expect(renderedSurfaces.at(-1)?.companionFocusRequest).toMatchObject({ companionId: 'kapuchinator' })

  await user.click(screen.getByRole('button', { name: 'Погладить Капучинатора' }))
  expect(screen.getByRole('dialog', { name: 'Капучинатор' })).toHaveTextContent(
    'Капучинатор сонно шевелит усами и доверчиво подставляет макушку.',
  )
  fireEvent.keyDown(document, { key: 'Escape' })

  await user.click(screen.getByRole('button', { name: 'Погладить Паштета' }))
  const pashtet = screen.getByRole('dialog', { name: 'Паштет' })
  expect(pashtet).toHaveTextContent(
    'Паштет важно расправляет ушки и ждёт королевских почёсываний.',
  )
  await user.click(screen.getByRole('button', { name: 'Погладить' }))
  expect(pashtet).toHaveTextContent('Паштет довольно попискивает и шевелит ушками.')
  await user.click(screen.getByRole('button', { name: 'Вернуться в замок' }))
  expect(screen.queryByRole('dialog', { name: 'Паштет' })).not.toBeInTheDocument()
  expect(screen.getByText('Раскрыто тайн: 0 из 5')).toBeVisible()
})

it('closes an open companion card through Escape and clears it on restart', async () => {
  const user = userEvent.setup()
  render(<App GameSurface={TestGameSurface} loadAssets={immediatelyLoaded} />)
  await startAndFinishIntro(user)
  await user.click(screen.getByRole('button', { name: 'Погладить Паштета' }))
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('dialog', { name: 'Паштет' })).not.toBeInTheDocument()
  expect(renderedSurfaces.at(-1)?.companionFocusRequest).toMatchObject({ companionId: 'pashtet' })

  await user.click(screen.getByRole('button', { name: 'Погладить Капучинатора' }))
  await user.click(screen.getByRole('button', { name: 'Погладить' }))
  await user.click(screen.getByRole('button', { name: 'Вернуться в замок' }))
  await completeAllReveals(user)
  await user.click(screen.getByRole('button', { name: 'Начать сказку заново' }))
  expect(screen.queryByRole('dialog', { name: 'Капучинатор' })).not.toBeInTheDocument()
  expect(await screen.findByRole('heading', { name: TITLE })).toBeVisible()
  await startAndFinishIntro(user)
  expect(renderedSurfaces.at(-1)?.companionHeartBurst).toBeNull()
})
```

- [ ] **Step 4: Запустить выбранные тесты и подтвердить RED**

```bash
npm test -- src/components/GameCanvas.test.tsx src/game/renderModel.test.ts src/components/AppFlow.test.tsx
```

Expected: FAIL — новые callbacks/types/component/sampler отсутствуют.

- [ ] **Step 5: Реализовать детерминированную модель сердечек**

В `src/game/renderModel.ts`:

```ts
export interface CompanionHeartParticle {
  x: number
  y: number
  color: '#df8fad' | '#f3ce78'
  alpha: number
  scale: number
}

const HEART_OFFSETS = [-30, -18, -8, 0, 10, 20, 32] as const

export const sampleCompanionHearts = (
  rawProgress: number,
  reducedMotion: boolean,
): readonly CompanionHeartParticle[] => {
  const progress = Math.max(0, Math.min(1, rawProgress))
  if (progress >= 1) return []
  return HEART_OFFSETS.map((x, index) => ({
    x,
    y: reducedMotion ? -52 - (index % 3) * 10 : -34 - (index % 3) * 8 - progress * (48 + index * 2),
    color: index % 2 === 0 ? '#df8fad' : '#f3ce78',
    alpha: reducedMotion ? 1 : 1 - progress,
    scale: index % 3 === 0 ? 1.2 : 1,
  }))
}
```

В `src/game/renderer.ts` добавить точную пиксельную форму и отрисовку относительно выбранной крысы:

```ts
export interface CompanionHeartEffect {
  companionId: CompanionId
  progress: number
  reducedMotion: boolean
}

const HEART_PIXELS = [
  [0, 0], [1, -1], [2, -1], [3, 0], [4, -1], [5, -1], [6, 0],
  [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1],
  [1, 2], [2, 2], [3, 2], [4, 2], [5, 2],
  [2, 3], [3, 3], [4, 3],
  [3, 4],
] as const

const drawPixelHeart = (
  context: CanvasRenderingContext2D,
  center: Vec2,
  color: string,
  alpha: number,
  scale: number,
): void => {
  const pixel = 2 * scale
  context.save()
  context.globalAlpha = alpha
  context.fillStyle = color
  for (const [x, y] of HEART_PIXELS) {
    context.fillRect(center.x + (x - 3) * pixel, center.y + (y - 1) * pixel, pixel, pixel)
  }
  context.restore()
}

const drawCompanionHearts = (
  context: CanvasRenderingContext2D,
  effect: CompanionHeartEffect | null,
): void => {
  if (effect === null) return
  const anchor = WORLD.companions[effect.companionId].position
  for (const particle of sampleCompanionHearts(effect.progress, effect.reducedMotion)) {
    drawPixelHeart(
      context,
      { x: anchor.x + particle.x, y: anchor.y + particle.y },
      particle.color,
      particle.alpha,
      particle.scale,
    )
  }
}
```

Вызвать `drawCompanionHearts` после actor loop и до reveal effects. Normal duration — `1200ms`, reduced-motion duration — `900ms`.

- [ ] **Step 6: Реализовать Canvas hit-test, hover/focus и burst token**

Добавить в `GameSurfaceProps`:

```ts
export interface CompanionHeartBurst {
  companionId: CompanionId
  token: number
}

export interface CompanionFocusRequest {
  companionId: CompanionId
  token: number
}

onCompanionClicked: (companionId: CompanionId) => void
interactionLocked: boolean
companionHeartBurst: CompanionHeartBurst | null
companionFocusRequest: CompanionFocusRequest | null
```

Расширить renderer options без смешивания ids:

```ts
export interface RenderGameFrameOptions {
  hoveredCharacterId: CharacterId | null
  hoveredCompanionId?: CompanionId | null
  companionHeartEffect?: CompanionHeartEffect | null
  reducedMotion?: boolean
  devicePixelRatio?: number
}
```

В `renderGameFrame` назвать пятый параметр `options`, использовать defaults и заменить companion map на вариант с hover:

```ts
const {
  hoveredCharacterId,
  hoveredCompanionId = null,
  companionHeartEffect = null,
  reducedMotion = false,
  devicePixelRatio = globalThis.devicePixelRatio || 1,
} = options

const companionRenderItems = COMPANION_IDS.map((id) => ({
  id: `companion-${id}`,
  layer: 'actor' as const,
  bottomY: WORLD.companions[id].position.y,
  hovered: id === hoveredCompanionId,
}))
```

Развернуть `...companionRenderItems` в существующий `renderItems` между `WORLD.objects` и `CHARACTER_IDS`; остальные элементы списка не менять.

Добавить hit-test:

```ts
const companionAtPoint = (point: Vec2): CompanionId | null => {
  for (const id of COMPANION_IDS) {
    const { hitBox } = WORLD.companions[id]
    if (
      point.x >= hitBox.x && point.x <= hitBox.x + hitBox.width &&
      point.y >= hitBox.y && point.y <= hitBox.y + hitBox.height
    ) return id
  }
  return null
}
```

В pointer move сохранять взаимоисключающие hover ids с тем же приоритетом:

```ts
const characterId = characterAtPoint(latestSnapshotRef.current, assets, point)
const companionId = characterId === null ? companionAtPoint(point) : null
setHoveredCharacter(characterId)
setHoveredCompanion(companionId)
```

В `handleCanvasClick` сохранить буквальный порядок:

```ts
const characterId = characterAtPoint(latestSnapshotRef.current, assets, point)
if (characterId !== null) {
  handleRequestResult(runtime.requestCharacterInteraction(characterId))
  return
}
const companionId = companionAtPoint(point)
if (companionId !== null) {
  clearHotspotFocusAndHover()
  onCompanionClicked(companionId)
  return
}
const giftId = giftAtPoint(point)
```

Добавить `data-hovered-companion` и `data-companion-heart`, отдельные hotspot refs и две кнопки из `COMPANION_IDS`. При `interactionLocked` вызвать `runtime.setMovementLocked(true)`, очистить hover и скрыть все hotspots.

Для надёжного восстановления фокуса хранить companion hotspot refs и отдельно потреблять focus request уже после разблокировки/повторного монтажа кнопок:

```ts
const companionHotspotRefs = useRef<Partial<Record<CompanionId, HTMLButtonElement>>>({})
const lastHandledCompanionFocusTokenRef = useRef(0)

useEffect(() => {
  if (
    interactionLocked ||
    companionFocusRequest === null ||
    lastHandledCompanionFocusTokenRef.current === companionFocusRequest.token
  ) return
  const hotspot = companionHotspotRefs.current[companionFocusRequest.companionId]
  if (hotspot === undefined) return
  lastHandledCompanionFocusTokenRef.current = companionFocusRequest.token
  hotspot.focus({ preventScroll: true })
}, [companionFocusRequest, interactionLocked])
```

Canvas-click не пытается заранее фокусировать исчезающую кнопку: `App` уже знает `companionId` и после любого пути закрытия отправит request именно для этой крысы.

В movement effect обработать локальную блокировку до switch по quest phase:

```ts
if (interactionLocked) {
  clearHotspotFocusAndHover()
  runtime.setMovementLocked(true)
  return
}
```

И вычислять `movementEnabled` как `MOVEMENT_PHASES.has(state.phase) && !interactionLocked`. Canvas click/pointer handlers также сразу возвращаются при `interactionLocked`; это исключает маршрут, даже если клик попал в свободный пол под карточкой.

Для burst token использовать один источник времени — `runtime.elapsedMs`:

```ts
const heartEffectRef = useRef<{
  companionId: CompanionId
  startedAtMs: number
} | null>(null)
const lastHandledHeartTokenRef = useRef(0)
const companionHeartBurstRef = useRef(companionHeartBurst)
companionHeartBurstRef.current = companionHeartBurst

const companionHeartEffect = (
  snapshot: GameRuntimeSnapshot,
): CompanionHeartEffect | null => {
  const burst = companionHeartBurstRef.current
  if (burst !== null && lastHandledHeartTokenRef.current !== burst.token) {
    lastHandledHeartTokenRef.current = burst.token
    heartEffectRef.current = {
      companionId: burst.companionId,
      startedAtMs: snapshot.elapsedMs,
    }
  }
  const active = heartEffectRef.current
  if (active === null) return null
  const durationMs = motionIsReduced ? 900 : 1200
  const progress = (snapshot.elapsedMs - active.startedAtMs) / durationMs
  if (progress >= 1) {
    heartEffectRef.current = null
    return null
  }
  return { companionId: active.companionId, progress, reducedMotion: motionIsReduced }
}
```

`lastHandledHeartTokenRef` не сбрасывается при завершении `progress >= 1`: пока `App` держит тот же burst token на стадии `petted`, эффект не должен стартовать повторно. Новый клик получает новый token; полный restart remount-ит `GameCanvas` через существующий `game-session-*` key и тем самым сбрасывает оба ref.

Передать результат в `renderGameFrame` и выставлять `canvas.dataset.companionHeart` в id активного эффекта либо пустую строку.

В companion-ветке renderer заменить временный idle-вызов из Task 3 на реактивный:

```ts
const reacting = companionHeartEffect?.companionId === id && companionHeartEffect.progress < 1
const frame = sampleCompanionFrame(runtime.elapsedMs, id, reacting, reducedMotion)
```

Расширить `updateDiagnostics` вторым параметром `activeHeartEffect: CompanionHeartEffect | null` и при каждом кадре выставлять диагностический атрибут без влияния на рендер:

```ts
canvas.dataset.companionFrames = COMPANION_IDS.map((id) => {
  const reacting = activeHeartEffect?.companionId === id
  const frame = sampleCompanionFrame(snapshot.elapsedMs, id, reacting, motionIsReduced)
  return `${id}=${frame.frameId}`
}).join(',')
```

В `handleFrame` соблюдать один порядок вычисления:

```ts
const activeHeartEffect = companionHeartEffect(snapshot)
updateDiagnostics(snapshot, activeHeartEffect)
renderGameFrame(context, assets, snapshot, stateRef.current, {
  hoveredCharacterId: hoveredCharacterRef.current,
  hoveredCompanionId: hoveredCompanionRef.current,
  companionHeartEffect: activeHeartEffect,
  reducedMotion: motionIsReduced,
})
```

При `petted` source rect обязан быть колонкой `4`; после окончания эффекта sampler автоматически возвращается к соответствующему idle.

Заменить character-only plaque на общий helper и вызывать его для одного активного hover target:

```ts
const drawActorPlaque = (
  context: CanvasRenderingContext2D,
  position: Vec2,
  actorHeight: number,
  label: string,
): void => {
  const width = Math.max(92, label.length * 15 + 28)
  const x = position.x - width / 2
  const y = position.y - actorHeight - 38
  context.save()
  context.fillStyle = '#6f3f38'
  context.fillRect(x, y, width, 34)
  context.strokeStyle = '#d6aa61'
  context.lineWidth = 3
  context.strokeRect(x + 2, y + 2, width - 4, 30)
  context.fillStyle = '#fff3df'
  context.font = '700 17px Georgia, serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(label, position.x, y + 17)
  context.restore()
}
```

Для крысы передать `WORLD.companions[id].position`, `drawSize.height` и `COMPANION_CONTENT[id].name`; character plaque продолжает брать данные из `runtime.npcs` и `QUEST_CONTENT`.

- [ ] **Step 7: Создать компактную карточку**

Создать `src/components/CompanionCard.tsx`:

```tsx
import { useEffect, useId, useRef } from 'react'
import { COMPANION_CONTENT, type CompanionId } from '../content/companionContent'

interface CompanionCardProps {
  companionId: CompanionId
  stage: 'initial' | 'petted'
  onPet: () => void
  onClose: () => void
}

export const CompanionCard = ({ companionId, stage, onPet, onClose }: CompanionCardProps) => {
  const titleId = useId()
  const actionRef = useRef<HTMLButtonElement>(null)
  const content = COMPANION_CONTENT[companionId]

  useEffect(() => actionRef.current?.focus({ preventScroll: true }), [stage])

  return (
    <section
      className="companion-card"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return
        event.preventDefault()
        actionRef.current?.focus({ preventScroll: true })
      }}
    >
      <h2 id={titleId}>{content.name}</h2>
      <div className="companion-card__surface">
        <p>{stage === 'initial' ? content.initialText : content.pettedText}</p>
        <button
          ref={actionRef}
          type="button"
          className="storybook-button storybook-button--rose"
          onClick={stage === 'initial' ? onPet : onClose}
        >
          {stage === 'initial' ? 'Погладить' : 'Вернуться в замок'}
        </button>
      </div>
    </section>
  )
}
```

В `src/styles/game.css` добавить:

```css
.companion-card {
  position: fixed;
  z-index: 40;
  bottom: clamp(18px, 3vh, 34px);
  left: 50%;
  width: min(620px, calc(100vw - 40px));
  padding: 14px;
  color: var(--ink);
  border: 7px solid var(--wood-mid);
  outline: 3px solid var(--gold);
  background: var(--wood-deep);
  box-shadow: inset 0 0 0 4px var(--ink), 0 16px 38px var(--shadow-deep);
  transform: translateX(-50%);
}

.companion-card h2 {
  position: absolute;
  z-index: 1;
  top: 10px;
  left: 50%;
  min-width: 190px;
  margin: 0;
  padding: 7px 24px;
  color: var(--ivory);
  border: 3px solid var(--gold);
  background: var(--wood-deep);
  box-shadow: inset 0 0 0 2px var(--wood-mid), 0 4px 0 var(--ink);
  font-size: clamp(17px, 1.45vw, 22px);
  text-align: center;
  text-shadow: 0 2px var(--ink);
  transform: translate(-50%, -50%);
}

.companion-card__surface {
  display: grid;
  justify-items: center;
  gap: 18px;
  padding: 34px 34px 22px;
  border: 4px solid var(--gold);
  background: var(--cream);
  box-shadow: inset 0 0 0 4px rgba(154, 92, 82, 0.34);
  text-align: center;
}

.companion-card__surface p {
  margin: 0;
  font-size: clamp(18px, 1.55vw, 23px);
  font-weight: 600;
  line-height: 1.4;
}

@media (max-height: 760px) {
  .companion-card {
    bottom: 12px;
  }

  .companion-card__surface {
    gap: 12px;
    padding: 28px 24px 14px;
  }
}
```

- [ ] **Step 8: Подключить локальное App state без quest actions**

В `App.tsx`:

```ts
interface CompanionInteractionState {
  companionId: CompanionId
  stage: 'initial' | 'petted'
  heartToken: number
}

const [companionInteraction, setCompanionInteraction] = useState<CompanionInteractionState | null>(null)
const [companionFocusRequest, setCompanionFocusRequest] = useState<CompanionFocusRequest | null>(null)
const heartTokenRef = useRef(0)
const companionFocusTokenRef = useRef(0)

const handleCompanionClicked = useCallback((companionId: CompanionId): void => {
  setCompanionInteraction({ companionId, stage: 'initial', heartToken: 0 })
}, [])

const petCompanion = useCallback((): void => {
  heartTokenRef.current += 1
  setCompanionInteraction((current) => current === null ? null : {
    ...current,
    stage: 'petted',
    heartToken: heartTokenRef.current,
  })
  callAudio(() => audio.playUi())
}, [audio, callAudio])
```

Передать в `GameSurface`:

```tsx
onCompanionClicked={handleCompanionClicked}
interactionLocked={companionInteraction !== null}
companionHeartBurst={
  companionInteraction?.stage === 'petted'
    ? { companionId: companionInteraction.companionId, token: companionInteraction.heartToken }
    : null
}
companionFocusRequest={companionFocusRequest}
```

Добавить `inert` к world-layer при открытой companion card и точные пути закрытия:

```ts
const closeCompanion = useCallback((): void => {
  if (companionInteraction === null) return
  companionFocusTokenRef.current += 1
  setCompanionFocusRequest({
    companionId: companionInteraction.companionId,
    token: companionFocusTokenRef.current,
  })
  setCompanionInteraction(null)
}, [companionInteraction])

useEffect(() => {
  const handleEscape = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return
    if (companionInteraction !== null) {
      closeCompanion()
      return
    }
    if (questState.phase === 'dialogue') dispatch({ type: 'CLOSE_DIALOGUE' })
    if (questState.phase === 'gift-info') dispatch({ type: 'CLOSE_GIFT_INFO' })
  }
  globalThis.addEventListener('keydown', handleEscape)
  return () => globalThis.removeEventListener('keydown', handleEscape)
}, [closeCompanion, companionInteraction, questState.phase])

const restart = (): void => {
  sessionRef.current += 1
  setNotice(null)
  setCompanionInteraction(null)
  setCompanionFocusRequest(null)
  heartTokenRef.current = 0
  companionFocusTokenRef.current = 0
  dispatch({ type: 'RESTART' })
}
```

Условие world-layer:

```tsx
inert={
  questState.phase === 'finale' ||
  questState.phase === 'gift-info' ||
  companionInteraction !== null
    ? true
    : undefined
}
```

После world-layer:

```tsx
{companionInteraction === null ? null : (
  <CompanionCard
    companionId={companionInteraction.companionId}
    stage={companionInteraction.stage}
    onPet={petCompanion}
    onClose={closeCompanion}
  />
)}
```

Не dispatch-ить ни одного `QuestAction` при открытии, поглаживании или закрытии крысы.

- [ ] **Step 9: Подтвердить GREEN и полный unit regression**

```bash
npm test -- src/components/GameCanvas.test.tsx src/game/renderModel.test.ts src/components/AppFlow.test.tsx
npm test
npm run typecheck
npm run lint
npm run build
git diff --check
```

Expected: выбранные тесты PASS; полный suite PASS; typecheck/lint/build PASS; diff check без вывода.

- [ ] **Step 10: Commit**

```bash
git add src/components/CompanionCard.tsx src/game/renderModel.ts src/game/renderModel.test.ts src/game/renderer.ts src/components/GameCanvas.tsx src/components/GameCanvas.test.tsx src/App.tsx src/components/AppFlow.test.tsx src/styles/game.css
git commit -m "feat: add pettable throne room companions"
```

---

### Task 5: Реальный браузерный проход и визуальный QA

**Files:**

- Modify: `tests/e2e/birthday-quest.spec.ts`
- Modify: `docs/qa/fidelity-ledger.md`
- Modify: `docs/qa/throne-1440x900.png`
- Modify: `docs/qa/throne-1280x720.png`
- Modify: `docs/qa/fireplace-1440x900.png`
- Modify: `docs/qa/fireplace-1280x720.png`
- Create: `docs/qa/companions-1440x900.png`
- Create: `docs/qa/companions-1280x720.png`

**Interfaces:**

- Consumes: `WORLD.companions`, `COMPANION_CONTENT`, новую collision-геометрию Каминной и Canvas datasets `data-hovered-companion`, `data-companion-heart`, `data-companion-frames`.
- Produces: финальное доказательство реального pointer flow, анимации и обоих свободных проходов на двух viewport, плюс обновлённый ledger.

- [ ] **Step 1: Написать/обновить E2E до финального прогона**

Добавить import и helper:

```ts
import { COMPANION_CONTENT, type CompanionId } from '../../src/content/companionContent'

const clickCompanion = async (page: Page, id: CompanionId): Promise<void> => {
  const point = await screenPointForWorld(page, WORLD.companions[id].position)
  await assertCanvasOwnsPoint(page, point)
  await page.mouse.move(point.x, point.y)
  await expect(canvasFor(page)).toHaveAttribute('data-hovered-companion', id)
  await page.mouse.click(point.x, point.y)
}
```

В основном free-order тесте после входа в Тронный зал:

```ts
const progressBeforeCompanions = await page.locator('.progress-plaque').textContent()
const giftStatesBeforeCompanions = await canvas.getAttribute('data-gift-states')
await expect(canvas).toHaveAttribute(
  'data-companion-frames',
  /kapuchinator=kapuchinator-idle-[0-3],pashtet=pashtet-idle-[0-3]/,
)
const framesBefore = await canvas.getAttribute('data-companion-frames')
await expect.poll(() => canvas.getAttribute('data-companion-frames'), { timeout: 1800 }).not.toBe(framesBefore)

await clickCompanion(page, 'kapuchinator')
const kapuchinator = page.getByRole('dialog', { name: 'Капучинатор' })
await expect(kapuchinator).toContainText(COMPANION_CONTENT.kapuchinator.initialText)
await kapuchinator.getByRole('button', { name: 'Погладить' }).click()
await expect(kapuchinator).toContainText(COMPANION_CONTENT.kapuchinator.pettedText)
await expect(canvas).toHaveAttribute('data-companion-heart', 'kapuchinator')
await expect(canvas).toHaveAttribute('data-companion-frames', /kapuchinator=kapuchinator-petted/)
await page.screenshot({ path: resolve(process.cwd(), `docs/qa/companions-${viewport.width}x${viewport.height}.png`) })
await kapuchinator.getByRole('button', { name: 'Вернуться в замок' }).click()
await expect(page.getByRole('button', { name: 'Погладить Капучинатора' })).toBeFocused()

const pashtetHotspot = page.getByRole('button', { name: 'Погладить Паштета' })
await pashtetHotspot.focus()
await page.keyboard.press('Enter')
await expect(page.getByRole('dialog', { name: 'Паштет' })).toContainText(COMPANION_CONTENT.pashtet.initialText)
await page.keyboard.press('Escape')
await expect(pashtetHotspot).toBeFocused()

await expect(page.locator('.progress-plaque')).toHaveText(progressBeforeCompanions ?? '')
await expect(canvas).toHaveAttribute('data-gift-states', giftStatesBeforeCompanions ?? '')
```

В начале этого теста до `page.goto('/')` вызвать `page.emulateMedia({ reducedMotion: 'no-preference' })`, чтобы браузерный smoke действительно видел смену idle-кадров.

В начале geometry test после `startStory(page)` добавить `const viewport = page.viewportSize()!`. Обновить проверки холла/Тронного зала:

- старые plant anchors `(1392,820)/(1808,820)` доступны как пол;
- новые plant centers `(1448,684)/(1752,684)` заблокированы;
- центральная дверь и маршрут `x=1490–1710` остаются доступны;
- старое место кресла, новое кресло, столик и carpet corridor проверяются в порядке, который держит каждую world-точку внутри laptop Canvas:

```ts
await moveToCell(page, { x: 72, y: 39 })
await expect(canvas).toHaveAttribute('data-hero-cell', '72,39')
await moveToCell(page, { x: 79, y: 41 })
await expectBlockedWorldPoint(page, 'moved fireplace west chair', { x: 2400, y: 1100 })
await page.screenshot({
  path: resolve(process.cwd(), `docs/qa/fireplace-${viewport.width}x${viewport.height}.png`),
})

for (const carpetCell of [
  { x: 88, y: 43 },
  { x: 88, y: 44 },
  { x: 90, y: 44 },
] as const) {
  await moveToCell(page, carpetCell)
  await expect(canvas).toHaveAttribute('data-hero-cell', `${carpetCell.x},${carpetCell.y}`)
}
await expectBlockedWorldPoint(page, 'fireplace low table', { x: 2760, y: 1480 })
```

Кадр должен показывать перенесённое кресло у стены, открытый западный вход, столик и визуальный carpet corridor; последующий маршрут доказывает его реальную проходимость.

- [ ] **Step 2: Запустить targeted E2E на desktop**

```bash
npx playwright test tests/e2e/birthday-quest.spec.ts \
  --project=desktop-1440x900 \
  --grep "real Canvas blocks|completes the free-order Canvas quest" \
  --retries=0
```

Expected: `2 passed`; `companions-1440x900.png` показывает обеих крыс на кушетках и активную компактную карточку без clipping, `fireplace-1440x900.png` — свободный ковёр и кресло у стены.

- [ ] **Step 3: Визуально проверить native screenshots**

Через `view_image` проверить `throne-1440x900.png`, `throne-1280x720.png`, оба `companions-*` и оба `fireplace-*`:

- кусты стоят у боков прохода, а не в центре ковра;
- обе крысы сидят на подушках и не висят над мебелью;
- Капучинатор заметно меньше и имеет приспущенные уши;
- Паштет имеет торчащие уши;
- белая шерсть и красные глаза читаются на native scale;
- idle-кадры сохраняют одинаковые лапы, нижний контур и bottom-center anchor без прыжка;
- card, имя, текст и кнопка полностью помещаются в viewport;
- сердечки возникают над выбранной крысой и не перекрывают Женю.
- старое место фиолетового кресла восстановлено без шва, а новое кресло не перекрывает западный вход;
- между низким столиком и правыми креслами есть правдоподобная видимая полоса ковра, по которой реально прошла Ксюша.

- [ ] **Step 4: Обновить fidelity ledger**

Добавить отдельный finding `Throne companions | Closed` с координатами, размерами, animation/pointer/keyboard evidence и подтверждением неизменного прогресса. Добавить `Fireplace chair and carpet corridor | Closed` с новыми rectangles, реальным маршрутом и raster evidence. Добавить ссылки на `companions-*` и `fireplace-*`; обновить описание растений у тронного входа.

- [ ] **Step 5: Выполнить полный финальный verification gate**

```bash
npm test
npm run typecheck
npm run lint
npm run build
npx playwright test --retries=0
git diff --check
git status --short
```

Expected:

- все unit tests PASS;
- typecheck/lint/build PASS;
- Playwright `10 passed` без retries на `1440×900` и `1280×720`;
- diff check без вывода;
- status содержит только Task 5 E2E/ledger/QA screenshots до коммита.

- [ ] **Step 6: Commit**

```bash
git add tests/e2e/birthday-quest.spec.ts docs/qa/fidelity-ledger.md docs/qa/throne-1440x900.png docs/qa/throne-1280x720.png docs/qa/fireplace-1440x900.png docs/qa/fireplace-1280x720.png docs/qa/companions-1440x900.png docs/qa/companions-1280x720.png
git commit -m "test: verify throne companion interactions"
```

- [ ] **Step 7: Запустить игру и проверить HTTP**

Запустить Vite в сохраняемой PTY-сессии и не ждать завершения процесса:

```bash
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

После появления строки `Local: http://127.0.0.1:5173/` выполнить отдельной shell-командой, не в той же блокирующей сессии:

```bash
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:5173/
```

Expected: Vite выводит `Local: http://127.0.0.1:5173/`, `curl` возвращает `200`.
