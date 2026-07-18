import type { CompanionId } from '../content/companionContent'
import type { CharacterId } from '../quest/types'
import type { VisualMode } from './world'

export type RenderLayer = 'background' | 'prop' | 'actor' | 'foreground' | 'effect'
export type HeroDirection = 'down' | 'left' | 'right' | 'up'
export type RevealStage = 'fly' | 'lift' | 'burst' | 'label' | 'return'

export const HOVER_GLOW = '#f3ce78'

export interface RenderItem {
  id: string
  bottomY: number
  layer?: RenderLayer
  visualMode?: VisualMode
  hovered?: boolean
}

export interface RenderCommand extends RenderItem {
  layer: RenderLayer
  glow: typeof HOVER_GLOW | null
}

export interface FrameSample {
  assetId: 'ksyusha' | 'rat-companions' | CharacterId
  frameId: string
}

export interface OrbitLight {
  angle: number
  color: string
}

export interface CompanionHeartParticle {
  x: number
  y: number
  color: '#df8fad' | '#f3ce78'
  alpha: number
  scale: number
}

export interface RevealSample {
  progress: number
  stage: RevealStage
  starPositionRatio: number
  giftLift: number
  darknessAlpha: number
  burstAlpha: number
  labelAlpha: number
  cameraReturnRatio: number
  castleLightAlpha: number
  celebrationAlpha: number
  orbitLights: readonly OrbitLight[]
  petalAlpha: number
  confettiAlpha: number
}

const LAYER_RANK: Readonly<Record<RenderLayer, number>> = {
  background: 0,
  prop: 1,
  actor: 2,
  foreground: 3,
  effect: 4,
}

const layerFor = (item: RenderItem): RenderLayer | null => {
  if (item.visualMode === 'baked') return null
  if (item.visualMode === 'prop') return 'prop'
  if (item.visualMode === 'foreground') return 'foreground'
  return item.layer ?? null
}

export const buildRenderCommands = (items: readonly RenderItem[]): RenderCommand[] =>
  items
    .map((item, inputIndex) => {
      const layer = layerFor(item)
      return layer === null ? null : { ...item, layer, glow: item.hovered === true && layer === 'actor' ? HOVER_GLOW : null, inputIndex }
    })
    .filter((item): item is RenderCommand & { inputIndex: number } => item !== null)
    .sort((left, right) => {
      const layerDifference = LAYER_RANK[left.layer] - LAYER_RANK[right.layer]
      if (layerDifference !== 0) return layerDifference
      if ((left.layer === 'prop' || left.layer === 'actor') && left.bottomY !== right.bottomY) {
        return left.bottomY - right.bottomY
      }
      return left.inputIndex - right.inputIndex
    })
    .map(({ inputIndex: _inputIndex, ...command }) => command)

export const buildRenderList = (items: readonly RenderItem[]): string[] => buildRenderCommands(items).map(({ id }) => id)

const positiveModulo = (value: number, divisor: number): number => ((value % divisor) + divisor) % divisor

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

export const sampleHeroFrame = (elapsedMs: number, moving: boolean, direction: HeroDirection): FrameSample => {
  const frameCount = moving ? 4 : 2
  const duration = moving ? 360 : 1200
  const frame = Math.floor(positiveModulo(elapsedMs, duration) / (duration / frameCount))
  return { assetId: 'ksyusha', frameId: `${direction}-${moving ? 'walk' : 'idle'}-${frame}` }
}

export const sampleNpcFrame = (elapsedMs: number, speaking: boolean, id: CharacterId): FrameSample => {
  const frame = Math.floor(positiveModulo(elapsedMs, 1000) / 250)
  if (id === 'fry' && !speaking) {
    const stableIdleFrames = [1, 2, 3, 2] as const
    return { assetId: id, frameId: `idle-${stableIdleFrames[frame]}` }
  }
  return { assetId: id, frameId: `${speaking ? 'talk' : 'idle'}-${frame}` }
}

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value))
const segment = (progress: number, from: number, to: number): number => clamp01((progress - from) / (to - from))

const stageAt = (progress: number): RevealStage => {
  if (progress < 0.22) return 'fly'
  if (progress < 0.48) return 'lift'
  if (progress < 0.72) return 'burst'
  if (progress < 0.88) return 'label'
  return 'return'
}

const ORBIT_COLORS = ['#df8fad', '#d6aa61', '#fff3df', '#a45b73', '#f3ce78'] as const

export const sampleReveal = (rawProgress: number, isFinalReveal: boolean): RevealSample => {
  const progress = clamp01(rawProgress)
  const cameraReturnRatio = segment(progress, 0.88, 1)
  const liftUp = segment(progress, 0.22, 0.48)
  const giftLift = liftUp * (1 - cameraReturnRatio)
  const burstPosition = segment(progress, 0.48, 0.72)
  const burstAlpha = burstPosition <= 0 || burstPosition >= 1 ? 0 : Math.sin(Math.PI * burstPosition)
  const celebrationAlpha = isFinalReveal ? segment(progress, 0.48, 0.72) * (1 - cameraReturnRatio * 0.25) : 0
  return {
    progress,
    stage: stageAt(progress),
    starPositionRatio: segment(progress, 0, 0.22),
    giftLift,
    darknessAlpha: 1 - burstPosition,
    burstAlpha,
    labelAlpha: segment(progress, 0.72, 0.78) * (1 - segment(progress, 0.84, 0.88)),
    cameraReturnRatio,
    castleLightAlpha: celebrationAlpha,
    celebrationAlpha,
    orbitLights: isFinalReveal
      ? ORBIT_COLORS.map((color, index) => ({
          angle: progress * Math.PI * 4 + (index * Math.PI * 2) / ORBIT_COLORS.length,
          color,
        }))
      : [],
    petalAlpha: celebrationAlpha,
    confettiAlpha: celebrationAlpha,
  }
}
