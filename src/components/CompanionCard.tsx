import { useEffect, useId, useRef } from 'react'
import { COMPANION_CONTENT, type CompanionId } from '../content/companionContent'

interface CompanionCardProps {
  companionId: CompanionId
  stage: 'initial' | 'petted'
  onPet: () => void
  onClose: () => void
}

export const CompanionCard = ({ companionId, stage, onPet, onClose }: CompanionCardProps) => {
  const titleId = useId()
  const actionRef = useRef<HTMLButtonElement>(null)
  const content = COMPANION_CONTENT[companionId]

  useEffect(() => actionRef.current?.focus({ preventScroll: true }), [stage])

  return (
    <section
      className="companion-card"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return
        event.preventDefault()
        actionRef.current?.focus({ preventScroll: true })
      }}
    >
      <h2 id={titleId}>{content.name}</h2>
      <div className="companion-card__surface">
        <p>{stage === 'initial' ? content.initialText : content.pettedText}</p>
        <button
          ref={actionRef}
          type="button"
          className="storybook-button storybook-button--rose"
          onClick={stage === 'initial' ? onPet : onClose}
        >
          {stage === 'initial' ? 'Погладить' : 'Вернуться в замок'}
        </button>
      </div>
    </section>
  )
}
