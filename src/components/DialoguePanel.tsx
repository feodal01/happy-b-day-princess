import { useEffect, useId, useMemo, useRef, useState, type MouseEvent } from 'react'

export const TYPEWRITER_STEP_MS = 24

export type DialogueMode = 'intro' | 'riddle' | 'success' | 'completed'

interface DialoguePanelProps {
  mode: DialogueMode
  speakerName: string
  text?: string
  greeting?: string
  riddleLines?: readonly [string, string, string, string]
  onContinue?: () => void
  onConfirm?: () => void
  onThink?: () => void
  onTextComplete?: () => void
  onCloseCompleted?: () => void
}

export const DialoguePanel = ({
  mode,
  speakerName,
  text,
  greeting,
  riddleLines,
  onContinue,
  onConfirm,
  onThink,
  onTextComplete,
  onCloseCompleted,
}: DialoguePanelProps) => {
  const titleId = useId()
  const fullText = useMemo(() => {
    if (mode !== 'riddle') return text ?? ''
    return [greeting ?? '', ...(riddleLines ?? [])].filter(Boolean).join('\n')
  }, [greeting, mode, riddleLines, text])
  const codePoints = useMemo(() => Array.from(fullText), [fullText])
  const [visibleCount, setVisibleCount] = useState(0)
  const completionSentRef = useRef(false)
  const onTextCompleteRef = useRef(onTextComplete)
  onTextCompleteRef.current = onTextComplete

  useEffect(() => {
    setVisibleCount(0)
    completionSentRef.current = false
  }, [fullText, mode])

  const isComplete = visibleCount >= codePoints.length

  useEffect(() => {
    if (isComplete || codePoints.length === 0) return
    const timer = globalThis.setTimeout(() => {
      setVisibleCount((current) => Math.min(codePoints.length, current + 1))
    }, TYPEWRITER_STEP_MS)
    return () => globalThis.clearTimeout(timer)
  }, [codePoints.length, isComplete, visibleCount])

  useEffect(() => {
    if (mode !== 'success' || !isComplete || completionSentRef.current) return
    completionSentRef.current = true
    const timer = globalThis.setTimeout(() => onTextCompleteRef.current?.(), TYPEWRITER_STEP_MS)
    return () => globalThis.clearTimeout(timer)
  }, [isComplete, mode])

  const handlePanelClick = (event: MouseEvent<HTMLElement>): void => {
    if ((event.target as HTMLElement).closest('button') !== null) return
    if (!isComplete) {
      setVisibleCount(codePoints.length)
      return
    }
    if (mode === 'completed') onCloseCompleted?.()
  }

  const visibleText = codePoints.slice(0, visibleCount).join('')
  return (
    <section
      className={`dialogue-panel dialogue-panel--${mode}`}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      onClick={handlePanelClick}
    >
      <h2 id={titleId} className="dialogue-panel__name">
        {speakerName}
      </h2>
      <div className="dialogue-panel__surface">
        <p className="dialogue-panel__text" aria-live="polite">
          {visibleText}
          {!isComplete ? <span className="dialogue-panel__cursor" aria-hidden="true" /> : null}
        </p>
        {isComplete && mode === 'intro' ? (
          <div className="dialogue-panel__actions dialogue-panel__actions--single">
            <button type="button" className="storybook-button" onClick={onContinue}>
              Продолжить
            </button>
          </div>
        ) : null}
        {isComplete && mode === 'riddle' ? (
          <div className="dialogue-panel__actions">
            <button type="button" className="storybook-button storybook-button--rose" onClick={onConfirm}>
              Я отгадала!
            </button>
            <button type="button" className="storybook-button" onClick={onThink}>
              Мне нужно подумать
            </button>
          </div>
        ) : null}
      </div>
    </section>
  )
}
