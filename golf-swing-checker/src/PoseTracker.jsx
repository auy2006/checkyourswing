import { useCallback, useEffect, useRef, useState } from 'react'
import { PoseLandmarker, FilesetResolver } from '@mediapipe/tasks-vision'
import { POSE_CONNECTIONS, LANDMARKS } from './swingChecks.js'
import {
  smoothLandmarks,
  computeMetrics,
  runPhaseChecks,
  detectSwingPhases,
  analyzeSwingSequence,
  getPhaseLabel,
} from './SwingAnalyzer.js'
import CheckpointOverlay from './CheckpointOverlay.jsx'

const WASM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'

export default function PoseTracker({ mode, inputSource, onSwingComplete }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const landmarkerRef = useRef(null)
  const rafRef = useRef(null)
  const landmarkHistoryRef = useRef([])
  const frameBufferRef = useRef([])
  const lastTimestampRef = useRef(-1)
  const baselineRef = useRef(null)
  const recorderRef = useRef(null)
  const recordedChunksRef = useRef([])
  const recordedVideoUrlRef = useRef(null)
  const uploadUrlRef = useRef(null)
  const isReviewingRef = useRef(false)

  const [status, setStatus] = useState('Loading pose model…')
  const [isReady, setIsReady] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [isReviewing, setIsReviewing] = useState(false)
  const [reviewFrames, setReviewFrames] = useState(null)
  const [reviewIndex, setReviewIndex] = useState(0)
  const [livePhase, setLivePhase] = useState('address')
  const [liveChecks, setLiveChecks] = useState([])
  const [liveMetrics, setLiveMetrics] = useState({})
  const [mirror, setMirror] = useState(true)

  const drawSkeleton = useCallback((ctx, landmarks, width, height, flip) => {
    if (!landmarks?.length) return

    const toPx = (lm) => ({
      x: flip ? (1 - lm.x) * width : lm.x * width,
      y: lm.y * height,
    })

    ctx.lineWidth = 3
    ctx.strokeStyle = '#34d399'
    ctx.fillStyle = '#6ee7b7'

    for (const [a, b] of POSE_CONNECTIONS) {
      const la = landmarks[a]
      const lb = landmarks[b]
      if (!la || !lb || (la.visibility ?? 1) < 0.3 || (lb.visibility ?? 1) < 0.3) continue
      const pa = toPx(la)
      const pb = toPx(lb)
      ctx.beginPath()
      ctx.moveTo(pa.x, pa.y)
      ctx.lineTo(pb.x, pb.y)
      ctx.stroke()
    }

    const keyPoints = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]
    for (const idx of keyPoints) {
      const lm = landmarks[idx]
      if (!lm || (lm.visibility ?? 1) < 0.3) continue
      const p = toPx(lm)
      ctx.beginPath()
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2)
      ctx.fill()
    }
  }, [])

  const drawFrame = useCallback(
    (landmarks, flip = false, options = {}) => {
      const { skeletonOnly = false } = options
      const video = videoRef.current
      const canvas = canvasRef.current
      if (!canvas) return

      const ctx = canvas.getContext('2d')
      const width = canvas.width
      const height = canvas.height

      ctx.save()
      ctx.clearRect(0, 0, width, height)

      if (!skeletonOnly && video?.readyState >= 2) {
        if (flip) {
          ctx.translate(width, 0)
          ctx.scale(-1, 1)
        }
        ctx.drawImage(video, 0, 0, width, height)
        ctx.restore()
      } else {
        ctx.restore()
        ctx.fillStyle = '#020617'
        ctx.fillRect(0, 0, width, height)
      }

      if (landmarks) {
        drawSkeleton(ctx, landmarks, width, height, flip)
      }
    },
    [drawSkeleton],
  )

  const processLandmarks = useCallback(
    (rawLandmarks, timestamp) => {
      landmarkHistoryRef.current.push(rawLandmarks)
      if (landmarkHistoryRef.current.length > 5) landmarkHistoryRef.current.shift()

      const smoothed = smoothLandmarks(landmarkHistoryRef.current, 4)
      if (!smoothed) return null

      if (!baselineRef.current) {
        const m = computeMetrics(smoothed)
        baselineRef.current = {
          nose: m.nose,
          hipMid: m.hipMid,
          spineTilt: m.spineTilt,
        }
      }

      const metrics = computeMetrics(smoothed, baselineRef.current)

      let phase = 'address'
      if (frameBufferRef.current.length > 8) {
        const phased = detectSwingPhases(
          frameBufferRef.current.map((f) => ({ landmarks: f.landmarks })),
        )
        phase = phased[phased.length - 1]?.phase ?? 'address'
      }

      const checks = runPhaseChecks(phase, mode, smoothed, metrics, {
        baseline: baselineRef.current,
        landmarks: smoothed,
      })

      return { landmarks: smoothed, metrics, phase, checks, timestamp }
    },
    [mode],
  )

  const detectLoop = useCallback(async () => {
    if (isReviewingRef.current) return

    const video = videoRef.current
    const landmarker = landmarkerRef.current
    if (!video || !landmarker || video.readyState < 2) {
      rafRef.current = requestAnimationFrame(detectLoop)
      return
    }

    const timestamp = performance.now()
    if (timestamp <= lastTimestampRef.current) {
      rafRef.current = requestAnimationFrame(detectLoop)
      return
    }
    lastTimestampRef.current = timestamp

    try {
      const result = landmarker.detectForVideo(video, timestamp)
      const rawLandmarks = result.landmarks?.[0]

      const flip = inputSource === 'webcam' && mirror

      if (rawLandmarks) {
        const processed = processLandmarks(rawLandmarks, timestamp)
        if (processed) {
          drawFrame(processed.landmarks, flip)
          setLivePhase(processed.phase)
          setLiveChecks(processed.checks)
          setLiveMetrics(processed.metrics)

          if (isRecording) {
            frameBufferRef.current.push({
              landmarks: processed.landmarks.map((lm) => ({ ...lm })),
              timestamp,
            })
          }
        }
      } else {
        drawFrame(null, flip)
      }
    } catch {
      // skip frame on detection errors
    }

    rafRef.current = requestAnimationFrame(detectLoop)
  }, [drawFrame, inputSource, isRecording, mirror, processLandmarks])

  useEffect(() => {
    let cancelled = false

    async function init() {
      try {
        setStatus('Loading pose model…')
        const vision = await FilesetResolver.forVisionTasks(WASM_CDN)
        const landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: MODEL_URL,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
        })
        if (cancelled) {
          landmarker.close()
          return
        }
        landmarkerRef.current = landmarker
        setIsReady(true)
        setStatus('Ready')
      } catch (err) {
        setStatus(`Failed to load model: ${err.message}`)
      }
    }

    init()
    return () => {
      cancelled = true
      landmarkerRef.current?.close()
    }
  }, [])

  useEffect(() => {
    let stream

    async function setupWebcam() {
      if (inputSource !== 'webcam' || !isReady) return
      setReviewFrames(null)
      baselineRef.current = null
      landmarkHistoryRef.current = []
      frameBufferRef.current = []
      lastTimestampRef.current = -1

      try {
        setStatus('Starting webcam…')
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
        const video = videoRef.current
        video.srcObject = stream
        await video.play()

        const canvas = canvasRef.current
        canvas.width = video.videoWidth || 1280
        canvas.height = video.videoHeight || 720
        setStatus('Webcam active')
        rafRef.current = requestAnimationFrame(detectLoop)
      } catch (err) {
        setStatus(`Webcam error: ${err.message}`)
      }
    }

    setupWebcam()

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      stream?.getTracks().forEach((t) => t.stop())
      if (videoRef.current) videoRef.current.srcObject = null
    }
  }, [inputSource, isReady, detectLoop])

  const enterReviewMode = () => {
    isReviewingRef.current = true
    setIsReviewing(true)
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
  }

  const exitReviewMode = () => {
    isReviewingRef.current = false
    setIsReviewing(false)
  }

  const handleVideoUpload = async (event) => {
    const file = event.target.files?.[0]
    if (!file || !isReady) return

    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    setReviewFrames(null)
    baselineRef.current = null
    landmarkHistoryRef.current = []
    frameBufferRef.current = []
    lastTimestampRef.current = -1
    setMirror(false)
    exitReviewMode()

    if (uploadUrlRef.current) URL.revokeObjectURL(uploadUrlRef.current)
    uploadUrlRef.current = URL.createObjectURL(file)

    const video = videoRef.current
    video.srcObject = null
    video.src = uploadUrlRef.current
    video.loop = false
    await video.play()

    const canvas = canvasRef.current
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight

    setStatus('Analyzing video…')
    const frames = []
    const landmarker = landmarkerRef.current
    video.pause()
    video.currentTime = 0

    const captureFrame = () =>
      new Promise((resolve) => {
        const onSeeked = () => {
          video.removeEventListener('seeked', onSeeked)
          resolve()
        }
        video.addEventListener('seeked', onSeeked)
      })

    const duration = video.duration
    const fps = 15
    const step = 1 / fps

    for (let t = 0; t < duration; t += step) {
      video.currentTime = t
      await captureFrame()
      const result = landmarker.detectForVideo(video, t * 1000)
      const raw = result.landmarks?.[0]
      if (raw) {
        landmarkHistoryRef.current.push(raw)
        if (landmarkHistoryRef.current.length > 5) landmarkHistoryRef.current.shift()
        const smoothed = smoothLandmarks(landmarkHistoryRef.current, 4)
        if (smoothed) frames.push({ landmarks: smoothed.map((lm) => ({ ...lm })), timestamp: t * 1000 })
      }
    }

    if (frames.length) {
      const analysis = analyzeSwingSequence(frames, mode)
      enterReviewMode()
      setReviewFrames(analysis.phasedFrames)
      setReviewIndex(0)
      await showReviewFrame(0, analysis.phasedFrames)

      onSwingComplete?.({
        ...analysis,
        source: 'upload',
        frameCount: frames.length,
        recordedAt: new Date().toISOString(),
      })
    }

    setStatus(`Analyzed ${frames.length} frames`)
  }

  const startRecording = () => {
    frameBufferRef.current = []
    recordedChunksRef.current = []
    baselineRef.current = null
    landmarkHistoryRef.current = []
    exitReviewMode()
    setReviewFrames(null)

    const canvas = canvasRef.current
    if (canvas) {
      const mimeTypes = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
      const mimeType = mimeTypes.find((m) => MediaRecorder.isTypeSupported(m)) ?? ''
      const stream = canvas.captureStream(30)
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordedChunksRef.current.push(e.data)
      }
      recorder.start(100)
      recorderRef.current = recorder
    }

    setIsRecording(true)
    setStatus('Recording swing…')
  }

  const stopRecording = async () => {
    setIsRecording(false)

    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      await new Promise((resolve) => {
        recorder.onstop = resolve
        recorder.stop()
      })
    }

    const frames = [...frameBufferRef.current]
    if (frames.length < 10) {
      setStatus('Recording too short — try again')
      return
    }

    if (recordedChunksRef.current.length) {
      if (recordedVideoUrlRef.current) URL.revokeObjectURL(recordedVideoUrlRef.current)
      const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' })
      recordedVideoUrlRef.current = URL.createObjectURL(blob)
    }

    const analysis = analyzeSwingSequence(frames, mode)
    enterReviewMode()
    setReviewFrames(analysis.phasedFrames)
    setReviewIndex(0)

    if (recordedVideoUrlRef.current) {
      const video = videoRef.current
      video.srcObject = null
      video.src = recordedVideoUrlRef.current
      video.pause()
    }

    await showReviewFrame(0, analysis.phasedFrames)

    onSwingComplete?.({
      ...analysis,
      source: inputSource,
      frameCount: frames.length,
      recordedAt: new Date().toISOString(),
    })

    setStatus(`Swing recorded — ${analysis.passed}/${analysis.total} checks passed`)
  }

  const showReviewFrame = async (index, frames = reviewFrames) => {
    if (!frames?.length) return
    const clamped = Math.max(0, Math.min(frames.length - 1, index))
    setReviewIndex(clamped)
    const frame = frames[clamped]
    const flip = inputSource === 'webcam' && mirror
    const video = videoRef.current

    if (video?.src && !video.srcObject) {
      const targetTime = frame.timestamp / 1000
      if (Math.abs(video.currentTime - targetTime) > 0.02) {
        video.currentTime = targetTime
        await new Promise((resolve) => {
          const onSeeked = () => {
            video.removeEventListener('seeked', onSeeked)
            resolve()
          }
          video.addEventListener('seeked', onSeeked)
        })
      }
      drawFrame(frame.landmarks, flip)
    } else {
      drawFrame(frame.landmarks, flip, { skeletonOnly: true })
    }

    const metrics = computeMetrics(frame.landmarks, baselineRef.current)
    const checks = runPhaseChecks(frame.phase, mode, frame.landmarks, metrics, {
      baseline: baselineRef.current,
      landmarks: frame.landmarks,
    })
    setLivePhase(frame.phase)
    setLiveChecks(checks)
    setLiveMetrics(metrics)
  }

  useEffect(() => {
    if (reviewFrames) showReviewFrame(reviewIndex)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviewIndex, reviewFrames])

  useEffect(() => {
    return () => {
      if (recordedVideoUrlRef.current) URL.revokeObjectURL(recordedVideoUrlRef.current)
      if (uploadUrlRef.current) URL.revokeObjectURL(uploadUrlRef.current)
    }
  }, [])

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-2xl border border-slate-700 bg-black shadow-2xl">
        <video ref={videoRef} className="hidden" playsInline muted />
        <canvas ref={canvasRef} className="block h-auto w-full max-h-[70vh] object-contain" />

        <CheckpointOverlay checks={liveChecks} phase={livePhase} />

        {isRecording && (
          <div className="absolute right-4 top-4 flex items-center gap-2 rounded-full bg-rose-600/90 px-3 py-1 text-sm font-semibold text-white">
            <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
            REC
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {inputSource === 'webcam' && isReady && (
          <>
            {!isRecording ? (
              <>
                <button
                  type="button"
                  onClick={startRecording}
                  disabled={isReviewing}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  Record Swing
                </button>
                {isReviewing && (
                  <button
                    type="button"
                    onClick={() => {
                      exitReviewMode()
                      setReviewFrames(null)
                      lastTimestampRef.current = -1
                      rafRef.current = requestAnimationFrame(detectLoop)
                      setStatus('Live tracking resumed')
                    }}
                    className="rounded-lg bg-slate-700 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-600"
                  >
                    Resume Live
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500"
              >
                Stop & Analyze
              </button>
            )}
            <label className="flex items-center gap-2 text-sm text-slate-300">
              <input
                type="checkbox"
                checked={mirror}
                onChange={(e) => setMirror(e.target.checked)}
                className="rounded"
              />
              Mirror webcam
            </label>
          </>
        )}

        {inputSource === 'upload' && isReady && (
          <label className="cursor-pointer rounded-lg bg-slate-700 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-600">
            Upload Video
            <input type="file" accept="video/*" className="hidden" onChange={handleVideoUpload} />
          </label>
        )}

        <span className="text-sm text-slate-400">{status}</span>
      </div>

      {reviewFrames && (
        <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200">Frame-by-frame review</h3>
            <span className="text-xs text-slate-400">
              Frame {reviewIndex + 1} / {reviewFrames.length} — {getPhaseLabel(livePhase)}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={reviewFrames.length - 1}
            value={reviewIndex}
            onChange={(e) => setReviewIndex(Number(e.target.value))}
            className="w-full accent-emerald-500"
          />
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => setReviewIndex((i) => Math.max(0, i - 1))}
              className="rounded bg-slate-700 px-3 py-1 text-xs text-white hover:bg-slate-600"
            >
              ← Prev
            </button>
            <button
              type="button"
              onClick={() => setReviewIndex((i) => Math.min(reviewFrames.length - 1, i + 1))}
              className="rounded bg-slate-700 px-3 py-1 text-xs text-white hover:bg-slate-600"
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {Object.keys(liveMetrics).length > 0 && (
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-700 bg-slate-800/40 p-3 text-xs sm:grid-cols-4">
          {liveMetrics.shoulderTurn != null && (
            <div>
              <span className="text-slate-400">Shoulder turn</span>
              <p className="font-semibold text-emerald-300">{liveMetrics.shoulderTurn}°</p>
            </div>
          )}
          {liveMetrics.hipShoulderSeparation != null && (
            <div>
              <span className="text-slate-400">Hip-shoulder sep.</span>
              <p className="font-semibold text-emerald-300">{liveMetrics.hipShoulderSeparation}°</p>
            </div>
          )}
          {liveMetrics.leadArmAngle != null && (
            <div>
              <span className="text-slate-400">Lead arm</span>
              <p className="font-semibold text-emerald-300">{liveMetrics.leadArmAngle}°</p>
            </div>
          )}
          {liveMetrics.wristHinge != null && (
            <div>
              <span className="text-slate-400">Wrist hinge</span>
              <p className="font-semibold text-emerald-300">{liveMetrics.wristHinge}°</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
