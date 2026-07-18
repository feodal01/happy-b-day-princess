// @vitest-environment node

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadGameAssets, validateAssetManifest, type AssetManifest } from './assets'

const manifestPath = resolve(process.cwd(), 'public/assets/manifest.json')
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as AssetManifest

const pngDimensions = (path: string): { width: number; height: number } => {
  const bytes = readFileSync(path)
  expect(bytes.subarray(1, 4).toString('ascii')).toBe('PNG')
  expect(bytes.subarray(12, 16).toString('ascii')).toBe('IHDR')
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
}

const deferred = <T>() => {
  let resolvePromise!: (value: T) => void
  let rejectPromise!: (reason?: unknown) => void
  const promise = new Promise<T>((resolve, reject) => {
    resolvePromise = resolve
    rejectPromise = reject
  })
  return { promise, resolve: resolvePromise, reject: rejectPromise }
}

describe('asset manifest contract', () => {
  it('declares existing local PNGs with exact dimensions, grids, and anchors', () => {
    const parsed = validateAssetManifest(manifest)
    expect(parsed.assets).toHaveLength(12)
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

    for (const asset of parsed.assets) {
      expect(asset.src).toMatch(/^\/assets\/[^/].*\.png$/)
      expect(asset.src).not.toMatch(/^(?:https?:)?\/\//)
      expect(pngDimensions(resolve(process.cwd(), 'public', asset.src.slice(1)))).toEqual({
        width: asset.width,
        height: asset.height,
      })
      expect(asset.width % asset.columns).toBe(0)
      expect(asset.height % asset.rows).toBe(0)
      expect(asset.frame.width * asset.columns).toBe(asset.width)
      expect(asset.frame.height * asset.rows).toBe(asset.height)
      expect(asset.anchor.x).toBeGreaterThanOrEqual(0)
      expect(asset.anchor.x).toBeLessThanOrEqual(1)
      expect(asset.anchor.y).toBeGreaterThanOrEqual(0)
      expect(asset.anchor.y).toBeLessThanOrEqual(1)
    }
  })

  it('locks all character and gift animation semantics', () => {
    const byId = Object.fromEntries(manifest.assets.map((asset) => [asset.id, asset]))
    const drawGeometry = Object.fromEntries(
      ['ksyusha', 'lena', 'zhenya', 'panda', 'fry', 'jessie', 'gifts'].map((id) => [
        id,
        { anchor: byId[id].anchor, drawSize: byId[id].drawSize },
      ]),
    )

    expect(drawGeometry).toEqual({
      ksyusha: { anchor: { x: 0.5, y: 0.96875, semantic: 'between-feet' }, drawSize: { width: 101, height: 135 } },
      lena: { anchor: { x: 0.5, y: 0.96875, semantic: 'between-feet' }, drawSize: { width: 99, height: 132 } },
      zhenya: { anchor: { x: 0.5, y: 0.96875, semantic: 'between-feet' }, drawSize: { width: 102, height: 136 } },
      panda: { anchor: { x: 0.5, y: 0.96875, semantic: 'between-feet' }, drawSize: { width: 100, height: 114 } },
      fry: { anchor: { x: 0.5, y: 0.9583333333, semantic: 'between-feet' }, drawSize: { width: 99, height: 99 } },
      jessie: { anchor: { x: 0.5, y: 0.9583333333, semantic: 'between-feet' }, drawSize: { width: 99, height: 99 } },
      gifts: { anchor: { x: 0.5, y: 0.5, semantic: 'center' }, drawSize: { width: 84, height: 84 } },
    })

    expect(byId.ksyusha.rowSemantics).toEqual(['down', 'left', 'right', 'up'])
    expect(byId.ksyusha.columnSemantics).toEqual(['walk-0', 'walk-1', 'walk-2', 'walk-3', 'idle-0', 'idle-1'])

    for (const id of ['lena', 'fry', 'jessie', 'panda']) {
      expect(byId[id].frameIds[0]).toHaveLength(4)
      expect(byId[id].frameIds[0].every((frameId) => frameId.startsWith('idle-'))).toBe(true)
      expect(byId[id].frameIds[1]).toHaveLength(4)
      expect(byId[id].frameIds[1].every((frameId) => frameId.startsWith('talk-'))).toBe(true)
    }

    expect(byId.zhenya.frameIds[2]).toEqual([
      'north-walk-0',
      'north-walk-1',
      'north-walk-2',
      'north-walk-3',
    ])
    expect(byId.gifts.frameIds).toEqual(
      ['fry', 'panda', 'lena', 'jessie', 'zhenya'].map((id) =>
        ['enchanted', 'colored', 'open'].map((state) => `${id}-${state}`),
      ),
    )
  })

  it('partitions all sixteen castle prop frames exactly once', () => {
    const props = manifest.assets.find((asset) => asset.id === 'castle-props')
    expect(props).toBeDefined()
    if (props === undefined) return

    const dynamic = props.dynamicPropFrameIds ?? []
    const foreground = props.foregroundOnlyFrameIds ?? []
    const baked = props.bakedReferenceFrameIds ?? []
    const flattened = props.frameIds.flat()
    expect(flattened).toHaveLength(16)
    expect(dynamic).toEqual(['hall-table', 'plant-cluster'])
    expect(foreground).toEqual(['closed-south-gate'])
    expect(baked).toHaveLength(13)
    expect(baked).not.toContain('plant-cluster')
    expect(baked).toEqual(expect.arrayContaining([
      'foreground-wall-cap-west',
      'foreground-wall-cap-east',
      'interior-double-door',
    ]))
    expect(new Set([...dynamic, ...foreground, ...baked])).toEqual(new Set(flattened))
  })
})

describe('loadGameAssets', () => {
  it('wraps an explicitly rejected manifest promise without starting image preload', async () => {
    const manifestFailure = new Error('manifest unavailable')
    let imageLoads = 0

    await expect(
      loadGameAssets({
        loadManifest: () => Promise.reject(manifestFailure),
        loadImage: async () => {
          imageLoads += 1
          return {} as HTMLImageElement
        },
      }),
    ).rejects.toMatchObject({
      name: 'GameAssetError',
      assetId: 'manifest',
      cause: manifestFailure,
    })
    expect(imageLoads).toBe(0)
  })

  it('rejects a malformed or non-local manifest as a manifest error', async () => {
    const malformed = {
      ...structuredClone(manifest),
      assets: manifest.assets.map((asset, index) =>
        index === 0 ? { ...asset, src: 'https://example.com/castle.png' } : asset,
      ),
    }

    await expect(
      loadGameAssets({
        loadManifest: async () => malformed,
        loadImage: async () => ({}) as HTMLImageElement,
      }),
    ).rejects.toMatchObject({ name: 'GameAssetError', assetId: 'manifest' })
  })

  it('rejects path traversal and malformed semantic rows before preload', async () => {
    const unsafePath = {
      ...structuredClone(manifest),
      assets: manifest.assets.map((asset) =>
        asset.id === 'castle-base' ? { ...asset, src: '/assets/../castle.png' } : asset,
      ),
    }
    await expect(
      loadGameAssets({ loadManifest: async () => unsafePath, loadImage: async () => ({}) as HTMLImageElement }),
    ).rejects.toMatchObject({ assetId: 'manifest' })

    const malformedSemantics = {
      ...structuredClone(manifest),
      assets: manifest.assets.map((asset) =>
        asset.id === 'panda' ? { ...asset, rowSemantics: ['idle', 42] } : asset,
      ),
    }
    await expect(
      loadGameAssets({ loadManifest: async () => malformedSemantics, loadImage: async () => ({}) as HTMLImageElement }),
    ).rejects.toMatchObject({ assetId: 'manifest' })

    const malformedHeroFrames = {
      ...structuredClone(manifest),
      assets: manifest.assets.map((asset) =>
        asset.id === 'ksyusha'
          ? { ...asset, frameIds: asset.frameIds.map((row, index) => index === 0 ? ['down-dance', ...row.slice(1)] : row) }
          : asset,
      ),
    }
    await expect(
      loadGameAssets({ loadManifest: async () => malformedHeroFrames, loadImage: async () => ({}) as HTMLImageElement }),
    ).rejects.toMatchObject({ assetId: 'manifest' })
  })

  it('starts every critical image load together and returns a frozen complete record', async () => {
    const pending = new Map<string, ReturnType<typeof deferred<HTMLImageElement>>>()
    const started: string[] = []
    const loading = loadGameAssets({
      loadManifest: async () => manifest,
      loadImage: (src) => {
        started.push(src)
        const image = deferred<HTMLImageElement>()
        pending.set(src, image)
        return image.promise
      },
    })

    await Promise.resolve()
    expect(started).toEqual(manifest.assets.map((asset) => asset.src))
    for (const [src, image] of pending) image.resolve({ src } as HTMLImageElement)

    const loaded = await loading
    expect(Object.keys(loaded.images)).toEqual(manifest.assets.map((asset) => asset.id))
    expect(Object.isFrozen(loaded)).toBe(true)
    expect(Object.isFrozen(loaded.images)).toBe(true)
    expect(Object.isFrozen(loaded.manifest)).toBe(true)
  })

  it('names a failed image and permits a clean retry', async () => {
    let fail = true
    const loadImage = async (src: string): Promise<HTMLImageElement> => {
      if (fail && src.endsWith('/fry.png')) throw new Error('missing image')
      return { src } as HTMLImageElement
    }

    await expect(loadGameAssets({ loadManifest: async () => manifest, loadImage })).rejects.toMatchObject({
      assetId: 'fry',
    })

    fail = false
    const loaded = await loadGameAssets({ loadManifest: async () => manifest, loadImage })
    expect(loaded.images.fry).toMatchObject({ src: '/assets/characters/fry.png' })
  })
})
