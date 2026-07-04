import { swingChecks, LANDMARKS, SWING_PHASES } from './swingChecks.js'

const { LEFT_SHOULDER, RIGHT_SHOULDER, LEFT_ELBOW, RIGHT_ELBOW, LEFT_WRIST, RIGHT_WRIST, LEFT_HIP, RIGHT_HIP, LEFT_KNEE, RIGHT_KNEE, LEFT_ANKLE, RIGHT_ANKLE, NOSE } = LANDMARKS

export function getLandmark(landmarks, index) {
  return landmarks?.[index] ?? null
}

export function midpoint(a, b) {
  if (!a || !b) return null
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: ((a.z ?? 0) + (b.z ?? 0)) / 2, visibility: Math.min(a.visibility ?? 1, b.visibility ?? 1) }
}

export function distance(a, b) {
  if (!a || !b) return 0
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.hypot(dx, dy)
}

export function calculateAngle(a, b, c) {
  if (!a || !b || !c) return null
  const ba = { x: a.x - b.x, y: a.y - b.y }
  const bc = { x: c.x - b.x, y: c.y - b.y }
  const dot = ba.x * bc.x + ba.y * bc.y
  const magBa = Math.hypot(ba.x, ba.y)
  const magBc = Math.hypot(bc.x, bc.y)
  if (magBa === 0 || magBc === 0) return null
  const cos = Math.max(-1, Math.min(1, dot / (magBa * magBc)))
  return (Math.acos(cos) * 180) / Math.PI
}

export function smoothLandmarks(history, windowSize = 4) {
  if (!history.length) return null
  const slice = history.slice(-windowSize)
  const count = slice[0]?.length ?? 0
  if (!count) return null

  const smoothed = []
  for (let i = 0; i < count; i++) {
    let sx = 0
    let sy = 0
    let sz = 0
    let sv = 0
    let n = 0
    for (const frame of slice) {
      const lm = frame[i]
      if (!lm) continue
      sx += lm.x
      sy += lm.y
      sz += lm.z ?? 0
      sv += lm.visibility ?? 1
      n++
    }
    if (n === 0) {
      smoothed.push(null)
    } else {
      smoothed.push({ x: sx / n, y: sy / n, z: sz / n, visibility: sv / n })
    }
  }
  return smoothed
}

export function computeMetrics(landmarks, baseline = null) {
  if (!landmarks?.length) return {}

  const ls = getLandmark(landmarks, LEFT_SHOULDER)
  const rs = getLandmark(landmarks, RIGHT_SHOULDER)
  const lh = getLandmark(landmarks, LEFT_HIP)
  const rh = getLandmark(landmarks, RIGHT_HIP)
  const le = getLandmark(landmarks, LEFT_ELBOW)
  const lw = getLandmark(landmarks, LEFT_WRIST)
  const rw = getLandmark(landmarks, RIGHT_WRIST)
  const la = getLandmark(landmarks, LEFT_ANKLE)
  const ra = getLandmark(landmarks, RIGHT_ANKLE)
  const nose = getLandmark(landmarks, NOSE)
  const lk = getLandmark(landmarks, LEFT_KNEE)
  const rk = getLandmark(landmarks, RIGHT_KNEE)

  const shoulderMid = midpoint(ls, rs)
  const hipMid = midpoint(lh, rh)
  const ankleMid = midpoint(la, ra)
  const shoulderWidth = distance(ls, rs) || 0.001

  const shoulderLineAngle = Math.atan2(rs.y - ls.y, rs.x - ls.x) * (180 / Math.PI)
  const hipLineAngle = Math.atan2(rh.y - lh.y, rh.x - lh.x) * (180 / Math.PI)
  const shoulderTurn = Math.abs(shoulderLineAngle)
  const hipShoulderSeparation = Math.abs(shoulderLineAngle - hipLineAngle)

  const leadArmAngle = calculateAngle(ls, le, lw)
  const wristHinge = calculateAngle(le, lw, rw)
  const spineTilt = calculateAngle(shoulderMid, hipMid, ankleMid)
  const spineTiltFromVertical = spineTilt != null ? Math.abs(90 - spineTilt) : null

  const stanceWidth = distance(la, ra) / shoulderWidth
  const wristMid = midpoint(lw, rw)
  const ballForwardRatio = wristMid && hipMid ? (wristMid.x - hipMid.x) / shoulderWidth : null
  const wristSeparationRatio = distance(lw, rw) / shoulderWidth
  const hipTiltDeg = Math.abs(hipLineAngle)

  const weightForwardRatio = lh && rh && la && ra
    ? (distance(lh, ra) / (distance(lh, ra) + distance(rh, la) || 1))
    : null

  const headShiftRatio = baseline?.nose && nose
    ? distance(nose, baseline.nose) / shoulderWidth
    : 0

  const hipShiftRatio = baseline?.hipMid && hipMid
    ? distance(hipMid, baseline.hipMid) / shoulderWidth
    : 0

  const wristHeightRatio = wristMid && shoulderMid
    ? (shoulderMid.y - wristMid.y) / shoulderWidth
    : null

  const handsAheadDeg = lw && rw && hipMid
    ? Math.atan2(hipMid.y - wristMid.y, hipMid.x - wristMid.x) * (180 / Math.PI)
    : null

  const hipOpenDeg = Math.abs(hipLineAngle)

  return {
    shoulderTurn: Math.round(shoulderTurn),
    hipShoulderSeparation: Math.round(hipShoulderSeparation),
    leadArmAngle: leadArmAngle != null ? Math.round(leadArmAngle) : null,
    wristHinge: wristHinge != null ? Math.round(wristHinge) : null,
    spineTilt: spineTiltFromVertical != null ? Math.round(spineTiltFromVertical) : null,
    stanceWidth: Number(stanceWidth.toFixed(2)),
    ballForwardRatio: ballForwardRatio != null ? Number(ballForwardRatio.toFixed(2)) : null,
    wristSeparationRatio: Number(wristSeparationRatio.toFixed(2)),
    hipTiltDeg: Math.round(hipTiltDeg),
    weightForwardRatio: weightForwardRatio != null ? Number(weightForwardRatio.toFixed(2)) : null,
    headShiftRatio: Number(headShiftRatio.toFixed(3)),
    hipShiftRatio: Number(hipShiftRatio.toFixed(3)),
    wristHeightRatio: wristHeightRatio != null ? Number(wristHeightRatio.toFixed(2)) : null,
    handsAheadDeg: handsAheadDeg != null ? Math.round(Math.abs(handsAheadDeg)) : null,
    hipOpenDeg: Math.round(hipOpenDeg),
    hipLeadDeg: Math.round(hipShoulderSeparation),
    shoulderWidth,
    nose,
    hipMid,
    wristMid,
  }
}

function evaluateCheck(check, metrics, mode, context) {
  const { baseline, phaseMetrics, prevPhaseMetrics } = context
  let passed = false
  let detail = ''

  switch (check.id) {
    case 'fullBodyVisible': {
      const vis = check.landmarks.every((idx) => (context.landmarks[idx]?.visibility ?? 0) >= check.minVisibility)
      passed = vis
      detail = vis ? 'All key landmarks visible' : 'Move back or improve lighting'
      break
    }
    case 'stanceWidth':
    case 'widerStance': {
      passed = metrics.stanceWidth >= check.minRatio && metrics.stanceWidth <= check.maxRatio
      detail = `Stance ratio: ${metrics.stanceWidth}`
      break
    }
    case 'ballPosition':
    case 'ballForward': {
      const ratio = metrics.ballForwardRatio ?? 0
      passed = ratio >= check.minForwardRatio && ratio <= check.maxForwardRatio
      detail = `Ball position ratio: ${ratio}`
      break
    }
    case 'weightBalanced': {
      passed = metrics.hipTiltDeg <= check.maxHipTiltDeg
      detail = `Hip tilt: ${metrics.hipTiltDeg}°`
      break
    }
    case 'spineTilt': {
      const tilt = metrics.spineTilt ?? 0
      passed = tilt >= check.minSpineTiltDeg && tilt <= check.maxSpineTiltDeg
      detail = `Spine tilt: ${tilt}°`
      break
    }
    case 'handsTogether': {
      passed = metrics.wristSeparationRatio <= check.maxWristSeparationRatio
      detail = `Wrist separation: ${metrics.wristSeparationRatio}`
      break
    }
    case 'stableLowerBody': {
      passed = metrics.hipShiftRatio <= check.maxHipShiftRatio
      detail = `Hip shift: ${metrics.hipShiftRatio}`
      break
    }
    case 'leadArmStraight': {
      passed = (metrics.leadArmAngle ?? 0) >= check.minArmAngleDeg
      detail = `Lead arm: ${metrics.leadArmAngle ?? '—'}°`
      break
    }
    case 'wristHinge':
    case 'moderateWristHinge': {
      const hinge = metrics.wristHinge ?? 0
      passed = hinge >= check.minWristHingeDeg && hinge <= check.maxWristHingeDeg
      detail = `Wrist hinge: ${hinge}°`
      break
    }
    case 'shoulderTurn': {
      const turn = metrics.shoulderTurn ?? 0
      passed = turn >= check.minShoulderTurnDeg && turn <= check.maxShoulderTurnDeg
      detail = `Shoulder turn: ${turn}°`
      break
    }
    case 'hipsLead': {
      const lead = phaseMetrics?.hipLeadDelta ?? metrics.hipLeadDeg ?? 0
      passed = lead >= check.minHipLeadDeg
      detail = `Hip lead: ${lead}°`
      break
    }
    case 'maintainPosture': {
      const change = Math.abs((metrics.spineTilt ?? 0) - (baseline?.spineTilt ?? metrics.spineTilt ?? 0))
      passed = change <= check.maxSpineChangeDeg
      detail = `Spine change: ${Math.round(change)}°`
      break
    }
    case 'handsAhead': {
      passed = (metrics.handsAheadDeg ?? 0) >= check.minHandsAheadDeg
      detail = `Hands ahead: ${metrics.handsAheadDeg ?? '—'}°`
      break
    }
    case 'hipOpen': {
      passed = (metrics.hipOpenDeg ?? 0) >= check.minHipOpenDeg
      detail = `Hip open: ${metrics.hipOpenDeg}°`
      break
    }
    case 'fullRotation': {
      passed = (metrics.shoulderTurn ?? 0) >= check.minShoulderTurnDeg
      detail = `Rotation: ${metrics.shoulderTurn}°`
      break
    }
    case 'weightForward':
    case 'balancedFinish': {
      passed = (metrics.weightForwardRatio ?? 0) >= check.minWeightForwardRatio
      if (check.maxLateralSwayRatio != null) {
        passed = passed && metrics.headShiftRatio <= check.maxLateralSwayRatio
      }
      detail = `Weight forward: ${Math.round((metrics.weightForwardRatio ?? 0) * 100)}%`
      break
    }
    case 'wideArc': {
      const travel = context.wristTravelRatio ?? 0
      passed = travel >= check.minWristTravelRatio
      detail = `Wrist travel: ${travel.toFixed(2)}`
      break
    }
    case 'stableHead':
    case 'headStable': {
      passed = metrics.headShiftRatio <= check.maxHeadShiftRatio
      detail = `Head shift: ${metrics.headShiftRatio}`
      break
    }
    case 'wideArcTop': {
      passed = (metrics.wristHeightRatio ?? 0) >= check.minWristHeightRatio
      detail = `Wrist height: ${metrics.wristHeightRatio}`
      break
    }
    case 'upwardAttack': {
      const rise = prevPhaseMetrics?.wristRise ?? context.wristRiseRatio ?? 0
      passed = rise >= check.minWristRiseRatio
      detail = `Wrist rise: ${rise.toFixed(2)}`
      break
    }
    case 'handsHigh': {
      passed = (metrics.wristHeightRatio ?? 0) >= check.minWristHeightRatio
      detail = `Wrist height: ${metrics.wristHeightRatio}`
      break
    }
    case 'fullExtension': {
      passed = (metrics.leadArmAngle ?? 0) >= check.minLeadArmAngleDeg
      detail = `Lead arm: ${metrics.leadArmAngle ?? '—'}°`
      break
    }
    default:
      passed = false
      detail = 'Unknown check'
  }

  return { id: check.id, label: check.label, passed, detail }
}

export function runPhaseChecks(phase, mode, landmarks, metrics, context = {}) {
  const checks = swingChecks[mode]?.[phase] ?? []
  return checks.map((check) => evaluateCheck(check, metrics, mode, { ...context, landmarks }))
}

function findExtrema(values) {
  const minima = []
  const maxima = []
  for (let i = 1; i < values.length - 1; i++) {
    if (values[i] < values[i - 1] && values[i] <= values[i + 1]) minima.push(i)
    if (values[i] > values[i - 1] && values[i] >= values[i + 1]) maxima.push(i)
  }
  return { minima, maxima }
}

export function detectSwingPhases(frames) {
  if (!frames.length) return []

  const wristY = frames.map((f) => {
    const lw = getLandmark(f.landmarks, LEFT_WRIST)
    const rw = getLandmark(f.landmarks, RIGHT_WRIST)
    const mid = midpoint(lw, rw)
    return mid?.y ?? 0.5
  })

  const { minima, maxima } = findExtrema(wristY)
  const topIdx = minima.length ? minima.reduce((best, idx) => (wristY[idx] < wristY[best] ? idx : best), minima[0]) : Math.floor(frames.length * 0.45)
  const addressEnd = Math.max(3, Math.floor(frames.length * 0.08))
  const takeawayEnd = Math.max(addressEnd + 2, Math.floor(topIdx * 0.4))
  const impactIdx = maxima.find((idx) => idx > topIdx) ?? Math.floor((topIdx + frames.length) / 2)
  const followStart = Math.min(frames.length - 2, impactIdx + Math.floor((frames.length - impactIdx) * 0.3))

  return frames.map((frame, index) => {
    let phase = 'address'
    if (index <= addressEnd) phase = 'address'
    else if (index <= takeawayEnd) phase = 'takeaway'
    else if (index <= topIdx) phase = 'backswing'
    else if (index <= impactIdx) phase = 'downswing'
    else if (index <= followStart) phase = 'impact'
    else phase = 'followThrough'
    return { ...frame, phase, phaseIndex: index }
  })
}

export function analyzeSwingSequence(frames, mode) {
  if (!frames.length) {
    return { phases: {}, summary: [], metrics: {}, score: 0 }
  }

  const phasedFrames = detectSwingPhases(frames)
  const addressFrame = phasedFrames.find((f) => f.phase === 'address') ?? phasedFrames[0]
  const addressMetrics = computeMetrics(addressFrame.landmarks)
  const baseline = {
    nose: addressMetrics.nose,
    hipMid: addressMetrics.hipMid,
    spineTilt: addressMetrics.spineTilt,
    wristY: addressMetrics.wristMid?.y,
  }

  const phaseBuckets = {}
  for (const phase of SWING_PHASES) phaseBuckets[phase] = []

  for (const frame of phasedFrames) {
    const metrics = computeMetrics(frame.landmarks, baseline)
    phaseBuckets[frame.phase].push({ ...frame, metrics })
  }

  const representative = {}
  for (const phase of SWING_PHASES) {
    const bucket = phaseBuckets[phase]
    if (!bucket.length) continue
    representative[phase] = bucket[Math.floor(bucket.length / 2)]
  }

  const downswingStart = phaseBuckets.downswing[0]
  const impactFrame = phaseBuckets.impact[Math.floor((phaseBuckets.impact.length || 1) / 2)]
  const wristRiseRatio = downswingStart && impactFrame
    ? (impactFrame.metrics.wristMid?.y ?? 0) - (downswingStart.metrics.wristMid?.y ?? 0)
    : 0

  const takeawayStart = phaseBuckets.takeaway[0]
  const takeawayEnd = phaseBuckets.takeaway[phaseBuckets.takeaway.length - 1]
  const wristTravelRatio = takeawayStart && takeawayEnd
    ? distance(takeawayEnd.metrics.wristMid, takeawayStart.metrics.wristMid) / (addressMetrics.shoulderWidth || 1)
    : 0

  const hipAtBackswing = representative.backswing?.metrics.hipShoulderSeparation ?? 0
  const hipAtDownswing = representative.downswing?.metrics.hipShoulderSeparation ?? 0
  const hipLeadDelta = hipAtDownswing - hipAtBackswing

  const phaseResults = {}
  const allChecks = []

  for (const phase of SWING_PHASES) {
    const rep = representative[phase]
    if (!rep) continue
    const results = runPhaseChecks(phase, mode, rep.landmarks, rep.metrics, {
      baseline,
      phaseMetrics: { hipLeadDelta },
      prevPhaseMetrics: { wristRise: wristRiseRatio },
      wristTravelRatio,
      wristRiseRatio,
      landmarks: rep.landmarks,
    })
    phaseResults[phase] = results
    allChecks.push(...results)
  }

  const passed = allChecks.filter((c) => c.passed).length
  const score = allChecks.length ? Math.round((passed / allChecks.length) * 100) : 0

  const topMetrics = representative.backswing?.metrics ?? addressMetrics

  return {
    phases: phaseResults,
    phasedFrames,
    summary: allChecks,
    metrics: {
      shoulderTurn: topMetrics.shoulderTurn,
      hipShoulderSeparation: topMetrics.hipShoulderSeparation,
      leadArmAngle: topMetrics.leadArmAngle,
      wristHinge: topMetrics.wristHinge,
      spineTilt: addressMetrics.spineTilt,
    },
    score,
    passed,
    total: allChecks.length,
  }
}

export function getPhaseLabel(phase) {
  const labels = {
    address: 'Address',
    takeaway: 'Takeaway',
    backswing: 'Backswing',
    downswing: 'Downswing',
    impact: 'Impact',
    followThrough: 'Follow-through',
  }
  return labels[phase] ?? phase
}
