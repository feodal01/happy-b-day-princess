interface LoadingScreenProps {
  error: Error | null
  onRetry: () => void
}

export const LoadingScreen = ({ error, onRetry }: LoadingScreenProps) => (
  <main className="loading-screen">
    <div className="loading-screen__panel" role={error === null ? 'status' : 'alert'} aria-live="polite">
      <span className="loading-screen__star" aria-hidden="true" />
      {error === null ? (
        <p>Замок пробуждается…</p>
      ) : (
        <>
          <p>Волшебные двери не открылись. Не удалось загрузить важные сокровища замка.</p>
          <button type="button" className="storybook-button" onClick={onRetry}>
            Попробовать снова
          </button>
        </>
      )}
    </div>
  </main>
)
