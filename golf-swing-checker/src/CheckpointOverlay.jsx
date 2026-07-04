import { getPhaseLabel } from './SwingAnalyzer.js'

export default function CheckpointOverlay({ checks = [], phase, compact = false }) {
  if (!checks.length && !phase) return null

  return (
    <div className={`pointer-events-none absolute inset-x-0 z-10 ${compact ? 'top-2 px-2' : 'top-4 px-4'}`}>
      {phase && (
        <div className="mb-2 inline-flex rounded-full bg-slate-900/80 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-emerald-300 backdrop-blur">
          {getPhaseLabel(phase)}
        </div>
      )}
      <div className={`flex flex-wrap gap-2 ${compact ? '' : 'max-w-md'}`}>
        {checks.map((check) => (
          <span
            key={check.id}
            title={check.detail}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium shadow-lg backdrop-blur ${
              check.passed
                ? 'bg-emerald-500/90 text-white'
                : 'bg-rose-500/90 text-white'
            }`}
          >
            <span aria-hidden>{check.passed ? '✓' : '✗'}</span>
            {check.label}
          </span>
        ))}
      </div>
    </div>
  )
}
