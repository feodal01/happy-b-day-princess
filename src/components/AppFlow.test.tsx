import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import type { AudioEngine } from '../audio/audioEngine'
import { QUEST_CONTENT } from '../content/questContent'
import { GameAssetError, type LoadedGameAssets } from '../game/assets'
import type { CharacterId } from '../quest/types'
import { DialoguePanel, TYPEWRITER_STEP_MS } from './DialoguePanel'
import { FinaleModal } from './FinaleModal'
import type { GameSurfaceProps } from './GameCanvas'
import { SoundToggle } from './SoundToggle'

const TITLE = 'Ксюша и Замок пяти тайн'
const INTRO =
  'Ксюша, с днём рождения! Сегодня этот замок проснулся только для тебя. В его залах тебя ждут пять хранителей и пять загадок. Каждая приведёт к подарку, спрятанному уже не в замке, а в нашем мире. Найди ответ, скажи его мне, а когда тайна раскроется — нажми «Я отгадала!». Тогда чёрные чары спадут с одного подарка. Я тоже приготовил загадку и буду ждать тебя в Тронном зале. Удачи, моя принцесса!'

const fakeAssets = {
  definitions: {
    'title-castle': { src: '/assets/title/title-castle.png' },
  },
} as unknown as LoadedGameAssets

const immediatelyLoaded = async (): Promise<LoadedGameAssets> => fakeAssets

let renderedSurfaces: GameSurfaceProps[] = []

const TestGameSurface = (props: GameSurfaceProps) => {
  renderedSurfaces.push(props)
  const {
    state,
    onIntroEntryFinished,
    onIntroFinished,
    onCharacterReached,
    onGiftClicked,
    onRevealFinished,
    onGateClicked,
    onPathBlocked,
    onCompanionClicked,
    interactionLocked,
  } = props
  return (
    <div data-testid="game-surface">
      <output data-testid="surface-phase">{state.phase}</output>
      {state.phase === 'intro' && state.introStep === 'entry' ? (
        <button type="button" onClick={() => onIntroEntryFinished?.()}>
          Завершить вход
        </button>
      ) : null}
      {state.phase === 'intro' && state.introStep === 'zhenyaExit' ? (
        <button type="button" onClick={onIntroFinished}>
          Завершить вступление
        </button>
      ) : null}
      {(state.phase === 'explore' || state.phase === 'completed') && !interactionLocked ? (
        <>
          <button type="button" onClick={() => onCharacterReached('fry')}>
            Поговорить с Фраем
          </button>
          <button type="button" onClick={() => onCharacterReached('panda')}>
            Поговорить с Пандой
          </button>
          <button type="button" onClick={() => onCharacterReached('lena')}>
            Поговорить с Леной
          </button>
          <button type="button" onClick={() => onCharacterReached('jessie')}>
            Поговорить с Джесси
          </button>
          <button type="button" onClick={() => onCharacterReached('zhenya')}>
            Поговорить с Женей
          </button>
          <button type="button" onClick={() => onGiftClicked('fry')}>
            Осмотреть подарок Фрая
          </button>
          <button type="button" onClick={() => onGiftClicked('panda')}>
            Осмотреть подарок Панды
          </button>
          <button type="button" onClick={onGateClicked}>
            Проверить ворота
          </button>
          <button
            type="button"
            onClick={() =>
              onPathBlocked({ worldPoint: { x: 400, y: 300 }, screenPoint: { x: 321, y: 456 } })
            }
          >
            Проверить закрытый путь
          </button>
          <button type="button" onClick={() => onCompanionClicked('kapuchinator')}>
            Погладить Капучинатора
          </button>
          <button type="button" onClick={() => onCompanionClicked('pashtet')}>
            Погладить Паштета
          </button>
        </>
      ) : null}
      {state.phase === 'reveal' && state.pendingRevealId !== null ? (
        <button type="button" onClick={() => onRevealFinished(state.pendingRevealId!)}>
          Завершить раскрытие
        </button>
      ) : null}
    </div>
  )
}

const startAndFinishIntro = async (user: ReturnType<typeof userEvent.setup>): Promise<void> => {
  await user.click(await screen.findByRole('button', { name: 'Войти в сказку' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Завершить вход' }))
  const intro = screen.getByRole('dialog')
  fireEvent.click(intro)
  expect(intro).toHaveTextContent(INTRO)
  await user.click(screen.getByRole('button', { name: 'Продолжить' }))
  await user.click(screen.getByRole('button', { name: 'Завершить вступление' }))
}

const completeReveal = async (
  user: ReturnType<typeof userEvent.setup>,
  talkLabel: string,
  characterId: CharacterId,
  closeGiftInfo = true,
): Promise<void> => {
  await user.click(screen.getByRole('button', { name: talkLabel }))
  const riddle = screen.getByRole('dialog')
  fireEvent.click(riddle)
  await user.click(screen.getByRole('button', { name: 'Я отгадала!' }))
  const success = screen.getByRole('dialog')
  fireEvent.click(success)
  expect(success).toHaveTextContent(QUEST_CONTENT[characterId].successText)
  expect(screen.getByTestId('surface-phase')).toHaveTextContent('success')
  await user.click(screen.getByRole('button', { name: 'Раскрыть подарок' }))
  await user.click(await screen.findByRole('button', { name: 'Завершить раскрытие' }))
  const giftInfo = screen.getByRole('dialog', { name: 'Тайна раскрыта!' })
  expect(giftInfo).toHaveTextContent(QUEST_CONTENT[characterId].giftLabel)
  if (closeGiftInfo) await user.click(screen.getByRole('button', { name: 'Продолжить' }))
}

const completeAllReveals = async (user: ReturnType<typeof userEvent.setup>): Promise<void> => {
  const quests = [
    ['Поговорить с Женей', 'zhenya'],
    ['Поговорить с Джесси', 'jessie'],
    ['Поговорить с Фраем', 'fry'],
    ['Поговорить с Леной', 'lena'],
    ['Поговорить с Пандой', 'panda'],
  ] as const
  for (const [index, [label, id]] of quests.entries()) {
    await completeReveal(user, label, id, index < quests.length - 1)
  }
  expect(screen.getByTestId('surface-phase')).toHaveTextContent('gift-info')
  expect(screen.queryByRole('dialog', { name: 'Ксюша, с днём рождения, моя принцесса!' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Продолжить' }))
}

const reopenGift = async (
  user: ReturnType<typeof userEvent.setup>,
  inspectionLabel: string,
  characterId: CharacterId,
): Promise<void> => {
  await user.click(screen.getByRole('button', { name: inspectionLabel }))
  const info = screen.getByRole('dialog', { name: 'Тайна раскрыта!' })
  expect(info).toHaveTextContent(QUEST_CONTENT[characterId].giftLabel)
  expect(screen.getByRole('button', { name: 'Продолжить' })).toHaveFocus()
  await user.click(screen.getByRole('button', { name: 'Продолжить' }))
}

beforeEach(() => {
  renderedSurfaces = []
})

afterEach(() => {
  vi.useRealTimers()
})

describe('DialoguePanel typewriter', () => {
  it('keeps the speaker plaque outside the scrollable reading surface', () => {
    render(<DialoguePanel mode="completed" speakerName="Панда" text="Тайна раскрыта" />)
    expect(screen.getByRole('heading', { name: 'Панда' }).parentElement).toHaveClass('dialogue-panel')
  })

  it('reveals exactly one Unicode code point every 24ms', () => {
    vi.useFakeTimers()
    render(<DialoguePanel mode="completed" speakerName="Панда" text="A😀Б" />)
    const text = document.querySelector('.dialogue-panel__text')
    expect(text).toHaveTextContent('')

    act(() => vi.advanceTimersByTime(TYPEWRITER_STEP_MS - 1))
    expect(text).toHaveTextContent('')
    act(() => vi.advanceTimersByTime(1))
    expect(text).toHaveTextContent('A')
    act(() => vi.advanceTimersByTime(TYPEWRITER_STEP_MS))
    expect(text).toHaveTextContent('A😀')
    act(() => vi.advanceTimersByTime(TYPEWRITER_STEP_MS))
    expect(text).toHaveTextContent('A😀Б')
  })

  it('announces the complete line once without putting the 24ms visual stream in aria-live', () => {
    vi.useFakeTimers()
    render(<DialoguePanel mode="completed" speakerName="Панда" text="A😀Б" />)

    const visualText = document.querySelector('.dialogue-panel__text')
    const announcement = document.querySelector('.dialogue-panel__announcement')
    expect(visualText).not.toHaveAttribute('aria-live')
    expect(announcement).toHaveAttribute('aria-live', 'polite')
    expect(announcement).toHaveTextContent('A😀Б')

    act(() => vi.advanceTimersByTime(TYPEWRITER_STEP_MS * 3))
    expect(announcement).toHaveTextContent('A😀Б')
  })

  it('renders locked rose and small-star ornaments as hidden noninteractive decoration', () => {
    render(<DialoguePanel mode="completed" speakerName="Лена" text="Тайна раскрыта" />)
    const ornaments = document.querySelector('[data-dialogue-ornaments]')
    expect(ornaments).toHaveAttribute('aria-hidden', 'true')
    expect(ornaments).toHaveClass('dialogue-panel__ornaments')
    expect(ornaments?.querySelectorAll('button, a, input, [tabindex]')).toHaveLength(0)
    expect(ornaments?.querySelectorAll('.dialogue-panel__rose')).toHaveLength(2)
    expect(ornaments?.querySelectorAll('.dialogue-panel__small-star')).toHaveLength(2)
  })

  it('keeps success readable until its explicit reveal action is clicked', () => {
    vi.useFakeTimers()
    const onReveal = vi.fn()
    render(<DialoguePanel mode="success" speakerName="Фрай" text="Готово" onReveal={onReveal} />)
    const panel = screen.getByRole('dialog')

    fireEvent.click(panel)
    fireEvent.click(panel)
    act(() => vi.advanceTimersByTime(60_000))
    fireEvent.click(panel)

    expect(panel).toBeVisible()
    expect(onReveal).not.toHaveBeenCalled()
    const reveal = screen.getByRole('button', { name: 'Раскрыть подарок' })
    fireEvent.click(reveal)
    expect(onReveal).toHaveBeenCalledOnce()
  })

  it('moves focus into an ordinary dialogue and restores the prior control on close', () => {
    const view = render(<button type="button">Поговорить</button>)
    const trigger = screen.getByRole('button', { name: 'Поговорить' })
    trigger.focus()

    view.rerender(
      <>
        <button type="button">Поговорить</button>
        <DialoguePanel mode="completed" speakerName="Панда" text="Тайна раскрыта" />
      </>,
    )
    expect(screen.getByRole('dialog')).toHaveFocus()

    view.rerender(<button type="button">Поговорить</button>)
    expect(screen.getByRole('button', { name: 'Поговорить' })).toHaveFocus()
  })
})

describe('overlay accessibility', () => {
  it('keeps a stable sound-control name and expresses state only with aria-pressed', () => {
    const view = render(<SoundToggle enabled onToggle={() => undefined} />)
    const toggle = screen.getByRole('button', { name: 'Звук' })
    expect(toggle).toHaveAttribute('aria-pressed', 'true')

    view.rerender(<SoundToggle enabled={false} onToggle={() => undefined} />)
    expect(screen.getByRole('button', { name: 'Звук' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('focuses and traps the finale actions, suppresses background tabs, and restores focus', () => {
    const onStay = vi.fn()
    const onRestart = vi.fn()
    const view = render(<button type="button">Фон</button>)
    const background = screen.getByRole('button', { name: 'Фон' })
    background.focus()
    expect(background).toHaveFocus()

    view.rerender(
      <>
        <button type="button">Фон</button>
        <FinaleModal onStay={onStay} onRestart={onRestart} />
      </>,
    )
    const stay = screen.getByRole('button', { name: 'Остаться в замке' })
    const restart = screen.getByRole('button', { name: 'Начать сказку заново' })
    expect(stay).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Фон' })).toHaveAttribute('tabindex', '-1')

    restart.focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(stay).toHaveFocus()
    stay.focus()
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(restart).toHaveFocus()

    view.rerender(<button type="button">Фон</button>)
    expect(screen.getByRole('button', { name: 'Фон' })).toHaveFocus()
  })
})

describe('App loading and title flow', () => {
  it('does not show the title while critical assets are pending', () => {
    const loadAssets = () => new Promise<LoadedGameAssets>(() => undefined)
    render(<App GameSurface={TestGameSurface} loadAssets={loadAssets} />)

    expect(screen.queryByRole('heading', { name: TITLE })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Войти в сказку' })).not.toBeInTheDocument()
  })

  it('retries a rejected critical load with a fresh promise and reaches the title', async () => {
    let resolveRetry: ((assets: LoadedGameAssets) => void) | undefined
    const retryPromise = new Promise<LoadedGameAssets>((resolve) => {
      resolveRetry = resolve
    })
    const loadAssets = vi
      .fn<() => Promise<LoadedGameAssets>>()
      .mockRejectedValueOnce(new GameAssetError('castle-base', new Error('missing')))
      .mockReturnValueOnce(retryPromise)
    const user = userEvent.setup()
    render(<App GameSurface={TestGameSurface} loadAssets={loadAssets} />)

    await user.click(await screen.findByRole('button', { name: 'Попробовать снова' }))
    expect(loadAssets).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('heading', { name: TITLE })).not.toBeInTheDocument()

    act(() => resolveRetry?.(fakeAssets))
    expect(await screen.findByRole('heading', { name: TITLE })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Войти в сказку' })).toBeVisible()
    expect([...document.querySelectorAll('.title-screen h1 span')].map(({ textContent }) => textContent)).toEqual([
      'Ксюша и',
      'Замок пяти тайн',
    ])
    expect(screen.queryByTestId('game-surface')).not.toBeInTheDocument()
  })

  it('ignores an older asset attempt that resolves after a newer loader', async () => {
    let resolveFirst: ((assets: LoadedGameAssets) => void) | undefined
    let resolveSecond: ((assets: LoadedGameAssets) => void) | undefined
    const firstAssets = {
      definitions: { 'title-castle': { src: '/assets/title/old-title.png' } },
    } as unknown as LoadedGameAssets
    const secondAssets = {
      definitions: { 'title-castle': { src: '/assets/title/title-castle.png' } },
    } as unknown as LoadedGameAssets
    const firstLoader = () =>
      new Promise<LoadedGameAssets>((resolve) => {
        resolveFirst = resolve
      })
    const secondLoader = () =>
      new Promise<LoadedGameAssets>((resolve) => {
        resolveSecond = resolve
      })
    const view = render(<App GameSurface={TestGameSurface} loadAssets={firstLoader} />)
    view.rerender(<App GameSurface={TestGameSurface} loadAssets={secondLoader} />)

    act(() => resolveSecond?.(secondAssets))
    expect(await screen.findByRole('heading', { name: TITLE })).toBeVisible()
    const titleArt = document.querySelector('.title-screen__art')
    expect(titleArt).toHaveAttribute('src', '/assets/title/title-castle.png')

    act(() => resolveFirst?.(firstAssets))
    await waitFor(() => expect(titleArt).toHaveAttribute('src', '/assets/title/title-castle.png'))
  })
})

describe('App audio wiring', () => {
  it('starts only from the trusted title click and toggles mute without changing quest progress', async () => {
    const audio: AudioEngine = {
      start: vi.fn(async () => undefined),
      setMuted: vi.fn(),
      playStep: vi.fn(),
      playDoor: vi.fn(),
      playUi: vi.fn(),
      playText: vi.fn(),
      playStar: vi.fn(),
      playGift: vi.fn(),
      playFinale: vi.fn(),
      dispose: vi.fn(),
    }
    const user = userEvent.setup()
    const view = render(<App GameSurface={TestGameSurface} loadAssets={immediatelyLoaded} audioEngine={audio} />)
    expect(audio.start).not.toHaveBeenCalled()

    await user.click(await screen.findByRole('button', { name: 'Войти в сказку' }))
    expect(audio.start).toHaveBeenCalledOnce()
    expect(screen.getByText('Раскрыто тайн: 0 из 5')).toBeVisible()
    expect(document.querySelector('.progress-plaque')).toHaveAttribute('aria-atomic', 'true')

    const sound = screen.getByRole('button', { name: 'Звук' })
    await user.click(sound)
    expect(audio.setMuted).toHaveBeenLastCalledWith(true)
    expect(sound).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText('Раскрыто тайн: 0 из 5')).toBeVisible()

    await user.click(sound)
    expect(audio.setMuted).toHaveBeenLastCalledWith(false)
    expect(sound).toHaveAttribute('aria-pressed', 'true')
    view.unmount()
    expect(audio.dispose).toHaveBeenCalledOnce()
  })

  it('enters the story even when an injected audio start rejects', async () => {
    const audio: AudioEngine = {
      start: vi.fn(async () => Promise.reject(new Error('blocked'))),
      setMuted: vi.fn(),
      playStep: vi.fn(),
      playDoor: vi.fn(),
      playUi: vi.fn(),
      playText: vi.fn(),
      playStar: vi.fn(),
      playGift: vi.fn(),
      playFinale: vi.fn(),
      dispose: vi.fn(),
    }
    const user = userEvent.setup()
    render(<App GameSurface={TestGameSurface} loadAssets={immediatelyLoaded} audioEngine={audio} />)
    await user.click(await screen.findByRole('button', { name: 'Войти в сказку' }))
    await user.click(screen.getByRole('button', { name: 'Завершить вход' }))
    expect(screen.getByRole('dialog')).toHaveTextContent(INTRO)
  })
})

describe('App quest flow', () => {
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

  it('waits for Ksyusha to finish entering before showing Zhenya speech', async () => {
    const user = userEvent.setup()
    render(<App GameSurface={TestGameSurface} loadAssets={immediatelyLoaded} />)

    await user.click(await screen.findByRole('button', { name: 'Войти в сказку' }))
    expect(screen.getByTestId('surface-phase')).toHaveTextContent('intro')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Завершить вход' }))
    expect(screen.getByRole('dialog')).toHaveTextContent(INTRO)
  })

  it('leaves a riddle through Escape or the approved button without changing progress', async () => {
    const user = userEvent.setup()
    render(<App GameSurface={TestGameSurface} loadAssets={immediatelyLoaded} />)
    await startAndFinishIntro(user)

    await user.click(screen.getByRole('button', { name: 'Поговорить с Фраем' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('Раскрыто тайн: 0 из 5')).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Поговорить с Фраем' }))
    fireEvent.click(screen.getByRole('dialog'))
    await user.click(screen.getByRole('button', { name: 'Мне нужно подумать' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('Раскрыто тайн: 0 из 5')).toBeVisible()
  })

  it('keeps a locked gift inspection open without changing progress and closes it through Escape', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(<App GameSurface={TestGameSurface} loadAssets={immediatelyLoaded} />)
    await startAndFinishIntro(user)

    await user.click(screen.getByRole('button', { name: 'Осмотреть подарок Фрая' }))
    const info = screen.getByRole('dialog', { name: 'Подарок ещё под чарами' })
    expect(info).toHaveTextContent('Сначала отгадай загадку его хранителя — тогда чары спадут.')
    expect(screen.getByText('Раскрыто тайн: 0 из 5')).toBeVisible()
    expect(screen.getByTestId('surface-phase')).toHaveTextContent('gift-info')
    expect(document.querySelector('.game-world-layer')).toHaveAttribute('inert')
    act(() => vi.advanceTimersByTime(60_000))
    expect(info).toBeVisible()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByTestId('surface-phase')).toHaveTextContent('explore')
    expect(screen.getByText('Раскрыто тайн: 0 из 5')).toBeVisible()
  })

  it('forbids Escape in intro, success, reveal, and finale but closes a completed dialogue', async () => {
    const user = userEvent.setup()
    render(<App GameSurface={TestGameSurface} loadAssets={immediatelyLoaded} />)

    await user.click(await screen.findByRole('button', { name: 'Войти в сказку' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Завершить вход' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Завершить вход' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.getByRole('dialog')).toHaveTextContent(INTRO)
    fireEvent.click(screen.getByRole('dialog'))
    await user.click(screen.getByRole('button', { name: 'Продолжить' }))
    await user.click(screen.getByRole('button', { name: 'Завершить вступление' }))

    await user.click(screen.getByRole('button', { name: 'Поговорить с Фраем' }))
    fireEvent.click(screen.getByRole('dialog'))
    await user.click(screen.getByRole('button', { name: 'Я отгадала!' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.getByRole('dialog')).toHaveTextContent(QUEST_CONTENT.fry.successText)
    fireEvent.click(screen.getByRole('dialog'))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.getByRole('dialog')).toHaveTextContent(QUEST_CONTENT.fry.successText)
    await user.click(screen.getByRole('button', { name: 'Раскрыть подарок' }))
    const revealFinish = await screen.findByRole('button', { name: 'Завершить раскрытие' })
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(revealFinish).toBeVisible()
    await user.click(revealFinish)
    expect(screen.getByRole('dialog', { name: 'Тайна раскрыта!' })).toHaveTextContent(QUEST_CONTENT.fry.giftLabel)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Поговорить с Фраем' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    for (const [label, id] of [
      ['Поговорить с Женей', 'zhenya'],
      ['Поговорить с Джесси', 'jessie'],
      ['Поговорить с Леной', 'lena'],
      ['Поговорить с Пандой', 'panda'],
    ] as const) {
      await completeReveal(user, label, id)
    }
    const finale = screen.getByRole('dialog', { name: 'Ксюша, с днём рождения, моя принцесса!' })
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(finale).toBeVisible()
  })

  it('shows the exact success line before the graphical surface observes reveal', async () => {
    const user = userEvent.setup()
    render(<App GameSurface={TestGameSurface} loadAssets={immediatelyLoaded} />)
    await startAndFinishIntro(user)

    await user.click(screen.getByRole('button', { name: 'Поговорить с Джесси' }))
    fireEvent.click(screen.getByRole('dialog'))
    await user.click(screen.getByRole('button', { name: 'Я отгадала!' }))
    const success = screen.getByRole('dialog')
    fireEvent.click(success)

    expect(success).toHaveTextContent(QUEST_CONTENT.jessie.successText)
    expect(screen.getByTestId('surface-phase')).toHaveTextContent('success')
    expect(screen.queryByRole('button', { name: 'Завершить раскрытие' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Раскрыть подарок' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Раскрыть подарок' }))
    expect(await screen.findByRole('button', { name: 'Завершить раскрытие' })).toBeVisible()
  })

  it('shows only completed text on repeat and cannot reveal the same character twice', async () => {
    const user = userEvent.setup()
    render(<App GameSurface={TestGameSurface} loadAssets={immediatelyLoaded} />)
    await startAndFinishIntro(user)
    await completeReveal(user, 'Поговорить с Фраем', 'fry')

    expect(screen.getByText('Раскрыто тайн: 1 из 5')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Поговорить с Фраем' }))
    const completed = screen.getByRole('dialog')
    fireEvent.click(completed)
    expect(completed).toHaveTextContent(QUEST_CONTENT.fry.completedText)
    expect(completed).not.toHaveTextContent(QUEST_CONTENT.fry.greeting)
    expect(screen.queryByRole('button', { name: 'Я отгадала!' })).not.toBeInTheDocument()
    fireEvent.click(completed)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('Раскрыто тайн: 1 из 5')).toBeVisible()
  })

  it('shows the finale after five confirmations in any order and staying preserves completion', async () => {
    const user = userEvent.setup()
    render(<App GameSurface={TestGameSurface} loadAssets={immediatelyLoaded} />)
    await startAndFinishIntro(user)
    await completeAllReveals(user)

    const finale = screen.getByRole('dialog', { name: 'Ксюша, с днём рождения, моя принцесса!' })
    expect(finale).toHaveTextContent('Все пять тайн раскрыты, но главное сокровище этого замка — ты.')
    expect(finale).toHaveTextContent(
      'Пусть впереди будет ещё тысяча приключений, уютных вечеров, смелых мечтаний и поводов улыбаться.',
    )
    expect(finale).toHaveTextContent('Я люблю тебя. Твой Женя ❤️')
    expect(document.querySelector('.game-world-layer')).toHaveAttribute('inert')

    await user.click(screen.getByRole('button', { name: 'Остаться в замке' }))
    expect(screen.getByText('Раскрыто тайн: 5 из 5')).toBeVisible()
    expect(screen.getByTestId('surface-phase')).toHaveTextContent('completed')

    await reopenGift(user, 'Осмотреть подарок Панды', 'panda')
    expect(screen.getByTestId('surface-phase')).toHaveTextContent('completed')
    expect(screen.getByText('Раскрыто тайн: 5 из 5')).toBeVisible()
  })

  it('restarts from the finale to a fresh title and zero-progress story', async () => {
    const user = userEvent.setup()
    render(<App GameSurface={TestGameSurface} loadAssets={immediatelyLoaded} />)
    await startAndFinishIntro(user)
    await completeAllReveals(user)

    await user.click(screen.getByRole('button', { name: 'Начать сказку заново' }))
    expect(await screen.findByRole('heading', { name: TITLE })).toBeVisible()
    expect(screen.queryByTestId('game-surface')).not.toBeInTheDocument()
    await startAndFinishIntro(user)
    expect(screen.getByText('Раскрыто тайн: 0 из 5')).toBeVisible()
  })

  it('ignores stale callbacks from the game surface that existed before restart', async () => {
    const user = userEvent.setup()
    render(<App GameSurface={TestGameSurface} loadAssets={immediatelyLoaded} />)
    await startAndFinishIntro(user)
    await completeAllReveals(user)
    const previousRuntimeProps = renderedSurfaces.at(-1)
    expect(previousRuntimeProps).toBeDefined()

    await user.click(screen.getByRole('button', { name: 'Начать сказку заново' }))
    await startAndFinishIntro(user)
    act(() => previousRuntimeProps?.onCharacterReached('fry'))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByText('Раскрыто тайн: 0 из 5')).toBeVisible()
  })

  it('shows the exact gate notice and a short inaccessible-path mark', async () => {
    const user = userEvent.setup()
    render(<App GameSurface={TestGameSurface} loadAssets={immediatelyLoaded} />)
    await startAndFinishIntro(user)

    await user.click(screen.getByRole('button', { name: 'Проверить ворота' }))
    expect(
      screen.getByText('За воротами подождёт обычный мир — сегодня все дороги ведут к тайнам замка'),
    ).toBeVisible()
    expect(document.querySelector('.game-notice')).toHaveAttribute('aria-atomic', 'true')
    await user.click(screen.getByRole('button', { name: 'Проверить закрытый путь' }))
    const blockedMark = screen.getByTestId('path-blocked-mark')
    expect(blockedMark).toBeVisible()
    expect(blockedMark.parentElement).toHaveStyle({ left: '321px', top: '456px' })
  })
})
