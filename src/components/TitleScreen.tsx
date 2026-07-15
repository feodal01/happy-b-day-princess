interface TitleScreenProps {
  artSrc: string
  onStart: () => void
}

export const TitleScreen = ({ artSrc, onStart }: TitleScreenProps) => (
  <main className="title-screen">
    <img className="title-screen__art pixel-art" src={artSrc} alt="" />
    <div className="title-screen__content">
      <h1 aria-label="Ксюша и Замок пяти тайн">
        <span aria-hidden="true">Ксюша и</span>{' '}
        <span aria-hidden="true">Замок пяти тайн</span>
      </h1>
      <button type="button" className="storybook-button title-screen__button" onClick={onStart}>
        Войти в сказку
      </button>
    </div>
  </main>
)
