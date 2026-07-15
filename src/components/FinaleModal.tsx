interface FinaleModalProps {
  onStay: () => void
  onRestart: () => void
}

export const FinaleModal = ({ onStay, onRestart }: FinaleModalProps) => {
  const titleId = 'birthday-finale-title'
  return (
    <div className="modal-backdrop">
      <section className="finale-modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <span className="finale-modal__stars" aria-hidden="true">✦ ✧ ✦</span>
        <h2 id={titleId}>Ксюша, с днём рождения, моя принцесса!</h2>
        <p>Все пять тайн раскрыты, но главное сокровище этого замка — ты.</p>
        <p>Пусть впереди будет ещё тысяча приключений, уютных вечеров, смелых мечтаний и поводов улыбаться.</p>
        <p>Я люблю тебя. Твой Женя ❤️</p>
        <div className="finale-modal__actions">
          <button type="button" className="storybook-button" onClick={onStay}>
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
