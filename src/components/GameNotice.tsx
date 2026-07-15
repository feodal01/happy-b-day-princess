export type GameNoticeKind = 'gate' | 'path-blocked'

interface GameNoticeProps {
  kind: GameNoticeKind
}

export const GameNotice = ({ kind }: GameNoticeProps) => (
  <div className={`game-notice game-notice--${kind}`} role="status" aria-live="polite" aria-atomic="true">
    {kind === 'gate' ? (
      'За воротами подождёт обычный мир — сегодня все дороги ведут к тайнам замка'
    ) : (
      <span data-testid="path-blocked-mark" className="game-notice__blocked" aria-label="Путь недоступен">
        <span aria-hidden="true">✦</span>
      </span>
    )}
  </div>
)
