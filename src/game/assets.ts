import type { Anchor, Rect, Size } from './geometry'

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

export interface AssetDefinition {
  id: AssetId
  kind: 'image' | 'sheet'
  src: string
  width: number
  height: number
  columns: number
  rows: number
  frame: Size
  rowSemantics: readonly string[]
  columnSemantics: readonly string[]
  frameIds: readonly (readonly string[])[]
  anchor: Anchor
  drawSize: Size
  alpha: boolean
  critical: boolean
  dynamicPropFrameIds?: readonly string[]
  foregroundOnlyFrameIds?: readonly string[]
  bakedReferenceFrameIds?: readonly string[]
}

export interface AssetManifest {
  schemaVersion: number
  gridContract: Readonly<Record<string, string>>
  world: {
    width: number
    height: number
    sourceToWorldArtScale: number
    geometry: unknown
  }
  worldObjectContract: unknown
  assets: readonly AssetDefinition[]
}

export interface LoadedGameAssets {
  manifest: AssetManifest
  definitions: Readonly<Record<AssetId, AssetDefinition>>
  images: Readonly<Record<AssetId, HTMLImageElement>>
}

export interface AssetLoaders {
  loadManifest?: () => Promise<unknown>
  loadImage?: (src: string) => Promise<HTMLImageElement>
}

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

const CHARACTER_IDS = ['lena', 'fry', 'jessie', 'panda'] as const
const LOCAL_PNG = /^\/assets\/(?:[a-z0-9-]+\/)+[a-z0-9-]+\.png$/i

export class GameAssetError extends Error {
  readonly assetId: AssetId | 'manifest'
  readonly cause: unknown

  constructor(assetId: AssetId | 'manifest', cause: unknown) {
    super(assetId === 'manifest' ? 'Не удалось прочитать манифест игры' : `Не удалось загрузить ассет: ${assetId}`)
    this.name = 'GameAssetError'
    this.assetId = assetId
    this.cause = cause
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const assert: (condition: unknown, message: string) => asserts condition = (condition, message) => {
  if (!condition) throw new TypeError(message)
}

const arraysEqual = (actual: readonly string[], expected: readonly string[]): boolean =>
  actual.length === expected.length && actual.every((value, index) => value === expected[index])

const deepFreeze = <T>(value: T): T => {
  if ((typeof value !== 'object' && typeof value !== 'function') || value === null || Object.isFrozen(value)) return value
  Object.freeze(value)
  for (const nested of Object.values(value as Record<string, unknown>)) deepFreeze(nested)
  return value
}

const validateAsset = (value: unknown): AssetDefinition => {
  assert(isRecord(value), 'asset must be an object')
  assert(typeof value.id === 'string' && (ASSET_IDS as readonly string[]).includes(value.id), 'unknown asset id')
  assert(value.kind === 'image' || value.kind === 'sheet', `invalid kind for ${value.id}`)
  assert(typeof value.src === 'string' && LOCAL_PNG.test(value.src), `non-local PNG URL for ${value.id}`)
  assert(!/^(?:https?:)?\/\//.test(value.src), `remote URL for ${value.id}`)
  for (const field of ['width', 'height', 'columns', 'rows'] as const) {
    assert(Number.isInteger(value[field]) && (value[field] as number) > 0, `invalid ${field} for ${value.id}`)
  }
  assert(isRecord(value.frame), `invalid frame for ${value.id}`)
  assert(Number.isInteger(value.frame.width) && Number.isInteger(value.frame.height), `invalid frame size for ${value.id}`)
  assert(value.frame.width as number > 0 && value.frame.height as number > 0, `invalid frame size for ${value.id}`)
  assert((value.frame.width as number) * (value.columns as number) === value.width, `frame width mismatch for ${value.id}`)
  assert((value.frame.height as number) * (value.rows as number) === value.height, `frame height mismatch for ${value.id}`)
  assert(
    Array.isArray(value.rowSemantics) &&
      value.rowSemantics.length === value.rows &&
      value.rowSemantics.every((semantic) => typeof semantic === 'string'),
    `row semantics mismatch for ${value.id}`,
  )
  assert(
    Array.isArray(value.columnSemantics) &&
      value.columnSemantics.length === value.columns &&
      value.columnSemantics.every((semantic) => typeof semantic === 'string'),
    `column semantics mismatch for ${value.id}`,
  )
  assert(Array.isArray(value.frameIds) && value.frameIds.length === value.rows, `frame rows mismatch for ${value.id}`)
  assert(
    value.frameIds.every(
      (row) => Array.isArray(row) && row.length === value.columns && row.every((frameId) => typeof frameId === 'string'),
    ),
    `frame columns mismatch for ${value.id}`,
  )
  const frameIds = (value.frameIds as readonly (readonly string[])[]).flat()
  assert(new Set(frameIds).size === frameIds.length, `duplicate frame id for ${value.id}`)
  assert(isRecord(value.anchor), `invalid anchor for ${value.id}`)
  assert(
    typeof value.anchor.x === 'number' && value.anchor.x >= 0 && value.anchor.x <= 1 &&
      typeof value.anchor.y === 'number' && value.anchor.y >= 0 && value.anchor.y <= 1 &&
      typeof value.anchor.semantic === 'string',
    `invalid anchor for ${value.id}`,
  )
  assert(isRecord(value.drawSize), `invalid draw size for ${value.id}`)
  assert(
    typeof value.drawSize.width === 'number' && value.drawSize.width > 0 &&
      typeof value.drawSize.height === 'number' && value.drawSize.height > 0,
    `invalid draw size for ${value.id}`,
  )
  assert(typeof value.alpha === 'boolean' && typeof value.critical === 'boolean', `invalid flags for ${value.id}`)
  return value as unknown as AssetDefinition
}

const requireAsset = (assets: readonly AssetDefinition[], id: AssetId): AssetDefinition => {
  const asset = assets.find((candidate) => candidate.id === id)
  assert(asset !== undefined, `missing asset ${id}`)
  return asset
}

const validateAnimationContract = (assets: readonly AssetDefinition[]): void => {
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
  const hero = requireAsset(assets, 'ksyusha')
  assert(arraysEqual(hero.rowSemantics, ['down', 'left', 'right', 'up']), 'invalid Ksyusha directional rows')
  assert(
    arraysEqual(hero.columnSemantics, ['walk-0', 'walk-1', 'walk-2', 'walk-3', 'idle-0', 'idle-1']),
    'invalid Ksyusha walk/idle columns',
  )
  const expectedHeroFrames = ['down', 'left', 'right', 'up'].map((direction) => [
    ...Array.from({ length: 4 }, (_, index) => `${direction}-walk-${index}`),
    ...Array.from({ length: 2 }, (_, index) => `${direction}-idle-${index}`),
  ])
  assert(JSON.stringify(hero.frameIds) === JSON.stringify(expectedHeroFrames), 'invalid Ksyusha directional frames')
  for (const id of CHARACTER_IDS) {
    const npc = requireAsset(assets, id)
    assert(npc.rows === 2 && npc.columns === 4, `invalid ${id} animation grid`)
    assert(npc.frameIds[0].every((frameId) => frameId.startsWith('idle-')), `invalid ${id} idle frames`)
    assert(npc.frameIds[1].every((frameId) => frameId.startsWith('talk-')), `invalid ${id} reaction frames`)
  }
  const zhenya = requireAsset(assets, 'zhenya')
  assert(
    JSON.stringify(zhenya.frameIds) === JSON.stringify([
      ['idle-0', 'idle-1', 'idle-2', 'idle-3'],
      ['talk-0', 'talk-1', 'talk-2', 'talk-3'],
      ['north-walk-0', 'north-walk-1', 'north-walk-2', 'north-walk-3'],
    ]),
    'invalid Zhenya north-walk frames',
  )
  const gifts = requireAsset(assets, 'gifts')
  const expectedGiftFrames = ['fry', 'panda', 'lena', 'jessie', 'zhenya'].map((id) =>
    ['enchanted', 'colored', 'open'].map((state) => `${id}-${state}`),
  )
  assert(
    JSON.stringify(gifts.frameIds) === JSON.stringify(expectedGiftFrames),
    'invalid character/gift state mapping',
  )
}

const validatePropPolicy = (assets: readonly AssetDefinition[]): void => {
  const props = requireAsset(assets, 'castle-props')
  const dynamic = props.dynamicPropFrameIds ?? []
  const foreground = props.foregroundOnlyFrameIds ?? []
  const baked = props.bakedReferenceFrameIds ?? []
  const frames = props.frameIds.flat()
  const policy = [...dynamic, ...foreground, ...baked]
  assert(arraysEqual(dynamic, ['hall-table', 'plant-cluster']), 'invalid dynamic prop policy')
  assert(arraysEqual(foreground, ['closed-south-gate']), 'invalid foreground prop policy')
  assert(
    baked.length === 13 &&
      baked.includes('foreground-wall-cap-west') &&
      baked.includes('foreground-wall-cap-east') &&
      baked.includes('interior-double-door'),
    'invalid baked prop policy',
  )
  assert(policy.length === frames.length && new Set(policy).size === policy.length, 'overlapping prop policy')
  assert(policy.every((frameId) => frames.includes(frameId)) && frames.every((frameId) => policy.includes(frameId)), 'incomplete prop policy')
}

export const validateAssetManifest = (value: unknown): AssetManifest => {
  assert(isRecord(value), 'manifest must be an object')
  assert(value.schemaVersion === 1, 'unsupported manifest version')
  assert(isRecord(value.gridContract), 'missing grid contract')
  assert(isRecord(value.world), 'missing world')
  assert(value.world.width === 3200 && value.world.height === 2000, 'invalid world dimensions')
  assert(value.world.sourceToWorldArtScale === 2, 'invalid art scale')
  assert(Array.isArray(value.assets), 'missing assets')
  const assets = value.assets.map((asset) => validateAsset(asset))
  assert(assets.length === ASSET_IDS.length, 'unexpected asset count')
  assert(new Set(assets.map(({ id }) => id)).size === assets.length, 'duplicate asset id')
  assert(ASSET_IDS.every((id) => assets.some((asset) => asset.id === id)), 'missing required asset')
  validateAnimationContract(assets)
  validatePropPolicy(assets)
  return deepFreeze(value as unknown as AssetManifest)
}

export const frameSourceRect = (asset: AssetDefinition, frameId: string): Rect => {
  for (let row = 0; row < asset.frameIds.length; row += 1) {
    const column = asset.frameIds[row].indexOf(frameId)
    if (column >= 0) {
      return {
        x: column * asset.frame.width,
        y: row * asset.frame.height,
        width: asset.frame.width,
        height: asset.frame.height,
      }
    }
  }
  throw new RangeError(`Unknown frame ${frameId} in ${asset.id}`)
}

export const browserManifestLoader = async (): Promise<unknown> => {
  const response = await fetch('./assets/manifest.json')
  if (!response.ok) throw new Error(`Manifest request failed: ${response.status}`)
  return response.json() as Promise<unknown>
}

export const browserImageLoader = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Image request failed: ${src}`))
    image.src = src
  })

export async function loadGameAssets({
  loadManifest = browserManifestLoader,
  loadImage = browserImageLoader,
}: AssetLoaders = {}): Promise<LoadedGameAssets> {
  let manifest: AssetManifest
  try {
    manifest = validateAssetManifest(await loadManifest())
  } catch (error) {
    if (error instanceof GameAssetError) throw error
    throw new GameAssetError('manifest', error)
  }

  const entries = await Promise.all(
    manifest.assets.map(async (asset) => {
      try {
        return [asset.id, await loadImage(asset.src)] as const
      } catch (error) {
        throw new GameAssetError(asset.id, error)
      }
    }),
  )
  const definitions = Object.freeze(Object.fromEntries(manifest.assets.map((asset) => [asset.id, asset]))) as Readonly<
    Record<AssetId, AssetDefinition>
  >
  const images = Object.freeze(Object.fromEntries(entries)) as Readonly<Record<AssetId, HTMLImageElement>>
  return Object.freeze({ manifest, definitions, images })
}
