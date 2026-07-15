interface ProgressPlaqueProps {
  count: number
}

export const ProgressPlaque = ({ count }: ProgressPlaqueProps) => (
  <div className="progress-plaque" aria-live="polite">
    Раскрыто тайн: {count} из 5
  </div>
)
