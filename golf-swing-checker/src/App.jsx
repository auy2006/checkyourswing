import { useCallback, useEffect, useState } from 'react'
import PoseTracker from './PoseTracker.jsx'
import { getPhaseLabel } from './SwingAnalyzer.js'
import { SWING_PHASES } from './swingChecks.js'

const STORAGE_KEY = 'golf-swing-history'

function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function saveHistory(history) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(0, 20)))
}

export default function App() {
  const [mode, setMode] = useState('iron')
  const [inputSource, setInputSource] = useState('webcam')
  const [history, setHistory] = useState([])
  const [lastSwing, setLastSwing] = useState(null)
  const [selectedSwingId, setSelectedSwingId] = useState(null)

  useEffect(() => {
    setHistory(loadHistory())
  }, [])

  const handleSwingComplete = useCallback((analysis) => {
    const entry = {
      id: crypto.randomUUID(),
      mode,
      score: analysis.score,
      passed: analysis.passed,
      total: analysis.total,
      metrics: analysis.metrics,
      phases: analysis.phases,
      summary: analysis.summary,
      source: analysis.source,
      frameCount: analysis.frameCount,
      recordedAt: analysis.recordedAt,
    }

    setLastSwing(entry)
    setSelectedSwingId(entry.id)
    setHistory((prev) => {
      const next = [entry, ...prev].slice(0, 20)
      saveHistory(next)
      return next
    })
  }, [mode])

  const selectedSwing = history.find((s) => s.id === selectedSwingId) ?? lastSwing

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Golf Swing Form Checker</h1>
            <p className="mt-1 text-sm text-slate-400">
              Real-time pose analysis — 2D approximations for consistency, not lab-grade biomechanics
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="flex rounded-lg border border-slate-700 p-1">
              {['iron', 'driver'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`rounded-md px-4 py-1.5 text-sm font-semibold capitalize transition ${
                    mode === m ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="flex rounded-lg border border-slate-700 p-1">
              {[
                { id: 'webcam', label: 'Webcam' },
                { id: 'upload', label: 'Upload' },
              ].map((src) => (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => setInputSource(src.id)}
                  className={`rounded-md px-4 py-1.5 text-sm font-semibold transition ${
                    inputSource === src.id ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {src.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[1fr_320px]">
        <section>
          <PoseTracker
            key={`${mode}-${inputSource}`}
            mode={mode}
            inputSource={inputSource}
            onSwingComplete={handleSwingComplete}
          />

          <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-100/90">
            <strong>Note:</strong> Single-camera 2D pose estimation provides approximate angle proxies.
            Use this to compare your own swings over time — shoulder turn, hip separation, and similar
            metrics are heuristic estimates, not true 3D measurements. Swing phase detection uses wrist
            height heuristics (v1) and may mis-segment unusual tempos.
          </div>
        </section>

        <aside className="space-y-4">
          {selectedSwing && (
            <div className="rounded-xl border border-slate-700 bg-slate-900 p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-semibold text-white">Session Summary</h2>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                    selectedSwing.score >= 70
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : selectedSwing.score >= 40
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {selectedSwing.score}%
                </span>
              </div>

              <p className="mb-3 text-sm text-slate-400">
                {selectedSwing.passed}/{selectedSwing.total} checks passed ·{' '}
                <span className="capitalize">{selectedSwing.mode}</span> · {selectedSwing.source}
              </p>

              <div className="mb-4 grid grid-cols-2 gap-2 text-xs">
                {selectedSwing.metrics?.shoulderTurn != null && (
                  <div className="rounded-lg bg-slate-800 p-2">
                    <span className="text-slate-400">Shoulder turn</span>
                    <p className="text-lg font-bold text-emerald-300">
                      {selectedSwing.metrics.shoulderTurn}°
                    </p>
                  </div>
                )}
                {selectedSwing.metrics?.hipShoulderSeparation != null && (
                  <div className="rounded-lg bg-slate-800 p-2">
                    <span className="text-slate-400">Hip-shoulder sep.</span>
                    <p className="text-lg font-bold text-emerald-300">
                      {selectedSwing.metrics.hipShoulderSeparation}°
                    </p>
                  </div>
                )}
                {selectedSwing.metrics?.leadArmAngle != null && (
                  <div className="rounded-lg bg-slate-800 p-2">
                    <span className="text-slate-400">Lead arm</span>
                    <p className="text-lg font-bold text-emerald-300">
                      {selectedSwing.metrics.leadArmAngle}°
                    </p>
                  </div>
                )}
                {selectedSwing.metrics?.wristHinge != null && (
                  <div className="rounded-lg bg-slate-800 p-2">
                    <span className="text-slate-400">Wrist hinge</span>
                    <p className="text-lg font-bold text-emerald-300">
                      {selectedSwing.metrics.wristHinge}°
                    </p>
                  </div>
                )}
              </div>

              <div className="max-h-64 space-y-3 overflow-y-auto">
                {SWING_PHASES.map((phase) => {
                  const checks = selectedSwing.phases?.[phase]
                  if (!checks?.length) return null
                  return (
                    <div key={phase}>
                      <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        {getPhaseLabel(phase)}
                      </h3>
                      <ul className="space-y-1">
                        {checks.map((c) => (
                          <li
                            key={c.id}
                            className={`flex items-center justify-between rounded px-2 py-1 text-xs ${
                              c.passed ? 'bg-emerald-500/10 text-emerald-200' : 'bg-rose-500/10 text-rose-200'
                            }`}
                          >
                            <span>
                              {c.passed ? '✓' : '✗'} {c.label}
                            </span>
                            <span className="text-slate-500">{c.detail}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-slate-700 bg-slate-900 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold text-white">Swing History</h2>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setHistory([])
                    setLastSwing(null)
                    setSelectedSwingId(null)
                    localStorage.removeItem(STORAGE_KEY)
                  }}
                  className="text-xs text-slate-500 hover:text-rose-400"
                >
                  Clear
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <p className="text-sm text-slate-500">Record or upload a swing to start comparing attempts.</p>
            ) : (
              <ul className="max-h-80 space-y-2 overflow-y-auto">
                {history.map((swing) => (
                  <li key={swing.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedSwingId(swing.id)}
                      className={`w-full rounded-lg border px-3 py-2 text-left text-sm transition ${
                        selectedSwingId === swing.id
                          ? 'border-emerald-500/50 bg-emerald-500/10'
                          : 'border-slate-700 bg-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="capitalize font-medium">{swing.mode}</span>
                        <span className="font-bold text-emerald-300">{swing.score}%</span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {swing.passed}/{swing.total} passed ·{' '}
                        {new Date(swing.recordedAt).toLocaleTimeString()}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </main>
    </div>
  )
}
