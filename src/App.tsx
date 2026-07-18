import { useCallback, useEffect, useReducer, useRef, useState, type ComponentType } from 'react'
import { createAudioEngine, type AudioEngine } from './audio/audioEngine'
import { CompanionCard } from './components/CompanionCard'
import { DialoguePanel } from './components/DialoguePanel'
import { FinaleModal } from './components/FinaleModal'
import {
  GameCanvas,
  type CompanionFocusRequest,
  type GameAudioCue,
  type GameSurfaceProps,
  type PathBlockedNotice,
} from './components/GameCanvas'
import { GameNotice } from './components/GameNotice'
import { GiftInfo } from './components/GiftInfo'
import { LoadingScreen } from './components/LoadingScreen'
import { ProgressPlaque } from './components/ProgressPlaque'
import { SoundToggle } from './components/SoundToggle'
import { TitleScreen } from './components/TitleScreen'
import type { CompanionId } from './content/companionContent'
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

type NoticeState = { kind: 'gate' } | ({ kind: 'path-blocked' } & PathBlockedNotice)

interface CompanionInteractionState {
  companionId: CompanionId
  stage: 'initial' | 'petted'
  heartToken: number
}

export interface AppProps {
  GameSurface?: ComponentType<GameSurfaceProps>
  loadAssets?: () => Promise<LoadedGameAssets>
  audioEngine?: AudioEngine
}

const asError = (error: unknown): Error => (error instanceof Error ? error : new Error('Unknown asset load failure'))

export const App = ({ GameSurface = GameCanvas, loadAssets = DEFAULT_ASSET_LOADER, audioEngine }: AppProps) => {
  const [questState, dispatch] = useReducer(questReducer, initialQuestState)
  const [assetState, setAssetState] = useState<AssetLoadState>({ status: 'loading' })
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [notice, setNotice] = useState<NoticeState | null>(null)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [companionInteraction, setCompanionInteraction] = useState<CompanionInteractionState | null>(null)
  const [companionFocusRequest, setCompanionFocusRequest] = useState<CompanionFocusRequest | null>(null)
  const loadTokenRef = useRef(0)
  const sessionRef = useRef(0)
  const heartTokenRef = useRef(0)
  const companionFocusTokenRef = useRef(0)
  const ownedAudioRef = useRef<AudioEngine | null>(null)
  if (audioEngine === undefined && ownedAudioRef.current === null) ownedAudioRef.current = createAudioEngine()
  const audio = audioEngine ?? ownedAudioRef.current!

  useEffect(
    () => () => {
      try {
        audio.dispose()
      } catch {
        // Optional audio never owns quest control flow.
      }
    },
    [audio],
  )

  const callAudio = useCallback((callback: () => void): void => {
    try {
      callback()
    } catch {
      // Injected or browser audio failures remain non-fatal.
    }
  }, [])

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

  const closeCompanion = useCallback((): void => {
    if (companionInteraction === null) return
    companionFocusTokenRef.current += 1
    setCompanionFocusRequest({
      companionId: companionInteraction.companionId,
      token: companionFocusTokenRef.current,
    })
    setCompanionInteraction(null)
  }, [companionInteraction])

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
    const timeoutMs = notice.kind === 'gate' ? 4200 : 900
    const timer = globalThis.setTimeout(() => setNotice(null), timeoutMs)
    return () => globalThis.clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      if (companionInteraction !== null) {
        closeCompanion()
        return
      }
      if (questState.phase === 'dialogue') dispatch({ type: 'CLOSE_DIALOGUE' })
      if (questState.phase === 'gift-info') dispatch({ type: 'CLOSE_GIFT_INFO' })
    }
    globalThis.addEventListener('keydown', handleEscape)
    return () => globalThis.removeEventListener('keydown', handleEscape)
  }, [closeCompanion, companionInteraction, questState.phase])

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
  const handleGiftClicked = useCallback(
    (characterId: CharacterId): void => dispatchForSession({ type: 'OPEN_GIFT_INFO', characterId }),
    [dispatchForSession],
  )
  const handleRevealFinished = useCallback(
    (characterId: CharacterId): void => dispatchForSession({ type: 'COMPLETE_REVEAL', characterId }),
    [dispatchForSession],
  )
  const handleIntroEntryFinished = useCallback(
    (): void => dispatchForSession({ type: 'FINISH_INTRO_ENTRY' }),
    [dispatchForSession],
  )
  const handleIntroFinished = useCallback(
    (): void => dispatchForSession({ type: 'FINISH_INTRO' }),
    [dispatchForSession],
  )
  const handleGateClicked = useCallback((): void => {
    if (sessionRef.current === sessionId) setNotice({ kind: 'gate' })
  }, [sessionId])
  const handlePathBlocked = useCallback((blocked: PathBlockedNotice): void => {
    if (sessionRef.current === sessionId) setNotice({ kind: 'path-blocked', ...blocked })
  }, [sessionId])
  const handleAudioCue = useCallback(
    (cue: GameAudioCue): void => {
      switch (cue) {
        case 'step':
          callAudio(() => audio.playStep())
          break
        case 'door':
          callAudio(() => audio.playDoor())
          break
        case 'star':
          callAudio(() => audio.playStar())
          break
        case 'gift':
          callAudio(() => audio.playGift())
          break
        case 'finale':
          callAudio(() => audio.playFinale())
          break
      }
    },
    [audio, callAudio],
  )

  const handleSoundToggle = useCallback((): void => {
    const nextEnabled = !soundEnabled
    if (nextEnabled) {
      callAudio(() => audio.setMuted(false))
      callAudio(() => audio.playUi())
    } else {
      callAudio(() => audio.playUi())
      callAudio(() => audio.setMuted(true))
    }
    setSoundEnabled(nextEnabled)
  }, [audio, callAudio, soundEnabled])

  const restart = (): void => {
    sessionRef.current += 1
    setNotice(null)
    setCompanionInteraction(null)
    setCompanionFocusRequest(null)
    heartTokenRef.current = 0
    companionFocusTokenRef.current = 0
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
        onStart={() => {
          try {
            void audio.start().then(
              () => callAudio(() => audio.playUi()),
              () => undefined,
            )
          } catch {
            // The story starts even if an injected engine throws synchronously.
          }
          dispatch({ type: 'START' })
        }}
      />
    )
  }

  const activeQuest = questState.activeCharacterId === null ? null : QUEST_CONTENT[questState.activeCharacterId]
  const activeIsCompleted =
    questState.activeCharacterId !== null && questState.revealedCharacterIds.includes(questState.activeCharacterId)

  return (
    <main className="game-shell">
      <div
        className="game-world-layer"
        inert={
          questState.phase === 'finale' ||
          questState.phase === 'gift-info' ||
          companionInteraction !== null
            ? true
            : undefined
        }
      >
        <GameSurface
          key={`game-session-${sessionId}`}
          state={questState}
          assets={assetState.assets}
          onIntroEntryFinished={handleIntroEntryFinished}
          onIntroFinished={handleIntroFinished}
          onCharacterReached={handleCharacterReached}
          onGiftClicked={handleGiftClicked}
          onRevealFinished={handleRevealFinished}
          onGateClicked={handleGateClicked}
          onPathBlocked={handlePathBlocked}
          onCompanionClicked={handleCompanionClicked}
          interactionLocked={companionInteraction !== null}
          companionHeartBurst={
            companionInteraction?.stage === 'petted'
              ? { companionId: companionInteraction.companionId, token: companionInteraction.heartToken }
              : null
          }
          companionFocusRequest={companionFocusRequest}
          onAudioCue={handleAudioCue}
        />
        <ProgressPlaque count={questState.revealedCharacterIds.length} />
        <SoundToggle enabled={soundEnabled} onToggle={handleSoundToggle} />
        {notice === null ? null : (
          <GameNotice kind={notice.kind} position={notice.kind === 'path-blocked' ? notice.screenPoint : undefined} />
        )}
      </div>

      {companionInteraction === null ? null : (
        <CompanionCard
          companionId={companionInteraction.companionId}
          stage={companionInteraction.stage}
          onPet={petCompanion}
          onClose={closeCompanion}
        />
      )}

      {questState.phase === 'intro' && questState.introStep === 'speech' ? (
        <DialoguePanel
          key="intro-speech"
          mode="intro"
          speakerName="Женя"
          text={INTRO_TEXT}
          onCharacterTyped={() => callAudio(() => audio.playText())}
          onContinue={() => {
            callAudio(() => audio.playUi())
            dispatch({ type: 'BEGIN_INTRO_EXIT' })
          }}
        />
      ) : null}

      {questState.phase === 'dialogue' && activeQuest !== null ? (
        activeIsCompleted ? (
          <DialoguePanel
            key={`completed-${questState.activeCharacterId}`}
            mode="completed"
            speakerName={activeQuest.name}
            text={activeQuest.completedText}
            onCharacterTyped={() => callAudio(() => audio.playText())}
            onCloseCompleted={() => {
              callAudio(() => audio.playUi())
              dispatch({ type: 'CLOSE_DIALOGUE' })
            }}
          />
        ) : (
          <DialoguePanel
            key={`riddle-${questState.activeCharacterId}`}
            mode="riddle"
            speakerName={activeQuest.name}
            greeting={activeQuest.greeting}
            riddleLines={activeQuest.riddleLines}
            onCharacterTyped={() => callAudio(() => audio.playText())}
            onConfirm={() => {
              callAudio(() => audio.playUi())
              dispatch({ type: 'CONFIRM_RIDDLE' })
            }}
            onThink={() => {
              callAudio(() => audio.playUi())
              dispatch({ type: 'CLOSE_DIALOGUE' })
            }}
          />
        )
      ) : null}

      {questState.phase === 'success' && activeQuest !== null && questState.pendingRevealId !== null ? (
        <DialoguePanel
          key={`success-${questState.pendingRevealId}`}
          mode="success"
          speakerName={activeQuest.name}
          text={activeQuest.successText}
          onCharacterTyped={() => callAudio(() => audio.playText())}
          onReveal={() => {
            callAudio(() => audio.playUi())
            dispatch({ type: 'BEGIN_REVEAL', characterId: questState.pendingRevealId as CharacterId })
          }}
        />
      ) : null}

      {questState.phase === 'gift-info' && questState.giftInfoId !== null ? (
        <GiftInfo
          characterId={questState.giftInfoId}
          unlocked={questState.revealedCharacterIds.includes(questState.giftInfoId)}
          onContinue={() => {
            callAudio(() => audio.playUi())
            dispatch({ type: 'CLOSE_GIFT_INFO' })
          }}
        />
      ) : null}

      {questState.phase === 'finale' ? (
        <FinaleModal
          onStay={() => {
            callAudio(() => audio.playUi())
            dispatch({ type: 'CLOSE_FINALE' })
          }}
          onRestart={() => {
            callAudio(() => audio.playUi())
            restart()
          }}
        />
      ) : null}
    </main>
  )
}
