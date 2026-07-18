import { COMPANION_CONTENT, COMPANION_IDS, type CompanionId } from '../content/companionContent'
import { CHARACTER_IDS, QUEST_CONTENT } from '../content/questContent'
import type { CharacterId, QuestState } from '../quest/types'
import { frameSourceRect, type AssetId, type LoadedGameAssets } from './assets'
import type { Anchor, Rect, Size, Vec2 } from './geometry'
import {
  buildRenderCommands,
  sampleCompanionFrame,
  sampleCompanionHearts,
  sampleHeroFrame,
  sampleNpcFrame,
} from './renderModel'
import type { GameRuntimeSnapshot } from './runtime'
import { SOUTH_GATE_CROWN_TRIANGLE, WORLD, type WorldObject } from './world'

export type GiftRenderState = 'enchanted' | 'revealing' | 'open'

export interface RenderGameFrameOptions {
  hoveredCharacterId: CharacterId | null
  hoveredCompanionId?: CompanionId | null
  companionHeartEffect?: CompanionHeartEffect | null
  reducedMotion?: boolean
  devicePixelRatio?: number
}

export interface CompanionHeartEffect {
  companionId: CompanionId
  progress: number
  reducedMotion: boolean
}

interface SpritePlacement {
  assetId: AssetId
  frameId: string
  position: Vec2
  drawSize?: Size
  anchor?: Anchor
  sourceRect?: Rect
  glow?: string | null
  alpha?: number
}

export interface CastleLightTarget {
  kind: 'window' | 'candle' | 'stained-glass'
  x: number
  y: number
  width: number
  height: number
}

export const CASTLE_LIGHT_TARGETS: readonly CastleLightTarget[] = Object.freeze([
  { kind: 'window', x: 130, y: 805, width: 720, height: 235 },
  { kind: 'window', x: 2370, y: 70, width: 650, height: 220 },
  { kind: 'stained-glass', x: 1375, y: 62, width: 450, height: 230 },
  { kind: 'candle', x: 1045, y: 1000, width: 118, height: 220 },
  { kind: 'candle', x: 2037, y: 1000, width: 118, height: 220 },
  { kind: 'candle', x: 1390, y: 340, width: 80, height: 92 },
  { kind: 'candle', x: 1730, y: 340, width: 80, height: 92 },
])

export const SOUTH_GATE_RENDER_GEOMETRY = Object.freeze({
  frameSource: { x: 768, y: 768, width: 256, height: 256 },
  leftStatic: {
    source: { x: 0, y: 0, width: 72, height: 256 },
    destination: { x: 1472, y: 1744, width: 72, height: 256 },
  },
  rightStatic: {
    source: { x: 184, y: 0, width: 72, height: 256 },
    destination: { x: 1656, y: 1744, width: 72, height: 256 },
  },
  movingCenter: {
    source: { x: 72, y: 36, width: 112, height: 200 },
    destination: { x: 1544, y: 1780, width: 112, height: 200 },
    liftDistance: 320,
  },
  portal: {
    peak: SOUTH_GATE_CROWN_TRIANGLE.peak,
    left: SOUTH_GATE_CROWN_TRIANGLE.leftShoulder.x,
    right: SOUTH_GATE_CROWN_TRIANGLE.rightShoulder.x,
    shoulderY: SOUTH_GATE_CROWN_TRIANGLE.leftShoulder.y,
    bottom: 1972,
  },
})

const traceSouthPortal = (context: CanvasRenderingContext2D): void => {
  const { portal } = SOUTH_GATE_RENDER_GEOMETRY
  context.beginPath()
  context.moveTo(portal.peak.x, portal.peak.y)
  context.lineTo(portal.right, portal.shoulderY)
  context.lineTo(portal.right, portal.bottom)
  context.lineTo(portal.left, portal.bottom)
  context.lineTo(portal.left, portal.shoulderY)
  context.closePath()
}

const drawSouthPortalMask = (context: CanvasRenderingContext2D): void => {
  const { portal } = SOUTH_GATE_RENDER_GEOMETRY
  context.save()
  context.fillStyle = '#1b121d'
  context.beginPath()
  context.moveTo(portal.peak.x, portal.peak.y)
  context.lineTo(portal.right, portal.shoulderY)
  context.lineTo(portal.left, portal.shoulderY)
  context.closePath()
  context.fill()
  context.fillRect(portal.left, portal.shoulderY, portal.right - portal.left, portal.bottom - portal.shoulderY)
  context.globalAlpha = 0.5
  context.fillStyle = '#382331'
  context.beginPath()
  context.moveTo(portal.peak.x, portal.peak.y + 18)
  context.lineTo(portal.right - 8, portal.shoulderY + 8)
  context.lineTo(portal.left + 8, portal.shoulderY + 8)
  context.closePath()
  context.fill()
  context.fillRect(
    portal.left + 8,
    portal.shoulderY + 8,
    portal.right - portal.left - 16,
    portal.bottom - portal.shoulderY - 16,
  )
  context.globalAlpha = 0.62
  context.fillStyle = '#6f3f38'
  context.fillRect(portal.left, portal.bottom - 8, portal.right - portal.left, 8)
  context.restore()
}

const drawSouthGate = (
  context: CanvasRenderingContext2D,
  assets: LoadedGameAssets,
  object: WorldObject,
  gateOpenness: number,
): void => {
  if (gateOpenness <= 0) {
    drawSprite(context, assets, {
      assetId: 'castle-props',
      frameId: object.assetFrameId,
      position: object.worldPosition,
      drawSize: object.drawSize,
      anchor: object.anchor,
    })
    return
  }

  const image = assets.images['castle-props']
  const frame = frameSourceRect(assets.definitions['castle-props'], object.assetFrameId)
  const { leftStatic, rightStatic, movingCenter } = SOUTH_GATE_RENDER_GEOMETRY
  const drawSlice = (
    source: Rect,
    destination: Rect,
    offsetY = 0,
  ): void => {
    context.drawImage(
      image,
      frame.x + source.x,
      frame.y + source.y,
      source.width,
      source.height,
      destination.x,
      destination.y + offsetY,
      destination.width,
      destination.height,
    )
  }

  drawSlice(leftStatic.source, leftStatic.destination)
  drawSlice(rightStatic.source, rightStatic.destination)
  context.save()
  traceSouthPortal(context)
  context.clip()
  drawSlice(movingCenter.source, movingCenter.destination, -movingCenter.liftDistance * gateOpenness)
  context.restore()
}

const giftState = (state: QuestState, characterId: CharacterId): GiftRenderState => {
  if (state.revealedCharacterIds.includes(characterId)) return 'open'
  if (state.phase === 'reveal' && state.pendingRevealId === characterId) return 'revealing'
  return 'enchanted'
}

export const giftStatesForQuest = (state: QuestState): Readonly<Record<CharacterId, GiftRenderState>> =>
  Object.fromEntries(CHARACTER_IDS.map((id) => [id, giftState(state, id)])) as Record<CharacterId, GiftRenderState>

export const serializeGiftStates = (state: QuestState): string => {
  const states = giftStatesForQuest(state)
  return CHARACTER_IDS.map((id) => `${id}=${states[id]}`).join(',')
}

export const currentRevealLabel = (state: QuestState): string =>
  state.phase === 'reveal' && state.pendingRevealId !== null ? QUEST_CONTENT[state.pendingRevealId].giftLabel : ''

const drawSprite = (
  context: CanvasRenderingContext2D,
  assets: LoadedGameAssets,
  placement: SpritePlacement,
): void => {
  const definition = assets.definitions[placement.assetId]
  const source = placement.sourceRect ?? frameSourceRect(definition, placement.frameId)
  const drawSize = placement.drawSize ?? definition.drawSize
  const anchor = placement.anchor ?? definition.anchor
  const destinationX = placement.position.x - drawSize.width * anchor.x
  const destinationY = placement.position.y - drawSize.height * anchor.y
  context.save()
  context.globalAlpha = placement.alpha ?? 1
  if (placement.glow !== null && placement.glow !== undefined) {
    context.shadowColor = placement.glow
    context.shadowBlur = 18
  }
  context.drawImage(
    assets.images[placement.assetId],
    source.x,
    source.y,
    source.width,
    source.height,
    destinationX,
    destinationY,
    drawSize.width,
    drawSize.height,
  )
  context.restore()
}

const frameForGift = (state: QuestState, runtime: GameRuntimeSnapshot, id: CharacterId): string => {
  const renderState = giftState(state, id)
  if (renderState === 'open') return `${id}-open`
  if (renderState === 'enchanted') return `${id}-enchanted`
  const progress = runtime.reveal?.characterId === id ? runtime.reveal.progress : 0
  if (progress < 0.48) return `${id}-enchanted`
  if (progress < 0.72) return `${id}-colored`
  return `${id}-open`
}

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

const drawRevealEffects = (
  context: CanvasRenderingContext2D,
  assets: LoadedGameAssets,
  runtime: GameRuntimeSnapshot,
  state: QuestState,
): void => {
  const reveal = runtime.reveal
  if (state.phase !== 'reveal' || reveal === null || state.pendingRevealId !== reveal.characterId) return
  const from = runtime.npcs[reveal.characterId].position
  const gift = WORLD.gifts[reveal.characterId].position
  const sample = reveal.sample
  const starPosition = {
    x: from.x + (gift.x - from.x) * sample.starPositionRatio,
    y: from.y + (gift.y - from.y) * sample.starPositionRatio - Math.sin(sample.starPositionRatio * Math.PI) * 90,
  }

  if (sample.stage === 'fly') {
    drawSprite(context, assets, {
      assetId: 'star',
      frameId: 'golden-star',
      position: starPosition,
      alpha: Math.max(0.25, 1 - sample.starPositionRatio * 0.35),
    })
  }

  if (sample.burstAlpha > 0) {
    for (let index = 0; index < 12; index += 1) {
      const angle = (index * Math.PI * 2) / 12
      const radius = 28 + 86 * sample.burstAlpha
      drawSprite(context, assets, {
        assetId: 'star',
        frameId: 'golden-star',
        position: { x: gift.x + Math.cos(angle) * radius, y: gift.y - 48 + Math.sin(angle) * radius },
        drawSize: { width: 28, height: 28 },
        alpha: sample.burstAlpha,
      })
    }
  }

  if (sample.labelAlpha > 0) {
    context.save()
    context.globalAlpha = sample.labelAlpha
    context.fillStyle = '#6f3f38'
    context.fillRect(gift.x - 190, gift.y - 246, 380, 94)
    context.strokeStyle = '#d6aa61'
    context.lineWidth = 5
    context.strokeRect(gift.x - 186, gift.y - 242, 372, 86)
    context.fillStyle = '#fff3df'
    context.font = '700 25px Georgia, serif'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText('Тайна раскрыта!', gift.x, gift.y - 216)
    context.font = '700 20px Georgia, serif'
    context.fillText(QUEST_CONTENT[reveal.characterId].giftLabel, gift.x, gift.y - 180)
    context.restore()
  }

  if (sample.celebrationAlpha <= 0) return
  context.save()
  context.globalCompositeOperation = 'screen'
  for (const target of CASTLE_LIGHT_TARGETS) {
    const lightColor = target.kind === 'stained-glass' ? '#df8fad' : target.kind === 'window' ? '#fff3df' : '#f3ce78'
    context.fillStyle = lightColor
    context.globalAlpha = sample.castleLightAlpha * (target.kind === 'candle' ? 0.09 : 0.08)
    context.fillRect(target.x, target.y, target.width, target.height)
    context.shadowColor = lightColor
    context.shadowBlur = target.kind === 'candle' ? 34 : 46
    context.globalAlpha = sample.castleLightAlpha * (target.kind === 'candle' ? 0.72 : 0.24)
    if (target.kind === 'candle') {
      context.fillRect(target.x + target.width / 2 - 8, target.y + target.height * 0.22, 16, 26)
    } else {
      const insetX = target.width * 0.14
      const insetY = target.height * 0.16
      context.fillRect(target.x + insetX, target.y + insetY, target.width - insetX * 2, target.height - insetY * 2)
    }
    context.shadowBlur = 0
  }
  context.globalAlpha = sample.castleLightAlpha * 0.22
  context.fillStyle = '#f6ddb9'
  context.fillRect(0, 0, WORLD.width, WORLD.height)
  context.globalCompositeOperation = 'source-over'
  context.globalAlpha = sample.celebrationAlpha
  for (const light of sample.orbitLights) {
    context.beginPath()
    context.fillStyle = light.color
    context.arc(
      WORLD.tableCenter.x + Math.cos(light.angle) * 180,
      WORLD.tableCenter.y + 20 + Math.sin(light.angle) * 45,
      13,
      0,
      Math.PI * 2,
    )
    context.fill()
  }
  const particleWidth = Math.max(1, runtime.viewport.x - 16)
  const particleHeight = Math.max(1, runtime.viewport.y - 16)
  for (let index = 0; index < 28; index += 1) {
    const x = runtime.camera.x + ((index * 137 + reveal.progress * 910) % particleWidth)
    const y = runtime.camera.y + ((index * 83 + reveal.progress * 1500) % particleHeight)
    context.globalAlpha = index % 2 === 0 ? sample.petalAlpha : sample.confettiAlpha
    context.fillStyle = index % 3 === 0 ? '#df8fad' : index % 3 === 1 ? '#d6aa61' : '#fff3df'
    context.fillRect(x, y, index % 2 === 0 ? 8 : 12, index % 2 === 0 ? 14 : 6)
  }
  context.restore()
}

const northWalkFrame = (elapsedMs: number): string => `north-walk-${Math.floor(((elapsedMs % 360) + 360) % 360 / 90)}`

const drawActor = (
  context: CanvasRenderingContext2D,
  assets: LoadedGameAssets,
  runtime: GameRuntimeSnapshot,
  state: QuestState,
  actorId: 'ksyusha' | CharacterId,
  glow: string | null,
): void => {
  if (actorId === 'ksyusha') {
    const frame = sampleHeroFrame(runtime.elapsedMs, runtime.hero.moving, runtime.hero.direction)
    drawSprite(context, assets, { ...frame, position: runtime.hero.position, glow })
    return
  }
  const actor = runtime.npcs[actorId]
  const speaking = state.activeCharacterId === actorId && (state.phase === 'dialogue' || state.phase === 'success')
  const frameId = actorId === 'zhenya' && runtime.mode === 'intro-exit'
    ? northWalkFrame(runtime.elapsedMs)
    : sampleNpcFrame(runtime.elapsedMs, speaking, actorId).frameId
  drawSprite(context, assets, { assetId: actorId, frameId, position: actor.position, glow })
}

export const renderGameFrame = (
  context: CanvasRenderingContext2D,
  assets: LoadedGameAssets,
  runtime: GameRuntimeSnapshot,
  state: QuestState,
  options: RenderGameFrameOptions,
): void => {
  const {
    hoveredCharacterId,
    hoveredCompanionId = null,
    companionHeartEffect = null,
    reducedMotion = false,
    devicePixelRatio = globalThis.devicePixelRatio || 1,
  } = options
  const pixelRatio = Math.max(1, devicePixelRatio)
  context.setTransform(1, 0, 0, 1, 0, 0)
  context.clearRect(0, 0, context.canvas.width, context.canvas.height)
  context.imageSmoothingEnabled = false
  const worldScale = pixelRatio * runtime.cameraScale
  context.setTransform(worldScale, 0, 0, worldScale, 0, 0)
  context.translate(-runtime.camera.x, -runtime.camera.y)

  const companionRenderItems = COMPANION_IDS.map((id) => ({
    id: `companion-${id}`,
    layer: 'actor' as const,
    bottomY: WORLD.companions[id].position.y,
    hovered: id === hoveredCompanionId,
  }))
  const renderItems = [
    { id: 'castle-base', layer: 'background' as const, bottomY: 0 },
    ...WORLD.objects.map(({ id, visualMode, worldPosition }) => ({ id, visualMode, bottomY: worldPosition.y })),
    ...companionRenderItems,
    ...CHARACTER_IDS.map((id) => ({ id, layer: 'actor' as const, bottomY: runtime.npcs[id].position.y, hovered: id === hoveredCharacterId })),
    { id: 'ksyusha', layer: 'actor' as const, bottomY: runtime.hero.position.y },
    ...CHARACTER_IDS.map((id) => ({
      id: `gift-${id}`,
      layer: 'actor' as const,
      bottomY: WORLD.gifts[id].position.y + assets.definitions.gifts.drawSize.height / 2,
    })),
  ]
  const objectsById = new Map(WORLD.objects.map((object) => [object.id, object]))

  for (const command of buildRenderCommands(renderItems)) {
    if (command.id === 'castle-base') {
      const base = assets.definitions['castle-base']
      context.drawImage(assets.images['castle-base'], 0, 0, base.drawSize.width, base.drawSize.height)
      if ((runtime.introEntry?.gateOpenness ?? 0) > 0) drawSouthPortalMask(context)
      continue
    }
    const object = objectsById.get(command.id)
    if (object !== undefined) {
      const gateOpenness = object.id === 'closed-south-gate' ? (runtime.introEntry?.gateOpenness ?? 0) : 0
      if (object.id === 'closed-south-gate') {
        drawSouthGate(context, assets, object, gateOpenness)
        continue
      }
      drawSprite(context, assets, {
        assetId: 'castle-props',
        frameId: object.assetFrameId,
        position: object.worldPosition,
        drawSize: object.drawSize,
        anchor: object.anchor,
        sourceRect: object.sourceRect,
      })
      continue
    }
    if (command.id === 'ksyusha') {
      drawActor(context, assets, runtime, state, 'ksyusha', command.glow)
      continue
    }
    if ((CHARACTER_IDS as readonly string[]).includes(command.id)) {
      drawActor(context, assets, runtime, state, command.id as CharacterId, command.glow)
      continue
    }
    if (command.id.startsWith('companion-')) {
      const id = command.id.slice('companion-'.length) as CompanionId
      const companion = WORLD.companions[id]
      const reacting = companionHeartEffect?.companionId === id && companionHeartEffect.progress < 1
      const frame = sampleCompanionFrame(runtime.elapsedMs, id, reacting, reducedMotion)
      drawSprite(context, assets, {
        ...frame,
        position: companion.position,
        drawSize: companion.drawSize,
        glow: command.glow,
      })
      continue
    }
    if (command.id.startsWith('gift-')) {
      const id = command.id.slice(5) as CharacterId
      const lift = runtime.reveal?.characterId === id ? runtime.reveal.sample.giftLift * 84 : 0
      const position = { x: WORLD.gifts[id].position.x, y: WORLD.gifts[id].position.y - lift }
      drawSprite(context, assets, {
        assetId: 'gifts',
        frameId: frameForGift(state, runtime, id),
        position,
      })
      if (
        state.phase === 'reveal' &&
        state.pendingRevealId === id &&
        runtime.reveal?.characterId === id &&
        runtime.reveal.progress >= 0.48 &&
        runtime.reveal.sample.darknessAlpha > 0
      ) {
        drawSprite(context, assets, {
          assetId: 'gifts',
          frameId: `${id}-enchanted`,
          position,
          alpha: runtime.reveal.sample.darknessAlpha,
        })
      }
    }
  }

  if (hoveredCharacterId !== null) {
    drawActorPlaque(
      context,
      runtime.npcs[hoveredCharacterId].position,
      assets.definitions[hoveredCharacterId].drawSize.height,
      QUEST_CONTENT[hoveredCharacterId].name,
    )
  } else if (hoveredCompanionId !== null) {
    const companion = WORLD.companions[hoveredCompanionId]
    drawActorPlaque(
      context,
      companion.position,
      companion.drawSize.height,
      COMPANION_CONTENT[hoveredCompanionId].name,
    )
  }
  drawCompanionHearts(context, companionHeartEffect)
  drawRevealEffects(context, assets, runtime, state)
}
