# Крысы-компаньоны в Тронном зале — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Перенести два куста непосредственно к входу в Тронный зал и добавить Капучинатора с Паштетом как двух статичных, кликабельных, не связанных с квестом крыс-компаньонов.

**Architecture:** Новый локальный PNG-атлас и отдельный `CompanionId` не входят в `CharacterId`, поэтому пять хранителей, подарки и quest reducer остаются неизменными. `WORLD.companions` задаёт геометрию, renderer рисует крыс как depth-sorted actors, а `App` хранит независимое локальное состояние компактной карточки и запуска поглаживания. `GameCanvas` сохраняет приоритет `NPC → companion → gift → floor`, клавиатурные hotspots и Canvas-эффект сердечек.

**Tech Stack:** React 19, TypeScript, Canvas 2D, Vite, Vitest + Testing Library, Playwright, локальные PNG-ассеты и встроенный imagegen.

## Global Constraints

- Капучинатор: левая кушетка, anchor `(1408, 425)`, draw size `58×43`, белая шерсть, красные глаза, чуть приспущенные ушки.
- Паштет: правая кушетка, anchor `(1824, 425)`, draw size `64×48`, белая шерсть, красные глаза, ушки торчком.
- Капучинатор примерно на 10% меньше Паштета по каждой линейной размерности; оба смотрят к центру комнаты.
- Западный куст переносится в `(1448, 726)`, восточный — в `(1752, 726)`; draw size остаётся `52×84`, проход `x=1490–1710` остаётся свободным.
- Крысы не входят в `CharacterId`, не меняют quest reducer, пять подарков, свободный порядок или финал после пяти уникальных подарков.
- Клик по крысе не строит маршрут на кушетку; карточка открывается сразу.
- Исходная кнопка карточки — `Погладить`; после реакции — `Вернуться в замок`; `Escape` закрывает обе стадии.
- Сердечки розово-золотые; при `prefers-reduced-motion` используются неподвижные пиксельные сердечки без полёта.
- Основной pointer-поток остаётся на Canvas; скрытые hotspots предназначены для клавиатуры и не перехватывают мышь.
- Новые зависимости, удалённые изображения и сохранения не добавляются.

---

## File Structure

**Create:**

- `public/assets/companions/rat-companions.png` — прозрачный атлас `128×48`, два статичных кадра `64×48`.
- `src/content/companionContent.ts` — идентификаторы, имена и четыре утверждённых текста.
- `src/components/CompanionCard.tsx` — компактная доступная карточка двух стадий.

**Modify:**

- `public/assets/manifest.json` — регистрация `rat-companions`.
- `src/game/assets.ts` — asset id и строгая проверка атласа.
- `src/game/assets.test.ts` — файл, размеры, сетка и frame ids.
- `src/game/world.ts` — новые позиции кустов и `WORLD.companions`.
- `src/game/world.test.ts` — геометрия кустов, крыс, кушеток и свободного прохода.
- `src/game/renderModel.ts` — детерминированная модель пиксельных сердечек.
- `src/game/renderModel.test.ts` — normal/reduced-motion sampling.
- `src/game/renderer.ts` — static companion actors, hover plaque и сердечки.
- `src/game/renderModel.test.ts`, `src/components/GameCanvas.test.tsx` — depth-sort и точные draw calls.
- `src/components/GameCanvas.tsx` — hit-test, hover/focus, hotspots, interaction lock и burst token.
- `src/App.tsx` — независимое companion state и restart/Escape.
- `src/components/AppFlow.test.tsx` — карточка, фокус, Escape, restart и неизменный прогресс.
- `src/styles/game.css` — компактная деревянная карточка для двух viewport.
- `tests/e2e/birthday-quest.spec.ts` — реальные Canvas-клики, кусты, карточка, сердечки, прогресс.
- `docs/qa/fidelity-ledger.md` и `docs/qa/throne-*.png` — обновлённый визуальный аудит.

---

### Task 1: Локальный атлас двух крыс и строгий asset contract

**Files:**

- Create: `public/assets/companions/rat-companions.png`
- Modify: `public/assets/manifest.json`
- Modify: `src/game/assets.ts`
- Test: `src/game/assets.test.ts`

**Interfaces:**

- Produces: `AssetId` со значением `'rat-companions'`.
- Produces: definition `rat-companions` с кадрами `'kapuchinator'` и `'pashtet'`, frame size `64×48`, anchor `{ x: 0.5, y: 1 }`.
- Consumers: Task 2 использует `assets.images['rat-companions']` и `frameSourceRect(..., companion.frameId)`.

- [ ] **Step 1: Написать RED-тест asset contract**

В `src/game/assets.test.ts` изменить ожидаемое число ассетов и добавить буквальную проверку:

```ts
expect(parsed.assets).toHaveLength(12)

const companions = parsed.assets.find(({ id }) => id === 'rat-companions')
expect(companions).toMatchObject({
  kind: 'sheet',
  src: '/assets/companions/rat-companions.png',
  width: 128,
  height: 48,
  columns: 2,
  rows: 1,
  frame: { width: 64, height: 48 },
  frameIds: [['kapuchinator', 'pashtet']],
  anchor: { x: 0.5, y: 1, semantic: 'bottom-center' },
  drawSize: { width: 64, height: 48 },
  alpha: true,
  critical: true,
})
expect(pngDimensions(resolve(process.cwd(), 'public/assets/companions/rat-companions.png'))).toEqual({
  width: 128,
  height: 48,
})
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
Create one transparent pixel-art sprite sheet for a warm 1990s top-down fantasy RPG. Exact final canvas 128 by 48 pixels, two equal 64 by 48 cells, no gutters, no background, no shadows outside each cell, nearest-neighbor hard pixel edges, no antialiasing.

Left cell: Kapuchinator, a small white pet rat seated in a relaxed three-quarter top-down pose facing right toward the center. Ruby-red eyes, pale pink paws, nose and tail, ears slightly lowered. The visible rat must fit a 58 by 43 pixel silhouette anchored at bottom center.

Right cell: Pashtet, a white pet rat seated in a mirrored relaxed three-quarter top-down pose facing left toward the center. Ruby-red eyes, pale pink paws, nose and tail, ears standing upright. The visible rat must fit a 64 by 48 pixel silhouette anchored at bottom center and look about 10 percent larger than Kapuchinator.

Match the supplied castle game's warm burgundy, cream and muted-gold pixel aesthetic. Both rats must read clearly at native size and must not contain text, furniture, cushions, sparkles, hearts or extra animals.
```

Сохранить итог строго как `public/assets/companions/rat-companions.png`. Проверить прозрачный фон и оба кадра через `view_image` на native scale и увеличении с nearest-neighbor.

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
assert(companions.rows === 1 && companions.columns === 2, 'invalid rat companion grid')
assert(
  JSON.stringify(companions.frameIds) === JSON.stringify([['kapuchinator', 'pashtet']]),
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
  "width": 128,
  "height": 48,
  "columns": 2,
  "rows": 1,
  "frame": { "width": 64, "height": 48 },
  "rowSemantics": ["static-seated-companions"],
  "columnSemantics": ["kapuchinator", "pashtet"],
  "frameIds": [["kapuchinator", "pashtet"]],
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

### Task 2: Геометрия кустов, companion registry и статичный рендер

**Files:**

- Create: `src/content/companionContent.ts`
- Modify: `src/game/world.ts`
- Modify: `src/game/renderer.ts`
- Test: `src/game/world.test.ts`
- Test: `src/game/renderModel.test.ts`
- Test: `src/components/GameCanvas.test.tsx`

**Interfaces:**

- Produces: `COMPANION_IDS`, `CompanionId`, `COMPANION_CONTENT`.
- Produces: `WORLD.companions: Readonly<Record<CompanionId, CompanionDefinition>>`.
- `CompanionDefinition`: `{ companionId, roomId, position, frameId, drawSize, hitBox }`.
- Consumers: Task 3 использует те же ids для hit-test, hotspots, карточки и сердечек.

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
      frameId: 'kapuchinator',
      drawSize: { width: 58, height: 43 },
      hitBox: { x: 1379, y: 382, width: 58, height: 43 },
    },
    pashtet: {
      companionId: 'pashtet',
      roomId: 'throne-room',
      position: { x: 1824, y: 425 },
      frameId: 'pashtet',
      drawSize: { width: 64, height: 48 },
      hitBox: { x: 1792, y: 377, width: 64, height: 48 },
    },
  })
  expect(WORLD.companions.kapuchinator.drawSize.width / WORLD.companions.pashtet.drawSize.width)
    .toBeCloseTo(0.9, 1)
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

- [ ] **Step 2: Запустить тесты и подтвердить RED**

```bash
npm test -- src/game/world.test.ts src/game/renderModel.test.ts
```

Expected: FAIL — старые plant coordinates и отсутствующий `WORLD.companions`.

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
  frameId: CompanionId
  drawSize: Size
  hitBox: Rect
}

const COMPANIONS = {
  kapuchinator: {
    companionId: 'kapuchinator',
    roomId: 'throne-room',
    position: { x: 1408, y: 425 },
    frameId: 'kapuchinator',
    drawSize: { width: 58, height: 43 },
    hitBox: { x: 1379, y: 382, width: 58, height: 43 },
  },
  pashtet: {
    companionId: 'pashtet',
    roomId: 'throne-room',
    position: { x: 1824, y: 425 },
    frameId: 'pashtet',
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

- [ ] **Step 5: Нарисовать обеих крыс как статичных actor-команды**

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
  drawSprite(context, assets, {
    assetId: 'rat-companions',
    frameId: companion.frameId,
    position: companion.position,
    drawSize: companion.drawSize,
    glow: command.glow,
  })
  continue
}
```

Импортировать `COMPANION_IDS`/`CompanionId`. В `src/components/GameCanvas.test.tsx` подтвердить два `drawImage` с source rects `{x:0,y:0,w:64,h:48}` и `{x:64,y:0,w:64,h:48}`, destinations `(1379,382,58,43)` и `(1792,377,64,48)`.

- [ ] **Step 6: Подтвердить GREEN**

```bash
npm test -- src/game/world.test.ts src/game/renderModel.test.ts src/components/GameCanvas.test.tsx
npm run typecheck
npm run lint
git diff --check
```

Expected: все выбранные tests PASS, TypeScript/lint PASS, diff check без вывода.

- [ ] **Step 7: Commit**

```bash
git add src/content/companionContent.ts src/game/world.ts src/game/world.test.ts src/game/renderer.ts src/game/renderModel.test.ts src/components/GameCanvas.test.tsx
git commit -m "feat: seat rat companions in throne room"
```

---

### Task 3: Canvas-взаимодействие, карточка и пиксельные сердечки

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
- Adds to `GameSurfaceProps`: `onCompanionClicked`, `interactionLocked`, `companionHeartBurst`.
- Produces: `sampleCompanionHearts(progress, reducedMotion)` and `CompanionHeartParticle`.
- `CompanionCard` consumes `{ companionId, stage, onPet, onClose }`.
- Task 4 E2E relies on Canvas diagnostics `data-hovered-companion` and `data-companion-heart`.

- [ ] **Step 1: Написать RED-тесты Canvas hit priority и hotspots**

В `src/components/GameCanvas.test.tsx` добавить:

```ts
it('opens a companion immediately through the real Canvas hit-test without requesting movement', () => {
  render(<GameCanvas {...propsFor(stateFor({ phase: 'explore' }))} />)
  const canvas = screen.getByRole('img', { name: 'Сказочный замок' })

  fireEvent.click(canvas, { clientX: WORLD.companions.kapuchinator.position.x, clientY: WORLD.companions.kapuchinator.position.y })

  expect(callbacks.onCompanionClicked).toHaveBeenCalledWith('kapuchinator')
  expect(fake.runtime.requestFloorTarget).not.toHaveBeenCalled()
  expect(fake.runtime.requestCharacterInteraction).not.toHaveBeenCalled()
})

it('exposes two keyboard-only companion hotspots and locks them with the world', () => {
  const view = render(<GameCanvas {...propsFor(stateFor({ phase: 'explore' }))} />)
  expect(screen.getByRole('button', { name: 'Погладить Капучинатора' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Погладить Паштета' })).toBeVisible()

  view.rerender(<GameCanvas {...propsFor(stateFor({ phase: 'explore' }))} interactionLocked />)
  expect(screen.queryByRole('button', { name: 'Погладить Капучинатора' })).not.toBeVisible()
  expect(fake.runtime.setMovementLocked).toHaveBeenLastCalledWith(true)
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

Дополнить fake `TestGameSurface` кнопками `Погладить Капучинатора` и `Погладить Паштета`, затем добавить в `src/components/AppFlow.test.tsx`:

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
  expect(document.querySelector('.game-world-layer')).toHaveAttribute('inert')
  expect(screen.getByText('Раскрыто тайн: 0 из 5')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Погладить' })).toHaveFocus()

  await user.click(screen.getByRole('button', { name: 'Погладить' }))
  expect(kapuchinator).toHaveTextContent('Капучинатор довольно прикрывает глазки.')
  expect(renderedSurfaces.at(-1)?.companionHeartBurst).toMatchObject({ companionId: 'kapuchinator' })
  await user.click(screen.getByRole('button', { name: 'Вернуться в замок' }))
  expect(kapuchinatorTrigger).toHaveFocus()

  await user.click(kapuchinatorTrigger)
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

onCompanionClicked: (companionId: CompanionId) => void
interactionLocked: boolean
companionHeartBurst: CompanionHeartBurst | null
```

Расширить renderer options без смешивания ids:

```ts
export interface RenderGameFrameOptions {
  hoveredCharacterId: CharacterId | null
  hoveredCompanionId?: CompanionId | null
  companionHeartEffect?: CompanionHeartEffect | null
  devicePixelRatio?: number
}
```

В `renderGameFrame` назвать пятый параметр `options`, использовать defaults и заменить companion map на вариант с hover:

```ts
const {
  hoveredCharacterId,
  hoveredCompanionId = null,
  companionHeartEffect = null,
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

Для burst token использовать один источник времени — `runtime.elapsedMs`:

```ts
const heartEffectRef = useRef<{
  token: number
  companionId: CompanionId
  startedAtMs: number
} | null>(null)
const companionHeartBurstRef = useRef(companionHeartBurst)
companionHeartBurstRef.current = companionHeartBurst

const companionHeartEffect = (
  snapshot: GameRuntimeSnapshot,
): CompanionHeartEffect | null => {
  const burst = companionHeartBurstRef.current
  if (burst !== null && heartEffectRef.current?.token !== burst.token) {
    heartEffectRef.current = {
      token: burst.token,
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

Передать результат в `renderGameFrame` и выставлять `canvas.dataset.companionHeart` в id активного эффекта либо пустую строку.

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
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const content = COMPANION_CONTENT[companionId]

  useEffect(() => {
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    actionRef.current?.focus({ preventScroll: true })
    return () => previousFocusRef.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => actionRef.current?.focus({ preventScroll: true }), [stage])

  return (
    <section className="companion-card" role="dialog" aria-modal="false" aria-labelledby={titleId}>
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
const heartTokenRef = useRef(0)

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
```

Добавить `inert` к world-layer при открытой companion card и точные пути закрытия:

```ts
const closeCompanion = useCallback((): void => setCompanionInteraction(null), [])

useEffect(() => {
  const handleEscape = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return
    if (companionInteraction !== null) {
      setCompanionInteraction(null)
      return
    }
    if (questState.phase === 'dialogue') dispatch({ type: 'CLOSE_DIALOGUE' })
    if (questState.phase === 'gift-info') dispatch({ type: 'CLOSE_GIFT_INFO' })
  }
  globalThis.addEventListener('keydown', handleEscape)
  return () => globalThis.removeEventListener('keydown', handleEscape)
}, [companionInteraction, questState.phase])

const restart = (): void => {
  sessionRef.current += 1
  setNotice(null)
  setCompanionInteraction(null)
  heartTokenRef.current = 0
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

### Task 4: Реальный браузерный проход и визуальный QA

**Files:**

- Modify: `tests/e2e/birthday-quest.spec.ts`
- Modify: `docs/qa/fidelity-ledger.md`
- Modify: `docs/qa/throne-1440x900.png`
- Modify: `docs/qa/throne-1280x720.png`
- Create: `docs/qa/companions-1440x900.png`
- Create: `docs/qa/companions-1280x720.png`

**Interfaces:**

- Consumes: `WORLD.companions`, `COMPANION_CONTENT`, Canvas datasets `data-hovered-companion`, `data-companion-heart`.
- Produces: финальное доказательство реального pointer flow на двух viewport и обновлённый ledger.

- [ ] **Step 1: Написать/обновить E2E до финального прогона**

Добавить helper:

```ts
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

await clickCompanion(page, 'kapuchinator')
const kapuchinator = page.getByRole('dialog', { name: 'Капучинатор' })
await expect(kapuchinator).toContainText(COMPANION_CONTENT.kapuchinator.initialText)
await kapuchinator.getByRole('button', { name: 'Погладить' }).click()
await expect(kapuchinator).toContainText(COMPANION_CONTENT.kapuchinator.pettedText)
await expect(canvas).toHaveAttribute('data-companion-heart', 'kapuchinator')
await page.screenshot({ path: resolve(process.cwd(), `docs/qa/companions-${viewport.width}x${viewport.height}.png`) })
await kapuchinator.getByRole('button', { name: 'Вернуться в замок' }).click()

await clickCompanion(page, 'pashtet')
await expect(page.getByRole('dialog', { name: 'Паштет' })).toContainText(COMPANION_CONTENT.pashtet.initialText)
await page.keyboard.press('Escape')

await expect(page.locator('.progress-plaque')).toHaveText(progressBeforeCompanions ?? '')
await expect(canvas).toHaveAttribute('data-gift-states', giftStatesBeforeCompanions ?? '')
```

Обновить geometry test: старые anchors `(1392,820)/(1808,820)` доступны как пол, новые plant centers заблокированы, центральная дверь и маршрут `x=1490–1710` остаются доступны.

- [ ] **Step 2: Запустить targeted E2E на desktop**

```bash
npx playwright test tests/e2e/birthday-quest.spec.ts \
  --project=desktop-1440x900 \
  --grep "real Canvas blocks|completes the free-order Canvas quest" \
  --retries=0
```

Expected: `2 passed`; `companions-1440x900.png` показывает обеих крыс на кушетках и активную компактную карточку без clipping.

- [ ] **Step 3: Визуально проверить native screenshots**

Через `view_image` проверить `throne-1440x900.png`, `throne-1280x720.png` и оба `companions-*`:

- кусты стоят у боков прохода, а не в центре ковра;
- обе крысы сидят на подушках и не висят над мебелью;
- Капучинатор заметно меньше и имеет приспущенные уши;
- Паштет имеет торчащие уши;
- белая шерсть и красные глаза читаются на native scale;
- card, имя, текст и кнопка полностью помещаются в viewport;
- сердечки возникают над выбранной крысой и не перекрывают Женю.

- [ ] **Step 4: Обновить fidelity ledger**

Добавить отдельный finding `Throne companions | Closed` с координатами, размерами, pointer/keyboard evidence и подтверждением неизменного прогресса. Добавить ссылки на `companions-1440x900.png` и `companions-1280x720.png`; обновить описание растений у тронного входа.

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
- Playwright `8 passed` без retries на `1440×900` и `1280×720`;
- diff check без вывода;
- status содержит только Task 4 spec/ledger/QA screenshots до коммита.

- [ ] **Step 6: Commit**

```bash
git add tests/e2e/birthday-quest.spec.ts docs/qa/fidelity-ledger.md docs/qa/throne-1440x900.png docs/qa/throne-1280x720.png docs/qa/companions-1440x900.png docs/qa/companions-1280x720.png
git commit -m "test: verify throne companion interactions"
```

- [ ] **Step 7: Запустить игру и проверить HTTP**

```bash
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:5173/
```

Expected: Vite выводит `Local: http://127.0.0.1:5173/`, `curl` возвращает `200`.
