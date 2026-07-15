import type { CSSProperties } from 'react'
import type { Vec2 } from '../game/geometry'

export type GameNoticeKind = 'gate' | 'path-blocked'

interface GameNoticeProps {
  kind: GameNoticeKind
  position?: Vec2
}

export const GameNotice = ({ kind, position }: GameNoticeProps) => {
  const positionStyle: CSSProperties | undefined =
    kind === 'path-blocked' && position !== undefined ? { left: position.x, top: position.y } : undefined
  return (
    <div
      className={`game-notice game-notice--${kind}`}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      style={positionStyle}
    >
      {kind === 'gate' ? (
        'За воротами подождёт обычный мир — сегодня все дороги ведут к тайнам замка'
      ) : (
        <span data-testid="path-blocked-mark" className="game-notice__blocked" aria-label="Путь недоступен">
          <span aria-hidden="true">✦</span>
        </span>
      )}
    </div>
  )
}
