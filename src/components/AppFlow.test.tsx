import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import { QUEST_CONTENT } from '../content/questContent'
import { GameAssetError, type LoadedGameAssets } from '../game/assets'
import type { CharacterId } from '../quest/types'
import { DialoguePanel, TYPEWRITER_STEP_MS } from './DialoguePanel'
import type { GameSurfaceProps } from './GameCanvas'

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
  const { state, onIntroFinished, onCharacterReached, onRevealFinished, onGateClicked, onPathBlocked } = props
  return (
    <div data-testid="game-surface">
      <output data-testid="surface-phase">{state.phase}</output>
      {state.phase === 'intro' && state.introStep === 'zhenyaExit' ? (
        <button type="button" onClick={onIntroFinished}>
          Завершить вступление
        </button>
      ) : null}
      {state.phase === 'explore' || state.phase === 'completed' ? (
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
          <button type="button" onClick={onGateClicked}>
            Проверить ворота
          </button>
          <button type="button" onClick={onPathBlocked}>
            Проверить закрытый путь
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
): Promise<void> => {
  await user.click(screen.getByRole('button', { name: talkLabel }))
  const riddle = screen.getByRole('dialog')
  fireEvent.click(riddle)
  await user.click(screen.getByRole('button', { name: 'Я отгадала!' }))
  const success = screen.getByRole('dialog')
  fireEvent.click(success)
  expect(success).toHaveTextContent(QUEST_CONTENT[characterId].successText)
  expect(screen.getByTestId('surface-phase')).toHaveTextContent('success')
  await user.click(await screen.findByRole('button', { name: 'Завершить раскрытие' }))
}

const completeAllReveals = async (user: ReturnType<typeof userEvent.setup>): Promise<void> => {
  for (const [label, id] of [
    ['Поговорить с Женей', 'zhenya'],
    ['Поговорить с Джесси', 'jessie'],
    ['Поговорить с Фраем', 'fry'],
    ['Поговорить с Леной', 'lena'],
    ['Поговорить с Пандой', 'panda'],
  ] as const) {
    await completeReveal(user, label, id)
  }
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

describe('App quest flow', () => {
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

    await user.click(screen.getByRole('button', { name: 'Остаться в замке' }))
    expect(screen.getByText('Раскрыто тайн: 5 из 5')).toBeVisible()
    expect(screen.getByTestId('surface-phase')).toHaveTextContent('completed')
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
    await user.click(screen.getByRole('button', { name: 'Проверить закрытый путь' }))
    expect(screen.getByTestId('path-blocked-mark')).toBeVisible()
  })
})
