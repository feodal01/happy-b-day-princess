interface ProgressPlaqueProps {
  count: number
}

export const ProgressPlaque = ({ count }: ProgressPlaqueProps) => (
  <div className="progress-plaque" role="status" aria-live="polite" aria-atomic="true">
    Раскрыто тайн: {count} из 5
  </div>
)
