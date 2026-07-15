import { useCallback, useEffect, useReducer, useRef, useState, type ComponentType } from 'react'
import { DialoguePanel } from './components/DialoguePanel'
import { FinaleModal } from './components/FinaleModal'
import { GameCanvas, type GameSurfaceProps } from './components/GameCanvas'
import { GameNotice, type GameNoticeKind } from './components/GameNotice'
import { LoadingScreen } from './components/LoadingScreen'
import { ProgressPlaque } from './components/ProgressPlaque'
import { SoundToggle } from './components/SoundToggle'
import { TitleScreen } from './components/TitleScreen'
import { QUEST_CONTENT } from './content/questContent'
import { loadGameAssets, type LoadedGameAssets } from './game/assets'
import { initialQuestState, questReducer } from './quest/questReducer'
import type { CharacterId, QuestAction } from './quest/types'

const INTRO_TEXT =
  'Ксюша, с днём рождения! Сегодня этот замок проснулся только для тебя. В его залах тебя ждут пять хранителей и пять загадок. Каждая приведёт к подарку, спрятанному уже не в замке, а в нашем мире. Найди ответ, скажи его мне, а когда тайна раскроется — нажми «Я отгадала!». Тогда чёрные чары спадут с одного подарка. Я тоже приготовил загадку и буду ждать тебя в Тронном зале. Удачи, моя принцесса!'

const DEFAULT_ASSET_LOADER = (): Promise<LoadedGameAssets> => loadGameAssets()

type AssetLoadState =
  | { status: 'loading' }
  | { status: 'ready'; assets: LoadedGameAssets }
  | { status: 'error'; error: Error }

export interface AppProps {
  GameSurface?: ComponentType<GameSurfaceProps>
  loadAssets?: () => Promise<LoadedGameAssets>
}

const asError = (error: unknown): Error => (error instanceof Error ? error : new Error('Unknown asset load failure'))

export const App = ({ GameSurface = GameCanvas, loadAssets = DEFAULT_ASSET_LOADER }: AppProps) => {
  const [questState, dispatch] = useReducer(questReducer, initialQuestState)
  const [assetState, setAssetState] = useState<AssetLoadState>({ status: 'loading' })
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [notice, setNotice] = useState<GameNoticeKind | null>(null)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const loadTokenRef = useRef(0)
  const sessionRef = useRef(0)

  useEffect(() => {
    const token = loadTokenRef.current + 1
    loadTokenRef.current = token
    let active = true
    setAssetState({ status: 'loading' })
    void loadAssets().then(
      (assets) => {
        if (active && loadTokenRef.current === token) setAssetState({ status: 'ready', assets })
      },
      (error: unknown) => {
        if (active && loadTokenRef.current === token) setAssetState({ status: 'error', error: asError(error) })
      },
    )
    return () => {
      active = false
    }
  }, [loadAssets, loadAttempt])

  useEffect(() => {
    if (notice === null) return
    const timeoutMs = notice === 'gate' ? 4200 : 900
    const timer = globalThis.setTimeout(() => setNotice(null), timeoutMs)
    return () => globalThis.clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && questState.phase === 'dialogue') dispatch({ type: 'CLOSE_DIALOGUE' })
    }
    globalThis.addEventListener('keydown', handleEscape)
    return () => globalThis.removeEventListener('keydown', handleEscape)
  }, [questState.phase])

  const sessionId = sessionRef.current
  const dispatchForSession = useCallback(
    (action: QuestAction): void => {
      if (sessionRef.current === sessionId) dispatch(action)
    },
    [sessionId],
  )
  const handleCharacterReached = useCallback(
    (characterId: CharacterId): void => dispatchForSession({ type: 'OPEN_DIALOGUE', characterId }),
    [dispatchForSession],
  )
  const handleRevealFinished = useCallback(
    (characterId: CharacterId): void => dispatchForSession({ type: 'COMPLETE_REVEAL', characterId }),
    [dispatchForSession],
  )
  const handleIntroFinished = useCallback(
    (): void => dispatchForSession({ type: 'FINISH_INTRO' }),
    [dispatchForSession],
  )
  const handleGateClicked = useCallback((): void => {
    if (sessionRef.current === sessionId) setNotice('gate')
  }, [sessionId])
  const handlePathBlocked = useCallback((): void => {
    if (sessionRef.current === sessionId) setNotice('path-blocked')
  }, [sessionId])

  const restart = (): void => {
    sessionRef.current += 1
    setNotice(null)
    dispatch({ type: 'RESTART' })
  }

  if (assetState.status !== 'ready') {
    return (
      <LoadingScreen
        error={assetState.status === 'error' ? assetState.error : null}
        onRetry={() => setLoadAttempt((attempt) => attempt + 1)}
      />
    )
  }

  if (questState.phase === 'title') {
    return (
      <TitleScreen
        artSrc={assetState.assets.definitions['title-castle'].src}
        onStart={() => dispatch({ type: 'START' })}
      />
    )
  }

  const activeQuest = questState.activeCharacterId === null ? null : QUEST_CONTENT[questState.activeCharacterId]
  const activeIsCompleted =
    questState.activeCharacterId !== null && questState.revealedCharacterIds.includes(questState.activeCharacterId)

  return (
    <main className="game-shell">
      <GameSurface
        key={`game-session-${sessionId}`}
        state={questState}
        assets={assetState.assets}
        onIntroFinished={handleIntroFinished}
        onCharacterReached={handleCharacterReached}
        onRevealFinished={handleRevealFinished}
        onGateClicked={handleGateClicked}
        onPathBlocked={handlePathBlocked}
      />
      <ProgressPlaque count={questState.revealedCharacterIds.length} />
      <SoundToggle enabled={soundEnabled} onToggle={() => setSoundEnabled((enabled) => !enabled)} />
      {notice === null ? null : <GameNotice kind={notice} />}

      {questState.phase === 'intro' && questState.introStep === 'speech' ? (
        <DialoguePanel
          key="intro-speech"
          mode="intro"
          speakerName="Женя"
          text={INTRO_TEXT}
          onContinue={() => dispatch({ type: 'BEGIN_INTRO_EXIT' })}
        />
      ) : null}

      {questState.phase === 'dialogue' && activeQuest !== null ? (
        activeIsCompleted ? (
          <DialoguePanel
            key={`completed-${questState.activeCharacterId}`}
            mode="completed"
            speakerName={activeQuest.name}
            text={activeQuest.completedText}
            onCloseCompleted={() => dispatch({ type: 'CLOSE_DIALOGUE' })}
          />
        ) : (
          <DialoguePanel
            key={`riddle-${questState.activeCharacterId}`}
            mode="riddle"
            speakerName={activeQuest.name}
            greeting={activeQuest.greeting}
            riddleLines={activeQuest.riddleLines}
            onConfirm={() => dispatch({ type: 'CONFIRM_RIDDLE' })}
            onThink={() => dispatch({ type: 'CLOSE_DIALOGUE' })}
          />
        )
      ) : null}

      {questState.phase === 'success' && activeQuest !== null && questState.pendingRevealId !== null ? (
        <DialoguePanel
          key={`success-${questState.pendingRevealId}`}
          mode="success"
          speakerName={activeQuest.name}
          text={activeQuest.successText}
          onTextComplete={() =>
            dispatch({ type: 'BEGIN_REVEAL', characterId: questState.pendingRevealId as CharacterId })
          }
        />
      ) : null}

      {questState.phase === 'finale' ? <FinaleModal onStay={() => dispatch({ type: 'CLOSE_FINALE' })} onRestart={restart} /> : null}
    </main>
  )
}
