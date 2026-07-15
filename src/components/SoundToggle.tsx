interface SoundToggleProps {
  enabled: boolean
  onToggle: () => void
}

export const SoundToggle = ({ enabled, onToggle }: SoundToggleProps) => (
  <button
    type="button"
    className="sound-toggle"
    aria-label={enabled ? 'Выключить звук' : 'Включить звук'}
    aria-pressed={enabled}
    onClick={onToggle}
  >
    <svg aria-hidden="true" viewBox="0 0 32 32" focusable="false">
      <path d="M5 12h6l7-6v20l-7-6H5z" />
      {enabled ? (
        <>
          <path className="sound-toggle__wave" d="M22 11c2 2 2 8 0 10" />
          <path className="sound-toggle__wave" d="M25 8c4 4 4 12 0 16" />
        </>
      ) : (
        <path className="sound-toggle__wave" d="m22 12 6 8m0-8-6 8" />
      )}
    </svg>
  </button>
)
