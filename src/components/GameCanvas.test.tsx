import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CHARACTER_IDS, QUEST_CONTENT } from '../content/questContent'
import { validateAssetManifest, type AssetId, type LoadedGameAssets } from '../game/assets'
import { CASTLE_LIGHT_TARGETS, renderGameFrame } from '../game/renderer'
import { sampleReveal } from '../game/renderModel'
import { createGameRuntime, type GameEvent, type GameRuntime, type GameRuntimeSnapshot } from '../game/runtime'
import { WORLD } from '../game/world'
import { initialQuestState } from '../quest/questReducer'
import type { CharacterId, QuestState } from '../quest/types'
import { GameCanvas, type GameSurfaceProps } from './GameCanvas'

const manifest = validateAssetManifest(
  JSON.parse(readFileSync(resolve(process.cwd(), 'public/assets/manifest.json'), 'utf8')),
)
const imageEntries = manifest.assets.map(({ id }) => [id, { assetId: id }] as const)
const assets: LoadedGameAssets = Object.freeze({
  manifest,
  definitions: Object.freeze(Object.fromEntries(manifest.assets.map((asset) => [asset.id, asset]))) as LoadedGameAssets['definitions'],
  images: Object.freeze(Object.fromEntries(imageEntries)) as unknown as Readonly<Record<AssetId, HTMLImageElement>>,
})

const stateFor = (overrides: Partial<QuestState>): QuestState => ({ ...initialQuestState, ...overrides })

const snapshot = (overrides: Partial<GameRuntimeSnapshot> = {}): GameRuntimeSnapshot => ({
  elapsedMs: 0,
  mode: 'idle',
  movementLocked: false,
  hero: { position: { ...WORLD.heroStart }, direction: 'up', moving: false },
  camera: { x: 960, y: 1280 },
  cameraScale: 1,
  viewport: { x: 1280, y: 720 },
  roomId: 'grand-hall',
  path: [],
  pendingInteraction: null,
  npcs: Object.fromEntries(
    (Object.keys(WORLD.npcs) as CharacterId[]).map((id) => [
      id,
      { position: { ...WORLD.npcs[id].position }, direction: 'down', moving: false },
    ]),
  ) as GameRuntimeSnapshot['npcs'],
  introEntry: null,
  reveal: null,
  ...overrides,
})

const fakeRuntime = (initialSnapshot = snapshot()) => {
  let currentSnapshot = initialSnapshot
  const queuedEvents: GameEvent[] = []
  const runtime: GameRuntime = {
    update: vi.fn(() => queuedEvents.splice(0)),
    requestFloorTarget: vi.fn(() => ({ accepted: true })),
    requestCharacterInteraction: vi.fn(() => ({ accepted: true })),
    startIntroEntry: vi.fn(),
    startIntroExit: vi.fn(),
    startReveal: vi.fn(),
    setMovementLocked: vi.fn(),
    setViewport: vi.fn(),
    snapshot: vi.fn(() => currentSnapshot),
  }
  return {
    runtime,
    queue: (...events: GameEvent[]) => queuedEvents.push(...events),
    setSnapshot: (next: GameRuntimeSnapshot) => {
      currentSnapshot = next
    },
  }
}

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

const recordingCanvasContext = () => {
  const operations: { kind: 'drawImage' | 'fillRect'; args: unknown[] }[] = []
  const drawImage = vi.fn()
  drawImage.mockImplementation((...args) => operations.push({ kind: 'drawImage', args }))
  const fillRect = vi.fn()
  fillRect.mockImplementation((...args) => operations.push({ kind: 'fillRect', args }))
  const context = {
    canvas: { width: 2560, height: 1440 },
    imageSmoothingEnabled: true,
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    shadowColor: '',
    shadowBlur: 0,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    translate: vi.fn(),
    drawImage,
    save: vi.fn(),
    restore: vi.fn(),
    fillRect,
    strokeRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    clip: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    fillText: vi.fn(),
  } as unknown as CanvasRenderingContext2D
  return { context, drawImage, operations }
}

interface RafHarness {
  flush(time: number): void
  latest(): FrameRequestCallback | undefined
  pendingCount(): number
}

const installRafHarness = (): RafHarness => {
  let nextId = 1
  const pending = new Map<number, FrameRequestCallback>()
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    const id = nextId
    nextId += 1
    pending.set(id, callback)
    return id
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => pending.delete(id))
  return {
    flush(time) {
      const frameCallbacks = [...pending.values()]
      pending.clear()
      for (const callback of frameCallbacks) callback(time)
    },
    latest: () => [...pending.values()].at(-1),
    pendingCount: () => pending.size,
  }
}

beforeEach(() => {
  for (const callback of Object.values(callbacks)) callback.mockClear()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('GameCanvas quest synchronization', () => {
  it('starts entry once, locks input, plays the door cue, and forwards its completion event', () => {
    const raf = installRafHarness()
    const fake = fakeRuntime()
    const onAudioCue = vi.fn()
    const entry = stateFor({ phase: 'intro', introStep: 'entry' })
    const view = render(
      <GameCanvas
        {...propsFor(entry)}
        onAudioCue={onAudioCue}
        runtimeFactory={() => fake.runtime}
        reducedMotion
      />,
    )

    view.rerender(
      <GameCanvas
        {...propsFor({ ...entry })}
        onAudioCue={onAudioCue}
        runtimeFactory={() => fake.runtime}
        reducedMotion
      />,
    )
    expect(fake.runtime.setMovementLocked).toHaveBeenLastCalledWith(true)
    expect(fake.runtime.startIntroEntry).toHaveBeenCalledTimes(1)
    expect(fake.runtime.startIntroEntry).toHaveBeenCalledWith(true)
    expect(onAudioCue).toHaveBeenCalledOnce()
    expect(onAudioCue).toHaveBeenCalledWith('door')

    raf.flush(0)
    fake.queue({ type: 'INTRO_ENTRY_FINISHED' })
    raf.flush(16)
    expect(callbacks.onIntroEntryFinished).toHaveBeenCalledOnce()
  })

  it('publishes observable entry progress, gate state, and zoom in Canvas diagnostics', () => {
    const raf = installRafHarness()
    const fake = fakeRuntime(snapshot({
      mode: 'intro-entry',
      movementLocked: true,
      cameraScale: 0.9,
      introEntry: {
        progress: 0.42,
        stage: 'entering',
        gateOpenness: 1,
        reducedMotion: false,
        finished: false,
      },
    }))
    render(
      <GameCanvas
        {...propsFor(stateFor({ phase: 'intro', introStep: 'entry' }))}
        runtimeFactory={() => fake.runtime}
        reducedMotion={false}
      />,
    )

    raf.flush(0)
    const canvas = screen.getByRole('img', { name: 'Сказочный замок' })
    expect(canvas).toHaveAttribute('data-runtime-mode', 'intro-entry')
    expect(canvas).toHaveAttribute('data-camera', '960.00,1280.00,0.90')
    expect(canvas).toHaveAttribute('data-entry-stage', 'entering')
    expect(canvas).toHaveAttribute('data-entry-progress', '0.42')
    expect(canvas).toHaveAttribute('data-gate-openness', '1.00')
  })

  it('maps phases to locks and starts each transition token exactly once', () => {
    installRafHarness()
    const fake = fakeRuntime()
    const intro = stateFor({ phase: 'intro', introStep: 'speech' })
    const view = render(
      <GameCanvas {...propsFor(intro)} runtimeFactory={() => fake.runtime} reducedMotion />,
    )
    expect(fake.runtime.setMovementLocked).toHaveBeenLastCalledWith(true)

    const exit = stateFor({ phase: 'intro', introStep: 'zhenyaExit' })
    view.rerender(<GameCanvas {...propsFor(exit)} runtimeFactory={() => fake.runtime} reducedMotion />)
    view.rerender(<GameCanvas {...propsFor({ ...exit })} runtimeFactory={() => fake.runtime} reducedMotion />)
    expect(fake.runtime.startIntroExit).toHaveBeenCalledTimes(1)

    view.rerender(<GameCanvas {...propsFor(stateFor({ phase: 'explore' }))} runtimeFactory={() => fake.runtime} reducedMotion />)
    expect(fake.runtime.setMovementLocked).toHaveBeenLastCalledWith(false)

    view.rerender(
      <GameCanvas
        {...propsFor(stateFor({ phase: 'dialogue', activeCharacterId: 'fry', dialogueReturnPhase: 'explore' }))}
        runtimeFactory={() => fake.runtime}
        reducedMotion
      />,
    )
    expect(fake.runtime.setMovementLocked).toHaveBeenLastCalledWith(true)

    const reveal = stateFor({
      phase: 'reveal',
      activeCharacterId: 'zhenya',
      pendingRevealId: 'zhenya',
      revealedCharacterIds: ['fry', 'panda', 'lena', 'jessie'],
    })
    view.rerender(<GameCanvas {...propsFor(reveal)} runtimeFactory={() => fake.runtime} reducedMotion />)
    view.rerender(<GameCanvas {...propsFor({ ...reveal })} runtimeFactory={() => fake.runtime} reducedMotion />)
    expect(fake.runtime.startReveal).toHaveBeenCalledTimes(1)
    expect(fake.runtime.startReveal).toHaveBeenCalledWith('zhenya', true, true)

    view.rerender(<GameCanvas {...propsFor(stateFor({ phase: 'finale' }))} runtimeFactory={() => fake.runtime} reducedMotion />)
    expect(fake.runtime.setMovementLocked).toHaveBeenLastCalledWith(true)
  })

  it('uses exact content-owned talk labels and opens dialogue only on runtime arrival', () => {
    const raf = installRafHarness()
    const fake = fakeRuntime()
    render(
      <GameCanvas {...propsFor(stateFor({ phase: 'explore' }))} runtimeFactory={() => fake.runtime} reducedMotion={false} />,
    )

    const expectedLabels = [
      'Поговорить с Фраем',
      'Поговорить с Пандой',
      'Поговорить с Леной',
      'Поговорить с Джесси',
      'Поговорить с Женей',
    ]
    expect(Object.values(QUEST_CONTENT).map(({ talkLabel }) => talkLabel)).toEqual(expectedLabels)
    for (const label of expectedLabels) expect(screen.getByRole('button', { name: label })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Поговорить с Фраем' }))
    expect(fake.runtime.requestCharacterInteraction).toHaveBeenCalledWith('fry')
    expect(callbacks.onCharacterReached).not.toHaveBeenCalled()

    raf.flush(0)
    fake.queue({ type: 'CHARACTER_REACHED', characterId: 'fry' })
    raf.flush(16)
    expect(callbacks.onCharacterReached).toHaveBeenCalledOnce()
    expect(callbacks.onCharacterReached).toHaveBeenCalledWith('fry')
  })

  it('sizes the Lena and Zhenya hotspots from their optically normalized manifest geometry', () => {
    const runtimeSnapshot = snapshot({ cameraScale: 0.8 })
    const fake = fakeRuntime(runtimeSnapshot)
    render(
      <GameCanvas {...propsFor(stateFor({ phase: 'explore' }))} runtimeFactory={() => fake.runtime} reducedMotion={false} />,
    )

    const canvas = screen.getByRole('img', { name: 'Сказочный замок' })
    const lenaHotspot = screen.getByRole('button', { name: 'Поговорить с Леной' })
    const zhenyaHotspot = screen.getByRole('button', { name: 'Поговорить с Женей' })
    act(() => lenaHotspot.focus())

    expect(canvas).toHaveAttribute('data-hovered-character', 'lena')
    expect(lenaHotspot.style.width).toBe(`${(99 + 36) * runtimeSnapshot.cameraScale}px`)
    expect(lenaHotspot.style.height).toBe(`${(132 + 30) * runtimeSnapshot.cameraScale}px`)

    act(() => zhenyaHotspot.focus())
    expect(canvas).toHaveAttribute('data-hovered-character', 'zhenya')
    expect(zhenyaHotspot.style.width).toBe(`${(102 + 36) * runtimeSnapshot.cameraScale}px`)
    expect(zhenyaHotspot.style.height).toBe(`${(136 + 30) * runtimeSnapshot.cameraScale}px`)
  })

  it('keeps transparent hotspots keyboard-only so Canvas owns the primary pointer flow', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/game.css'), 'utf8')
    expect(css).toMatch(/\.game-canvas__hotspot\s*\{[^}]*pointer-events:\s*none/s)
    expect(css).toMatch(/\.game-notice\s*\{[^}]*pointer-events:\s*none/s)
  })

  it('emits deterministic step, door, reveal, gift, and fifth-celebration audio cues once', () => {
    const raf = installRafHarness()
    const fake = fakeRuntime()
    const onAudioCue = vi.fn()
    const explore = stateFor({ phase: 'explore' })
    const view = render(
      <GameCanvas
        {...propsFor(explore)}
        onAudioCue={onAudioCue}
        runtimeFactory={() => fake.runtime}
        reducedMotion={false}
      />,
    )
    raf.flush(0)
    fake.setSnapshot(snapshot({
      hero: { position: { x: WORLD.heroStart.x + 32, y: WORLD.heroStart.y }, direction: 'right', moving: true },
    }))
    raf.flush(16)
    fake.queue({ type: 'ROOM_CHANGED', roomId: 'fireplace-room' })
    raf.flush(32)

    const finalRevealState = stateFor({
      phase: 'reveal',
      activeCharacterId: 'panda',
      pendingRevealId: 'panda',
      revealedCharacterIds: ['fry', 'lena', 'jessie', 'zhenya'],
    })
    fake.setSnapshot(snapshot({
      mode: 'reveal-final',
      movementLocked: true,
      reveal: {
        characterId: 'panda',
        isFinalReveal: true,
        reducedMotion: false,
        progress: 0.1,
        sample: sampleReveal(0.1, true),
        finished: false,
      },
    }))
    view.rerender(
      <GameCanvas
        {...propsFor(finalRevealState)}
        onAudioCue={onAudioCue}
        runtimeFactory={() => fake.runtime}
        reducedMotion={false}
      />,
    )
    raf.flush(48)
    fake.setSnapshot(snapshot({
      mode: 'reveal-final',
      movementLocked: true,
      reveal: {
        characterId: 'panda',
        isFinalReveal: true,
        reducedMotion: false,
        progress: 0.5,
        sample: sampleReveal(0.5, true),
        finished: false,
      },
    }))
    raf.flush(64)
    raf.flush(80)

    expect(onAudioCue.mock.calls.map(([cue]) => cue)).toEqual(['step', 'door', 'star', 'finale', 'gift'])
  })

  it('clears a focused character hover as soon as an accepted movement request begins', () => {
    installRafHarness()
    const fake = fakeRuntime()
    render(
      <GameCanvas {...propsFor(stateFor({ phase: 'explore' }))} runtimeFactory={() => fake.runtime} reducedMotion={false} />,
    )
    const canvas = screen.getByRole('img', { name: 'Сказочный замок' })
    const fry = screen.getByRole('button', { name: 'Поговорить с Фраем' })

    act(() => fry.focus())
    expect(fry).toHaveFocus()
    expect(canvas).toHaveAttribute('data-hovered-character', 'fry')
    fireEvent.click(fry)

    expect(fake.runtime.requestCharacterInteraction).toHaveBeenCalledWith('fry')
    expect(canvas).toHaveAttribute('data-hovered-character', '')
    expect(fry).not.toHaveFocus()
  })

  it('clears character hover when the quest enters a movement-locked phase', () => {
    installRafHarness()
    const fake = fakeRuntime()
    const view = render(
      <GameCanvas {...propsFor(stateFor({ phase: 'explore' }))} runtimeFactory={() => fake.runtime} reducedMotion={false} />,
    )
    const canvas = screen.getByRole('img', { name: 'Сказочный замок' })
    const panda = screen.getByRole('button', { name: 'Поговорить с Пандой' })
    act(() => panda.focus())
    expect(panda).toHaveFocus()
    expect(canvas).toHaveAttribute('data-hovered-character', 'panda')

    view.rerender(
      <GameCanvas
        {...propsFor(stateFor({ phase: 'dialogue', activeCharacterId: 'panda', dialogueReturnPhase: 'explore' }))}
        runtimeFactory={() => fake.runtime}
        reducedMotion={false}
      />,
    )

    expect(canvas).toHaveAttribute('data-hovered-character', '')
    expect(panda).not.toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Поговорить с Пандой' })).not.toBeInTheDocument()
  })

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

    fireEvent.click(canvas, {
      clientX: WORLD.companions.kapuchinator.position.x,
      clientY: WORLD.companions.kapuchinator.position.y,
    })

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

  it('routes Canvas character and closed-gate clicks through runtime requests', () => {
    installRafHarness()
    const fake = fakeRuntime(snapshot({ camera: { x: 0, y: 0 }, viewport: { x: 3200, y: 2000 } }))
    vi.mocked(fake.runtime.requestFloorTarget).mockReturnValue({ accepted: false, event: { type: 'GATE_CLICKED' } })
    render(
      <GameCanvas {...propsFor(stateFor({ phase: 'explore' }))} runtimeFactory={() => fake.runtime} reducedMotion={false} />,
    )
    const canvas = screen.getByRole('img', { name: 'Сказочный замок' })
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 3200,
      bottom: 2000,
      width: 3200,
      height: 2000,
      toJSON: () => ({}),
    })

    fireEvent.click(canvas, { clientX: WORLD.npcs.fry.position.x, clientY: WORLD.npcs.fry.position.y })
    expect(fake.runtime.requestCharacterInteraction).toHaveBeenCalledWith('fry')
    expect(callbacks.onCharacterReached).not.toHaveBeenCalled()

    fireEvent.click(canvas, { clientX: 1600, clientY: 1900 })
    expect(fake.runtime.requestFloorTarget).toHaveBeenCalledWith({ x: 1600, y: 1900 })
    expect(callbacks.onGateClicked).toHaveBeenCalledOnce()
  })

  it('routes Canvas clicks by NPC, then exact 84px gift footprint, then floor priority', () => {
    const raf = installRafHarness()
    const gift = WORLD.gifts.fry.position
    const overlappingSnapshot = snapshot({
      camera: { x: 0, y: 0 },
      viewport: { x: 3200, y: 2000 },
      npcs: {
        ...snapshot().npcs,
        fry: { ...snapshot().npcs.fry, position: { ...gift } },
      },
    })
    const fake = fakeRuntime(overlappingSnapshot)
    render(
      <GameCanvas {...propsFor(stateFor({ phase: 'explore' }))} runtimeFactory={() => fake.runtime} reducedMotion={false} />,
    )
    const canvas = screen.getByRole('img', { name: 'Сказочный замок' })
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 3200,
      bottom: 2000,
      width: 3200,
      height: 2000,
      toJSON: () => ({}),
    })

    fireEvent.click(canvas, { clientX: gift.x, clientY: gift.y })
    expect(fake.runtime.requestCharacterInteraction).toHaveBeenCalledWith('fry')
    expect(callbacks.onGiftClicked).not.toHaveBeenCalled()
    expect(fake.runtime.requestFloorTarget).not.toHaveBeenCalled()

    fake.setSnapshot(snapshot({ camera: { x: 0, y: 0 }, viewport: { x: 3200, y: 2000 } }))
    act(() => raf.flush(0))
    fireEvent.click(canvas, { clientX: gift.x + 42, clientY: gift.y - 42 })
    expect(callbacks.onGiftClicked).toHaveBeenCalledWith('fry')
    expect(fake.runtime.requestFloorTarget).not.toHaveBeenCalled()

    fireEvent.click(canvas, { clientX: gift.x + 43, clientY: gift.y - 43 })
    expect(fake.runtime.requestFloorTarget).toHaveBeenCalledWith({ x: gift.x + 43, y: gift.y - 43 })
  })

  it('exposes five camera-positioned non-spoiler gift hotspots only during movement phases', () => {
    installRafHarness()
    const fake = fakeRuntime(snapshot({ camera: { x: 960, y: 1280 }, cameraScale: 1 }))
    const view = render(
      <GameCanvas {...propsFor(stateFor({ phase: 'explore' }))} runtimeFactory={() => fake.runtime} reducedMotion={false} />,
    )

    const giftHotspots = CHARACTER_IDS.map((id) =>
      screen.getByRole('button', { name: `Осмотреть подарок хранителя: ${QUEST_CONTENT[id].name}` }),
    )
    expect(giftHotspots).toHaveLength(5)
    const fryGift = giftHotspots[0]
    expect(fryGift).toHaveStyle({
      left: `${WORLD.gifts.fry.position.x - 960}px`,
      top: `${WORLD.gifts.fry.position.y - 1280}px`,
      width: '84px',
      height: '84px',
    })
    fireEvent.click(fryGift)
    expect(callbacks.onGiftClicked).toHaveBeenCalledWith('fry')
    expect(fake.runtime.requestFloorTarget).not.toHaveBeenCalled()

    view.rerender(
      <GameCanvas
        {...propsFor(stateFor({ phase: 'gift-info', giftInfoId: 'fry', giftInfoReturnPhase: 'explore' }))}
        runtimeFactory={() => fake.runtime}
        reducedMotion={false}
      />,
    )
    expect(screen.queryByRole('button', { name: 'Осмотреть подарок хранителя: Фрай' })).not.toBeInTheDocument()
  })

  it('converts Canvas pointer coordinates through the entry camera zoom', () => {
    installRafHarness()
    const fake = fakeRuntime(snapshot({
      camera: { x: 100, y: 50 },
      cameraScale: 0.8,
      viewport: { x: 1000, y: 500 },
    }))
    render(
      <GameCanvas {...propsFor(stateFor({ phase: 'explore' }))} runtimeFactory={() => fake.runtime} reducedMotion={false} />,
    )
    const canvas = screen.getByRole('img', { name: 'Сказочный замок' })
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 1000,
      bottom: 500,
      width: 1000,
      height: 500,
      toJSON: () => ({}),
    })

    fireEvent.click(canvas, { clientX: 240, clientY: 200 })

    expect(fake.runtime.requestFloorTarget).toHaveBeenCalledWith({ x: 400, y: 300 })
  })

  it('preserves a blocked world point and projects its brief mark through the live camera', () => {
    installRafHarness()
    const fake = fakeRuntime(snapshot({
      camera: { x: 100, y: 50 },
      cameraScale: 0.8,
      viewport: { x: 1000, y: 500 },
    }))
    vi.mocked(fake.runtime.requestFloorTarget).mockReturnValue({
      accepted: false,
      event: { type: 'PATH_BLOCKED', worldPoint: { x: 400, y: 300 } },
    })
    render(
      <GameCanvas {...propsFor(stateFor({ phase: 'explore' }))} runtimeFactory={() => fake.runtime} reducedMotion={false} />,
    )
    const canvas = screen.getByRole('img', { name: 'Сказочный замок' })
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      x: 10,
      y: 20,
      left: 10,
      top: 20,
      right: 1010,
      bottom: 520,
      width: 1000,
      height: 500,
      toJSON: () => ({}),
    })

    fireEvent.click(canvas, { clientX: 250, clientY: 220 })

    expect(callbacks.onPathBlocked).toHaveBeenCalledWith({
      worldPoint: { x: 400, y: 300 },
      screenPoint: { x: 250, y: 220 },
    })
  })

  it('updates room and browser diagnostics imperatively without a frame rerender', () => {
    const raf = installRafHarness()
    const fake = fakeRuntime(snapshot({
      roomId: 'mirror-gallery',
      mode: 'reveal',
      reveal: {
        characterId: 'lena',
        isFinalReveal: false,
        reducedMotion: false,
        progress: 0.76,
        sample: sampleReveal(0.76, false),
        finished: false,
      },
    }))
    const reveal = stateFor({
      phase: 'reveal',
      activeCharacterId: 'lena',
      pendingRevealId: 'lena',
      revealedCharacterIds: ['fry', 'panda'],
    })
    render(<GameCanvas {...propsFor(reveal)} runtimeFactory={() => fake.runtime} reducedMotion={false} />)

    raf.flush(0)
    const canvas = screen.getByRole('img', { name: 'Сказочный замок' })
    expect(canvas).toHaveAttribute('data-hero-cell', '50,51')
    expect(canvas).toHaveAttribute('data-camera', '960.00,1280.00,1.00')
    expect(canvas).toHaveAttribute('data-runtime-mode', 'reveal')
    expect(canvas).toHaveAttribute('data-hovered-character', '')
    expect(canvas).toHaveAttribute(
      'data-gift-states',
      'fry=open,panda=open,lena=revealing,jessie=enchanted,zhenya=enchanted',
    )
    expect(canvas).toHaveAttribute('data-reveal-label', 'Алмазная мозаика')
    expect(canvas).toHaveAttribute('data-reveal-stage', 'label')
    expect(canvas).toHaveAttribute('data-reveal-progress', '0.76')
    expect(screen.getByRole('status')).toHaveTextContent('Зеркальная галерея')
    expect(screen.getByRole('status')).toHaveAttribute('aria-atomic', 'true')

    fake.setSnapshot(snapshot())
    raf.flush(16)
    expect(canvas).toHaveAttribute('data-reveal-stage', '')
    expect(canvas).toHaveAttribute('data-reveal-progress', '')
  })

  it('cancels a stale prior-instance frame before a fresh runtime session mounts', () => {
    const raf = installRafHarness()
    const first = fakeRuntime()
    const second = fakeRuntime()
    const factories = [first.runtime, second.runtime]
    let factoryIndex = 0
    const runtimeFactory = () => factories[factoryIndex++]
    const firstView = render(
      <GameCanvas {...propsFor(stateFor({ phase: 'explore' }))} runtimeFactory={runtimeFactory} reducedMotion={false} />,
    )
    const staleFrame = raf.latest()
    first.queue({ type: 'CHARACTER_REACHED', characterId: 'panda' })
    firstView.unmount()

    render(<GameCanvas {...propsFor(stateFor({ phase: 'explore' }))} runtimeFactory={runtimeFactory} reducedMotion={false} />)
    act(() => staleFrame?.(16))
    expect(callbacks.onCharacterReached).not.toHaveBeenCalled()
    expect(first.runtime.update).not.toHaveBeenCalled()
    expect(second.runtime.snapshot()).toMatchObject({ hero: { position: WORLD.heroStart }, path: [], reveal: null })
  })

  it('clamps a long animation frame and advances only in fixed 16ms substeps', () => {
    const raf = installRafHarness()
    const fake = fakeRuntime()
    render(
      <GameCanvas {...propsFor(stateFor({ phase: 'explore' }))} runtimeFactory={() => fake.runtime} reducedMotion={false} />,
    )

    raf.flush(0)
    raf.flush(1000)
    expect(fake.runtime.update).toHaveBeenCalledTimes(3)
    expect(fake.runtime.update).toHaveBeenNthCalledWith(1, 16)
    expect(fake.runtime.update).toHaveBeenNthCalledWith(2, 16)
    expect(fake.runtime.update).toHaveBeenNthCalledWith(3, 16)
  })

  it('does not schedule another frame when an event callback synchronously unmounts the surface', () => {
    const raf = installRafHarness()
    const fake = fakeRuntime()
    let view: ReturnType<typeof render>
    const unmountOnArrival = vi.fn(() => view.unmount())
    view = render(
      <GameCanvas
        {...propsFor(stateFor({ phase: 'explore' }))}
        onCharacterReached={unmountOnArrival}
        runtimeFactory={() => fake.runtime}
        reducedMotion={false}
      />,
    )

    act(() => raf.flush(0))
    expect(raf.pendingCount()).toBe(1)
    fake.queue({ type: 'CHARACTER_REACHED', characterId: 'lena' })
    act(() => raf.flush(16))

    expect(unmountOnArrival).toHaveBeenCalledWith('lena')
    expect(raf.pendingCount()).toBe(0)
  })
})

describe('renderGameFrame', () => {
  it('animates both rat source frames while keeping their destination rectangles literally stable', () => {
    const runtime = createGameRuntime({ viewport: { x: 1280, y: 720 } })
    const callsAt = (elapsedMs: number) => {
      const { context, drawImage } = recordingCanvasContext()
      renderGameFrame(
        context,
        assets,
        { ...runtime.snapshot(), elapsedMs },
        stateFor({ phase: 'explore' }),
        { hoveredCharacterId: null, devicePixelRatio: 1 },
      )
      return drawImage.mock.calls.filter(([image]) => image === assets.images['rat-companions'])
    }

    const callsByTime = [0, 800, 1600, 2400].map((elapsedMs) => callsAt(elapsedMs))
    expect(callsByTime[0]).toEqual([
      [assets.images['rat-companions'], 0, 0, 64, 48, 1379, 382, 58, 43],
      [assets.images['rat-companions'], 64, 48, 64, 48, 1792, 377, 64, 48],
    ])
    expect(callsByTime.map((calls) => calls.map((call) => call.slice(1, 5)))).toEqual([
      [[0, 0, 64, 48], [64, 48, 64, 48]],
      [[64, 0, 64, 48], [128, 48, 64, 48]],
      [[128, 0, 64, 48], [192, 48, 64, 48]],
      [[192, 0, 64, 48], [0, 48, 64, 48]],
    ])
    for (const calls of callsByTime) {
      expect(calls.map((call) => call.slice(5))).toEqual([
        [1379, 382, 58, 43],
        [1792, 377, 64, 48],
      ])
    }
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

  it('draws exactly two symmetric throne-entrance plants from the approved transparent atlas subrect', () => {
    const { context, drawImage } = recordingCanvasContext()
    const runtime = createGameRuntime({ viewport: { x: 1280, y: 720 } })

    renderGameFrame(context, assets, runtime.snapshot(), stateFor({ phase: 'explore' }), {
      hoveredCharacterId: null,
      devicePixelRatio: 1,
    })

    const plantCalls = drawImage.mock.calls.filter(
      ([image, sourceX, sourceY, sourceWidth, sourceHeight]) =>
        image === assets.images['castle-props'] &&
        sourceX === 342 &&
        sourceY === 650 &&
        sourceWidth === 52 &&
        sourceHeight === 84,
    )
    expect(plantCalls).toEqual([
      [assets.images['castle-props'], 342, 650, 52, 84, 1422, 642, 52, 84],
      [assets.images['castle-props'], 342, 650, 52, 84, 1726, 642, 52, 84],
    ])
    const firstActorIndex = drawImage.mock.calls.findIndex(([image]) => image === assets.images.panda)
    expect(drawImage.mock.calls.indexOf(plantCalls[0])).toBeLessThan(firstActorIndex)
    expect(drawImage.mock.calls.indexOf(plantCalls[1])).toBeLessThan(firstActorIndex)
  })

  it('draws Lena and Zhenya at their manifest destination sizes without renderer overrides', () => {
    const { context, drawImage } = recordingCanvasContext()
    const runtime = createGameRuntime({ viewport: { x: 1280, y: 720 } })

    renderGameFrame(context, assets, runtime.snapshot(), stateFor({ phase: 'explore' }), {
      hoveredCharacterId: null,
      devicePixelRatio: 1,
    })

    const lenaCall = drawImage.mock.calls.find(([image]) => image === assets.images.lena)
    const zhenyaCall = drawImage.mock.calls.find(([image]) => image === assets.images.zhenya)
    expect(lenaCall?.slice(-2)).toEqual([99, 132])
    expect(zhenyaCall?.slice(-2)).toEqual([102, 136])
  })

  it('preserves the exact single-composite closed south gate', () => {
    const runtime = createGameRuntime({ viewport: { x: 1280, y: 720 } })
    const { context, drawImage } = recordingCanvasContext()

    renderGameFrame(context, assets, runtime.snapshot(), stateFor({ phase: 'explore' }), {
      hoveredCharacterId: null,
      devicePixelRatio: 1,
    })

    const gateCalls = drawImage.mock.calls.filter(
      ([image, sourceX, sourceY]) => image === assets.images['castle-props'] && sourceX >= 768 && sourceY >= 768,
    )
    expect(gateCalls).toEqual([
      [assets.images['castle-props'], 768, 768, 256, 256, 1472, 1744, 256, 256],
    ])
    expect(context.fillRect).not.toHaveBeenCalledWith(1536, 1748, 128, 224)

    runtime.startIntroEntry(false)
    runtime.update(1800)
    const afterEntry = recordingCanvasContext()
    renderGameFrame(
      afterEntry.context,
      assets,
      runtime.snapshot(),
      stateFor({ phase: 'intro', introStep: 'speech' }),
      { hoveredCharacterId: null, devicePixelRatio: 1 },
    )
    expect(
      afterEntry.drawImage.mock.calls.filter(
        ([image, sourceX, sourceY]) =>
          image === assets.images['castle-props'] && sourceX >= 768 && sourceY >= 768,
      ),
    ).toEqual(gateCalls)
    expect(afterEntry.context.fillRect).not.toHaveBeenCalledWith(1536, 1748, 128, 224)
  })

  it('keeps both decor slices fixed while only the clipped center gate rises', () => {
    const runtime = createGameRuntime({ viewport: { x: 1280, y: 720 } })
    runtime.startIntroEntry(false)
    runtime.update(180)
    const partial = recordingCanvasContext()

    renderGameFrame(partial.context, assets, runtime.snapshot(), stateFor({ phase: 'intro', introStep: 'entry' }), {
      hoveredCharacterId: null,
      devicePixelRatio: 1,
    })

    const partialGateCalls = partial.drawImage.mock.calls.filter(
      ([image, sourceX, sourceY]) => image === assets.images['castle-props'] && sourceX >= 768 && sourceY >= 768,
    )
    expect(partialGateCalls).toEqual([
      [assets.images['castle-props'], 768, 768, 72, 256, 1472, 1744, 72, 256],
      [assets.images['castle-props'], 952, 768, 72, 256, 1656, 1744, 72, 256],
      [assets.images['castle-props'], 840, 804, 112, 200, 1544, 1620, 112, 200],
    ])
    expect(partial.context.clip).toHaveBeenCalledOnce()
    expect(partial.context.fillRect).toHaveBeenCalledWith(1536, 1748, 128, 224)

    runtime.update(180)
    const fullyOpen = recordingCanvasContext()
    renderGameFrame(fullyOpen.context, assets, runtime.snapshot(), stateFor({ phase: 'intro', introStep: 'entry' }), {
      hoveredCharacterId: null,
      devicePixelRatio: 1,
    })

    const fullyOpenGateCalls = fullyOpen.drawImage.mock.calls.filter(
      ([image, sourceX, sourceY]) => image === assets.images['castle-props'] && sourceX >= 768 && sourceY >= 768,
    )
    expect(fullyOpenGateCalls).toEqual([
      [assets.images['castle-props'], 768, 768, 72, 256, 1472, 1744, 72, 256],
      [assets.images['castle-props'], 952, 768, 72, 256, 1656, 1744, 72, 256],
      [assets.images['castle-props'], 840, 804, 112, 200, 1544, 1460, 112, 200],
    ])
    expect(fullyOpen.context.clip).toHaveBeenCalledOnce()
  })

  it('fully covers the baked central door with a dark arch behind Ksyusha while open', () => {
    const runtime = createGameRuntime({ viewport: { x: 1280, y: 720 } })
    runtime.startIntroEntry(false)
    runtime.update(360)
    const { context, operations } = recordingCanvasContext()

    renderGameFrame(context, assets, runtime.snapshot(), stateFor({ phase: 'intro', introStep: 'entry' }), {
      hoveredCharacterId: null,
      devicePixelRatio: 1,
    })

    expect(context.moveTo).toHaveBeenCalledWith(1600, 1666)
    expect(context.lineTo).toHaveBeenCalledWith(1664, 1748)
    expect(context.lineTo).toHaveBeenCalledWith(1536, 1748)
    expect(context.fillRect).toHaveBeenCalledWith(1536, 1748, 128, 224)
    const baseIndex = operations.findIndex(({ kind, args }) => kind === 'drawImage' && args[0] === assets.images['castle-base'])
    const portalIndex = operations.findIndex(
      ({ kind, args }) => kind === 'fillRect' && JSON.stringify(args) === JSON.stringify([1536, 1748, 128, 224]),
    )
    const heroIndex = operations.findIndex(({ kind, args }) => kind === 'drawImage' && args[0] === assets.images.ksyusha)
    expect(baseIndex).toBe(0)
    expect(portalIndex).toBeGreaterThan(baseIndex)
    expect(portalIndex).toBeLessThan(heroIndex)
  })

  it('applies the runtime camera zoom to the world transform', () => {
    const runtime = createGameRuntime({ viewport: { x: 1280, y: 720 } })
    runtime.startIntroEntry(false)
    runtime.update(300)
    const runtimeSnapshot = runtime.snapshot()
    const { context } = recordingCanvasContext()

    renderGameFrame(context, assets, runtimeSnapshot, stateFor({ phase: 'intro', introStep: 'entry' }), {
      hoveredCharacterId: null,
      devicePixelRatio: 2,
    })

    expect(context.setTransform).toHaveBeenNthCalledWith(
      2,
      2 * runtimeSnapshot.cameraScale,
      0,
      0,
      2 * runtimeSnapshot.cameraScale,
      0,
      0,
    )
  })

  it('clears once, disables smoothing, and draws only the dynamic/foreground prop frames around actors', () => {
    const { context, drawImage } = recordingCanvasContext()
    const runtime = createGameRuntime({ viewport: { x: 1280, y: 720 } })

    renderGameFrame(context, assets, runtime.snapshot(), stateFor({ phase: 'explore' }), {
      hoveredCharacterId: 'fry',
      devicePixelRatio: 2,
    })

    expect(context.setTransform).toHaveBeenNthCalledWith(1, 1, 0, 0, 1, 0, 0)
    expect(context.clearRect).toHaveBeenCalledOnce()
    expect(context.imageSmoothingEnabled).toBe(false)
    expect(drawImage.mock.calls[0][0]).toBe(assets.images['castle-base'])
    const propCalls = drawImage.mock.calls.filter(([image]) => image === assets.images['castle-props'])
    expect(propCalls).toHaveLength(4)
    const firstActorIndex = drawImage.mock.calls.findIndex(([image]) => image === assets.images.panda)
    for (const prop of propCalls.slice(0, 3)) {
      expect(drawImage.mock.calls.indexOf(prop)).toBeLessThan(firstActorIndex)
    }
    const firstForegroundIndex = drawImage.mock.calls.indexOf(propCalls[3])
    expect(firstForegroundIndex).toBeGreaterThan(firstActorIndex)
  })

  it('depth-sorts center-anchored gifts by their rendered bottom edge', () => {
    const { context, drawImage } = recordingCanvasContext()
    const runtime = createGameRuntime({ viewport: { x: 1280, y: 720 } })
    const baseSnapshot = runtime.snapshot()
    const runtimeSnapshot = {
      ...baseSnapshot,
      npcs: {
        ...baseSnapshot.npcs,
        fry: { ...baseSnapshot.npcs.fry, position: { x: baseSnapshot.npcs.fry.position.x, y: 1250 } },
      },
    }

    renderGameFrame(context, assets, runtimeSnapshot, stateFor({ phase: 'explore' }), {
      hoveredCharacterId: null,
      devicePixelRatio: 1,
    })

    const fryIndex = drawImage.mock.calls.findIndex(([image]) => image === assets.images.fry)
    const giftsBeforeFry = drawImage.mock.calls
      .slice(0, fryIndex)
      .filter(([image]) => image === assets.images.gifts)
    expect(giftsBeforeFry).toHaveLength(3)
  })

  it('fades the enchanted shell over the colored gift during the burst stage', () => {
    const { context, drawImage } = recordingCanvasContext()
    const runtime = createGameRuntime({ viewport: { x: 1280, y: 720 } })
    runtime.startReveal('fry', false, false)
    runtime.update(2100)
    const revealState = stateFor({
      phase: 'reveal',
      activeCharacterId: 'fry',
      pendingRevealId: 'fry',
    })

    renderGameFrame(context, assets, runtime.snapshot(), revealState, {
      hoveredCharacterId: null,
      devicePixelRatio: 1,
    })

    expect(drawImage.mock.calls.filter(([image]) => image === assets.images.gifts)).toHaveLength(6)
  })

  it('renders every hovered NPC with the literal golden glow and a geometry-driven name plaque', () => {
    for (const id of Object.keys(QUEST_CONTENT) as CharacterId[]) {
      const { context } = recordingCanvasContext()
      const runtime = createGameRuntime({ viewport: { x: 1280, y: 720 } })
      const runtimeSnapshot = runtime.snapshot()
      const fillText = vi.mocked(context.fillText)
      fillText.mockClear()
      renderGameFrame(context, assets, runtimeSnapshot, stateFor({ phase: 'explore' }), {
        hoveredCharacterId: id,
        devicePixelRatio: 1,
      })
      expect(context.shadowColor, id).toBe('#f3ce78')
      expect(fillText, id).toHaveBeenCalledWith(
        QUEST_CONTENT[id].name,
        runtimeSnapshot.npcs[id].position.x,
        runtimeSnapshot.npcs[id].position.y - assets.definitions[id].drawSize.height - 21,
      )
    }
  })

  it('draws all five final orbit lights plus petals and confetti before completion', () => {
    const { context } = recordingCanvasContext()
    const runtime = createGameRuntime({ viewport: { x: 1280, y: 720 } })
    runtime.startReveal('zhenya', true, false)
    runtime.update(3360)
    const revealState = stateFor({
      phase: 'reveal',
      activeCharacterId: 'zhenya',
      pendingRevealId: 'zhenya',
      revealedCharacterIds: ['fry', 'panda', 'lena', 'jessie'],
    })

    renderGameFrame(context, assets, runtime.snapshot(), revealState, {
      hoveredCharacterId: null,
      devicePixelRatio: 1,
    })

    expect(context.arc).toHaveBeenCalledTimes(5)
    const labelBottom = WORLD.gifts.zhenya.position.y - 152
    for (const [, y, radius] of vi.mocked(context.arc).mock.calls) {
      expect(y - radius, 'orbit light must not cover the reveal label').toBeGreaterThan(labelBottom)
    }
    expect(context.fillRect).toHaveBeenCalled()
    expect(context.fillText).toHaveBeenCalledWith('Ювелирный сертификат', expect.any(Number), expect.any(Number))
    expect(new Set(CASTLE_LIGHT_TARGETS.map(({ kind }) => kind))).toEqual(new Set(['window', 'candle', 'stained-glass']))
    for (const target of CASTLE_LIGHT_TARGETS) {
      expect(context.fillRect).toHaveBeenCalledWith(target.x, target.y, target.width, target.height)
    }
    const snapshot = runtime.snapshot()
    const particleRects = vi.mocked(context.fillRect).mock.calls.filter(([, , width, height]) =>
      (width === 8 && height === 14) || (width === 12 && height === 6),
    )
    expect(particleRects).toHaveLength(28)
    for (const [x, y] of particleRects) {
      expect(x).toBeGreaterThanOrEqual(snapshot.camera.x)
      expect(x).toBeLessThan(snapshot.camera.x + snapshot.viewport.x)
      expect(y).toBeGreaterThanOrEqual(snapshot.camera.y)
      expect(y).toBeLessThan(snapshot.camera.y + snapshot.viewport.y)
    }
  })
})
