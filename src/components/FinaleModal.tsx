import { useEffect, useRef } from 'react'

interface FinaleModalProps {
  onStay: () => void
  onRestart: () => void
}

export const FinaleModal = ({ onStay, onRestart }: FinaleModalProps) => {
  const titleId = 'birthday-finale-title'
  const dialogRef = useRef<HTMLElement>(null)
  const firstActionRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog === null) return
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const backgroundControls = [...document.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex]')]
      .filter((element) => !dialog.contains(element))
      .map((element) => ({ element, tabIndex: element.getAttribute('tabindex') }))
    for (const { element } of backgroundControls) element.setAttribute('tabindex', '-1')
    firstActionRef.current?.focus()

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        return
      }
      if (event.key !== 'Tab') return
      const actions = [...dialog.querySelectorAll<HTMLElement>('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')]
      if (actions.length === 0) return
      const first = actions[0]
      const last = actions.at(-1)!
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown, true)
    return () => {
      document.removeEventListener('keydown', handleKeyDown, true)
      for (const { element, tabIndex } of backgroundControls) {
        if (tabIndex === null) element.removeAttribute('tabindex')
        else element.setAttribute('tabindex', tabIndex)
      }
      if (previousFocus?.isConnected === true) previousFocus.focus()
    }
  }, [])

  return (
    <div className="modal-backdrop">
      <section ref={dialogRef} className="finale-modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <span className="finale-modal__stars" aria-hidden="true">✦ ✧ ✦</span>
        <h2 id={titleId}>Ксюша, с днём рождения, моя принцесса!</h2>
        <p>Все пять тайн раскрыты, но главное сокровище этого замка — ты.</p>
        <p>Пусть впереди будет ещё тысяча приключений, уютных вечеров, смелых мечтаний и поводов улыбаться.</p>
        <p>Я люблю тебя. Твой Женя ❤️</p>
        <div className="finale-modal__actions">
          <button ref={firstActionRef} type="button" className="storybook-button" onClick={onStay}>
            Остаться в замке
          </button>
          <button type="button" className="storybook-button storybook-button--rose" onClick={onRestart}>
            Начать сказку заново
          </button>
        </div>
      </section>
    </div>
  )
}
