import { useEffect, useId, useRef } from 'react'
import { QUEST_CONTENT } from '../content/questContent'
import type { CharacterId } from '../quest/types'

interface GiftInfoProps {
  characterId: CharacterId
  unlocked: boolean
  onContinue: () => void
}

export const GiftInfo = ({ characterId, unlocked, onContinue }: GiftInfoProps) => {
  const titleId = useId()
  const continueRef = useRef<HTMLButtonElement>(null)
  const quest = QUEST_CONTENT[characterId]

  useEffect(() => {
    continueRef.current?.focus({ preventScroll: true })
  }, [])

  return (
    <div className="gift-info-backdrop">
      <section className="gift-info" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <span className="gift-info__stars" aria-hidden="true">
          ✦ ✧ ✦
        </span>
        <h2 id={titleId}>{unlocked ? 'Тайна раскрыта!' : 'Подарок ещё под чарами'}</h2>
        <p>
          {unlocked ? (
            <>
              Волшебство рассеялось. Этот подарок — <strong>{quest.giftLabel}</strong>.
            </>
          ) : (
            'Сначала отгадай загадку его хранителя — тогда чары спадут.'
          )}
        </p>
        <button
          ref={continueRef}
          type="button"
          className="storybook-button storybook-button--rose"
          onClick={onContinue}
        >
          {unlocked ? 'Продолжить' : 'Вернуться к поискам'}
        </button>
      </section>
    </div>
  )
}
