import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { COMPANION_CONTENT, type CompanionId } from '../../src/content/companionContent'
import { CHARACTER_IDS, QUEST_CONTENT } from '../../src/content/questContent'
import type { CharacterId } from '../../src/quest/types'
import { findPath, type Cell } from '../../src/game/navigation'
import { lowerPortalTargetCell, WORLD } from '../../src/game/world'

const INTRO =
  'Ксюша, с днём рождения! Сегодня этот замок проснулся только для тебя. В его залах тебя ждут пять хранителей и пять загадок. Каждая приведёт к подарку, спрятанному уже не в замке, а в нашем мире. Найди ответ, скажи его мне, а когда тайна раскроется — нажми «Я отгадала!». Тогда чёрные чары спадут с одного подарка. Я тоже приготовил загадку и буду ждать тебя в Тронном зале. Удачи, моя принцесса!'

const ROOM_LABELS = {
  library: 'Библиотека',
  'winter-garden': 'Зимний сад',
  'throne-room': 'Тронный зал',
  'mirror-gallery': 'Зеркальная галерея',
  'fireplace-room': 'Каминная',
} as const

const TOUR: readonly { id: CharacterId; roomId: keyof typeof ROOM_LABELS; approach: Cell }[] = [
  { id: 'panda', roomId: 'library', approach: { x: 29, y: 20 } },
  { id: 'jessie', roomId: 'winter-garden', approach: { x: 28, y: 40 } },
  { id: 'zhenya', roomId: 'throne-room', approach: { x: 50, y: 18 } },
  { id: 'lena', roomId: 'mirror-gallery', approach: { x: 78, y: 19 } },
  { id: 'fry', roomId: 'fireplace-room', approach: { x: 79, y: 47 } },
]

const REVEAL_ORDER = ['zhenya', 'jessie', 'fry', 'lena', 'panda'] as const satisfies readonly CharacterId[]
const APPROACH_BY_ID = Object.fromEntries(TOUR.map(({ id, approach }) => [id, approach])) as Record<CharacterId, Cell>
const APPROVED_FIREPLACE_RASTER_RGBA_SHA256 = '7159c136defe3ea9432293901ca3603349a71655231e6c75da3488b3773e6cbc'

interface AssetManifest {
  assets: readonly { src: string }[]
}

interface Audit {
  errors: string[]
  requests: Set<string>
}

const parseCell = (value: string | null): Cell => {
  const [x, y] = (value ?? '').split(',').map(Number)
  if (!Number.isInteger(x) || !Number.isInteger(y)) throw new Error(`Invalid data-hero-cell: ${value}`)
  return { x, y }
}

const parseCamera = (value: string | null): { x: number; y: number; scale: number } => {
  const [x, y, scale] = (value ?? '').split(',').map(Number)
  if (![x, y, scale].every(Number.isFinite) || scale <= 0) throw new Error(`Invalid data-camera: ${value}`)
  return { x, y, scale }
}

const cellCenter = (cell: Cell) => ({
  x: cell.x * WORLD.cellSize + WORLD.cellSize / 2,
  y: cell.y * WORLD.cellSize + WORLD.cellSize / 2,
})

const installAudit = (page: Page): Audit => {
  const expectedOrigin = 'http://127.0.0.1:5173'
  const audit: Audit = { errors: [], requests: new Set() }
  page.on('pageerror', (error) => audit.errors.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') audit.errors.push(`console: ${message.text()}`)
  })
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.origin !== expectedOrigin) audit.errors.push(`external request: ${request.url()}`)
    else audit.requests.add(url.pathname)
  })
  page.on('response', (response) => {
    const url = new URL(response.url())
    if (url.origin === expectedOrigin && response.status() >= 400) {
      audit.errors.push(`failed local response ${response.status()}: ${url.pathname}`)
    }
  })
  return audit
}

const canvasFor = (page: Page) => page.getByRole('img', { name: 'Сказочный замок' })

const waitForCameraStable = async (page: Page): Promise<void> => {
  const canvas = canvasFor(page)
  await expect
    .poll(async () => {
      const first = parseCamera(await canvas.getAttribute('data-camera'))
      await page.waitForTimeout(80)
      const second = parseCamera(await canvas.getAttribute('data-camera'))
      return Math.hypot(first.x - second.x, first.y - second.y)
    })
    .toBeLessThan(0.75)
}

const screenPointForWorld = async (page: Page, worldPoint: { x: number; y: number }) => {
  const canvas = canvasFor(page)
  const [box, camera] = await Promise.all([
    canvas.boundingBox(),
    canvas.getAttribute('data-camera').then(parseCamera),
  ])
  if (box === null) throw new Error('Canvas has no bounding box')
  return {
    x: box.x + (worldPoint.x - camera.x) * camera.scale,
    y: box.y + (worldPoint.y - camera.y) * camera.scale,
    box,
  }
}

const assertCanvasOwnsPoint = async (page: Page, point: { x: number; y: number }): Promise<void> => {
  const tagName = await page.evaluate(
    ({ x, y }) => document.elementFromPoint(x, y)?.tagName ?? '',
    { x: point.x, y: point.y },
  )
  expect(tagName).toBe('CANVAS')
}

const clickWorld = async (page: Page, worldPoint: { x: number; y: number }): Promise<void> => {
  const point = await screenPointForWorld(page, worldPoint)
  expect(point.x).toBeGreaterThanOrEqual(point.box.x)
  expect(point.x).toBeLessThanOrEqual(point.box.x + point.box.width)
  expect(point.y).toBeGreaterThanOrEqual(point.box.y)
  expect(point.y).toBeLessThanOrEqual(point.box.y + point.box.height)
  await assertCanvasOwnsPoint(page, point)
  await page.mouse.click(point.x, point.y)
}

const expectBlockedWorldPoint = async (
  page: Page,
  label: string,
  worldPoint: { x: number; y: number },
): Promise<void> => {
  const canvas = canvasFor(page)
  const blockedMark = page.getByTestId('path-blocked-mark')
  await expect(blockedMark, `${label}: previous blocked marker cleared`).toHaveCount(0)
  const before = await canvas.getAttribute('data-hero-cell')
  if (before === null) throw new Error(`${label}: Canvas did not expose data-hero-cell`)
  await clickWorld(page, worldPoint)
  await expect(blockedMark, `${label}: blocked marker`).toBeVisible()
  await expect(canvas, `${label}: hero cell unchanged`).toHaveAttribute('data-hero-cell', before)
}

const moveToCell = async (page: Page, target: Cell): Promise<void> => {
  const canvas = canvasFor(page)
  for (let segment = 0; segment < 40; segment += 1) {
    const current = parseCell(await canvas.getAttribute('data-hero-cell'))
    if (current.x === target.x && current.y === target.y) {
      await expect(canvas).toHaveAttribute('data-runtime-mode', 'idle')
      await waitForCameraStable(page)
      return
    }
    const path = findPath(WORLD.grid, current, target)
    if (path === null) throw new Error(`No walkable path from ${current.x},${current.y} to ${target.x},${target.y}`)
    await waitForCameraStable(page)
    const camera = parseCamera(await canvas.getAttribute('data-camera'))
    const box = await canvas.boundingBox()
    if (box === null) throw new Error('Canvas has no bounding box')
    let chosen: Cell | null = null
    for (let index = path.length - 1; index >= 1; index -= 1) {
      const world = cellCenter(path[index])
      const x = box.x + (world.x - camera.x) * camera.scale
      const y = box.y + (world.y - camera.y) * camera.scale
      if (
        x >= box.x + 100 &&
        x <= box.x + box.width - 100 &&
        y >= box.y + 120 &&
        y <= box.y + box.height - 80
      ) {
        chosen = path[index]
        break
      }
    }
    if (chosen === null) throw new Error(`No visible path segment toward ${target.x},${target.y}`)
    const expected = lowerPortalTargetCell(cellCenter(chosen), cellCenter(current)) ?? chosen
    await clickWorld(page, cellCenter(chosen))
    await expect(canvas).toHaveAttribute('data-hero-cell', `${expected.x},${expected.y}`, { timeout: 20_000 })
    await expect(canvas).toHaveAttribute('data-runtime-mode', 'idle', { timeout: 20_000 })
  }
  throw new Error(`Exceeded movement segment limit for ${target.x},${target.y}`)
}

const hoverCharacter = async (page: Page, id: CharacterId): Promise<void> => {
  const canvas = canvasFor(page)
  const point = await screenPointForWorld(page, WORLD.npcs[id].position)
  await assertCanvasOwnsPoint(page, point)
  await page.mouse.move(point.x, point.y)
  await expect(canvas).toHaveAttribute('data-hovered-character', id)
}

const clickCharacter = async (page: Page, id: CharacterId): Promise<void> => {
  const point = await screenPointForWorld(page, WORLD.npcs[id].position)
  await assertCanvasOwnsPoint(page, point)
  await page.mouse.click(point.x, point.y)
}

const clickCompanion = async (page: Page, id: CompanionId): Promise<void> => {
  await waitForCameraStable(page)
  const diagnosticPoint = await screenPointForWorld(page, WORLD.companions[id].position)
  const hotspotBox = await page.getByRole('button', { name: COMPANION_CONTENT[id].inspectLabel }).boundingBox()
  if (hotspotBox === null) throw new Error(`Companion hotspot ${id} has no bounding box`)
  const point = {
    x: hotspotBox.x + hotspotBox.width / 2,
    y: hotspotBox.y + hotspotBox.height,
  }
  expect(point.x).toBeCloseTo(diagnosticPoint.x, 0)
  expect(point.y).toBeCloseTo(diagnosticPoint.y, 0)
  await assertCanvasOwnsPoint(page, point)
  await page.mouse.move(point.x, point.y)
  await expect(canvasFor(page)).toHaveAttribute('data-hovered-companion', id)
  await page.mouse.click(point.x, point.y)
}

const clickGift = async (page: Page, id: CharacterId): Promise<void> => {
  const hotspot = page.getByRole('button', {
    name: `Осмотреть подарок хранителя: ${QUEST_CONTENT[id].name}`,
  })
  await expect(hotspot).toBeVisible()
  const [hotspotBox, giftPoint] = await Promise.all([
    hotspot.boundingBox(),
    screenPointForWorld(page, WORLD.gifts[id].position),
  ])
  if (hotspotBox === null) throw new Error(`Gift hotspot ${id} has no bounding box`)
  expect(hotspotBox.x + hotspotBox.width / 2).toBeCloseTo(giftPoint.x, 0)
  expect(hotspotBox.y + hotspotBox.height / 2).toBeCloseTo(giftPoint.y, 0)
  await clickWorld(page, WORLD.gifts[id].position)
}

const startStory = async (page: Page): Promise<void> => {
  const title = page.locator('.title-screen')
  await expect(title).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Ксюша и Замок пяти тайн' })).toBeVisible()
  await expect(title.locator('h1 span')).toHaveText(['Ксюша и', 'Замок пяти тайн'])
  await expect(page.getByRole('button', { name: 'Войти в сказку' })).toBeVisible()
  await expect(title.locator('h1, button')).toHaveCount(2)
  const exactOutsideStart = page.waitForFunction(
    () => {
      const castleCanvas = document.querySelector('canvas[aria-label="Сказочный замок"]')
      return (
        castleCanvas?.getAttribute('data-runtime-mode') === 'intro-entry' &&
        castleCanvas.getAttribute('data-entry-stage') === 'opening' &&
        castleCanvas.getAttribute('data-hero-cell') === '50,67'
      )
    },
    undefined,
    { polling: 'raf', timeout: 15_000 },
  )
  await page.getByRole('button', { name: 'Войти в сказку' }).click()
  const outsideStartHandle = await exactOutsideStart
  await outsideStartHandle.dispose()

  const canvas = canvasFor(page)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(canvas).toHaveAttribute('data-runtime-mode', 'intro-entry')
  const entryCaptureReady = page.waitForFunction(
    ({ startRow }) => {
      const castleCanvas = document.querySelector('canvas[aria-label="Сказочный замок"]')
      if (castleCanvas === null) return false
      const heroRow = Number(castleCanvas.getAttribute('data-hero-cell')?.split(',')[1])
      return (
        castleCanvas.getAttribute('data-entry-stage') === 'entering' &&
        Number(castleCanvas.getAttribute('data-gate-openness')) === 1 &&
        heroRow <= 61 &&
        heroRow > startRow
      )
    },
    { startRow: Math.floor(WORLD.heroStart.y / WORLD.cellSize) },
    { polling: 'raf', timeout: 15_000 },
  )
  await expect
    .poll(async () => {
      const progress = Number(await canvas.getAttribute('data-entry-progress'))
      const gateOpenness = Number(await canvas.getAttribute('data-gate-openness'))
      const heroCell = parseCell(await canvas.getAttribute('data-hero-cell'))
      return (
        (await canvas.getAttribute('data-entry-stage')) === 'entering' &&
        progress > 0 &&
        progress < 1 &&
        gateOpenness === 1 &&
        heroCell.y > Math.floor(WORLD.heroStart.y / WORLD.cellSize)
      )
    }, { intervals: [25, 50, 100], timeout: 15_000 })
    .toBe(true)
  const captureHandle = await entryCaptureReady
  await captureHandle.dispose()
  const entryViewport = page.viewportSize()!
  await page.screenshot({
    path: resolve(process.cwd(), `docs/qa/entry-${entryViewport.width}x${entryViewport.height}.png`),
  })

  const intro = page.getByRole('dialog')
  await expect(intro).toContainText(INTRO, { timeout: 12_000 })
  await expect(canvas).toHaveAttribute('data-entry-stage', 'finished')
  await expect(canvas).toHaveAttribute('data-entry-progress', '1.00')
  await expect(canvas).toHaveAttribute('data-gate-openness', '0.00')
  await intro.click({ position: { x: 80, y: 80 } })
  await page.getByRole('button', { name: 'Продолжить' }).click()
  await page.locator('.game-canvas__hotspot[aria-label="Поговорить с Фраем"]').waitFor({ state: 'attached', timeout: 12_000 })
  await expect(canvasFor(page)).toHaveAttribute('data-runtime-mode', 'idle')
  await waitForCameraStable(page)
}

const expectedGiftStates = (openIds: readonly CharacterId[]): string => {
  const open = new Set(openIds)
  return CHARACTER_IDS.map((id) => `${id}=${open.has(id) ? 'open' : 'enchanted'}`).join(',')
}

const revealCharacter = async (
  page: Page,
  id: CharacterId,
  alreadyOpen: readonly CharacterId[],
  isFinal: boolean,
): Promise<void> => {
  const canvas = canvasFor(page)
  await moveToCell(page, APPROACH_BY_ID[id])
  await hoverCharacter(page, id)
  await clickCharacter(page, id)
  const dialogue = page.getByRole('dialog')
  await expect(dialogue).toBeVisible({ timeout: 20_000 })
  await expect(canvas).toHaveAttribute(
    'data-hero-cell',
    `${WORLD.npcs[id].interactionCell.x},${WORLD.npcs[id].interactionCell.y}`,
  )
  await dialogue.click({ position: { x: 90, y: 80 } })
  await page.getByRole('button', { name: 'Я отгадала!' }).click()
  const success = page.getByRole('dialog')
  await expect(success).toContainText(QUEST_CONTENT[id].successText)
  await expect(page.locator('.progress-plaque')).toHaveText(`Раскрыто тайн: ${alreadyOpen.length} из 5`)
  await expect(canvas).toHaveAttribute('data-gift-states', expectedGiftStates(alreadyOpen))
  await success.click({ position: { x: 90, y: 80 } })
  const revealButton = page.getByRole('button', { name: 'Раскрыть подарок' })
  await expect(revealButton).toBeVisible()
  await page.waitForTimeout(900)
  await expect(success).toBeVisible()
  await expect(revealButton).toBeVisible()
  await expect(page.locator('.progress-plaque')).toHaveText(`Раскрыто тайн: ${alreadyOpen.length} из 5`)
  await expect(canvas).toHaveAttribute('data-gift-states', expectedGiftStates(alreadyOpen))
  await revealButton.click()
  await expect(canvas).toHaveAttribute('data-reveal-label', QUEST_CONTENT[id].giftLabel)
  await expect(canvas).toHaveAttribute('data-runtime-mode', isFinal ? 'reveal-final' : 'reveal')
  if (isFinal) {
    await expect(page.getByRole('dialog', { name: 'Ксюша, с днём рождения, моя принцесса!' })).toHaveCount(0)
    const reducedMotion = await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    if (!reducedMotion) {
      await expect(canvas).toHaveAttribute('data-reveal-stage', 'label')
      await expect
        .poll(async () => Number(await canvas.getAttribute('data-reveal-progress')))
        .toBeGreaterThanOrEqual(0.75)
      await expect(canvas).toHaveAttribute('data-runtime-mode', 'reveal-final')
      expect(Number(await canvas.getAttribute('data-reveal-progress'))).toBeLessThan(0.88)
      const viewport = page.viewportSize()!
      await page.screenshot({ path: resolve(process.cwd(), `docs/qa/final-reveal-${viewport.width}x${viewport.height}.png`) })
    }
  }
  const nextOpen = [...alreadyOpen, id]
  await expect(page.locator('.progress-plaque')).toHaveText(`Раскрыто тайн: ${nextOpen.length} из 5`, { timeout: 12_000 })
  await expect(canvas).toHaveAttribute('data-gift-states', expectedGiftStates(nextOpen))
  await expect(canvas).toHaveAttribute('data-reveal-label', '')
  const giftInfo = page.getByRole('dialog', { name: 'Тайна раскрыта!' })
  await expect(giftInfo).toBeVisible()
  await expect(giftInfo.getByText(QUEST_CONTENT[id].giftLabel, { exact: true })).toBeVisible()
  await page.waitForTimeout(1_200)
  await expect(giftInfo).toBeVisible()
  await expect(giftInfo.getByText(QUEST_CONTENT[id].giftLabel, { exact: true })).toBeVisible()
  const finale = page.getByRole('dialog', { name: 'Ксюша, с днём рождения, моя принцесса!' })
  await expect(finale).toHaveCount(0)
  await giftInfo.getByRole('button', { name: 'Продолжить' }).click()
  if (isFinal) await expect(finale).toBeVisible()
  else await expect(finale).toHaveCount(0)
}

const verifyAudit = (audit: Audit): void => {
  const manifest = JSON.parse(
    readFileSync(resolve(process.cwd(), 'public/assets/manifest.json'), 'utf8'),
  ) as AssetManifest
  for (const { src } of manifest.assets) expect(audit.requests.has(src)).toBe(true)
  expect(audit.requests.has('/assets/manifest.json')).toBe(true)
  expect(audit.errors).toEqual([])
}

test('changes the baked castle only inside the approved fireplace-chair crop', async ({ page }) => {
  await page.goto('/')
  const raster = await page.evaluate(async () => {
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
    let insideUnion = 0
    let outsideUnion = 0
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
      const insideOldChair = x >= 2280 && x < 2470 && y >= 1070 && y < 1320
      const insideNewChair = x >= 2344 && x < 2534 && y >= 958 && y < 1208
      if (insideOldChair || insideNewChair) insideUnion += 1
      else outsideUnion += 1
    }
    const digest = await crypto.subtle.digest('SHA-256', afterPixels)
    const decodedRgbaSha256 = [...new Uint8Array(digest)]
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')
    return { insideUnion, outsideUnion, decodedRgbaSha256 }
  })

  expect.soft(raster.outsideUnion).toBe(0)
  expect.soft(raster.insideUnion).toBeGreaterThan(0)
  expect.soft(raster.decodedRgbaSha256).toBe(APPROVED_FIREPLACE_RASTER_RGBA_SHA256)
})

test('painted lower door edges route through the matching openings', async ({ page }) => {
  await page.goto('/')
  await startStory(page)
  const canvas = canvasFor(page)

  await moveToCell(page, { x: 40, y: 35 })
  await clickWorld(page, { x: 992, y: 1163 })
  await expect(canvas).toHaveAttribute('data-hero-cell', '29,35', { timeout: 20_000 })
  await expect(page.locator('.game-canvas [role="status"]')).toHaveText('Текущая комната: Зимний сад')

  await clickWorld(page, { x: 992, y: 1041 })
  await expect(canvas).toHaveAttribute('data-hero-cell', '32,32', { timeout: 20_000 })
  await expect(page.locator('.game-canvas [role="status"]')).toHaveText('Текущая комната: Парадный холл')

  await moveToCell(page, { x: 60, y: 35 })
  await clickWorld(page, { x: 2208, y: 1163 })
  await expect(canvas).toHaveAttribute('data-hero-cell', '70,35', { timeout: 20_000 })
  await expect(page.locator('.game-canvas [role="status"]')).toHaveText('Текущая комната: Каминная')

  await clickWorld(page, { x: 2208, y: 1041 })
  await expect(canvas).toHaveAttribute('data-hero-cell', '67,32', { timeout: 20_000 })
  await expect(page.locator('.game-canvas [role="status"]')).toHaveText('Текущая комната: Парадный холл')
})

test('real Canvas blocks named raster obstacles and reaches the exact table fringe', async ({ page }) => {
  await page.goto('/')
  await startStory(page)
  const viewport = page.viewportSize()!
  const canvas = canvasFor(page)

  await moveToCell(page, { x: 45, y: 37 })
  await expect(canvas).toHaveAttribute('data-hero-cell', '45,37')
  await expectBlockedWorldPoint(page, 'visible table center', WORLD.tableCenter)

  await moveToCell(page, { x: 40, y: 29 })
  await expectBlockedWorldPoint(page, 'hall console', { x: 1100, y: 900 })

  for (const clearedCell of [
    { x: 34, y: 21 },
    { x: 35, y: 24 },
    { x: 64, y: 21 },
    { x: 65, y: 24 },
  ]) {
    await moveToCell(page, clearedCell)
    await expect(canvas).toHaveAttribute('data-hero-cell', `${clearedCell.x},${clearedCell.y}`)
  }

  for (const oldPlantCell of [
    { x: 43, y: 25 },
    { x: 56, y: 25 },
  ] as const) {
    await moveToCell(page, oldPlantCell)
    await expect(canvas).toHaveAttribute('data-hero-cell', `${oldPlantCell.x},${oldPlantCell.y}`)
  }

  await moveToCell(page, { x: 50, y: 26 })
  await expectBlockedWorldPoint(page, 'west throne-entry plant at 1448,684', { x: 1448, y: 684 })
  await expectBlockedWorldPoint(page, 'east throne-entry plant at 1752,684', { x: 1752, y: 684 })

  for (const passageCell of [
    { x: 47, y: 21 },
    { x: 50, y: 18 },
    { x: 52, y: 21 },
  ] as const) {
    await moveToCell(page, passageCell)
    await expect(canvas).toHaveAttribute('data-hero-cell', `${passageCell.x},${passageCell.y}`)
  }

  await moveToCell(page, { x: 28, y: 40 })
  await expectBlockedWorldPoint(page, 'garden foliage', { x: 700, y: 1000 })

  await moveToCell(page, { x: 50, y: 18 })
  await expectBlockedWorldPoint(page, 'throne bench outside the companion hitbox', { x: 1480, y: 450 })

  await moveToCell(page, { x: 78, y: 19 })
  await expectBlockedWorldPoint(page, 'mirror chaise', { x: 2950, y: 550 })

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

  await moveToCell(page, { x: 50, y: 50 })
  const beforeCrownClick = await canvas.getAttribute('data-hero-cell')
  await clickWorld(page, { x: 1600, y: 1680 })
  await expect(page.getByText('За воротами подождёт обычный мир — сегодня все дороги ведут к тайнам замка')).toBeVisible()
  await expect(canvas).toHaveAttribute('data-hero-cell', beforeCrownClick ?? '')
})

test('completes the free-order Canvas quest, stays, repeats, and reloads without persistence', async ({ page }, testInfo) => {
  const audit = installAudit(page)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  const viewport = page.viewportSize()!
  await expect(page.locator('.title-screen')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Ксюша и Замок пяти тайн' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Войти в сказку' })).toBeVisible()
  await page.screenshot({ path: resolve(process.cwd(), `docs/qa/title-${viewport.width}x${viewport.height}.png`) })
  await startStory(page)
  const canvas = canvasFor(page)
  await expect(page.locator('.progress-plaque')).toHaveText('Раскрыто тайн: 0 из 5')
  await expect(page.locator('.sound-toggle')).toHaveAttribute('aria-label', 'Звук')
  await expect(page.locator('.game-notice, .dialogue-panel')).toHaveCount(0)
  await expect(canvas).toHaveAttribute('data-hovered-character', '')

  await moveToCell(page, { x: 50, y: 43 })
  await clickGift(page, 'fry')
  const lockedGift = page.getByRole('dialog', { name: 'Подарок ещё под чарами' })
  await expect(lockedGift).toContainText('Сначала отгадай загадку его хранителя — тогда чары спадут.')
  await expect(page.locator('.progress-plaque')).toHaveText('Раскрыто тайн: 0 из 5')
  await expect(canvas).toHaveAttribute('data-gift-states', expectedGiftStates([]))
  await page.waitForTimeout(1_200)
  await expect(lockedGift).toBeVisible()
  await lockedGift.getByRole('button', { name: 'Вернуться к поискам' }).click()
  await expect(lockedGift).toHaveCount(0)
  await expect(page.locator('.progress-plaque')).toHaveText('Раскрыто тайн: 0 из 5')

  await moveToCell(page, { x: 50, y: 46 })
  await page.screenshot({ path: resolve(process.cwd(), `docs/qa/game-${viewport.width}x${viewport.height}.png`) })

  const roomShotNames: Partial<Record<CharacterId, string>> = {
    jessie: 'garden',
    zhenya: 'throne',
    lena: 'mirror',
  }
  for (const { id, roomId, approach } of TOUR) {
    await moveToCell(page, approach)
    await expect(page.locator('.game-canvas [role="status"]')).toHaveText(`Текущая комната: ${ROOM_LABELS[roomId]}`)
    await hoverCharacter(page, id)
    await waitForCameraStable(page)
    const shotName = roomShotNames[id]
    if (shotName !== undefined) {
      await page.screenshot({
        path: resolve(process.cwd(), `docs/qa/${shotName}-${viewport.width}x${viewport.height}.png`),
      })
    }
    if (id === 'zhenya') {
      const progressBeforeCompanions = await page.locator('.progress-plaque').textContent()
      const giftStatesBeforeCompanions = await canvas.getAttribute('data-gift-states')
      await expect(canvas).toHaveAttribute(
        'data-companion-frames',
        /kapuchinator=kapuchinator-idle-[0-3],pashtet=pashtet-idle-[0-3]/,
      )
      const framesBefore = await canvas.getAttribute('data-companion-frames')
      await expect
        .poll(() => canvas.getAttribute('data-companion-frames'), { intervals: [100], timeout: 1800 })
        .not.toBe(framesBefore)

      await clickCompanion(page, 'kapuchinator')
      const kapuchinator = page.getByRole('dialog', { name: 'Капучинатор' })
      await expect(kapuchinator).toContainText(COMPANION_CONTENT.kapuchinator.initialText)
      await kapuchinator.getByRole('button', { name: 'Погладить' }).click()
      await expect(kapuchinator).toContainText(COMPANION_CONTENT.kapuchinator.pettedText)
      await expect(canvas).toHaveAttribute('data-companion-heart', 'kapuchinator')
      await expect(canvas).toHaveAttribute('data-companion-frames', /kapuchinator=kapuchinator-petted/)
      await page.screenshot({
        path: resolve(process.cwd(), `docs/qa/companions-${viewport.width}x${viewport.height}.png`),
      })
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
    }
  }

  await clickCharacter(page, 'fry')
  await expect(canvas).toHaveAttribute(
    'data-hero-cell',
    `${WORLD.npcs.fry.interactionCell.x},${WORLD.npcs.fry.interactionCell.y}`,
    { timeout: 20_000 },
  )
  const fryDialogue = page.getByRole('dialog')
  await expect(fryDialogue).toBeVisible()
  await fryDialogue.click({ position: { x: 90, y: 80 } })
  for (const line of QUEST_CONTENT.fry.riddleLines) await expect(fryDialogue).toContainText(line)
  await page.screenshot({ path: resolve(process.cwd(), `docs/qa/dialogue-${viewport.width}x${viewport.height}.png`) })
  const heroWhileDialogue = await canvas.getAttribute('data-hero-cell')
  const box = await canvas.boundingBox()
  if (box === null) throw new Error('Canvas has no bounding box')
  const safeCanvasPoint = { x: box.x + box.width / 2, y: box.y + 120 }
  await assertCanvasOwnsPoint(page, safeCanvasPoint)
  await page.mouse.click(safeCanvasPoint.x, safeCanvasPoint.y)
  await expect(canvas).toHaveAttribute('data-hero-cell', heroWhileDialogue ?? '')
  await page.getByRole('button', { name: 'Мне нужно подумать' }).click()
  await expect(page.locator('.progress-plaque')).toHaveText('Раскрыто тайн: 0 из 5')

  await moveToCell(page, { x: 45, y: 37 })
  await expectBlockedWorldPoint(page, 'visible table center in the full quest', WORLD.tableCenter)

  await moveToCell(page, { x: 50, y: 50 })
  const beforeBlocked = await canvas.getAttribute('data-hero-cell')
  await clickWorld(page, { x: 1600, y: 1900 })
  await expect(page.getByText('За воротами подождёт обычный мир — сегодня все дороги ведут к тайнам замка')).toBeVisible()
  await expect(canvas).toHaveAttribute('data-hero-cell', beforeBlocked ?? '')

  const open: CharacterId[] = []
  for (const id of REVEAL_ORDER) {
    await revealCharacter(page, id, open, open.length === 4)
    open.push(id)
    if (open.length === 1) {
      await moveToCell(page, { x: 50, y: 43 })
      const progressBeforeReread = await page.locator('.progress-plaque').textContent()
      const giftsBeforeReread = await canvas.getAttribute('data-gift-states')
      await clickGift(page, id)
      const openedGift = page.getByRole('dialog', { name: 'Тайна раскрыта!' })
      await expect(openedGift.getByText(QUEST_CONTENT[id].giftLabel, { exact: true })).toBeVisible()
      await page.waitForTimeout(1_200)
      await expect(openedGift).toBeVisible()
      await expect(page.locator('.progress-plaque')).toHaveText(progressBeforeReread ?? '')
      await expect(canvas).toHaveAttribute('data-gift-states', giftsBeforeReread ?? '')
      await page.screenshot({ path: resolve(process.cwd(), `docs/qa/gift-info-${viewport.width}x${viewport.height}.png`) })
      await openedGift.getByRole('button', { name: 'Продолжить' }).click()
      await expect(openedGift).toHaveCount(0)
      await expect(page.locator('.progress-plaque')).toHaveText(progressBeforeReread ?? '')
    }
    if (open.length === 2) {
      const heroBeforeResize = await canvas.getAttribute('data-hero-cell')
      const giftsBeforeResize = await canvas.getAttribute('data-gift-states')
      const resized = viewport.width === 1440 ? { width: 1280, height: 720 } : { width: 1366, height: 768 }
      await page.setViewportSize(resized)
      await expect(page.locator('.progress-plaque')).toHaveText('Раскрыто тайн: 2 из 5')
      await expect(canvas).toHaveAttribute('data-hero-cell', heroBeforeResize ?? '')
      await expect(canvas).toHaveAttribute('data-gift-states', giftsBeforeResize ?? '')
      await page.setViewportSize(viewport)
      await waitForCameraStable(page)

      const progressBeforeSound = await page.locator('.progress-plaque').textContent()
      await page.getByRole('button', { name: 'Звук' }).click()
      await expect(page.getByRole('button', { name: 'Звук' })).toHaveAttribute('aria-pressed', 'false')
      await page.getByRole('button', { name: 'Звук' }).click()
      await expect(page.getByRole('button', { name: 'Звук' })).toHaveAttribute('aria-pressed', 'true')
      await expect(page.locator('.progress-plaque')).toHaveText(progressBeforeSound ?? '')
    }
    if (open.length === 4) {
      await expect(page.getByRole('dialog', { name: 'Ксюша, с днём рождения, моя принцесса!' })).toHaveCount(0)
    }
  }

  const finale = page.getByRole('dialog', { name: 'Ксюша, с днём рождения, моя принцесса!' })
  await expect(finale).toBeVisible()
  await expect(finale).toContainText('Все пять тайн раскрыты, но главное сокровище этого замка — ты.')
  await expect(finale).toContainText('Я люблю тебя. Твой Женя ❤️')
  await page.screenshot({ path: resolve(process.cwd(), `docs/qa/finale-${viewport.width}x${viewport.height}.png`) })
  await page.getByRole('button', { name: 'Остаться в замке' }).click()
  await expect(page.locator('.progress-plaque')).toHaveText('Раскрыто тайн: 5 из 5')
  await expect(canvas).toHaveAttribute('data-gift-states', expectedGiftStates(CHARACTER_IDS))

  await moveToCell(page, APPROACH_BY_ID.panda)
  await clickCharacter(page, 'panda')
  const completed = page.getByRole('dialog')
  await expect(completed).toContainText(QUEST_CONTENT.panda.completedText)
  await expect(page.getByRole('button', { name: 'Я отгадала!' })).toHaveCount(0)
  await expect(canvas).toHaveAttribute('data-reveal-label', '')
  await page.keyboard.press('Escape')
  await expect(completed).toHaveCount(0)
  await expect(page.locator('.progress-plaque')).toHaveText('Раскрыто тайн: 5 из 5')

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Ксюша и Замок пяти тайн' })).toBeVisible()
  await startStory(page)
  await expect(page.locator('.progress-plaque')).toHaveText('Раскрыто тайн: 0 из 5')
  await expect(canvasFor(page)).toHaveAttribute('data-gift-states', expectedGiftStates([]))
  verifyAudit(audit)
  await testInfo.attach('final-state', { body: Buffer.from('completed/stay/reload passed'), contentType: 'text/plain' })
})

test('the finale restart button returns to the exact fresh two-line title', async ({ page }) => {
  const audit = installAudit(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await startStory(page)
  const open: CharacterId[] = []
  for (const id of REVEAL_ORDER) {
    await revealCharacter(page, id, open, open.length === 4)
    open.push(id)
  }
  await page.getByRole('button', { name: 'Начать сказку заново' }).click()
  await expect(page.getByRole('heading', { name: 'Ксюша и Замок пяти тайн' })).toBeVisible()
  await expect(page.locator('.title-screen h1 span')).toHaveText(['Ксюша и', 'Замок пяти тайн'])
  await startStory(page)
  await expect(page.locator('.progress-plaque')).toHaveText('Раскрыто тайн: 0 из 5')
  await expect(canvasFor(page)).toHaveAttribute('data-gift-states', expectedGiftStates([]))
  verifyAudit(audit)
})
